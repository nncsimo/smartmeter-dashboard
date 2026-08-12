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
                <!-- vs. Durchschnitt (nur Wärme und Warmwasser) -->
                <template v-if="item.type !== 'water_cold'">
                    <div class="ms__comp-group">
                        <span class="ms__comp-heading">Vergleich mit Durchschnitt</span>
                        <template v-if="item.din !== null">
                            <div class="ms__comp" :class="compClass(item.din)">
                                <span v-if="item.din.noPercent" class="ms__comp-pct">neu</span>
                                <span v-else class="ms__comp-pct">{{ compArrow(item.din) }} {{ Math.abs(item.din.pct) }}%</span>
                                <span class="ms__comp-abs">{{ fmtDiff(item.din.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                            </div>
                        </template>
                        <div v-else class="ms__comp ms__comp--na">{{ floorAreaM2 ? 'keine Messwerte' : 'Wohnfläche nicht konfiguriert' }}</div>
                    </div>
                </template>

                <!-- vs. Vormonat -->
                <div class="ms__comp-group">
                    <span class="ms__comp-heading">Vergleich mit {{ formatMonth(prevMonth) }}</span>
                    <template v-if="item.prevMonth !== null">
                        <div class="ms__comp" :class="compClass(item.prevMonth)">
                            <span v-if="item.prevMonth.noPercent" class="ms__comp-pct">neu</span>
                            <span v-else class="ms__comp-pct">{{ compArrow(item.prevMonth) }} {{ Math.abs(item.prevMonth.pct) }}%</span>
                            <span class="ms__comp-abs">{{ fmtDiff(item.prevMonth.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                        </div>
                    </template>
                    <div v-else class="ms__comp ms__comp--na">keine Messwerte</div>
                </div>

                <!-- vs. Vorjahr -->
                <div class="ms__comp-group">
                    <span class="ms__comp-heading">Vergleich mit {{ formatMonth(prevYearMonth) }}</span>
                    <template v-if="item.prevYear !== null">
                        <div class="ms__comp" :class="compClass(item.prevYear)">
                            <span v-if="item.prevYear.noPercent" class="ms__comp-pct">neu</span>
                            <span v-else class="ms__comp-pct">{{ compArrow(item.prevYear) }} {{ Math.abs(item.prevYear.pct) }}%</span>
                            <span class="ms__comp-abs">{{ fmtDiff(item.prevYear.diff, item.unit) }}&thinsp;{{ item.unit }}</span>
                        </div>
                    </template>
                    <div v-else class="ms__comp ms__comp--na">keine Messwerte</div>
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
    hotWaterUnit: { type: String, default: 'm³' },
})

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']
const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c' },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c' },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9' },
}

// DIN 94680 degree-day distribution (only for heating)
const DEGREE_DAYS = {
    '09': 30, '10': 80, '11': 120, '12': 160,
    '01': 170, '02': 150, '03': 130, '04': 80,
    '05': 40, '06': 40, '07': 40, '08': 40,
}
const GT_TOTAL = 1080
const CT_DELTA_T = 58.15  // cT * (t - t0) = 1.163 * 50 kWh/m³

function daysInMonth(yearMonth) {
    const [year, month] = yearMonth.split('-').map(Number)
    return new Date(year, month, 0).getDate()
}

function dinMonthlyRef(type, yearMonth, floorAreaM2) {
    if (!floorAreaM2 || !yearMonth) return null
    const mm = yearMonth.slice(5, 7)
    if (type === 'heat') {
        const gt = DEGREE_DAYS[mm] ?? 0
        return 80 * floorAreaM2 * gt / GT_TOTAL
    }
    if (type === 'water_hot') {
        // DIN 4108-6: warm water reference is time-proportional, not degree-day-weighted
        const annualKwh = floorAreaM2 <= 80 ? 1110 : 1221
        const monthlyKwh = annualKwh * daysInMonth(yearMonth) / 365
        return monthlyKwh / CT_DELTA_T  // always stored as m³
    }
    return null
}

function toUnit(val, type) {
    if (type === 'water_hot' && props.hotWaterUnit === 'kWh') return val * CT_DELTA_T
    return val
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
    if (refVal == null) return null
    if (refVal === 0 && current === 0) return { pct: 0, diff: 0, noPercent: false }
    if (refVal === 0 && current !== 0) return { pct: null, diff: current, noPercent: true }
    return { pct: Math.round(((current - refVal) / refVal) * 100), diff: current - refVal, noPercent: false }
}

function compClass(comp) {
    if (comp.noPercent) return 'ms__comp--more'
    if (comp.pct === 0) return 'ms__comp--neutral'
    return comp.pct < 0 ? 'ms__comp--less' : 'ms__comp--more'
}

function compArrow(comp) {
    if (comp.noPercent) return '↑'
    if (comp.pct === 0) return '±'
    return comp.pct < 0 ? '↓' : '↑'
}

const items = computed(() => {
    if (!displayMonth.value) return []
    const curr  = aggregateByType(displayMonth.value)
    const prev  = aggregateByType(prevMonth.value)
    const prevY = aggregateByType(prevYearMonth.value)

    return TYPE_ORDER
        .filter(type => curr[type] != null)
        .map(type => {
            const current   = toUnit(curr[type], type)
            const prevVal   = prev[type]  != null ? toUnit(prev[type],  type) : null
            const prevYVal  = prevY[type] != null ? toUnit(prevY[type], type) : null
            const dinRefRaw = dinMonthlyRef(type, displayMonth.value, props.floorAreaM2)
            const dinRef    = dinRefRaw !== null ? toUnit(dinRefRaw, type) : null
            const unit = type === 'water_hot' ? props.hotWaterUnit : TYPE_META[type].unit
            return {
                type,
                ...TYPE_META[type],
                unit,
                current,
                prevMonth: comparison(current, prevVal),
                prevYear:  comparison(current, prevYVal),
                din:       dinRef !== null ? comparison(current, dinRef) : null,
            }
        })
})

function fmtVal(val, unit) {
    return unit === 'kWh' ? val.toFixed(0) : val.toFixed(3)
}

function fmtDiff(diff, unit) {
    const abs = unit === 'kWh' ? Math.abs(diff).toFixed(0) : Math.abs(diff).toFixed(3)
    if (diff === 0) return `±${abs}`
    return diff > 0 ? `+${abs}` : `−${abs}`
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
    gap: 6px;
}

.ms__comp-group {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.ms__comp-heading {
    font-size: 0.72em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-maxcontrast);
    opacity: 0.75;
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
.ms__comp--neutral .ms__comp-pct { color: var(--color-text-maxcontrast); }

.ms__comp-abs {
    font-weight: 500;
    white-space: nowrap;
}

.ms__comp--less .ms__comp-abs { color: #34a853; }
.ms__comp--more .ms__comp-abs { color: #e03c2c; }
.ms__comp--neutral .ms__comp-abs { color: var(--color-text-maxcontrast); }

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
}
</style>
