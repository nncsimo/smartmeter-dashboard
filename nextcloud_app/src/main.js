import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { getRequestToken } from '@nextcloud/auth'
import App from './App.vue'
import router from './router/index.js'
import { useAuthStore } from './stores/auth.js'

// Required by @nextcloud/vue for logging and component identification
window._oc_appswebroots = window._oc_appswebroots || {}
if (!window.appName) window.appName = 'smartmeter_dashboard'
if (!window.appVersion) window.appVersion = '1.0.0'

// Read config injected by PHP PageController via data attributes
const mountEl = document.getElementById('app')
const ncAuthPayload = mountEl.dataset.ncAuthPayload
const ncAuthToken = mountEl.dataset.ncAuthToken
const apiUrl = mountEl.dataset.apiUrl

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// Provide API URL globally so all composables can inject it
app.provide('apiUrl', apiUrl)

// Operator details for the legal page ('smartmeter_legal' in config.php)
app.provide('legal', JSON.parse(mountEl.dataset.legal || '{}'))

// Bootstrap auth before mounting — exchange NC token for smartmeter JWT
const authStore = useAuthStore()
authStore.exchangeToken(ncAuthPayload, ncAuthToken, apiUrl).then(() => {
    app.mount('#app')
})
