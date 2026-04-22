<template>
    <div class="ms">
        <div v-for="item in items" :key="item.type" class="ms__tile">
            <div class="ms__header">
                <span class="ms__dot" :style="{ background: item.color }" />
                <div class="ms__header-text">
                    <span class="ms__label">{{ item.label }}</span>
                    <span class="ms__month">{{ formatMonth(displayMonth) }}</span>
                </div>
            </div>
            <div class="ms__value">
                {{ fmtVal(item.current, item.unit) }}
                <span class="ms__unit">{{ item.unit }}</span>
            </div>
            <div class="ms__comps">
                <!-- vs. Vormonat -->
                <template v-if="item.prevMonth !== null">
                    <div class="ms__comp" :class="item.prevMonth.pct <= 0 ? 'ms__comp--less' : 'ms__comp--more'">
                        <span class="ms__comp-pct">{{ item.prevMonth.pct <= 0 ? '↓' : '↑' }}&nbsp;{{ Math.abs(item.prevMonth.pct) }}&thinsp;%</span>
                        <span class="ms__comp-abs">{{ fmtDiff(item.prevMonth.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                        <span class="ms__comp-ref">vs. {{ formatMonth(prevMonth) }}</span>
                    </div>
                </template>
                <div v-else class="ms__comp ms__comp--na">keine Daten für {{ formatMonth(prevMonth) }}</div>

                <!-- vs. Vorjahr -->
                <template v-if="item.prevYear !== null">
                    <div class="ms__comp" :class="item.prevYear.pct <= 0 ? 'ms__comp--less' : 'ms__comp--more'">
                        <span class="ms__comp-pct">{{ item.prevYear.pct <= 0 ? '↓' : '↑' }}&nbsp;{{ Math.abs(item.prevYear.pct) }}&thinsp;%</span>
                        <span class="ms__comp-abs">{{ fmtDiff(item.prevYear.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                        <span class="ms__comp-ref">vs. {{ formatMonth(prevYearMonth) }}</span>
                    </div>
                </template>
                <div v-else class="ms__comp ms__comp--na">keine Daten für {{ formatMonth(prevYearMonth) }}</div>

                <!-- vs. DIN 94680 (nur Wärme und Warmwasser) -->
                <template v-if="item.din !== null">
                    <div class="ms__comp" :class="item.din.pct <= 0 ? 'ms__comp--less' : 'ms__comp--more'">
                        <span class="ms__comp-pct">{{ item.din.pct <= 0 ? '↓' : '↑' }}&nbsp;{{ Math.abs(item.din.pct) }}&thinsp;%</span>
                        <span class="ms__comp-abs">{{ fmtDiff(item.din.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                        <span class="ms__comp-ref ms__comp-ref--din">vs. Ø DIN 94680</span>
                    </div>
                </template>
                <div v-else-if="item.type !== 'water_cold' && !floorAreaM2" class="ms__comp ms__comp--na">
                    DIN 94680: Wohnfläche nicht konfiguriert
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
    rows:        { type: Array,  required: true },
    floorAreaM2: { type: Number, default: null },
})

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']
const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c' },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c' },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9' },
}

// DIN 94680 degree-day distribution
const DEGREE_DAYS = {
    '09': 30, '10': 80, '11': 120, '12': 160,
    '01': 170, '02': 150, '03': 130, '04': 80,
    '05': 40, '06': 40, '07': 40, '08': 40,
}
const GT_TOTAL = 1080

function dinMonthlyRef(type, yearMonth, floorAreaM2) {
    if (!floorAreaM2 || !yearMonth) return null
    const mm = yearMonth.slice(5, 7)
    const gt = DEGREE_DAYS[mm] ?? 0
    if (type === 'heat') {
        return 80 * floorAreaM2 * gt / GT_TOTAL
    }
    if (type === 'water_hot') {
        const annualKwh = floorAreaM2 <= 80 ? 1110 : 1221
        return (annualKwh * gt / GT_TOTAL) / 58.15  // kWh → m³
    }
    return null
}

// Last completed calendar month
const lastCompletedMonth = computed(() => {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
})

const displayMonth = computed(() => {
    const months = [...new Set(props.rows.map(r => r.month))].sort()
    if (!months.length) return null
    return months.includes(lastCompletedMonth.value)
        ? lastCompletedMonth.value
        : months[months.length - 1]
})

const prevMonth = computed(() => {
    if (!displayMonth.value) return null
    const [y, m] = displayMonth.value.split('-').map(Number)
    const d = new Date(y, m - 2, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
})

const prevYearMonth = computed(() => {
    if (!displayMonth.value) return null
    const [y, m] = displayMonth.value.split('-')
    return `${parseInt(y) - 1}-${m}`
})

function aggregateByType(month) {
    const totals = {}
    if (!month) return totals
    props.rows.filter(r => r.month === month).forEach(r => {
        totals[r.meter_type] = (totals[r.meter_type] || 0) + parseFloat(r.consumption || 0)
    })
    return totals
}

function comparison(current, refVal) {
    if (refVal == null || refVal === 0) return null
    return { pct: Math.round(((current - refVal) / refVal) * 100), diff: current - refVal }
}

const items = computed(() => {
    if (!displayMonth.value) return []
    const curr  = aggregateByType(displayMonth.value)
    const prev  = aggregateByType(prevMonth.value)
    const prevY = aggregateByType(prevYearMonth.value)

    return TYPE_ORDER
        .filter(type => curr[type] != null)
        .map(type => {
            const current  = curr[type]
            const dinRef   = dinMonthlyRef(type, displayMonth.value, props.floorAreaM2)
            return {
                type,
                ...TYPE_META[type],
                current,
                prevMonth: comparison(current, prev[type] ?? null),
                prevYear:  comparison(current, prevY[type] ?? null),
                din:       dinRef !== null ? comparison(current, dinRef) : null,
            }
        })
})

function fmtVal(val, unit) {
    return unit === 'kWh' ? val.toFixed(0) : val.toFixed(3)
}

function fmtDiff(diff, unit) {
    const abs = unit === 'kWh' ? Math.abs(diff).toFixed(0) : Math.abs(diff).toFixed(3)
    return diff >= 0 ? `+${abs}` : `−${abs}`
}

function formatMonth(ym) {
    if (!ym) return ''
    const [year, month] = ym.split('-')
    return new Date(parseInt(year), parseInt(month) - 1)
        .toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
}
</script>

<style scoped>
.ms {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 24px;
}

.ms__tile {
    flex: 1 1 220px;
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.ms__header {
    display: flex;
    align-items: center;
    gap: 10px;
}

.ms__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
}

.ms__header-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
}

.ms__label {
    font-size: 0.8em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-maxcontrast);
}

.ms__month {
    font-size: 0.75em;
    color: var(--color-text-maxcontrast);
}

.ms__value {
    font-size: 1.7em;
    font-weight: 700;
    line-height: 1.1;
    color: var(--color-main-text);
}

.ms__unit {
    font-size: 0.5em;
    font-weight: 400;
    color: var(--color-text-maxcontrast);
    margin-left: 2px;
}

.ms__comps {
    display: flex;
    flex-direction: column;
    gap: 3px;
}

.ms__comp {
    display: flex;
    align-items: baseline;
    gap: 5px;
    font-size: 0.82em;
    flex-wrap: wrap;
}

.ms__comp-pct {
    font-weight: 700;
    min-width: 46px;
    white-space: nowrap;
}

.ms__comp--less .ms__comp-pct { color: #34a853; }
.ms__comp--more .ms__comp-pct { color: #e03c2c; }

.ms__comp-abs {
    font-weight: 500;
    white-space: nowrap;
}

.ms__comp--less .ms__comp-abs { color: #34a853; }
.ms__comp--more .ms__comp-abs { color: #e03c2c; }

.ms__comp-ref {
    color: var(--color-text-maxcontrast);
    white-space: nowrap;
}

.ms__comp-ref--din {
    font-style: italic;
}

.ms__comp--na {
    color: var(--color-text-maxcontrast);
    font-style: italic;
    font-size: 0.88em;
}
</style>
