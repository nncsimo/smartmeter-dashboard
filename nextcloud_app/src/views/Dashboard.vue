<template>
    <div class="sm-dashboard">
        <div v-if="loadingApartments" class="sm-loading">
            <NcLoadingIcon :size="32" />
        </div>

        <div v-else-if="apartmentsError" class="sm-error">{{ apartmentsError }}</div>

        <template v-else>
            <div class="sm-dashboard__header">
                <h2>Verbrauchsübersicht</h2>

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
                <!-- Current reading cards -->
                <h3 v-if="currentReadings.length" class="sm-section-heading">Zählerstände</h3>
                <div v-if="currentReadings.length" class="sm-readings">
                    <ReadingCard
                        v-for="reading in currentReadings"
                        :key="reading.meter_type"
                        :reading="reading"
                    />
                </div>
                <p v-else class="sm-empty">Keine aktuellen Messwerte vorhanden.</p>

                <!-- Monthly consumption chart -->
                <div v-if="monthlyRows.length" class="sm-chart-section">
                    <h3>Monatlicher Verbrauch</h3>
                    <MonthlyChart :rows="monthlyRows" :gaps="knownGaps" />
                </div>
                <p v-else class="sm-empty">Keine Verbrauchsdaten vorhanden.</p>
            </template>
        </template>
    </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { NcLoadingIcon } from '@nextcloud/vue'
import { useAuthStore } from '../stores/auth.js'
import { useApi } from '../composables/useApi.js'
import ReadingCard from '../components/ReadingCard.vue'
import MonthlyChart from '../components/MonthlyChart.vue'

const authStore = useAuthStore()
const api = useApi()

const apartments = ref([])
const selectedApartmentId = ref(null)

// Flat array built from the { heat, water_cold, water_hot } response object
const currentReadings = ref([])
// Raw rows from /monthly: [{ month, meter_type, consumption }, ...]
const monthlyRows = ref([])

// Known data gaps — Pi was offline, readings accumulated in the month it came back.
// prevMonth: month with partial measured data before the outage
// gapMonth:  month whose reading captured all accumulated consumption since gapStartDay
// gapStartDay: last day that had a real reading in prevMonth
const knownGaps = [
    { prevMonth: '2026-02', gapMonth: '2026-03', gapStartDay: 17 },
]

const loadingApartments = ref(false)
const loadingReadings = ref(false)
const apartmentsError = ref(null)
const readingsError = ref(null)

async function loadApartments() {
    loadingApartments.value = true
    apartmentsError.value = null
    try {
        const data = await api.get('/api/apartments')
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
    currentReadings.value = []
    monthlyRows.value = []
    try {
        const [current, monthly] = await Promise.all([
            api.get(`/api/readings/${apartmentId}/current`),
            api.get(`/api/consumption/${apartmentId}/monthly`),
        ])

        // current returns { heat: {...}, water_cold: {...}, water_hot: {...}, meters: [...] }
        // Convert to a flat array for ReadingCard
        currentReadings.value = ['heat', 'water_cold', 'water_hot']
            .filter(type => current[type] != null)
            .map(type => ({ ...current[type], meter_type: type }))

        // monthly returns [{ month, meter_type, consumption }, ...]
        monthlyRows.value = Array.isArray(monthly) ? monthly : []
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

.sm-dashboard__header h2 {
    margin: 0;
    font-size: 1.4em;
    font-weight: 600;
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
    margin: 0 0 12px 0;
    font-size: 1em;
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

.sm-readings {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 16px;
    margin-bottom: 32px;
}

.sm-chart-section {
    margin-top: 8px;
}

.sm-chart-section h3 {
    margin: 0 0 16px 0;
    font-size: 1.1em;
    font-weight: 600;
}

.sm-loading { display: flex; justify-content: center; padding: 48px; }
.sm-error   { color: var(--color-error); padding: 16px 0; }
.sm-empty   { color: var(--color-text-maxcontrast); padding: 8px 0; }
</style>
