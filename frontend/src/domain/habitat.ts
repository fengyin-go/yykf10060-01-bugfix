import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'habitat'
export const ENTITY = '生境记录'
export const NAME = '生境记录'
export const OPERATION_TERM = "确认生境"
export const FIELDS = ["记录时间","植被类型","土壤描述","坡度朝向","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["记录时间","植被类型","土壤描述"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认生境":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

export async function getHabitatSite(habitatId: number): Promise<EntryRow | null> {
  const habitats = await listRows('habitat'); const h = habitats.find(r => Number(r.id) === habitatId)
  if (!h) return null; const veg = String(h['植被类型'] ?? '')
  const sites = await listRows('site'); return sites.find(s => String(s['地名'] ?? '').includes(veg.slice(0, 2))) ?? null
}

export async function getHabitatPhotos(habitatId: number): Promise<EntryRow[]> {
  const habitats = await listRows('habitat'); const h = habitats.find(r => Number(r.id) === habitatId)
  if (!h) return []; const veg = String(h['植被类型'] ?? '')
  const photos = await listRows('photo'); return photos.filter(p => String(p['拍摄内容'] ?? '').includes(veg.slice(0, 2)))
}

export async function getHabitatStats(): Promise<{ total: number; byVegType: Record<string, number> }> {
  const habitats = await listRows('habitat'); const byVegType: Record<string, number> = {}
  for (const h of habitats) { const vt = String(h['植被类型'] ?? '其他'); byVegType[vt] = (byVegType[vt] || 0) + 1 }
  return { total: habitats.length, byVegType }
}
