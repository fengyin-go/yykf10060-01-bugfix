import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'site'
export const ENTITY = '采集点位'
export const NAME = '采集点位'
export const OPERATION_TERM = "确认点位"
export const FIELDS = ["点位编号","地名","经纬度","海拔米","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["点位编号","地名","经纬度"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认点位":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter(f => !values[f]?.trim())
}

export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }

export function domainSnapshot(rows: EntryRow[]) {
  return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) }
}

export async function getSiteRoute(siteId: number): Promise<EntryRow | null> {
  const sites = await listRows('site'); const site = sites.find(r => Number(r.id) === siteId)
  if (!site) return null; const name = String(site['地名'] ?? '')
  const routes = await listRows('route'); return routes.find(r => String(r['起始点位'] ?? '').includes(name.slice(0, 2)) || String(r['终点点位'] ?? '').includes(name.slice(0, 2))) ?? null
}

export async function getSiteSpecimens(siteId: number): Promise<EntryRow[]> {
  const sites = await listRows('site'); const site = sites.find(r => Number(r.id) === siteId)
  if (!site) return []; const name = String(site['地名'] ?? '')
  const specimens = await listRows('specimen'); return specimens.filter(s => String(s['登记编号'] ?? '').includes(name.slice(0, 4)))
}

export async function getSiteTags(siteId: number): Promise<EntryRow[]> {
  const sites = await listRows('site'); const site = sites.find(r => Number(r.id) === siteId)
  if (!site) return []; const coord = String(site['经纬度'] ?? '').slice(0, 6)
  const tags = await listRows('tag'); return tags.filter(t => String(t['经纬度值'] ?? '').includes(coord))
}
