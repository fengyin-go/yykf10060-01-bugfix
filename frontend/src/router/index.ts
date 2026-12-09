import { createRouter, createWebHistory } from 'vue-router'

// 各视图均静态引入，生产发布时全部打进同一份资源包。
import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import CollectionDashboard from '@/views/CollectionDashboard.vue'
import OfflineSyncView from '@/views/OfflineSyncView.vue'
import LocalLogView from '@/views/LocalLogView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/dashboard', name: 'dashboard', component: CollectionDashboard },
    { path: '/sync', name: 'sync', component: OfflineSyncView },
    { path: '/local', name: 'local-log', component: LocalLogView },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
