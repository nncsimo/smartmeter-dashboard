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
                        <th>E-Mail (Nextcloud)</th>
                        <th>E-Mail (Smartmeter)</th>
                        <th>Rolle</th>
                        <th>Wohnung</th>
                        <th>Monatsberichte</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="u in users" :key="u.id">
                        <td>{{ u.username }}</td>
                        <td>
                            <div v-if="editingUserId === u.id" class="sm-edit-row">
                                <input
                                    v-model="editingValue"
                                    type="text"
                                    class="sm-input sm-input--sm"
                                    placeholder="Nextcloud-Benutzername"
                                    :disabled="editSaving"
                                    @keyup.enter="saveMapping(u)"
                                    @keyup.esc="cancelEditMapping"
                                />
                                <button
                                    class="sm-icon-btn"
                                    title="Speichern"
                                    :disabled="editSaving"
                                    @click="saveMapping(u)"
                                >
                                    <CheckIcon :size="18" />
                                </button>
                                <button
                                    class="sm-icon-btn"
                                    title="Abbrechen"
                                    :disabled="editSaving"
                                    @click="cancelEditMapping"
                                >
                                    <CloseIcon :size="18" />
                                </button>
                            </div>
                            <div v-else class="sm-edit-row">
                                <span>{{ u.nextcloud_username ?? '—' }}</span>
                                <button class="sm-icon-btn" title="Zuordnung bearbeiten" @click="startEditMapping(u)">
                                    <PencilIcon :size="16" />
                                </button>
                            </div>
                            <div v-if="editingUserId === u.id && editError" class="sm-edit-error">{{ editError }}</div>
                        </td>
                        <td>{{ ncEmail(u.nextcloud_username) }}</td>
                        <td>{{ u.email ?? '—' }}</td>
                        <td><span class="sm-badge" :class="`sm-badge--${u.role}`">{{ u.role }}</span></td>
                        <td>{{ u.apartment_name ?? '—' }}</td>
                        <td>
                            <span class="sm-badge" :class="u.receive_consumption_reports ? 'sm-badge--yes' : 'sm-badge--no'">
                                {{ u.receive_consumption_reports ? 'Ja' : 'Nein' }}
                            </span>
                        </td>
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

        <!-- Readings tab -->
        <section v-if="activeTab === 'readings'" class="sm-readings">
            <div class="sm-readings__controls">
                <div class="sm-field">
                    <label>Wohnung</label>
                    <select v-model="rdApartmentId" class="sm-select" @change="onFilterChange">
                        <option value="">Alle Wohnungen</option>
                        <option v-for="apt in apartments" :key="apt.id" :value="apt.id">
                            {{ apt.name }}
                        </option>
                    </select>
                </div>
                <div class="sm-field">
                    <label>Zählertyp</label>
                    <select v-model="rdMeterType" class="sm-select" @change="onFilterChange">
                        <option value="">Alle Typen</option>
                        <option value="heat">Wärme</option>
                        <option value="water_hot">Warmwasser</option>
                        <option value="water_cold">Kaltwasser</option>
                    </select>
                </div>
            </div>

            <div v-if="rdError" class="sm-error">{{ rdError }}</div>

            <table class="sm-table sm-table--readings">
                <thead>
                    <tr>
                        <th class="sm-th--sort" @click="setSort('timestamp')">
                            Zeitpunkt <span class="sm-sort">{{ sortIndicator('timestamp') }}</span>
                        </th>
                        <th class="sm-th--sort" @click="setSort('apartment')">
                            Wohnung <span class="sm-sort">{{ sortIndicator('apartment') }}</span>
                        </th>
                        <th class="sm-th--sort" @click="setSort('meter_type')">
                            Typ <span class="sm-sort">{{ sortIndicator('meter_type') }}</span>
                        </th>
                        <th class="sm-th--sort sm-th--num" @click="setSort('value')">
                            Messwert <span class="sm-sort">{{ sortIndicator('value') }}</span>
                        </th>
                        <th class="sm-th--sort sm-th--num" @click="setSort('meter_reading')">
                            Zählerstand <span class="sm-sort">{{ sortIndicator('meter_reading') }}</span>
                        </th>
                        <th>Einheit</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-if="rdLoading">
                        <td colspan="6" class="sm-readings__status"><NcLoadingIcon :size="28" /></td>
                    </tr>
                    <tr v-else-if="!readings.length">
                        <td colspan="6" class="sm-readings__status sm-empty">Keine Messwerte vorhanden.</td>
                    </tr>
                    <tr v-for="r in readings" v-else :key="r.id">
                        <td>{{ formatTime(r.timestamp) }}</td>
                        <td>{{ r.apartment_name }}</td>
                        <td>{{ TYPE_LABEL[r.meter_type] ?? r.meter_type }}</td>
                        <td class="sm-td--num">{{ formatValue(r.value) }}</td>
                        <td class="sm-td--num">{{ formatValue(r.meter_reading) }}</td>
                        <td>{{ r.unit }}</td>
                    </tr>
                </tbody>
            </table>

            <div v-if="rdTotal" class="sm-pagination">
                <button class="sm-btn sm-btn--secondary" :disabled="rdPage === 0 || rdLoading" @click="prevPage">
                    Zurück
                </button>
                <span class="sm-pagination__info">{{ rangeText }}</span>
                <button
                    class="sm-btn sm-btn--secondary"
                    :disabled="(rdPage + 1) * rdPageSize >= rdTotal || rdLoading"
                    @click="nextPage"
                >
                    Weiter
                </button>
            </div>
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
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import PencilIcon from 'vue-material-design-icons/Pencil.vue'
import CheckIcon from 'vue-material-design-icons/Check.vue'
import CloseIcon from 'vue-material-design-icons/Close.vue'
import { useApi } from '../composables/useApi.js'

const api = useApi()

const activeTab = ref('users')
const tabs = [
    { id: 'users',    label: 'Benutzer' },
    { id: 'meters',   label: 'Zähler' },
    { id: 'readings', label: 'Messwerte' },
    { id: 'reports',  label: 'Berichte' },
]

const TYPE_LABEL = { heat: 'Wärme', water_hot: 'Warmwasser', water_cold: 'Kaltwasser' }

// ── Users & Meters ────────────────────────────────────────────
const users      = ref([])
const meters     = ref([])
const apartments = ref([])
const loading    = ref(false)
const error      = ref(null)

async function loadUsers() {
    loading.value = true; error.value = null
    try {
        users.value = await api.get('/api/users')
        loadNcUserEmails()
    }
    catch (e) { error.value = e.message }
    finally { loading.value = false }
}

// ── Nextcloud account emails (looked up via this NC instance) ──
const ncUsers = ref({}) // uid -> { displayName, email }

function ncEmail(uid) {
    if (!uid) return '—'
    return ncUsers.value[uid]?.email ?? '—'
}

async function loadNcUserEmails() {
    const uids = [...new Set(users.value.map(u => u.nextcloud_username).filter(Boolean))]
    if (!uids.length) return
    try {
        const res = await axios.get(generateUrl('/apps/smartmeter_dashboard/api/nc-users'), {
            params: { uids },
        })
        ncUsers.value = res.data
    } catch (e) {
        console.error('Failed to load Nextcloud user emails', e)
    }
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

// ── Nextcloud user mapping edit ──────────────────────────────
const editingUserId = ref(null)
const editingValue   = ref('')
const editSaving     = ref(false)
const editError      = ref(null)

function startEditMapping(u) {
    editingUserId.value = u.id
    editingValue.value = u.nextcloud_username ?? ''
    editError.value = null
}

function cancelEditMapping() {
    editingUserId.value = null
    editingValue.value = ''
    editError.value = null
}

async function saveMapping(u) {
    editSaving.value = true
    editError.value = null
    const value = editingValue.value.trim()
    try {
        await api.put(`/api/users/${u.id}`, { nextcloud_username: value || null })
        u.nextcloud_username = value || null
        editingUserId.value = null
        editingValue.value = ''
        loadNcUserEmails()
    } catch (e) {
        editError.value = e.message
    } finally {
        editSaving.value = false
    }
}

watch(activeTab, (tab) => {
    if (tab === 'users'   && users.value.length   === 0) loadUsers()
    if (tab === 'meters'  && meters.value.length  === 0) loadMeters()
    if (tab === 'reports' && apartments.value.length === 0) loadApartments()
    if (tab === 'readings') {
        if (apartments.value.length === 0) loadApartments()
        if (readings.value.length === 0) loadReadings()
    }
})

onMounted(loadUsers)

// ── Readings tab ──────────────────────────────────────────────
const readings      = ref([])
const rdTotal       = ref(0)
const rdLoading     = ref(false)
const rdError       = ref(null)
const rdApartmentId = ref('')
const rdMeterType   = ref('')
const rdSort        = ref('timestamp')
const rdOrder       = ref('desc')
const rdPage        = ref(0)
const rdPageSize    = 50

const rangeText = computed(() => {
    if (!rdTotal.value) return '0 Einträge'
    const from = rdPage.value * rdPageSize + 1
    const to = Math.min((rdPage.value + 1) * rdPageSize, rdTotal.value)
    return `${from}–${to} von ${rdTotal.value}`
})

async function loadReadings() {
    rdLoading.value = true
    rdError.value = null
    try {
        const params = new URLSearchParams({
            sort: rdSort.value,
            order: rdOrder.value,
            limit: String(rdPageSize),
            offset: String(rdPage.value * rdPageSize),
        })
        if (rdApartmentId.value) params.set('apartment_id', rdApartmentId.value)
        if (rdMeterType.value) params.set('meter_type', rdMeterType.value)
        const res = await api.get(`/api/admin/readings?${params.toString()}`)
        readings.value = res.readings
        rdTotal.value = res.total
    } catch (e) {
        rdError.value = e.message
        readings.value = []
        rdTotal.value = 0
    } finally {
        rdLoading.value = false
    }
}

function onFilterChange() {
    rdPage.value = 0
    loadReadings()
}

function setSort(key) {
    if (rdSort.value === key) {
        rdOrder.value = rdOrder.value === 'asc' ? 'desc' : 'asc'
    } else {
        rdSort.value = key
        rdOrder.value = key === 'timestamp' ? 'desc' : 'asc'
    }
    rdPage.value = 0
    loadReadings()
}

function sortIndicator(key) {
    if (rdSort.value !== key) return ''
    return rdOrder.value === 'asc' ? '▲' : '▼'
}

function prevPage() {
    if (rdPage.value > 0) { rdPage.value--; loadReadings() }
}

function nextPage() {
    if ((rdPage.value + 1) * rdPageSize < rdTotal.value) { rdPage.value++; loadReadings() }
}

function formatTime(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleString('de-DE', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    })
}

function formatValue(value) {
    const v = Number(value ?? 0)
    return Number.isInteger(v) ? String(v) : v.toFixed(3)
}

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
.sm-badge--yes    { background: #d8fde8; color: #0b6b2e; }
.sm-badge--no     { background: var(--color-background-dark); color: var(--color-text-maxcontrast); }

.sm-edit-row {
    display: flex;
    align-items: center;
    gap: 6px;
}

.sm-input--sm {
    min-width: 0;
    width: 160px;
    padding: 4px 8px;
}

.sm-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: var(--border-radius);
    background: transparent;
    color: var(--color-text-maxcontrast);
    cursor: pointer;
}

.sm-icon-btn:hover:not(:disabled) {
    background: var(--color-background-dark);
    color: var(--color-main-text);
}

.sm-icon-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.sm-edit-error {
    color: var(--color-error);
    font-size: 0.8em;
    margin-top: 4px;
}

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

/* ── Readings ──────────────────────────────────────────────── */
.sm-readings__controls {
    display: flex;
    align-items: flex-end;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 20px;
}

.sm-table--readings {
    table-layout: auto;
}

.sm-th--sort {
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
}

.sm-th--sort:hover {
    color: var(--color-main-text);
}

.sm-sort {
    font-size: 0.8em;
    color: var(--color-primary-element);
}

.sm-th--num,
.sm-td--num {
    text-align: right;
    font-variant-numeric: tabular-nums;
}

.sm-readings__status {
    text-align: center;
    padding: 32px;
}

.sm-empty {
    color: var(--color-text-maxcontrast);
}

.sm-pagination {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-top: 16px;
}

.sm-pagination__info {
    font-size: 0.85em;
    color: var(--color-text-maxcontrast);
}
</style>
