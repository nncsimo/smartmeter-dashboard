<template>
    <div class="monthly-chart">
        <div v-for="chart in charts" :key="chart.key" class="monthly-chart__block">
            <div class="monthly-chart__title">
                <span class="monthly-chart__dot" :style="{ background: chart.color }" />
                {{ chart.label }} ({{ chart.unit }})
            </div>
            <Bar :data="chart.chartData" :options="buildOptions(chart)" />
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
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
})

const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c', bg: 'rgba(224,92,44,0.3)'   },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c', bg: 'rgba(224,149,44,0.3)'  },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9', bg: 'rgba(44,130,201,0.35)' },
}

// Two shades for stacked cold water bars
const COLD_SHADES = [
    { bg: 'rgba(44,130,201,0.55)', border: '#1a5f9e' },
    { bg: 'rgba(44,130,201,0.30)', border: '#2c82c9' },
    { bg: 'rgba(44,130,201,0.70)', border: '#0f4a7a' },
]

// DIN 94680 Gradtagszahlen (GT) per month, total = 1080
const DEGREE_DAYS = {
    '09': 30, '10': 80, '11': 120, '12': 160,
    '01': 170, '02': 150, '03': 130, '04': 80,
    '05': 40, '06': 40, '07': 40, '08': 40,
}
const GT_TOTAL = 1080

function dinRef(type, yearMonth, floorAreaM2) {
    if (!floorAreaM2) return null
    const mm = yearMonth.slice(5, 7)
    const gt = DEGREE_DAYS[mm] ?? 0
    if (type === 'heat') {
        // 80 kWh/m²·a × Fläche × Monatsanteil → kWh
        return parseFloat((80 * floorAreaM2 * gt / GT_TOTAL).toFixed(1))
    }
    if (type === 'water_hot') {
        // Annual ref in kWh/NE: 1110 (≤80 m²) or 1221 (≤100 m²)
        const annualKwh = floorAreaM2 <= 80 ? 1110 : 1221
        const monthlyKwh = annualKwh * gt / GT_TOTAL
        // Convert kWh → m³: VT = V * cT * (t-t0) → V = kWh / (1.163 * 50)
        return parseFloat((monthlyKwh / 58.15).toFixed(3))
    }
    return null
}

const labels = computed(() =>
    [...new Set(props.rows.map(r => r.month))].sort()
)

const displayLabels = computed(() =>
    labels.value.map(m => {
        const [year, month] = m.split('-')
        return new Date(parseInt(year), parseInt(month) - 1)
            .toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
    })
)

const DIN_DATASET_LABEL = 'Ø DIN 94680'
const DIN_BG    = 'rgba(110,110,110,0.15)'
const DIN_BORDER = 'rgba(90,90,90,0.55)'

const charts = computed(() => {
    const result = []

    // ── Heat & hot water: single bar + optional DIN reference ──────
    for (const type of ['heat', 'water_hot']) {
        const typeRows = props.rows.filter(r => r.meter_type === type)
        if (!typeRows.length) continue

        const meta = TYPE_META[type]
        const valueMap = {}
        typeRows.forEach(r => {
            valueMap[r.month] = (valueMap[r.month] || 0) + parseFloat(r.consumption || 0)
        })

        const datasets = [{
            label:           meta.label,
            data:            labels.value.map(m => valueMap[m] ?? 0),
            backgroundColor: meta.bg,
            borderColor:     meta.color,
            borderWidth: 2,
            borderRadius: 4,
        }]

        const refValues = labels.value.map(m => dinRef(type, m, props.floorAreaM2))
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

        result.push({ key: type, type, label: meta.label, unit: meta.unit, color: meta.color, stacked: false, datasets, chartData: { labels: displayLabels.value, datasets } })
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
            return {
                label:           name,
                data:            labels.value.map(m => parseFloat(meterRows.find(r => r.month === m)?.consumption ?? 0)),
                backgroundColor: shade.bg,
                borderColor:     shade.border,
                borderWidth: 2,
                borderRadius: stacked && i === meterIds.length - 1 ? 4 : 0,
                stack:           stacked ? 'cold' : undefined,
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
                        const formatted = unit === 'kWh' ? val.toFixed(0) : val.toFixed(3)
                        if (ctx.dataset.label === DIN_DATASET_LABEL) {
                            return ` ${formatted} ${unit}  (Ø DIN 94680)`
                        }
                        // YoY comparison only for first (actual) dataset
                        if (ctx.datasetIndex === 0) {
                            const month = labels.value[ctx.dataIndex]
                            const [year, mon] = month.split('-')
                            const prevYM = `${parseInt(year) - 1}-${mon}`
                            const prevIdx = labels.value.indexOf(prevYM)
                            const ds0 = ctx.chart.data.datasets[0].data
                            if (prevIdx >= 0 && ds0[prevIdx] > 0) {
                                const pct = Math.round(((val - ds0[prevIdx]) / ds0[prevIdx]) * 100)
                                const arrow = pct <= 0 ? `↓ ${Math.abs(pct)}%` : `↑ ${pct}%`
                                return ` ${formatted} ${unit}  (${arrow} ggü. Vorjahr)`
                            }
                        }
                        return ` ${formatted} ${unit}`
                    },
                },
            },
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
</style>
