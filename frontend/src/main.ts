import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import './styles/global.css'
import { registerSW } from './pwa/register'
import { startAutoSync } from './pwa/network-status'

const app = createApp(App)
app.use(router)
app.mount('#app')

void registerSW()
startAutoSync(15000)

// 同一台设备可能同时开两个入口；另一页写入后切回来，当前工作台重新对齐数据。
const DATA_KEY = 'specimen-collect:entries'
window.addEventListener('storage', (event) => {
  if (event.key !== DATA_KEY) return
  const path = router.currentRoute.value.path
  const moduleKey = path.startsWith('/') ? path.slice(1) : ''
  if (!moduleKey || moduleKey === 'local' || moduleKey === 'sync' || moduleKey === 'dashboard') return
  window.dispatchEvent(new CustomEvent('specimen-collect:refresh', { detail: moduleKey }))
})

