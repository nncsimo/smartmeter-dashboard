import { createRouter, createWebHashHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import AdminPanel from '../views/AdminPanel.vue'
import UserSettings from '../views/UserSettings.vue'
import EnergySavingTips from '../views/EnergySavingTips.vue'
import LegalPage from '../views/LegalPage.vue'

const routes = [
    {
        path: '/',
        name: 'dashboard',
        component: Dashboard,
    },
    {
        path: '/admin',
        name: 'admin',
        component: AdminPanel,
    },
    {
        path: '/settings',
        name: 'settings',
        component: UserSettings,
    },
    {
        path: '/tips',
        name: 'tips',
        component: EnergySavingTips,
    },
    {
        path: '/legal',
        name: 'legal',
        component: LegalPage,
    },
]

// Hash history: Nextcloud serves the app at a single path (/apps/smartmeter_dashboard),
// so client-side routing must use the hash fragment to avoid 404s.
export default createRouter({
    history: createWebHashHistory(),
    routes,
})
