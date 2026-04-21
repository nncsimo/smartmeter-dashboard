<template>
    <div class="sm-admin">
        <h2>Verwaltung</h2>

        <div class="sm-admin__tabs">
            <button
                v-for="tab in tabs"
                :key="tab.id"
                class="sm-tab"
                :class="{ 'sm-tab--active': activeTab === tab.id }"
                @click="activeTab = tab.id"
            >
                {{ tab.label }}
            </button>
        </div>

        <!-- Users tab -->
        <section v-if="activeTab === 'users'">
            <div v-if="loading" class="sm-loading"><NcLoadingIcon :size="32" /></div>
            <div v-else-if="error" class="sm-error">{{ error }}</div>
            <table v-else class="sm-table">
                <thead>
                    <tr>
                        <th>Benutzername</th>
                        <th>Nextcloud-Nutzer</th>
                        <th>Rolle</th>
                        <th>Wohnung</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="u in users" :key="u.id">
                        <td>{{ u.username }}</td>
                        <td>{{ u.nextcloud_username ?? '—' }}</td>
                        <td><span class="sm-badge" :class="`sm-badge--${u.role}`">{{ u.role }}</span></td>
                        <td>{{ u.apartment_name ?? '—' }}</td>
                    </tr>
                </tbody>
            </table>
        </section>

        <!-- Meters tab -->
        <section v-if="activeTab === 'meters'">
            <div v-if="loading" class="sm-loading"><NcLoadingIcon :size="32" /></div>
            <div v-else-if="error" class="sm-error">{{ error }}</div>
            <table v-else class="sm-table">
                <thead>
                    <tr>
                        <th>Seriennummer</th>
                        <th>Typ</th>
                        <th>Wohnung</th>
                        <th>Aktiv</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="m in meters" :key="m.id">
                        <td>{{ m.serial_number }}</td>
                        <td>{{ m.meter_type }}</td>
                        <td>{{ m.apartment_name ?? '—' }}</td>
                        <td>{{ m.active ? 'Ja' : 'Nein' }}</td>
                    </tr>
                </tbody>
            </table>
        </section>
    </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { NcLoadingIcon } from '@nextcloud/vue'
import { useApi } from '../composables/useApi.js'

const api = useApi()

const activeTab = ref('users')
const tabs = [
    { id: 'users',  label: 'Benutzer' },
    { id: 'meters', label: 'Zähler' },
]

const users = ref([])
const meters = ref([])
const loading = ref(false)
const error = ref(null)

async function loadUsers() {
    loading.value = true
    error.value = null
    try {
        users.value = await api.get('/api/users')
    } catch (e) {
        error.value = e.message
    } finally {
        loading.value = false
    }
}

async function loadMeters() {
    loading.value = true
    error.value = null
    try {
        meters.value = await api.get('/api/meters')
    } catch (e) {
        error.value = e.message
    } finally {
        loading.value = false
    }
}

watch(activeTab, (tab) => {
    if (tab === 'users' && users.value.length === 0) loadUsers()
    if (tab === 'meters' && meters.value.length === 0) loadMeters()
})

onMounted(loadUsers)
</script>

<style scoped>
.sm-admin {
    padding: 24px;
    max-width: 960px;
}

.sm-admin h2 {
    margin-bottom: 20px;
    font-size: 1.4em;
    font-weight: 600;
}

.sm-admin__tabs {
    display: flex;
    gap: 4px;
    background: var(--color-background-dark);
    border-radius: var(--border-radius);
    padding: 2px;
    width: fit-content;
    margin-bottom: 24px;
}

.sm-tab {
    padding: 6px 18px;
    border: none;
    background: transparent;
    border-radius: var(--border-radius);
    cursor: pointer;
    color: var(--color-text-maxcontrast);
}

.sm-tab--active {
    background: var(--color-main-background);
    color: var(--color-main-text);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.sm-table {
    width: 100%;
    border-collapse: collapse;
}

.sm-table th,
.sm-table td {
    text-align: left;
    padding: 10px 12px;
    border-bottom: 1px solid var(--color-border);
}

.sm-table th {
    font-weight: 600;
    color: var(--color-text-maxcontrast);
    font-size: 0.85em;
    text-transform: uppercase;
}

.sm-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 99px;
    font-size: 0.8em;
    font-weight: 500;
}

.sm-badge--admin  { background: #fde8d8; color: #c0390b; }
.sm-badge--owner  { background: #d8eafd; color: #0b5ec0; }
.sm-badge--tenant { background: #d8fde8; color: #0bc040; }

.sm-loading { display: flex; justify-content: center; padding: 48px; }
.sm-error   { color: var(--color-error); padding: 16px; }
</style>
