<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">标本采集记</h1>
      <nav class="nav-list">
        <RouterLink to="/" class="nav-item">运营概览</RouterLink>
        <RouterLink to="/dashboard" class="nav-item nav-highlight">采集看板</RouterLink>
        <RouterLink v-for="item in navModules" :key="item.path" :to="item.path" class="nav-item">{{ item.label }}</RouterLink>
        <div class="nav-divider"></div>
        <RouterLink to="/sync" class="nav-item nav-sync">
          <span class="sync-dot" :class="isOnline ? 'online' : 'offline'"></span>
          离线同步
        </RouterLink>
      </nav>
      <div class="side-footer" :class="statusClass">
        <span class="status-text">{{ statusText }}</span>
      </div>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">野外考察员离线记录标本采集、生境拍照和样品标记，回到营地后核对本机留存的采集日志。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useNetworkStatus } from '@/pwa/network-status'

const { status, isOnline } = useNetworkStatus()

const navModules = [
  { label: "采集点位", path: "/site" }, { label: "考察路线", path: "/route" },
  { label: "标本登记", path: "/specimen" }, { label: "生境拍照", path: "/photo" },
  { label: "生境记录", path: "/habitat" }, { label: "海拔记录", path: "/altitude" },
  { label: "样品标记", path: "/sample" }, { label: "野外笔记", path: "/note" },
  { label: "定位记录", path: "/tag" }, { label: "手绘草图", path: "/sketch" },
  { label: "队员日志", path: "/team" }, { label: "装备清单", path: "/gear" },
  { label: "补给记录", path: "/supply" }, { label: "离线草稿", path: "/draft" },
  { label: "日志复核", path: "/review" }, { label: "考察汇总", path: "/bundle" },
  { label: "导出记录", path: "/exportlog" }, { label: "班次交接", path: "/shift" },
  { label: "路况异常", path: "/hazard" }, { label: "物种名录", path: "/species" },
]

const statusClass = computed(() => ({
  'status-online': isOnline.value, 'status-offline': !isOnline.value,
  'status-reconnecting': status.value === 'reconnecting',
}))

const statusText = computed(() => {
  switch (status.value) {
    case 'online': return '在线模式'; case 'offline': return '离线模式'
    case 'reconnecting': return '正在同步…'; default: return '未知'
  }
})
</script>

<style scoped>
.nav-highlight { background: rgba(37, 99, 235, 0.08); border-left: 3px solid #2563eb; font-weight: 600; }
.nav-divider { height: 1px; background: #e5e7eb; margin: 8px 12px; }
.nav-sync { display: flex !important; align-items: center; gap: 8px; }
.sync-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.sync-dot.online { background: #22c55e; } .sync-dot.offline { background: #ef4444; }
.side-footer { margin-top: auto; padding: 12px; font-size: 12px; text-align: center; border-top: 1px solid #e5e7eb; }
.side-footer.status-online { background: #f0fdf4; color: #166534; }
.side-footer.status-offline { background: #fef2f2; color: #991b1b; }
.side-footer.status-reconnecting { background: #fffbeb; color: #92400e; }
.status-text { font-weight: 600; }
</style>