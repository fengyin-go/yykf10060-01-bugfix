<template>
  <section class="page">
    <header class="page-head">
      <h2>采集进度看板</h2>
      <p class="page-desc">考察路线采集进度、标本统计与路况异常监控</p>
    </header>
    <div class="stat-row">
      <article class="stat-card" v-for="card in summary" :key="card.label">
        <span class="stat-label">{{ card.label }}</span>
        <strong class="stat-value">{{ card.value }}</strong>
      </article>
    </div>
    <h3 style="margin-top:24px">路线采集进度</h3>
    <div class="table-scroll"><table class="data-table">
      <thead><tr><th>路线</th><th>点位</th><th>标本</th><th>照片</th><th>完成率</th></tr></thead>
      <tbody>
        <tr v-for="r in progress.routes" :key="r.name">
          <td>{{ r.name }}</td><td>{{ r.sites }}</td><td>{{ r.specimens }}</td><td>{{ r.photos }}</td>
          <td><div class="progress-bar"><div class="progress-fill" :style="{width:r.completion+'%'}" :class="r.completion>=70?'high':r.completion>=30?'mid':'low'"></div></div>{{ r.completion }}%</td>
        </tr>
      </tbody>
    </table></div>
    <h3 style="margin-top:24px">最近标本</h3>
    <div class="table-scroll"><table class="data-table">
      <thead><tr><th>标本编号</th><th>物种名</th><th>采集日期</th><th>保存方式</th><th>状态</th></tr></thead>
      <tbody>
        <tr v-for="s in progress.recentSpecimens" :key="String(s.id)">
          <td>{{ s['标本编号'] }}</td><td>{{ s['物种名'] }}</td><td>{{ s['采集日期'] }}</td><td>{{ s['保存方式'] }}</td><td>{{ s.status }}</td>
        </tr>
      </tbody>
    </table></div>
    <footer class="page-foot"><span>共 {{ progress.routes.length }} 条路线 | {{ progress.recentSpecimens.length }} 个近期标本</span></footer>
  </section>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getCollectionProgress, loadOverview } from '@/api/local-service'
const summary = ref<{ label: string; value: number }[]>([])
const progress = ref<{ routes: { name: string; sites: number; specimens: number; photos: number; completion: number }[]; alerts: any[]; recentSpecimens: any[] }>({ routes: [], alerts: [], recentSpecimens: [] })
onMounted(async () => { const o = loadOverview(); summary.value = o.cards; try { progress.value = await getCollectionProgress() } catch {} })
</script>
<style scoped>
.page { padding: 24px; }
.page-head { margin-bottom: 16px; }
.page-desc { color: #6b7280; font-size: 14px; }
.stat-row { display: flex; gap: 16px; flex-wrap: wrap; }
.stat-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px 20px; min-width: 140px; }
.stat-label { font-size: 13px; color: #6b7280; display: block; }
.stat-value { font-size: 28px; font-weight: 700; color: #1f2937; display: block; margin-top: 4px; }
.table-scroll { overflow-x: auto; margin-top: 12px; }
.data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.data-table th { background: #f3f4f6; padding: 10px 12px; text-align: left; font-weight: 600; }
.data-table td { padding: 8px 12px; border-bottom: 1px solid #f3f4f6; }
.progress-bar { width: 80px; height: 8px; background: #e5e7eb; border-radius: 4px; overflow: hidden; display: inline-block; margin-right: 8px; vertical-align: middle; }
.progress-fill { height: 100%; border-radius: 4px; }
.progress-fill.high { background: #22c55e; }
.progress-fill.mid { background: #f59e0b; }
.progress-fill.low { background: #ef4444; }
.page-foot { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 13px; }
</style>