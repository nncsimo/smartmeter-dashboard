import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useAuthStore = defineStore('auth', () => {
    const jwt = ref(null)
    const user = ref(null)
    const loading = ref(false)
    const error = ref(null)

    const isAuthenticated = computed(() => !!jwt.value)
    const isAdmin = computed(() => user.value?.role === 'admin')
    const isOwner = computed(() => ['admin', 'owner'].includes(user.value?.role))
    const canSeeAll = computed(() => isAdmin.value || isOwner.value)

    /**
     * Exchange a Nextcloud app HMAC token for a smartmeter JWT.
     * Called once on app boot from main.js.
     */
    async function exchangeToken(ncUsername, ncToken, ncTimestamp, apiUrl) {
        loading.value = true
        error.value = null
        try {
            const res = await fetch(`${apiUrl}/auth/nc-app`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: ncUsername,
                    token: ncToken,
                    timestamp: parseInt(ncTimestamp, 10),
                }),
            })
            if (!res.ok) {
                const body = await res.json().catch(() => ({}))
                throw new Error(body.error || `Server returned ${res.status}`)
            }
            const data = await res.json()
            jwt.value = data.token
            user.value = data.user
        } catch (e) {
            error.value = e.message
        } finally {
            loading.value = false
        }
    }

    function authHeaders() {
        return jwt.value ? { Authorization: `Bearer ${jwt.value}` } : {}
    }

    function logout() {
        jwt.value = null
        user.value = null
    }

    return {
        jwt,
        user,
        loading,
        error,
        isAuthenticated,
        isAdmin,
        isOwner,
        canSeeAll,
        exchangeToken,
        authHeaders,
        logout,
    }
})
