<template>
    <div class="monthly-chart">
        <div class="mc-range-control">
            <div class="mc-range-mode">
                <button
                    class="mc-unit-btn"
                    :class="{ 'mc-unit-btn--active': rangeMode === 'preset' }"
                    @click="rangeMode = 'preset'"
                >Letzte Monate</button>
                <button
                    class="mc-unit-btn"
                    :class="{ 'mc-unit-btn--active': rangeMode === 'custom' }"
                    @click="rangeMode = 'custom'"
                >Zeitraum</button>
            </div>

            <template v-if="rangeMode === 'preset'">
                <div class="mc-slider-row">
                    <input
                        type="range"
                        min="1"
                        :max="sliderMax"
                        v-model.number="monthsToShow"
                        class="mc-slider"
                        list="mc-slider-ticks"
                    >
                    <datalist id="mc-slider-ticks">
                        <option v-for="p in PRESETS.filter(p => p <= sliderMax)" :key="p" :value="p" />
                    </datalist>
                    <span class="mc-slider-value">{{ monthsToShow }} {{ monthsToShow === 1 ? 'Monat' : 'Monate' }}</span>
                </div>
                <div class="mc-preset-buttons">
                    <button
                        v-for="p in PRESETS.filter(p => p <= sliderMax)"
                        :key="p"
                        class="mc-unit-btn"
                        :class="{ 'mc-unit-btn--active': monthsToShow === p }"
                        @click="monthsToShow = p"
                    >{{ p }}</button>
                </div>
            </template>

            <template v-else>
                <div class="mc-custom-row">
                    <input type="month" v-model="customStart" :max="customEnd || undefined" class="mc-month-input">
                    <span>bis</span>
                    <input type="month" v-model="customEnd" :min="customStart || undefined" class="mc-month-input">
                </div>
            </template>
        </div>

        <div v-for="chart in charts" :key="chart.key" class="monthly-chart__block">
            <div class="monthly-chart__title">
                <span class="monthly-chart__dot" :style="{ background: chart.color }" />
                {{ chart.label }}
                <template v-if="chart.type === 'water_hot'">
                    <div class="mc-unit-toggle">
                        <button
                            v-for="u in ['m³', 'kWh']"
                            :key="u"
                            class="mc-unit-btn"
                            :class="{ 'mc-unit-btn--active': hotWaterUnit === u }"
                            @click="$emit('update:hotWaterUnit', u)"
                        >{{ u }}</button>
                    </div>
                </template>
                <template v-else>
                    <span class="monthly-chart__unit">({{ chart.unit }})</span>
                </template>
            </div>
            <Bar :data="chart.chartData" :options="buildOptions(chart)" :plugins="buildPlugins(chart)" />
        </div>
    </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const emit = defineEmits(['update:hotWaterUnit'])
import { Bar } from 'vue-chartjs'
import {
    Chart as ChartJS,
    CategoryScale, LinearScale, BarElement,
    Title, Tooltip, Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const props = defineProps({
    rows:        { type: Array,  required: true },
    floorAreaM2: { type: Number, default: null },
    hotWaterUnit: { type: String, default: 'm³' },
})

const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c', bg: 'rgba(224,92,44,0.3)'   },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c', bg: 'rgba(224,149,44,0.3)'  },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9', bg: 'rgba(44,130,201,0.35)' },
}

const COLD_SHADES = [
    { bg: 'rgba(15,  74, 122, 0.50)', border: '#0f4a7a' },
    { bg: 'rgba(44, 130, 201, 0.35)', border: '#2c82c9' },
    { bg: 'rgba(90, 171, 239, 0.25)', border: '#5aabef' },
]

// DIN 94680 Gradtagszahlen (GT) per month, total = 1080 (only for heating)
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

function dinRef(type, yearMonth, floorAreaM2) {
    if (!floorAreaM2) return null
    const mm = yearMonth.slice(5, 7)
    if (type === 'heat') {
        const gt = DEGREE_DAYS[mm] ?? 0
        return parseFloat((80 * floorAreaM2 * gt / GT_TOTAL).toFixed(1))
    }
    if (type === 'water_hot') {
        // DIN 4108-6: warm water reference is time-proportional, not degree-day-weighted
        const annualKwh = floorAreaM2 <= 80 ? 1110 : 1221
        const monthlyKwh = annualKwh * daysInMonth(yearMonth) / 365
        const m3 = monthlyKwh / CT_DELTA_T
        return props.hotWaterUnit === 'kWh'
            ? parseFloat(monthlyKwh.toFixed(1))
            : parseFloat(m3.toFixed(3))
    }
    return null
}

// Full, unwindowed month list — needed intact for year-over-year tooltip lookback
const allLabels = computed(() =>
    [...new Set(props.rows.map(r => r.month))].sort()
)

// ── Month-range selector ────────────────────────────────────────────
const PRESETS = [1, 3, 6, 12]
const DEFAULT_MONTHS = 6
const MAX_MONTHS = 36

const rangeMode = ref('preset')     // 'preset' | 'custom'
const monthsToShow = ref(DEFAULT_MONTHS)
const customStart = ref(null)       // 'YYYY-MM', bound to <input type="month">
const customEnd = ref(null)

const sliderMax = computed(() => Math.min(Math.max(allLabels.value.length, 1), MAX_MONTHS))

watch(sliderMax, (max) => {
    if (monthsToShow.value > max) monthsToShow.value = max
})

// What's actually plotted — windowed by preset month-count or custom range
const windowedLabels = computed(() => {
    const all = allLabels.value
    if (rangeMode.value === 'custom' && customStart.value && customEnd.value) {
        const [start, end] = customStart.value <= customEnd.value
            ? [customStart.value, customEnd.value]
            : [customEnd.value, customStart.value]
        return all.filter(m => m >= start && m <= end)
    }
    const n = Math.min(monthsToShow.value, all.length)
    return all.slice(Math.max(0, all.length - n))
})

const displayLabels = computed(() =>
    windowedLabels.value.map(m => {
        const [year, month] = m.split('-')
        return new Date(parseInt(year), parseInt(month) - 1)
            .toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
    })
)

const DIN_DATASET_LABEL = 'Durchschnittlich'
const DIN_BG    = 'rgba(110,110,110,0.15)'
const DIN_BORDER = 'rgba(90,90,90,0.55)'

const charts = computed(() => {
    const result = []

    // ── Heat & hot water: single bar + optional DIN reference ──────
    for (const type of ['heat', 'water_hot']) {
        const typeRows = props.rows.filter(r => r.meter_type === type)
        if (!typeRows.length) continue

        const meta = TYPE_META[type]
        const unit = type === 'water_hot' ? props.hotWaterUnit : meta.unit
        const valueMap = {}
        typeRows.forEach(r => {
            valueMap[r.month] = (valueMap[r.month] || 0) + parseFloat(r.consumption || 0)
        })

        const convert = (v) => (type === 'water_hot' && props.hotWaterUnit === 'kWh')
            ? parseFloat((v * CT_DELTA_T).toFixed(1))
            : v

        const rawData = windowedLabels.value.map(m => valueMap[m] ?? 0)
        const data = rawData.map(convert)

        // Full (unwindowed) per-month values, in display unit — used for YoY tooltip
        // lookback so it still works when the previous year's month is outside the window.
        const fullValueMap = {}
        allLabels.value.forEach(m => { fullValueMap[m] = convert(valueMap[m] ?? 0) })

        const datasets = [{
            label:           meta.label,
            data,
            backgroundColor: meta.bg,
            borderColor:     meta.color,
            borderWidth: 2,
            borderRadius: 4,
            fullValueMap,
        }]

        const refValues = windowedLabels.value.map(m => dinRef(type, m, props.floorAreaM2))
        if (refValues.some(v => v !== null)) {
            datasets.push({
                label:           DIN_DATASET_LABEL,
                data:            refValues.map(v => v ?? 0),
                backgroundColor: DIN_BG,
                borderColor:     DIN_BORDER,
                borderWidth: 1.5,
                borderRadius: 3,
            })
        }

        result.push({ key: type, type, label: meta.label, unit, color: meta.color, stacked: false, datasets, chartData: { labels: displayLabels.value, datasets } })
    }

    // ── Cold water: stacked when multiple meters ───────────────────
    const coldRows = props.rows.filter(r => r.meter_type === 'water_cold')
    if (coldRows.length) {
        const meta = TYPE_META['water_cold']
        const meterIds = [...new Set(coldRows.map(r => r.meter_id ?? null))].sort()
        const stacked = meterIds.length > 1

        const datasets = meterIds.map((mid, i) => {
            const meterRows = coldRows.filter(r => (r.meter_id ?? null) === mid)
            const name = meterRows[0]?.meter_name || (stacked ? `Zähler ${i + 1}` : meta.label)
            const shade = stacked ? (COLD_SHADES[i % COLD_SHADES.length]) : { bg: meta.bg, border: meta.color }
            const monthValue = (m) => parseFloat(meterRows.find(r => r.month === m)?.consumption ?? 0)
            const fullValueMap = {}
            allLabels.value.forEach(m => { fullValueMap[m] = monthValue(m) })
            return {
                label:           name,
                data:            windowedLabels.value.map(monthValue),
                backgroundColor: shade.bg,
                borderColor:     shade.border,
                borderWidth: 2,
                borderRadius: stacked && i === meterIds.length - 1 ? 4 : 0,
                stack:           stacked ? 'cold' : undefined,
                fullValueMap,
            }
        })

        result.push({
            key: 'water_cold', type: 'water_cold',
            label: meta.label, unit: meta.unit, color: meta.color,
            stacked, datasets,
            chartData: { labels: displayLabels.value, datasets },
        })
    }

    return result
})

function formatVal(val, unit) {
    return unit === 'kWh' ? val.toFixed(0) : val.toFixed(3)
}

function buildPlugins(chart) {
    return [{
        id: `barLabels-${chart.key}`,
        afterDatasetsDraw(chartInstance) {
            const { ctx } = chartInstance
            ctx.save()
            ctx.font = 'bold 10px sans-serif'
            ctx.fillStyle = 'rgba(80,80,80,0.85)'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'bottom'

            if (chart.stacked) {
                // Only label the topmost segment; show column total
                let topIdx = -1
                for (let di = chartInstance.data.datasets.length - 1; di >= 0; di--) {
                    if (chartInstance.data.datasets[di].label !== DIN_DATASET_LABEL) {
                        topIdx = di; break
                    }
                }
                if (topIdx < 0) { ctx.restore(); return }
                chartInstance.getDatasetMeta(topIdx).data.forEach((bar, i) => {
                    const total = chartInstance.data.datasets.reduce(
                        (sum, ds) => ds.label === DIN_DATASET_LABEL ? sum : sum + (Number(ds.data[i]) || 0), 0,
                    )
                    if (!total) return
                    ctx.fillText(formatVal(total, chart.unit), bar.x, bar.y - 3)
                })
            } else {
                chartInstance.data.datasets.forEach((dataset, di) => {
                    if (dataset.label === DIN_DATASET_LABEL) return
                    const meta = chartInstance.getDatasetMeta(di)
                    if (meta.hidden) return
                    meta.data.forEach((bar, i) => {
                        const val = Number(dataset.data[i])
                        if (!val) return
                        ctx.fillText(formatVal(val, chart.unit), bar.x, bar.y - 3)
                    })
                })
            }

            ctx.restore()
        },
    }]
}

function buildOptions(chart) {
    const hasMultipleDatasets = chart.chartData.datasets.length > 1
    return {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: {
                display: hasMultipleDatasets,
                position: 'bottom',
                labels: { boxWidth: 12, padding: 12, font: { size: 11 } },
            },
            tooltip: {
                callbacks: {
                    label: (ctx) => {
                        const val = ctx.parsed.y
                        const unit = chart.unit
                        const formatted = formatVal(val, unit)
                        if (ctx.dataset.label === DIN_DATASET_LABEL) {
                            return ` ${formatted} ${unit}  (Ø DIN 94680)`
                        }
                        // YoY comparison only for first (actual) dataset
                        if (ctx.datasetIndex === 0) {
                            const month = windowedLabels.value[ctx.dataIndex]
                            const [year, mon] = month.split('-')
                            const prevYM = `${parseInt(year) - 1}-${mon}`
                            const prevVal = ctx.dataset.fullValueMap ? ctx.dataset.fullValueMap[prevYM] : undefined
                            if (prevVal !== undefined && prevVal > 0) {
                                const pct = Math.round(((val - prevVal) / prevVal) * 100)
                                const arrow = pct <= 0 ? `↓ ${Math.abs(pct)}%` : `↑ ${pct}%`
                                return ` ${formatted} ${unit}  (${arrow} ggü. Vorjahr)`
                            }
                        }
                        return ` ${formatted} ${unit}`
                    },
                },
            },
        },
        layout: {
            padding: { top: 20 },
        },
        scales: {
            y: {
                beginAtZero: true,
                stacked: chart.stacked,
                grid: { color: 'rgba(127,127,127,0.15)' },
            },
            x: {
                stacked: chart.stacked,
                grid: { display: false },
            },
        },
    }
}
</script>

<style scoped>
.monthly-chart {
    display: flex;
    flex-direction: column;
    gap: 28px;
}

.monthly-chart__block {
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    padding: 20px 20px 12px;
}

.monthly-chart__title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 0.9em;
    margin-bottom: 12px;
    color: var(--color-text-maxcontrast);
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.monthly-chart__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    display: inline-block;
    flex-shrink: 0;
}

.monthly-chart__unit {
    font-weight: 400;
    opacity: 0.75;
}

.mc-unit-toggle {
    display: flex;
    gap: 3px;
    margin-left: 6px;
}

.mc-unit-btn {
    padding: 2px 8px;
    font-size: 0.82em;
    font-weight: 600;
    letter-spacing: 0;
    text-transform: none;
    border: 1px solid var(--color-border-dark);
    border-radius: var(--border-radius);
    background: var(--color-main-background);
    color: var(--color-text-maxcontrast);
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
}

.mc-unit-btn--active {
    background: var(--color-primary-element);
    color: var(--color-primary-element-text);
    border-color: var(--color-primary-element);
}

.mc-range-control {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 20px;
    padding: 12px 16px;
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
}

.mc-range-mode,
.mc-preset-buttons {
    display: flex;
    gap: 4px;
}

.mc-slider-row {
    display: flex;
    align-items: center;
    gap: 10px;
}

.mc-slider {
    flex: 1;
    accent-color: var(--color-primary-element);
}

.mc-slider-value {
    font-size: 0.85em;
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    white-space: nowrap;
    min-width: 70px;
    text-align: right;
}

.mc-custom-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85em;
    color: var(--color-text-maxcontrast);
}

.mc-month-input {
    padding: 4px 8px;
    border: 1px solid var(--color-border-dark);
    border-radius: var(--border-radius);
    background: var(--color-main-background);
    color: var(--color-main-text);
    font-size: 0.9em;
}
</style>
