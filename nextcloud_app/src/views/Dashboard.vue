<template>
    <div class="sm-dashboard">
        <div v-if="loadingApartments" class="sm-loading">
            <NcLoadingIcon :size="32" />
        </div>

        <div v-else-if="apartmentsError" class="sm-error">{{ apartmentsError }}</div>

        <template v-else>
            <div class="sm-dashboard__header">
                <h2 class="sm-dashboard__title">Verbrauchsübersicht</h2>

                <div v-if="authStore.canSeeAll && apartments.length > 1" class="sm-apartment-select">
                    <label for="apartment-select">Wohnung</label>
                    <select id="apartment-select" v-model="selectedApartmentId" class="sm-select">
                        <option v-for="apt in apartments" :key="apt.id" :value="apt.id">
                            {{ apt.name }}
                        </option>
                    </select>
                </div>
            </div>

            <div v-if="loadingReadings" class="sm-loading">
                <NcLoadingIcon :size="32" />
            </div>

            <div v-else-if="readingsError" class="sm-error">{{ readingsError }}</div>

            <template v-else>
                <!-- Current readings — list view (hidden for tenants) -->
                <template v-if="authStore.canSeeAll">
                    <h3 v-if="currentMeters.length" class="sm-section-heading">Zählerstände</h3>
                    <div v-if="currentMeters.length" class="sm-list">
                        <div
                            v-for="meter in currentMeters"
                            :key="meter.meter_id ?? meter.meter_type"
                            class="sm-list__row"
                        >
                            <span class="sm-list__bar" :style="{ background: TYPE_COLOR[meter.meter_type] }" />
                            <component :is="TYPE_ICON[meter.meter_type]" :size="18" class="sm-list__icon"
                                       :style="{ color: TYPE_COLOR[meter.meter_type] }" />
                            <span class="sm-list__name">{{ meter.meter_name || TYPE_LABEL[meter.meter_type] }}</span>
                            <span class="sm-list__value">
                                {{ formatValue(meter) }}
                                <span class="sm-list__unit">{{ meter.unit }}</span>
                            </span>
                            <span class="sm-list__time">{{ formatTime(meter.timestamp) }}</span>
                        </div>
                    </div>
                    <p v-else class="sm-empty">Keine aktuellen Messwerte vorhanden.</p>
                </template>

                <!-- Monthly consumption -->
                <div v-if="monthlyRows.length" class="sm-chart-section">
                    <div class="sm-chart-section-header">
                        <h3>Monatlicher Verbrauch</h3>
                        <div class="sm-unit-toggle">
                            <span class="sm-unit-toggle__label">Warmwasser</span>
                            <button
                                v-for="unit in ['m³', 'kWh']"
                                :key="unit"
                                class="sm-unit-btn"
                                :class="{ 'sm-unit-btn--active': hotWaterUnit === unit }"
                                @click="hotWaterUnit = unit"
                            >{{ unit }}</button>
                        </div>
                    </div>
                    <MonthlySummary :rows="monthlyRows" :floor-area-m2="selectedApartment?.floor_area_m2 ?? null" :hot-water-unit="hotWaterUnit" />
                    <MonthlyChart :rows="monthlyRows" :floor-area-m2="selectedApartment?.floor_area_m2 ?? null" v-model:hot-water-unit="hotWaterUnit" />
                </div>
                <p v-else class="sm-empty">Keine Verbrauchsdaten vorhanden.</p>
            </template>
        </template>
    </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { NcLoadingIcon } from '@nextcloud/vue'
import FireIcon from 'vue-material-design-icons/Fire.vue'
import WaterIcon from 'vue-material-design-icons/Water.vue'
import WaterPumpIcon from 'vue-material-design-icons/WaterPump.vue'
import { useAuthStore } from '../stores/auth.js'
import { useApi } from '../composables/useApi.js'
import MonthlySummary from '../components/MonthlySummary.vue'
import MonthlyChart from '../components/MonthlyChart.vue'

const authStore = useAuthStore()
const api = useApi()

const hotWaterUnit = ref('m³')

const TYPE_ORDER = ['heat', 'water_hot', 'water_cold']
const TYPE_LABEL = { heat: 'Wärme', water_hot: 'Warmwasser', water_cold: 'Kaltwasser' }
const TYPE_COLOR = { heat: '#e05c2c', water_hot: '#e0952c', water_cold: '#2c82c9' }
const TYPE_ICON  = { heat: FireIcon, water_hot: WaterPumpIcon, water_cold: WaterIcon }

const apartments = ref([])
const selectedApartmentId = ref(null)
const selectedApartment = computed(() => apartments.value.find(a => a.id === selectedApartmentId.value) ?? null)
const currentMeters = ref([])
const monthlyRows = ref([])

const loadingApartments = ref(false)
const loadingReadings = ref(false)
const apartmentsError = ref(null)
const readingsError = ref(null)

function formatValue(meter) {
    const v = meter.value ?? 0
    return meter.unit === 'kWh' ? v.toFixed(1) : v.toFixed(3)
}

function formatTime(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleString('de-DE', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    })
}

async function loadApartments() {
    loadingApartments.value = true
    apartmentsError.value = null
    try {
        const data = await api.get('/api/my-apartments')
        apartments.value = data
        if (data.length > 0) selectedApartmentId.value = data[0].id
    } catch (e) {
        apartmentsError.value = e.message
    } finally {
        loadingApartments.value = false
    }
}

async function loadReadings(apartmentId) {
    loadingReadings.value = true
    readingsError.value = null
    currentMeters.value = []
    monthlyRows.value = []
    try {
        const [current, monthly] = await Promise.all([
            api.get(`/api/readings/${apartmentId}/current`),
            api.get(`/api/consumption/${apartmentId}/monthly-per-meter`),
        ])

        // Use individual meter list when available, fall back to aggregated types
        if (current.meters?.length) {
            currentMeters.value = [...current.meters]
                .filter(m => m.value !== null)
                .sort((a, b) =>
                    TYPE_ORDER.indexOf(a.meter_type) - TYPE_ORDER.indexOf(b.meter_type) ||
                    (a.meter_name || '').localeCompare(b.meter_name || '')
                )
        } else {
            currentMeters.value = TYPE_ORDER
                .filter(type => current[type] != null)
                .map(type => ({ ...current[type], meter_type: type }))
        }

        // Nov/Dec 2025 are incomplete (rollout gap) — exclude from charts and comparisons
        monthlyRows.value = (Array.isArray(monthly) ? monthly : [])
            .filter(r => r.month !== '2025-11' && r.month !== '2025-12')
    } catch (e) {
        readingsError.value = e.message
    } finally {
        loadingReadings.value = false
    }
}

watch(selectedApartmentId, (id) => { if (id !== null) loadReadings(id) })
onMounted(loadApartments)
</script>

<style scoped>
.sm-dashboard {
    padding: 24px;
    max-width: 1100px;
}

.sm-dashboard__header {
    display: flex;
    align-items: center;
    gap: 20px;
    margin-bottom: 24px;
    flex-wrap: wrap;
}

.sm-dashboard__title {
    margin: 0;
    font-size: 1.4em;
    font-weight: 600;
    padding-top: 16px;
}

.sm-apartment-select {
    display: flex;
    align-items: center;
    gap: 8px;
}

.sm-apartment-select label {
    font-size: 0.9em;
    color: var(--color-text-maxcontrast);
}

.sm-select {
    padding: 6px 10px;
    border: 1px solid var(--color-border-dark);
    border-radius: var(--border-radius);
    background: var(--color-main-background);
    color: var(--color-main-text);
    font-size: 0.9em;
    cursor: pointer;
    min-width: 160px;
}

.sm-select:focus {
    outline: 2px solid var(--color-primary-element);
    outline-offset: 1px;
}

.sm-section-heading {
    margin: 0 0 10px 0;
    font-size: 1em;
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

/* ── Current readings list ─────────────────────────────────── */
.sm-list {
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    overflow: hidden;
    margin-bottom: 32px;
}

.sm-list__row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-border);
}

.sm-list__row:last-child {
    border-bottom: none;
}

.sm-list__bar {
    width: 3px;
    height: 32px;
    border-radius: 2px;
    flex-shrink: 0;
}

.sm-list__icon {
    flex-shrink: 0;
    opacity: 0.8;
}

.sm-list__name {
    flex: 1;
    font-size: 0.9em;
    font-weight: 500;
    color: var(--color-main-text);
}

.sm-list__value {
    font-size: 1.05em;
    font-weight: 600;
    white-space: nowrap;
}

.sm-list__unit {
    font-size: 0.75em;
    font-weight: 400;
    color: var(--color-text-maxcontrast);
    margin-left: 2px;
}

.sm-list__time {
    font-size: 0.78em;
    color: var(--color-text-maxcontrast);
    white-space: nowrap;
    min-width: 120px;
    text-align: right;
}

/* ── Monthly section ───────────────────────────────────────── */
.sm-chart-section {
    margin-top: 8px;
}

.sm-chart-section-header {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 16px;
}

.sm-chart-section-header h3 {
    margin: 0;
    font-size: 1.1em;
    font-weight: 600;
}

.sm-unit-toggle {
    display: flex;
    align-items: center;
    gap: 4px;
}

.sm-unit-toggle__label {
    font-size: 0.8em;
    color: var(--color-text-maxcontrast);
    margin-right: 4px;
}

.sm-unit-btn {
    padding: 3px 10px;
    font-size: 0.82em;
    border: 1px solid var(--color-border-dark);
    border-radius: var(--border-radius);
    background: var(--color-main-background);
    color: var(--color-text-maxcontrast);
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
}

.sm-unit-btn--active {
    background: var(--color-primary-element);
    color: var(--color-primary-element-text);
    border-color: var(--color-primary-element);
}

.sm-loading { display: flex; justify-content: center; padding: 48px; }
.sm-error   { color: var(--color-error); padding: 16px 0; }
.sm-empty   { color: var(--color-text-maxcontrast); padding: 8px 0; }
</style>
