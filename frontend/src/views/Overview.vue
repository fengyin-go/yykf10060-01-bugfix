<template>
  <section class="page overview-page">
    <header class="page-head">
      <h2>运营概览</h2>
      <p class="page-desc">标本采集记全局运营数据总览</p>
    </header>
    <div class="stat-row">
      <article class="stat-card" v-for="card in cards" :key="card.label">
        <span class="stat-label">{{ card.label }}</span>
        <strong class="stat-value">{{ card.value }}</strong>
      </article>
    </div>
    <div class="table-scroll" style="margin-top:24px">
      <table class="data-table">
        <thead><tr><th>模块</th><th>记录数</th><th>待处理</th><th>异常</th><th>状态</th></tr></thead>
        <tbody>
          <tr v-for="mod in modules" :key="mod.name">
            <td><a :href="getPath(mod.name)" class="module-link">{{ mod.name }}</a></td>
            <td>{{ mod.created }}</td><td>{{ mod.pending }}</td><td>{{ mod.abnormal }}</td>
            <td><span v-if="mod.abnormal>0" class="badge badge-danger">需关注</span><span v-else-if="mod.pending>0" class="badge badge-warning">处理中</span><span v-else class="badge badge-ok">正常</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="link-grid" style="margin-top:24px">
      <a href="/dashboard" class="quick-link-card"><strong>采集看板</strong><span>跨模块进度监控</span></a>
      <a href="/sync" class="quick-link-card"><strong>离线同步</strong><span>管理离线队列</span></a>
    </div>
  </section>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { loadOverview } from '@/api/local-service'
const cards = ref<{ label: string; value: number }[]>([])
const modules = ref<{ name: string; created: number; pending: number; abnormal: number }[]>([])
const pathMap: Record<string, string> = {
  '采集点位':'/site','考察路线':'/route','标本登记':'/specimen','生境拍照':'/photo',
  '生境记录':'/habitat','海拔记录':'/altitude','样品标记':'/sample','野外笔记':'/note',
  '定位记录':'/tag','手绘草图':'/sketch','队员日志':'/team','装备清单':'/gear',
  '补给记录':'/supply','离线草稿':'/draft','日志复核':'/review','考察汇总':'/bundle',
  '导出记录':'/exportlog','班次交接':'/shift','路况异常':'/hazard','物种名录':'/species',
}
function getPath(name: string) { return pathMap[name] || '/' }
onMounted(() => { const o = loadOverview(); cards.value = o.cards; modules.value = o.modules })
</script>
<style scoped>
.overview-page { padding: 24px; }
.stat-row { display: flex; gap: 16px; flex-wrap: wrap; }
.stat-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px 20px; min-width: 140px; }
.stat-label { font-size: 13px; color: #6b7280; display: block; }
.stat-value { font-size: 28px; font-weight: 700; color: #1f2937; margin-top: 4px; display: block; }
.table-scroll { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.data-table th { background: #f3f4f6; padding: 10px 12px; text-align: left; font-weight: 600; }
.data-table td { padding: 8px 12px; border-bottom: 1px solid #f3f4f6; }
.module-link { color: #2563eb; text-decoration: none; }
.badge { padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: 500; }
.badge-danger { background: #fecaca; color: #991b1b; }
.badge-warning { background: #fed7aa; color: #9a3412; }
.badge-ok { background: #bbf7d0; color: #166534; }
.link-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.quick-link-card { display: block; padding: 16px; background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; text-decoration: none; }
.quick-link-card strong { display: block; color: #1f2937; }
.quick-link-card span { color: #6b7280; font-size: 13px; }
</style>