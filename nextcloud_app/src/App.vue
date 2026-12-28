<template>
    <NcContent app-name="Smartmeter">
        <NcAppNavigation>
            <template #list>
                <NcAppNavigationItem
                    name="Dashboard"
                    :to="{ name: 'dashboard' }"
                    :active="$route.name === 'dashboard'"
                >
                    <template #icon>
                        <HomeIcon :size="20" />
                    </template>
                </NcAppNavigationItem>

                <NcAppNavigationItem
                    v-if="authStore.isAdmin"
                    name="Verwaltung"
                    :to="{ name: 'admin' }"
                    :active="$route.name === 'admin'"
                >
                    <template #icon>
                        <CogIcon :size="20" />
                    </template>
                </NcAppNavigationItem>

                <NcAppNavigationItem
                    name="Einstellungen"
                    :to="{ name: 'settings' }"
                    :active="$route.name === 'settings'"
                >
                    <template #icon>
                        <AccountIcon :size="20" />
                    </template>
                </NcAppNavigationItem>

                <NcAppNavigationItem
                    name="Energiespartipps"
                    :to="{ name: 'tips' }"
                    :active="$route.name === 'tips'"
                >
                    <template #icon>
                        <LightbulbOutlineIcon :size="20" />
                    </template>
                </NcAppNavigationItem>
            </template>

            <template #footer>
                <NcAppNavigationItem
                    name="Impressum & Datenschutz"
                    :to="{ name: 'legal' }"
                    :active="$route.name === 'legal'"
                >
                    <template #icon>
                        <ScaleBalanceIcon :size="20" />
                    </template>
                </NcAppNavigationItem>
            </template>
        </NcAppNavigation>

        <NcAppContent>
            <div v-if="authStore.loading" class="sm-loading">
                <NcLoadingIcon :size="48" />
                <p>Verbinde mit Smartmeter...</p>
            </div>

            <div v-else-if="authStore.error && authStore.errorStatus === 403" class="sm-error">
                <h2>Kein Zugang</h2>
                <p>{{ authStore.error }}</p>
                <p class="sm-error__hint">
                    Der Zugang ergibt sich aus Ihren Nextcloud-Gruppen. Bei Fragen wenden Sie sich bitte an die Verwaltung.
                </p>
            </div>

            <div v-else-if="authStore.error" class="sm-error">
                <h2>Verbindungsfehler</h2>
                <p>{{ authStore.error }}</p>
                <p class="sm-error__hint">
                    Bitte laden Sie die Seite neu. Besteht das Problem weiter, wenden Sie sich an die Verwaltung.
                </p>
            </div>

            <RouterView v-else />
        </NcAppContent>
    </NcContent>
</template>

<script setup>
import { NcContent, NcAppNavigation, NcAppNavigationItem, NcAppContent, NcLoadingIcon } from '@nextcloud/vue'
import HomeIcon from 'vue-material-design-icons/Home.vue'
import CogIcon from 'vue-material-design-icons/Cog.vue'
import AccountIcon from 'vue-material-design-icons/Account.vue'
import LightbulbOutlineIcon from 'vue-material-design-icons/LightbulbOutline.vue'
import ScaleBalanceIcon from 'vue-material-design-icons/ScaleBalance.vue'
import { useAuthStore } from './stores/auth.js'

const authStore = useAuthStore()
</script>

<style scoped>
.sm-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    gap: 16px;
    color: var(--color-text-maxcontrast);
}

.sm-error {
    max-width: 480px;
    margin: 64px auto;
    text-align: center;
    color: var(--color-error);
}

.sm-error__hint {
    color: var(--color-text-maxcontrast);
    font-size: 0.9em;
    margin-top: 8px;
}
</style>
