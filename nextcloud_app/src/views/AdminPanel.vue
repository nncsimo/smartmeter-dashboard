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

        <!-- Reports tab -->
        <section v-if="activeTab === 'reports'" class="sm-reports">

            <!-- Selectors -->
            <div class="sm-reports__controls">
                <div class="sm-field">
                    <label>Wohnung</label>
                    <select v-model="reportApartmentId" class="sm-select">
                        <option v-for="apt in apartments" :key="apt.id" :value="apt.id">
                            {{ apt.name }}
                        </option>
                    </select>
                </div>
                <div class="sm-field">
                    <label>Monat</label>
                    <select v-model="reportMonth" class="sm-select">
                        <option v-for="m in availableMonths" :key="m.value" :value="m.value">
                            {{ m.label }}
                        </option>
                    </select>
                </div>
                <button class="sm-btn sm-btn--primary" :disabled="previewLoading" @click="loadPreview">
                    <span v-if="previewLoading">Lädt…</span>
                    <span v-else>Vorschau laden</span>
                </button>
            </div>

            <div v-if="previewError" class="sm-error">{{ previewError }}</div>

            <!-- Preview -->
            <div v-if="preview" class="sm-preview">
                <h3>Verbrauch {{ preview.report.currentMonth.monthName }} — {{ preview.apartment.name }}</h3>

                <div class="sm-preview__grid">
                    <div class="sm-preview__card">
                        <div class="sm-preview__card-label">Wärme</div>
                        <div class="sm-preview__card-value">{{ preview.report.currentMonth.heat.toFixed(1) }} <span>kWh</span></div>
                        <div v-if="preview.report.previousMonth" class="sm-preview__card-comp">
                            {{ heatDiff(preview.report.currentMonth.heat, preview.report.previousMonth.heat) }} ggü. Vormonat
                        </div>
                        <div v-if="preview.report.previousYear" class="sm-preview__card-comp">
                            {{ heatDiff(preview.report.currentMonth.heat, preview.report.previousYear.heat) }} ggü. Vorjahr
                        </div>
                    </div>
                    <div class="sm-preview__card">
                        <div class="sm-preview__card-label">Kaltwasser</div>
                        <div class="sm-preview__card-value">{{ preview.report.currentMonth.waterCold.toFixed(3) }} <span>m³</span></div>
                    </div>
                    <div class="sm-preview__card">
                        <div class="sm-preview__card-label">Warmwasser</div>
                        <div class="sm-preview__card-value">{{ preview.report.currentMonth.waterHot.toFixed(3) }} <span>m³</span></div>
                    </div>
                </div>

                <!-- Send to users -->
                <div class="sm-reports__action-group">
                    <div class="sm-reports__action-label">An Nutzer senden</div>
                    <p class="sm-reports__action-desc">
                        Sendet an alle Nutzer dieser Wohnung, bei denen „Monatsberichte empfangen" aktiviert ist.
                    </p>
                    <button
                        class="sm-btn sm-btn--primary"
                        :disabled="sendLoading"
                        @click="sendToUsers"
                    >
                        <span v-if="sendLoading">Wird gesendet…</span>
                        <span v-else>An Nutzer senden</span>
                    </button>
                    <div v-if="sendResult" class="sm-result" :class="sendResult.ok ? 'sm-result--ok' : 'sm-result--err'">
                        {{ sendResult.message }}
                    </div>
                </div>

                <!-- Test email -->
                <div class="sm-reports__action-group">
                    <div class="sm-reports__action-label">Test-E-Mail</div>
                    <p class="sm-reports__action-desc">
                        Sendet den Bericht einmalig an eine beliebige Adresse — unabhängig von den Nutzereinstellungen.
                    </p>
                    <div class="sm-reports__test-row">
                        <input
                            v-model="testEmail"
                            type="email"
                            placeholder="empfaenger@beispiel.de"
                            class="sm-input"
                        />
                        <button
                            class="sm-btn sm-btn--secondary"
                            :disabled="testLoading || !testEmail"
                            @click="sendTestEmail"
                        >
                            <span v-if="testLoading">Wird gesendet…</span>
                            <span v-else>Test senden</span>
                        </button>
                    </div>
                    <div v-if="testResult" class="sm-result" :class="testResult.ok ? 'sm-result--ok' : 'sm-result--err'">
                        {{ testResult.message }}
                    </div>
                </div>
            </div>

        </section>
    </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { NcLoadingIcon } from '@nextcloud/vue'
import { useApi } from '../composables/useApi.js'

const api = useApi()

const activeTab = ref('users')
const tabs = [
    { id: 'users',   label: 'Benutzer' },
    { id: 'meters',  label: 'Zähler' },
    { id: 'reports', label: 'Berichte' },
]

// ── Users & Meters ────────────────────────────────────────────
const users      = ref([])
const meters     = ref([])
const apartments = ref([])
const loading    = ref(false)
const error      = ref(null)

async function loadUsers() {
    loading.value = true; error.value = null
    try { users.value = await api.get('/api/users') }
    catch (e) { error.value = e.message }
    finally { loading.value = false }
}

async function loadMeters() {
    loading.value = true; error.value = null
    try { meters.value = await api.get('/api/meters') }
    catch (e) { error.value = e.message }
    finally { loading.value = false }
}

async function loadApartments() {
    try { apartments.value = await api.get('/api/apartments') }
    catch (e) { /* silent */ }
}

watch(activeTab, (tab) => {
    if (tab === 'users'   && users.value.length   === 0) loadUsers()
    if (tab === 'meters'  && meters.value.length  === 0) loadMeters()
    if (tab === 'reports' && apartments.value.length === 0) loadApartments()
})

onMounted(loadUsers)

// ── Reports tab ───────────────────────────────────────────────
const reportApartmentId = ref(null)
const reportMonth       = ref('')
const preview           = ref(null)
const previewLoading    = ref(false)
const previewError      = ref(null)
const sendLoading       = ref(false)
const sendResult        = ref(null)
const testLoading       = ref(false)
const testResult        = ref(null)
const testEmail         = ref('')

watch(apartments, (apts) => {
    if (apts.length && !reportApartmentId.value)
        reportApartmentId.value = apts[0].id
})

const availableMonths = computed(() => {
    const months = []
    const now = new Date()
    for (let i = 1; i <= 13; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const label = d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
        months.push({ value, label })
    }
    return months
})

watch(availableMonths, (months) => {
    if (months.length && !reportMonth.value)
        reportMonth.value = months[0].value
}, { immediate: true })

async function loadPreview() {
    if (!reportApartmentId.value || !reportMonth.value) return
    const [year, month] = reportMonth.value.split('-')
    previewLoading.value = true
    previewError.value = null
    preview.value = null
    sendResult.value = null
    testResult.value = null
    try {
        preview.value = await api.get(`/api/reports/preview/${reportApartmentId.value}/${year}/${month}`)
    } catch (e) {
        previewError.value = e.message
    } finally {
        previewLoading.value = false
    }
}

async function sendToUsers() {
    const [year, month] = reportMonth.value.split('-')
    sendLoading.value = true
    sendResult.value = null
    try {
        const res = await api.post(`/api/reports/send/${reportApartmentId.value}/${year}/${month}`)
        sendResult.value = { ok: true, message: `Gesendet an ${res.sent_to} Nutzer.` }
    } catch (e) {
        sendResult.value = { ok: false, message: e.message }
    } finally {
        sendLoading.value = false
    }
}

async function sendTestEmail() {
    testLoading.value = true
    testResult.value = null
    try {
        await api.post('/api/reports/test-email', { email: testEmail.value })
        testResult.value = { ok: true, message: `Test-E-Mail gesendet an ${testEmail.value}.` }
    } catch (e) {
        testResult.value = { ok: false, message: e.message }
    } finally {
        testLoading.value = false
    }
}

function heatDiff(current, ref) {
    if (!ref) return ''
    const pct = ((current - ref) / ref * 100).toFixed(1)
    const sign = pct > 0 ? '+' : ''
    return `${sign}${pct}%`
}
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
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

/* ── Table ─────────────────────────────────────────────────── */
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

/* ── Reports ───────────────────────────────────────────────── */
.sm-reports__controls {
    display: flex;
    align-items: flex-end;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 24px;
}

.sm-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.sm-field label {
    font-size: 0.82em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-maxcontrast);
}

.sm-select,
.sm-input {
    padding: 7px 10px;
    border: 1px solid var(--color-border-dark);
    border-radius: var(--border-radius);
    background: var(--color-main-background);
    color: var(--color-main-text);
    font-size: 0.9em;
    min-width: 180px;
}

.sm-input { min-width: 240px; }

.sm-btn {
    padding: 7px 18px;
    border-radius: var(--border-radius);
    font-size: 0.9em;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: opacity 0.15s;
    white-space: nowrap;
}

.sm-btn:disabled { opacity: 0.55; cursor: not-allowed; }

.sm-btn--primary {
    background: var(--color-primary-element);
    color: var(--color-primary-element-text);
}

.sm-btn--secondary {
    background: var(--color-background-dark);
    color: var(--color-main-text);
    border: 1px solid var(--color-border-dark);
}

/* Preview cards */
.sm-preview h3 {
    font-size: 1.05em;
    font-weight: 600;
    margin-bottom: 16px;
}

.sm-preview__grid {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 28px;
}

.sm-preview__card {
    flex: 1 1 160px;
    background: var(--color-main-background);
    border: 1px solid var(--color-border);
    border-radius: var(--border-radius-large);
    padding: 14px 16px;
}

.sm-preview__card-label {
    font-size: 0.78em;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-maxcontrast);
    margin-bottom: 4px;
}

.sm-preview__card-value {
    font-size: 1.5em;
    font-weight: 700;
}

.sm-preview__card-value span {
    font-size: 0.5em;
    font-weight: 400;
    color: var(--color-text-maxcontrast);
}

.sm-preview__card-comp {
    font-size: 0.8em;
    color: var(--color-text-maxcontrast);
    margin-top: 4px;
}

/* Action groups */
.sm-reports__action-group {
    border-top: 1px solid var(--color-border);
    padding-top: 20px;
    margin-top: 20px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 560px;
}

.sm-reports__action-label {
    font-weight: 600;
    font-size: 0.95em;
}

.sm-reports__action-desc {
    font-size: 0.85em;
    color: var(--color-text-maxcontrast);
    margin: 0;
}

.sm-reports__test-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}

.sm-result {
    font-size: 0.85em;
    padding: 6px 10px;
    border-radius: var(--border-radius);
    font-weight: 500;
}

.sm-result--ok  { background: #d8fde8; color: #0b6b2e; }
.sm-result--err { background: #fde8d8; color: #c0390b; }

.sm-loading { display: flex; justify-content: center; padding: 48px; }
.sm-error   { color: var(--color-error); padding: 16px; }
</style>
