import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, resetRows, saveAllRows, saveRows, enqueueOffline, allRowsSync, readStorage, writeStorage } from '@/data/local-store'
import { getLocalObservation, listLocalObservations, markObservationIncluded, withObservationLock } from '@/data/notebook'
import type { ActionResult, EntryRow, LocalObservationRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'
import { domainFor } from '@/domain'

const NEGATIVE_ACTIONS = ['撤回', '撤销', '作废', '拒绝', '驳回', '停用', '忽略', '下线', '回滚']

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) throw new Error(`没有登记名为 ${key} 的业务模块`)
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, v]) => v.trim() !== '')
  if (pairs.length === 0) return rows
  return rows.filter(row => pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())))
}

export async function listEntries(key: string, filters: Record<string, string> = {}): Promise<PageResult> {
  const matched = filterRows(await listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

export async function createEntry(key: string, values: Record<string, string>): Promise<ActionResult> {
  const meta = moduleMeta(key)
  const missing = domainFor(key).validate(values)
  if (missing.length) return { ok: false, message: `缺少必填字段` }
  const rows = await listRows(key)
  const id = Math.max(0, ...rows.map(r => Number(r.id) || 0)) + 1
  const entry: EntryRow = {
    id, ...Object.fromEntries(meta.fields.map(f => [f, values[f]?.trim() ?? ''])),
    status: meta.statuses[0], pending: true, abnormal: false,
  }
  await saveRows(key, [...rows, entry])
  return { ok: true, message: `${meta.entity}已登记` }
}

export async function runAction(key: string, id: number, action: string): Promise<ActionResult> {
  const meta = moduleMeta(key)
  const target = domainFor(key).actionTarget(action)
  if (!target) return { ok: false, message: `${meta.entity}不支持操作` }
  const rows = await listRows(key)
  const index = rows.findIndex(r => Number(r.id) === id)
  if (index < 0) return { ok: false, message: `记录不存在` }
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  const updated: EntryRow = {
    ...rows[index], status: target,
    pending: target !== lastStatus && target !== '已确认',
    abnormal: NEGATIVE_ACTIONS.some(v => action.startsWith(v)),
  }
  const next = [...rows]; next[index] = updated
  await saveRows(key, next)
  return { ok: true, message: `${meta.entity}操作成功` }
}

export function createEntrySync(key: string, values: Record<string, string>): ActionResult {
  const meta = moduleMeta(key)
  const missing = domainFor(key).validate(values)
  if (missing.length) return { ok: false, message: '缺少必填字段' }
  const all = allRowsSync(); const rows = all[key] ?? []
  const id = Math.max(0, ...rows.map(r => Number(r.id) || 0)) + 1
  const entry: EntryRow = {
    id, ...Object.fromEntries(meta.fields.map(f => [f, values[f]?.trim() ?? ''])),
    status: meta.statuses[0], pending: true, abnormal: false,
  }
  all[key] = [...rows, entry]
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('specimen-collect:entries', JSON.stringify(all))
  }
  return { ok: true, message: `${meta.entity}已登记` }
}

export function runActionSync(key: string, id: number, action: string): ActionResult {
  const meta = moduleMeta(key); const target = domainFor(key).actionTarget(action)
  if (!target) return { ok: false, message: '不支持此操作' }
  const all = allRowsSync(); const rows = all[key] ?? []
  const index = rows.findIndex(r => Number(r.id) === id)
  if (index < 0) return { ok: false, message: '记录不存在' }
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  const updated: EntryRow = {
    ...rows[index], status: target,
    pending: target !== lastStatus && target !== '已确认',
    abnormal: NEGATIVE_ACTIONS.some(v => action.startsWith(v)),
  }
  const next = [...rows]; next[index] = updated; all[key] = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('specimen-collect:entries', JSON.stringify(all))
  }
  return { ok: true, message: '操作成功' }
}

export async function resetModule(key: string): Promise<PageResult> { await resetRows(key); return listEntries(key) }

export function exportEntries(key: string, filters: Record<string, string> = {}): { filename: string; content: string } {
  const meta = moduleMeta(key); const all = allRowsSync(); const rows = filterRows(all[key] ?? [], filters)
  const header = ['id', ...meta.fields, 'status']
  const lines = [header.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')]
  for (const row of rows) {
    lines.push([row.id, ...meta.fields.map(f => `"${String(row[f] ?? '').replace(/"/g, '""')}"`), row.status].join(','))
  }
  return { filename: `${meta.key}.csv`, content: '\uFEFF' + lines.join('\n') }
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): void {
  const { filename, content } = exportEntries(key, filters)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename
  document.body.appendChild(anchor); anchor.click(); document.body.removeChild(anchor); URL.revokeObjectURL(url)
}

export function loadOverview(): OverviewResult {
  const all = allRowsSync()
  const modules = [...MODULE_BY_KEY.values()].map(meta => {
    const entries = all[meta.key] ?? []
    return { name: meta.name, created: entries.length, pending: entries.filter(r => r.pending).length, abnormal: entries.filter(r => r.abnormal).length }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((s, m) => s + m.created, 0) },
    { label: '待处理', value: modules.reduce((s, m) => s + m.pending, 0) },
    { label: '异常量', value: modules.reduce((s, m) => s + m.abnormal, 0) },
  ]
  return { cards, modules }
}

export async function createEntryOffline(key: string, values: Record<string, string>): Promise<ActionResult> {
  const result = createEntrySync(key, values)
  if (result.ok) await enqueueOffline({ action: 'create', moduleKey: key, payload: values })
  return result
}

export async function runActionOffline(key: string, id: number, action: string): Promise<ActionResult> {
  const result = runActionSync(key, id, action)
  if (result.ok) await enqueueOffline({ action: 'action', moduleKey: key, payload: { rowId: id, action } })
  return result
}

// === 标本采集记跨模块数据流 ===

export async function getRouteSites(routeId: number): Promise<EntryRow[]> {
  const routes = await listRows('route'); const route = routes.find(r => Number(r.id) === routeId)
  if (!route) return []; const routeName = String(route['路线名称'] ?? '')
  const sites = await listRows('site')
  return sites.filter(s => String(s['地名'] ?? '').includes(routeName.slice(0, 2)))
}

export async function getSiteTags(siteId: number): Promise<EntryRow[]> {
  const sites = await listRows('site'); const site = sites.find(r => Number(r.id) === siteId)
  if (!site) return []; const coord = String(site['经纬度'] ?? '').slice(0, 6)
  const tags = await listRows('tag'); return tags.filter(t => String(t['经纬度值'] ?? '').includes(coord))
}

export async function getSpecimenSpecies(specimenId: number): Promise<EntryRow | null> {
  const specimens = await listRows('specimen'); const specimen = specimens.find(r => Number(r.id) === specimenId)
  if (!specimen) return null; const speciesName = String(specimen['物种名'] ?? '')
  const speciesList = await listRows('species')
  return speciesList.find(s => String(s['物种名称'] ?? '').includes(speciesName.slice(0, 2))) ?? null
}

export async function getPhotoSpecimens(photoId: number): Promise<EntryRow[]> {
  const photos = await listRows('photo'); const photo = photos.find(r => Number(r.id) === photoId)
  if (!photo) return []; const photoRef = String(photo['编号照片'] ?? '')
  const specimens = await listRows('specimen')
  return specimens.filter(s => String(s['标本编号'] ?? '') === photoRef || String(s['登记编号'] ?? '') === photoRef)
}

export async function getHabitatSite(habitatId: number): Promise<EntryRow | null> {
  const habitats = await listRows('habitat'); const habitat = habitats.find(r => Number(r.id) === habitatId)
  if (!habitat) return null; const veg = String(habitat['植被类型'] ?? '')
  const sites = await listRows('site'); return sites.find(s => String(s['地名'] ?? '').includes(veg.slice(0, 2))) ?? null
}

export async function getAltitudeSite(altitudeId: number): Promise<EntryRow | null> {
  const altitudes = await listRows('altitude'); const alt = altitudes.find(r => Number(r.id) === altitudeId)
  if (!alt) return null; const altVal = String(alt['海拔数值'] ?? '')
  const sites = await listRows('site'); return sites.find(s => String(s['海拔米'] ?? '') === altVal) ?? null
}

export async function getSampleSpecimens(sampleId: number): Promise<EntryRow[]> {
  const samples = await listRows('sample'); const sample = samples.find(r => Number(r.id) === sampleId)
  if (!sample) return []; const sampleType = String(sample['样品类型'] ?? '')
  const specimens = await listRows('specimen'); return specimens.filter(s => String(s['保存方式'] ?? '').includes(sampleType.slice(0, 2)))
}

export async function syncDraftToModule(draftId: number): Promise<ActionResult> {
  const drafts = await listRows('draft'); const draft = drafts.find(r => Number(r.id) === draftId)
  if (!draft) return { ok: false, message: '草稿不存在' }
  const targetHint = String(draft['关联点位'] ?? ''); let targetKey = ''
  for (const [k, m] of MODULE_BY_KEY) {
    if (targetHint.includes(m.name) || m.name.includes(targetHint.slice(0, 2))) { targetKey = k; break }
  }
  if (!targetKey) return { ok: false, message: '无法识别目标模块' }
  const meta = MODULE_BY_KEY.get(targetKey)!
  const result = await createEntry(targetKey, {
    [meta.fields[0]]: String(draft['草稿标题'] ?? ''),
    [meta.fields[1]]: String(draft['创建时间'] ?? ''),
    [meta.fields[2]]: '离线同步',
    ['登记编号']: `${targetKey.toUpperCase()}-${Date.now()}`,
    ['负责人']: String(draft['负责人'] ?? ''),
    ['生效版本']: 'v1.0',
    ['附注']: `离线草稿同步`,
  })
  if (result.ok) await runAction('draft', draftId, '确认草稿')
  return result
}

export async function getTeamRoute(teamId: number): Promise<EntryRow | null> {
  const teams = await listRows('team'); const team = teams.find(r => Number(r.id) === teamId)
  if (!team) return null; const task = String(team['任务内容'] ?? '')
  const routes = await listRows('route'); return routes.find(r => String(r['路线名称'] ?? '').includes(task.slice(0, 2))) ?? null
}

export async function aggregateBundle(dateStr: string): Promise<ActionResult> {
  const all = allRowsSync()
  const modules = [...MODULE_BY_KEY.values()].filter(m => m.key !== 'bundle')
  let totalItems = 0, abnormalItems = 0, specimenCount = 0
  const speciesDiscovered = new Set<string>()
  for (const meta of modules) {
    const entries = all[meta.key] ?? []
    totalItems += entries.length; abnormalItems += entries.filter(r => r.abnormal).length
    if (meta.key === 'specimen') specimenCount = entries.length
    if (meta.key === 'species') {
      for (const e of entries) speciesDiscovered.add(String(e['物种名称'] ?? ''))
    }
  }
  return createEntry('bundle', {
    ['汇总日期']: dateStr,
    ['覆盖路线']: `${(await listRows('route')).length}条路线`,
    ['标本数量']: String(specimenCount),
    ['发现物种']: String(speciesDiscovered.size),
    ['登记编号']: `BUND-${Date.now()}`,
    ['负责人']: '系统汇总',
    ['生效版本']: 'v1.0',
    ['附注']: `总计分析`,
  })
}

export async function getCollectionProgress(): Promise<{
  routes: { name: string; sites: number; specimens: number; photos: number; completion: number }[]
  alerts: EntryRow[]
  recentSpecimens: EntryRow[]
}> {
  const routes = await listRows('route'); const sites = await listRows('site')
  const specimens = await listRows('specimen'); const photos = await listRows('photo')
  const hazards = await listRows('hazard')
  const recent = specimens.sort((a, b) => String(b['采集日期'] ?? '').localeCompare(String(a['采集日期'] ?? ''))).slice(0, 10)
  const routeProgress = routes.map(r => {
    const rn = String(r['路线名称'] ?? '')
    const matched = sites.filter(s => String(s['地名'] ?? '').includes(rn.slice(0, 2)))
    const matchedSpec = specimens.filter(s => String(s['登记编号'] ?? '').includes(rn.slice(0, 4)))
    return {
      name: rn, sites: matched.length, specimens: matchedSpec.length, photos: 0,
      completion: Math.min(100, Math.round((matchedSpec.length / Math.max(1, matched.length + 1)) * 100)),
    }
  })
  return { routes: routeProgress, alerts: hazards.filter(h => h.pending), recentSpecimens: recent }
}

export function csvCell(key: string): string {
  const meta = moduleMeta(key)
  const all = allRowsSync()
  const rows = all[key] ?? []
  const header = meta.fields
  const lines = [header.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')]
  for (const row of rows) {
    lines.push(header.map(f => `"${String(row[f] ?? '').replace(/"/g, '""')}"`).join(','))
  }
  return '\uFEFF' + lines.join('\n')
}
// === 现场观察（本机日志）纳入采集点位 ===

/** 把一条本机观察转成采集点位待核对记录；同一观察件在跨标签页上只会落一条。 */
export async function includeLocalObservation(observationId: string): Promise<ActionResult> {
  // 跨标签页先按锁串行；锁内再复核一次本机落盘记录，两个页面同时点也只落一件。
  return withObservationLock(observationId, async () => {
    const observation = await getLocalObservation(observationId)
    if (!observation) return { ok: false, message: '本机日志不存在' }

    const stored = readStorage()
    const siteRows = stored['site'] ?? []
    const already = siteRows.some(row => String(row['本机日志'] ?? '') === observation.id)
    if (already) return { ok: false, message: '该观察已纳入采集点位' }

    const meta = moduleMeta('site')
    const id = Math.max(0, ...siteRows.map(r => Number(r.id) || 0)) + 1
    const label = `SITE-${String(id).padStart(4, '0')}`
    const point = observation.point
    const entry: EntryRow = {
      id,
      点位编号: label,
      地名: observation.site,
      经纬度: point ? `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}` : '',
      海拔米: '',
      登记编号: label,
      负责人: '',
      生效版本: '本机日志',
      附注: observation.note,
      本机日志: observation.id,
      status: meta.statuses[1],
      pending: true,
      abnormal: false,
    }

    const next = { ...stored, site: [...siteRows, entry] }
    // 先真实写盘，再更新本页内存；别的标签页在拿到锁后读到的就是新记录。
    writeStorage(next)
    await saveAllRows(next)
    await markObservationIncluded(observation.id, label)
    return { ok: true, message: `${meta.entity}已纳入本机日志`, id, label }
  })
}

/** 现场观察里还没有纳入采集点位的本机日志。 */
export async function pendingLocalObservations(): Promise<LocalObservationRow[]> {
  const all = await allRows()
  const siteRows = all['site'] ?? []
  const included = new Set(siteRows.map(row => String(row['本机日志'] ?? '')).filter(Boolean))
  const observations = await listLocalObservations()
  return observations.filter(item => !included.has(item.id))
}
