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