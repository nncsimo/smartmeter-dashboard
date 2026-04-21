<template>
    <div class="monthly-chart">
        <!-- Per-type bar charts -->
        <div v-for="chart in charts" :key="chart.type" class="monthly-chart__block">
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
    // Raw rows from /api/consumption/:id/monthly
    // Shape: [{ month: "2026-01", meter_type: "heat", consumption: 123.45 }, ...]
    rows: { type: Array, required: true },
})

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']

const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c', bg: 'rgba(224,92,44,0.25)'  },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c', bg: 'rgba(224,149,44,0.25)' },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9', bg: 'rgba(44,130,201,0.25)' },
}

// Sorted unique month strings from API data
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


// Build one chart entry per unique (meter_type, meter_id) combination,
// sorted by TYPE_ORDER then by meter_name.
const charts = computed(() => {
    // Collect unique series keys in stable order
    const seen = new Map() // key → { type, meter_id, label }
    for (const type of TYPE_ORDER) {
        const typeRows = props.rows.filter(r => r.meter_type === type)
        if (typeRows.length === 0) continue

        // Unique meter_ids for this type
        const meterIds = [...new Set(typeRows.map(r => r.meter_id ?? null))]
        meterIds.sort()

        for (const meterId of meterIds) {
            const key = meterId !== null ? `${type}_${meterId}` : type
            if (!seen.has(key)) {
                const sample = typeRows.find(r => (r.meter_id ?? null) === meterId)
                const meta = TYPE_META[type]
                // Use meter_name only when there are multiple cold water meters
                const useIndividualLabel = type === 'water_cold' && meterIds.length > 1
                seen.set(key, {
                    type,
                    meter_id: meterId,
                    label: useIndividualLabel && sample?.meter_name ? sample.meter_name : meta.label,
                })
            }
        }
    }

    return [...seen.values()].map(({ type, meter_id, label }) => {
        const meta = TYPE_META[type]

        const valueMap = {}
        props.rows
            .filter(r => r.meter_type === type && (r.meter_id ?? null) === meter_id)
            .forEach(r => { valueMap[r.month] = parseFloat(r.consumption ?? 0) })

        const values    = labels.value.map(m => valueMap[m] ?? 0)
        const bgColors  = labels.value.map(() => meta.bg)
        const bdrColors = labels.value.map(() => meta.color)

        return {
            type,
            label,
            unit: meta.unit,
            color: meta.color,
            chartData: {
                labels: displayLabels.value,
                datasets: [{
                    label,
                    data: values,
                    backgroundColor: bgColors,
                    borderColor: bdrColors,
                    borderWidth: 2,
                    borderRadius: 4,
                }],
            },
        }
    })
})


function buildOptions(chart) {
    return {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: (ctx) => {
                        const month = labels.value[ctx.dataIndex]
                        const [year, mon] = month.split('-')
                        const prevYM = `${parseInt(year) - 1}-${mon}`
                        const ds = ctx.chart.data.datasets[0].data
                        const prevIdx = labels.value.indexOf(prevYM)
                        let yoyStr = ''
                        if (prevIdx >= 0 && ds[prevIdx] > 0) {
                            const pct = Math.round(((ctx.parsed.y - ds[prevIdx]) / ds[prevIdx]) * 100)
                            yoyStr = pct <= 0
                                ? ` (↓ ${Math.abs(pct)}% ggü. Vorjahr)`
                                : ` (↑ ${pct}% ggü. Vorjahr)`
                        }
                        return ` ${ctx.parsed.y.toFixed(2)} ${chart.unit}${yoyStr}`
                    },
                },
            },
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: { color: 'rgba(127,127,127,0.15)' },
            },
            x: { grid: { display: false } },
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

/* ── Per-type chart blocks ─────────────────────────────────────── */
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
