import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'altitude'
export const ENTITY = '海拔记录'
export const NAME = '海拔记录'
export const OPERATION_TERM = "测量海拔"
export const FIELDS = ["测量时间","海拔数值","气压值","测量方式","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["测量时间","海拔数值","气压值"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"测量海拔":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

export async function getAltitudeSite(altitudeId: number): Promise<EntryRow | null> {
  const altitudes = await listRows('altitude'); const alt = altitudes.find(r => Number(r.id) === altitudeId)
  if (!alt) return null; const av = String(alt['海拔数值'] ?? '')
  const sites = await listRows('site'); return sites.find(s => String(s['海拔米'] ?? '') === av) ?? null
}

export async function getAltitudeHistory(limit: number = 10): Promise<EntryRow[]> {
  const altitudes = await listRows('altitude'); return altitudes.sort((a, b) => String(b['测量时间'] ?? '').localeCompare(String(a['测量时间'] ?? ''))).slice(0, limit)
}

export async function getAltitudeRange(): Promise<{ min: number; max: number; avg: number }> {
  const altitudes = await listRows('altitude'); const values = altitudes.map(a => parseFloat(String(a['海拔数值'] ?? '0'))).filter(v => !isNaN(v))
  if (values.length === 0) return { min: 0, max: 0, avg: 0 }
  return { min: Math.min(...values), max: Math.max(...values), avg: Math.round(values.reduce((s, v) => s + v, 0) / values.length) }
}
