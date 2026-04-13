<template>
    <div class="monthly-chart">
        <!-- Year-over-year comparison banner for the most recent month -->
        <div v-if="yoyBanner.length" class="monthly-chart__yoy">
            <h3 class="monthly-chart__yoy-title">
                Vergleich zum Vorjahr — {{ formatMonth(latestMonth) }}
            </h3>
            <div class="monthly-chart__yoy-cards">
                <div
                    v-for="c in yoyBanner"
                    :key="c.type"
                    class="monthly-chart__yoy-card"
                    :class="c.pct <= 0 ? 'monthly-chart__yoy-card--less' : 'monthly-chart__yoy-card--more'"
                >
                    <span class="monthly-chart__yoy-dot" :style="{ background: c.color }" />
                    <span class="monthly-chart__yoy-name">{{ c.label }}</span>
                    <span class="monthly-chart__yoy-pct">
                        {{ c.pct <= 0 ? '↓' : '↑' }} {{ Math.abs(c.pct) }}&thinsp;%
                    </span>
                    <span class="monthly-chart__yoy-sub">
                        als {{ formatMonth(c.prevYearMonth) }}
                    </span>
                </div>
            </div>
        </div>

        <!-- Per-type bar charts -->
        <div v-for="chart in charts" :key="chart.type" class="monthly-chart__block">
            <div class="monthly-chart__title">
                <span class="monthly-chart__dot" :style="{ background: chart.color }" />
                {{ chart.label }} ({{ chart.unit }})
            </div>
            <Bar :data="chart.chartData" :options="buildOptions(chart)" />
            <p v-if="chart.correctedMonths.size > 0" class="monthly-chart__note">
                * Wert wurde aufgrund einer Datenlücke (17.02.–31.03.2026) anteilig korrigiert
            </p>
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

    // Known data gaps to correct for.
    // Each entry describes a period where the collector was offline.
    // prevMonth:    month with partial data before the outage
    // gapMonth:     month whose reading captured all accumulated consumption
    // gapStartDay:  last day that had a real reading in prevMonth
    gaps: {
        type: Array,
        default: () => [],
        // [{ prevMonth: 'YYYY-MM', gapMonth: 'YYYY-MM', gapStartDay: Number }]
    },
})

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']

const TYPE_META = {
    heat:       { label: 'Wärme',      unit: 'kWh', color: '#e05c2c', bg: 'rgba(224,92,44,0.25)',  bgCorr: 'rgba(224,92,44,0.12)' },
    water_hot:  { label: 'Warmwasser', unit: 'm³',  color: '#e0952c', bg: 'rgba(224,149,44,0.25)', bgCorr: 'rgba(224,149,44,0.12)' },
    water_cold: { label: 'Kaltwasser', unit: 'm³',  color: '#2c82c9', bg: 'rgba(44,130,201,0.25)', bgCorr: 'rgba(44,130,201,0.12)' },
}

function getDaysInMonth(yearMonth) {
    const [year, month] = yearMonth.split('-').map(Number)
    return new Date(year, month, 0).getDate()
}

// Sorted unique month strings — includes API months plus any configured gap months
const labels = computed(() => {
    const fromData = props.rows.map(r => r.month)
    const fromGaps = props.gaps.map(g => g.gapMonth)
    return [...new Set([...fromData, ...fromGaps])].sort()
})

const displayLabels = computed(() =>
    labels.value.map(m => {
        const [year, month] = m.split('-')
        return new Date(parseInt(year), parseInt(month) - 1)
            .toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
    })
)

function formatMonth(ym) {
    if (!ym) return ''
    const [year, month] = ym.split('-')
    return new Date(parseInt(year), parseInt(month) - 1)
        .toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
}

/**
 * Apply gap corrections to a value map (month → consumption).
 *
 * Strategy: use prevMonth's measured daily rate as the basis for both months.
 *   prevMonth → scale up from gapStartDay to the full month length
 *   gapMonth  → estimate using the same daily rate
 *
 * Returns { corrected: { month → value }, correctedMonths: Set<string> }
 */
function applyGapCorrections(valueMap) {
    const corrected = { ...valueMap }
    const correctedMonths = new Set()

    for (const gap of props.gaps) {
        const { prevMonth, gapMonth, gapStartDay } = gap

        const prevValue = corrected[prevMonth] ?? 0
        if (prevValue === 0) continue

        const prevMonthDays = getDaysInMonth(prevMonth)
        const gapMonthDays  = getDaysInMonth(gapMonth)

        const dailyRate = prevValue / gapStartDay

        corrected[prevMonth] = parseFloat((dailyRate * prevMonthDays).toFixed(3))
        corrected[gapMonth]  = parseFloat((dailyRate * gapMonthDays).toFixed(3))

        correctedMonths.add(prevMonth)
        correctedMonths.add(gapMonth)
    }

    return { corrected, correctedMonths }
}

// Most recent month that actually has data
const latestMonth = computed(() => {
    const dataMonths = props.rows.map(r => r.month).sort()
    return dataMonths.length ? dataMonths[dataMonths.length - 1] : null
})

const charts = computed(() => {
    const presentTypes = new Set(props.rows.map(r => r.meter_type))
    const lm = latestMonth.value

    return TYPE_ORDER
        .filter(type => presentTypes.has(type))
        .map(type => {
            const meta = TYPE_META[type]

            const valueMap = {}
            props.rows.filter(r => r.meter_type === type).forEach(r => {
                valueMap[r.month] = parseFloat(r.consumption ?? 0)
            })

            const { corrected, correctedMonths } = applyGapCorrections(valueMap)

            const values    = labels.value.map(m => corrected[m] ?? 0)
            const bgColors  = labels.value.map(m => correctedMonths.has(m) ? meta.bgCorr : meta.bg)
            const bdrColors = labels.value.map(m =>
                correctedMonths.has(m) ? meta.color + '66' : meta.color
            )

            // Year-over-year for latest month
            let yoy = null
            if (lm) {
                const [year, month] = lm.split('-')
                const prevYearMonth = `${parseInt(year) - 1}-${month}`
                const curr = corrected[lm] ?? null
                const prev = corrected[prevYearMonth] ?? null
                if (curr !== null && prev !== null && prev > 0) {
                    yoy = {
                        pct: Math.round(((curr - prev) / prev) * 100),
                        prevYearMonth,
                    }
                }
            }

            return {
                type,
                label: meta.label,
                unit: meta.unit,
                color: meta.color,
                correctedMonths,
                yoy,
                chartData: {
                    labels: displayLabels.value,
                    datasets: [{
                        label: meta.label,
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

// YoY banner entries — only for types where we have prior-year data
const yoyBanner = computed(() =>
    charts.value
        .filter(c => c.yoy !== null)
        .map(c => ({
            type:          c.type,
            label:         c.label,
            color:         c.color,
            pct:           c.yoy.pct,
            prevYearMonth: c.yoy.prevYearMonth,
        }))
)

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
                        const mark = chart.correctedMonths.has(month) ? ' *' : ''

                        // Append YoY % in tooltip for that bar if we have prior-year data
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
                        return ` ${ctx.parsed.y.toFixed(2)} ${chart.unit}${mark}${yoyStr}`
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

/* ── YoY banner ────────────────────────────────────────────────── */
.monthly-chart__yoy {
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    padding: 16px 20px;
}

.monthly-chart__yoy-title {
    margin: 0 0 12px 0;
    font-size: 0.85em;
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

.monthly-chart__yoy-cards {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}

.monthly-chart__yoy-card {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 8px 14px;
    border-radius: var(--border-radius-large);
    font-size: 0.88em;
    flex-shrink: 0;
}

.monthly-chart__yoy-card--less {
    background: rgba(52, 168, 83, 0.12);
    border: 1px solid rgba(52, 168, 83, 0.35);
}

.monthly-chart__yoy-card--more {
    background: rgba(224, 60, 44, 0.1);
    border: 1px solid rgba(224, 60, 44, 0.3);
}

.monthly-chart__yoy-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
}

.monthly-chart__yoy-name {
    font-weight: 600;
    color: var(--color-main-text);
}

.monthly-chart__yoy-pct {
    font-weight: 700;
    font-size: 1.05em;
}

.monthly-chart__yoy-card--less .monthly-chart__yoy-pct { color: #34a853; }
.monthly-chart__yoy-card--more .monthly-chart__yoy-pct { color: #e03c2c; }

.monthly-chart__yoy-sub {
    color: var(--color-text-maxcontrast);
    font-size: 0.92em;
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

.monthly-chart__note {
    font-size: 0.75em;
    color: var(--color-text-maxcontrast);
    margin: 8px 0 0 0;
    font-style: italic;
}
</style>
