<template>
    <div class="sm-chart">
        <Bar v-if="period === 'monthly'" :data="barData" :options="barOptions" />
        <Line v-else :data="lineData" :options="lineOptions" />
    </div>
</template>

<script setup>
import { computed } from 'vue'
import { Bar, Line } from 'vue-chartjs'
import {
    Chart as ChartJS,
    CategoryScale, LinearScale, BarElement, PointElement, LineElement,
    Title, Tooltip, Legend, Filler,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const props = defineProps({
    data: { type: Object, required: true },
    period: { type: String, default: 'monthly' },
})

// Shared chart.js options
const baseOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
        legend: { position: 'top' },
        tooltip: {
            callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)} ${ctx.dataset.unit ?? ''}`,
            },
        },
    },
    scales: {
        y: { beginAtZero: true },
    },
}

const barOptions = { ...baseOptions }
const lineOptions = { ...baseOptions }

// Colour palette per meter type
const colours = {
    heat:      { border: '#e05c2c', bg: 'rgba(224,92,44,0.2)' },
    coldwater: { border: '#2c82c9', bg: 'rgba(44,130,201,0.2)' },
    hotwater:  { border: '#e0952c', bg: 'rgba(224,149,44,0.2)' },
}

const labelMap = { heat: 'Wärme (kWh)', coldwater: 'Kaltwasser (m³)', hotwater: 'Warmwasser (m³)' }

function buildDatasets(key = 'monthly') {
    // Expected data shape from /api/consumption/:id/chart or /api/consumption/:id/monthly
    // { labels: [...], datasets: [{ type, values: [...] }] }
    const raw = props.data
    if (!raw?.labels || !raw?.datasets) return { labels: [], datasets: [] }

    return {
        labels: raw.labels,
        datasets: raw.datasets.map((ds) => {
            const c = colours[ds.type] ?? { border: '#888', bg: 'rgba(136,136,136,0.2)' }
            return {
                label: labelMap[ds.type] ?? ds.type,
                data: ds.values,
                unit: ds.unit,
                backgroundColor: c.bg,
                borderColor: c.border,
                borderWidth: 2,
                fill: true,
            }
        }),
    }
}

const barData  = computed(() => buildDatasets('monthly'))
const lineData = computed(() => buildDatasets('daily'))
</script>

<style scoped>
.sm-chart {
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    padding: 20px;
}
</style>
