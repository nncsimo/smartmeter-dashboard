import { inject } from 'vue'
import { useAuthStore } from '../stores/auth.js'

/**
 * Thin wrapper around fetch that injects the API base URL and auth header.
 * Use inside components/composables that need to talk to the smartmeter backend.
 *
 * Example:
 *   const api = useApi()
 *   const apartments = await api.get('/api/apartments')
 */
export function useApi() {
    const apiUrl = inject('apiUrl')
    const authStore = useAuthStore()

    async function request(method, path, body = null) {
        const res = await fetch(`${apiUrl}${path}`, {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...authStore.authHeaders(),
            },
            body: body !== null ? JSON.stringify(body) : undefined,
        })

        if (!res.ok) {
            const err = await res.json().catch(() => ({}))
            throw new Error(err.error || err.message || `HTTP ${res.status}`)
        }

        // 204 No Content
        if (res.status === 204) return null
        return res.json()
    }

    return {
        get: (path) => request('GET', path),
        post: (path, body) => request('POST', path, body),
        put: (path, body) => request('PUT', path, body),
        del: (path) => request('DELETE', path),
    }
}
