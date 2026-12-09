<template>
  <section class="page local-page">
    <header class="page-head">
      <div>
        <h2>本机日志</h2>
        <p class="page-desc">现场观察入口保存的日志，纳入后作为采集点位待核对事项。</p>
      </div>
      <a class="btn" href="/desk/">打开现场观察</a>
    </header>

    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr><th>点位</th><th>观察笔记</th><th>记录时间</th><th>状态</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id" :data-testid="`local-row-${log.id}`">
            <td>{{ log.site }}</td>
            <td>{{ log.note }}</td>
            <td>{{ new Date(log.created).toLocaleString() }}</td>
            <td><span v-if="log.included" class="ok">{{ log.included }}</span><span v-else>未纳入</span></td>
            <td>
              <button v-if="!log.included" class="btn primary" type="button" @click="include(log)">纳入采集点位</button>
            </td>
          </tr>
          <tr v-if="!logs.length">
            <td colspan="5" class="empty-state">现场观察还没有保存本机日志</td>
          </tr>
        </tbody>
      </table>
    </div>

    <footer class="page-foot">
      <span>共 {{ logs.length }} 条本机日志</span>
      <span v-if="errorMessage" class="error-text">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { includeLocalObservation } from '@/api/local-service'
import { listLocalObservations } from '@/data/notebook'
import { reloadRows } from '@/data/local-store'
import type { LocalObservationRow } from '@/data/types'

const logs = ref<LocalObservationRow[]>([])
const errorMessage = ref('')

async function load() {
  errorMessage.value = ''
  try {
    logs.value = await listLocalObservations()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '本机日志读取失败'
  }
}

async function include(log: LocalObservationRow) {
  errorMessage.value = ''
  try {
    const result = await includeLocalObservation(log.id)
    if (!result.ok) throw new Error(result.message)
    await reloadRows('site')
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '纳入失败'
  }
}

onMounted(load)
</script>

<style scoped>
.local-page { padding: 24px; }
.ok { color: #166534; font-weight: 600; }
</style>
