<template>
    <div class="ms">
        <div v-for="item in items" :key="item.type" class="ms__tile">
            <div class="ms__header">
                <span class="ms__dot" :style="{ background: item.color }" />
                <div class="ms__header-text">
                    <span class="ms__label">{{ item.label }}</span>
                    <span class="ms__month">{{ formatMonth(latestMonth) }}</span>
                </div>
            </div>
            <div class="ms__value">
                {{ item.type === 'heat' ? item.current.toFixed(0) : item.current.toFixed(3) }}
                <span class="ms__unit">{{ item.unit }}</span>
            </div>
            <div class="ms__comps">
                <div v-if="item.prevMonthPct !== null"
                     class="ms__comp"
                     :class="item.prevMonthPct <= 0 ? 'ms__comp--less' : 'ms__comp--more'">
                    <span class="ms__comp-pct">{{ item.prevMonthPct <= 0 ? '↓' : '↑' }} {{ Math.abs(item.prevMonthPct) }}&thinsp;%</span>
                    <span class="ms__comp-ref">vs. {{ formatMonth(prevMonth) }}</span>
                </div>
                <div v-if="item.prevYearPct !== null"
                     class="ms__comp"
                     :class="item.prevYearPct <= 0 ? 'ms__comp--less' : 'ms__comp--more'">
                    <span class="ms__comp-pct">{{ item.prevYearPct <= 0 ? '↓' : '↑' }} {{ Math.abs(item.prevYearPct) }}&thinsp;%</span>
                    <span class="ms__comp-ref">vs. {{ formatMonth(prevYearMonth) }}</span>
                </div>
                <span v-if="item.prevMonthPct === null && item.prevYearPct === null"
                      class="ms__comp-na">keine Vergleichsdaten</span>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
    // Same rows as MonthlyChart: [{ month, meter_id, meter_type, consumption }, ...]
    rows: { type: Array, required: true },
})

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']
const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c' },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c' },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9' },
}

const latestMonth = computed(() => {
    const months = [...new Set(props.rows.map(r => r.month))].sort()
    return months.length ? months[months.length - 1] : null
})

const prevMonth = computed(() => {
    if (!latestMonth.value) return null
    const [y, m] = latestMonth.value.split('-').map(Number)
    const d = new Date(y, m - 2, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
})

const prevYearMonth = computed(() => {
    if (!latestMonth.value) return null
    const [y, m] = latestMonth.value.split('-')
    return `${parseInt(y) - 1}-${m}`
})

function aggregateByType(month) {
    const totals = {}
    props.rows.filter(r => r.month === month).forEach(r => {
        totals[r.meter_type] = (totals[r.meter_type] || 0) + parseFloat(r.consumption || 0)
    })
    return totals
}

const items = computed(() => {
    if (!latestMonth.value) return []
    const curr = aggregateByType(latestMonth.value)
    const prev = aggregateByType(prevMonth.value)
    const prevY = aggregateByType(prevYearMonth.value)

    return TYPE_ORDER
        .filter(type => curr[type] != null)
        .map(type => {
            const meta = TYPE_META[type]
            const current = curr[type]
            const prevMonthVal = prev[type] ?? null
            const prevYearVal = prevY[type] ?? null
            return {
                type,
                label: meta.label,
                unit: meta.unit,
                color: meta.color,
                current,
                prevMonthPct: prevMonthVal > 0
                    ? Math.round(((current - prevMonthVal) / prevMonthVal) * 100)
                    : null,
                prevYearPct: prevYearVal > 0
                    ? Math.round(((current - prevYearVal) / prevYearVal) * 100)
                    : null,
            }
        })
})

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
    flex: 1 1 200px;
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
    gap: 4px;
}

.ms__comp {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.82em;
}

.ms__comp-pct {
    font-weight: 700;
    min-width: 52px;
}

.ms__comp--less .ms__comp-pct { color: #34a853; }
.ms__comp--more .ms__comp-pct { color: #e03c2c; }

.ms__comp-ref {
    color: var(--color-text-maxcontrast);
}

.ms__comp-na {
    font-size: 0.78em;
    color: var(--color-text-maxcontrast);
    font-style: italic;
}
</style>
