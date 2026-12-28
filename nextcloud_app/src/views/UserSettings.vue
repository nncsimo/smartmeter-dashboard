<template>
    <div class="sm-settings">
        <h2>Einstellungen</h2>

        <NcSettingsSection name="Konto" description="Ihr Smartmeter-Konto">
            <dl class="sm-settings__info">
                <dt>Nextcloud-Nutzer</dt>
                <dd>{{ authStore.user?.nextcloud_username ?? authStore.user?.username }}</dd>
                <dt>Rolle</dt>
                <dd><span class="sm-badge" :class="`sm-badge--${authStore.user?.role}`">{{ authStore.user?.role }}</span></dd>
            </dl>
        </NcSettingsSection>

        <NcSettingsSection
            name="Monatsberichte"
            description="Automatisch generierte Verbrauchsberichte per E-Mail"
        >
            <NcCheckboxRadioSwitch
                v-if="authStore.isTenant"
                :model-value="receiveReports"
                @update:model-value="toggleReports"
            >
                Monatliche Berichte empfangen
            </NcCheckboxRadioSwitch>
            <p v-else class="sm-settings__note">
                Monatliche Verbrauchsberichte per E-Mail erhalten nur Mieterinnen und Mieter.
            </p>
        </NcSettingsSection>
    </div>
</template>

<script setup>
// Name, E-Mail, Rolle und Wohnungen kommen aus Nextcloud; hier ist nur der Berichtsempfang einstellbar.
import { ref, onMounted } from 'vue'
import { NcSettingsSection, NcCheckboxRadioSwitch } from '@nextcloud/vue'
import { useAuthStore } from '../stores/auth.js'
import { useApi } from '../composables/useApi.js'

const authStore = useAuthStore()
const api = useApi()

const receiveReports = ref(false)

async function loadSettings() {
    try {
        const user = await api.get(`/api/users/${authStore.user.id}`)
        receiveReports.value = !!user.receive_consumption_reports
    } catch (e) {
        console.error('Failed to load user settings', e)
    }
}

async function toggleReports(val) {
    receiveReports.value = val
    try {
        await api.put(`/api/users/${authStore.user.id}`, {
            receive_consumption_reports: val ? 1 : 0,
        })
    } catch (e) {
        console.error('Failed to save settings', e)
        receiveReports.value = !val
    }
}

onMounted(loadSettings)
</script>

<style scoped>
.sm-settings__note {
    color: var(--color-text-maxcontrast);
}

.sm-settings {
    padding: 24px;
    max-width: 640px;
}

.sm-settings h2 {
    margin-bottom: 24px;
    font-size: 1.4em;
    font-weight: 600;
}

.sm-settings__info {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: 8px 16px;
}

.sm-settings__info dt {
    color: var(--color-text-maxcontrast);
    font-size: 0.9em;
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
</style>
