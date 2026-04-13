<template>
    <div class="sm-dashboard">
        <div class="sm-dashboard__header">
            <h2>Verbrauchsübersicht</h2>

            <!-- Apartment selector for admin/owner -->
            <NcSelect
                v-if="authStore.canSeeAll && apartments.length > 1"
                v-model="selectedApartment"
                :options="apartmentOptions"
                label="name"
                :clearable="false"
                class="sm-dashboard__apartment-select"
            />
        </div>

        <div v-if="loading" class="sm-loading">
            <NcLoadingIcon :size="32" />
        </div>

        <div v-else-if="error" class="sm-error">{{ error }}</div>

        <template v-else-if="selectedApartment">
            <!-- Current readings cards -->
            <div class="sm-readings">
                <ReadingCard
                    v-for="reading in currentReadings"
                    :key="reading.meter_id"
                    :reading="reading"
                />
            </div>

            <!-- Consumption chart -->
            <div class="sm-chart-section">
                <div class="sm-chart-section__controls">
                    <h3>Verbrauch</h3>
                    <div class="sm-chart-section__tabs">
                        <button
                            v-for="period in periods"
                            :key="period.value"
                            class="sm-tab"
                            :class="{ 'sm-tab--active': activePeriod === period.value }"
                            @click="activePeriod = period.value"
                        >
                            {{ period.label }}
                        </button>
                    </div>
                </div>
                <ConsumptionChart
                    v-if="chartData"
                    :data="chartData"
                    :period="activePeriod"
                />
            </div>
        </template>
    </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { NcSelect, NcLoadingIcon } from '@nextcloud/vue'
import { useAuthStore } from '../stores/auth.js'
import { useApi } from '../composables/useApi.js'
import ReadingCard from '../components/ReadingCard.vue'
import ConsumptionChart from '../components/ConsumptionChart.vue'

const authStore = useAuthStore()
const api = useApi()

const apartments = ref([])
const selectedApartment = ref(null)
const currentReadings = ref([])
const chartData = ref(null)
const loading = ref(false)
const error = ref(null)
const activePeriod = ref('monthly')

const periods = [
    { label: 'Täglich', value: 'daily' },
    { label: 'Monatlich', value: 'monthly' },
]

const apartmentOptions = computed(() =>
    apartments.value.map((a) => ({ id: a.id, name: a.name }))
)

async function loadApartments() {
    loading.value = true
    error.value = null
    try {
        const data = await api.get('/api/apartments')
        apartments.value = data
        if (data.length > 0) {
            selectedApartment.value = { id: data[0].id, name: data[0].name }
        }
    } catch (e) {
        error.value = e.message
    } finally {
        loading.value = false
    }
}

async function loadReadings(apartmentId) {
    loading.value = true
    error.value = null
    try {
        const [readings, chart] = await Promise.all([
            api.get(`/api/readings/${apartmentId}/current`),
            api.get(`/api/consumption/${apartmentId}/chart`),
        ])
        currentReadings.value = readings
        chartData.value = chart
    } catch (e) {
        error.value = e.message
    } finally {
        loading.value = false
    }
}

watch(
    () => selectedApartment.value?.id,
    (id) => { if (id) loadReadings(id) },
    { immediate: false }
)

watch(selectedApartment, (apt) => {
    if (apt?.id) loadReadings(apt.id)
})

onMounted(loadApartments)
</script>

<style scoped>
.sm-dashboard {
    padding: 24px;
    max-width: 1200px;
}

.sm-dashboard__header {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 24px;
}

.sm-dashboard__header h2 {
    margin: 0;
    font-size: 1.4em;
    font-weight: 600;
}

.sm-dashboard__apartment-select {
    min-width: 200px;
}

.sm-readings {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 16px;
    margin-bottom: 32px;
}

.sm-chart-section__controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
}

.sm-chart-section__controls h3 {
    margin: 0;
}

.sm-chart-section__tabs {
    display: flex;
    gap: 4px;
    background: var(--color-background-dark);
    border-radius: var(--border-radius);
    padding: 2px;
}

.sm-tab {
    padding: 4px 14px;
    border: none;
    background: transparent;
    border-radius: var(--border-radius);
    cursor: pointer;
    color: var(--color-text-maxcontrast);
    font-size: 0.875em;
}

.sm-tab--active {
    background: var(--color-main-background);
    color: var(--color-main-text);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.sm-loading {
    display: flex;
    justify-content: center;
    padding: 48px;
}

.sm-error {
    color: var(--color-error);
    padding: 16px;
}
</style>
