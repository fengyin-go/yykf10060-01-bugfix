import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import CollectionDashboard from '@/views/CollectionDashboard.vue'
import OfflineSyncView from '@/views/OfflineSyncView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/dashboard', name: 'dashboard', component: CollectionDashboard },
    { path: '/sync', name: 'sync', component: OfflineSyncView },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router