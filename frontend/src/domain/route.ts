import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'route'
export const ENTITY = '考察路线'
export const NAME = '考察路线'
export const OPERATION_TERM = "确认路线"
export const FIELDS = ["路线名称","起始点位","终点点位","预计里程","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["路线名称","起始点位","终点点位"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认路线":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

export async function getRouteSites(routeId: number): Promise<EntryRow[]> {
  const routes = await listRows('route'); const route = routes.find(r => Number(r.id) === routeId)
  if (!route) return []; const rn = String(route['路线名称'] ?? '')
  const sites = await listRows('site'); return sites.filter(s => String(s['地名'] ?? '').includes(rn.slice(0, 2)))
}

export async function getRouteTeam(routeId: number): Promise<EntryRow[]> {
  const routes = await listRows('route'); const route = routes.find(r => Number(r.id) === routeId)
  if (!route) return []; const rn = String(route['路线名称'] ?? '')
  const teams = await listRows('team'); return teams.filter(t => String(t['任务内容'] ?? '').includes(rn.slice(0, 2)))
}

export async function getRouteProgress(routeId: number): Promise<{ total: number; completed: number; percent: number }> {
  const sites = await getRouteSites(routeId); const total = Math.max(sites.length, 1)
  const completed = sites.filter(s => s.status === '已确认').length
  return { total, completed, percent: Math.round((completed / total) * 100) }
}
