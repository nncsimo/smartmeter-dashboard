import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router/index.js'
import { useAuthStore } from './stores/auth.js'

// Read config injected by PHP PageController via data attributes
const mountEl = document.getElementById('app')
const ncUsername = mountEl.dataset.ncUsername
const ncAuthToken = mountEl.dataset.ncAuthToken
const ncAuthTimestamp = mountEl.dataset.ncAuthTimestamp
const apiUrl = mountEl.dataset.apiUrl

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// Provide API URL globally so all composables can inject it
app.provide('apiUrl', apiUrl)

// Bootstrap auth before mounting — exchange NC token for smartmeter JWT
const authStore = useAuthStore()
authStore.exchangeToken(ncUsername, ncAuthToken, ncAuthTimestamp, apiUrl).then(() => {
    app.mount('#app')
})
