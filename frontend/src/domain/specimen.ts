import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'specimen'
export const ENTITY = '标本'
export const NAME = '标本登记'
export const OPERATION_TERM = "登记标本"
export const FIELDS = ["标本编号","物种名","采集日期","保存方式","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["标本编号","物种名","采集日期"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"登记标本":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

export async function getSpecimenSpecies(specimenId: number): Promise<EntryRow | null> {
  const specimens = await listRows('specimen'); const sp = specimens.find(r => Number(r.id) === specimenId)
  if (!sp) return null; const sn = String(sp['物种名'] ?? '')
  const speciesList = await listRows('species'); return speciesList.find(s => String(s['物种名称'] ?? '').includes(sn.slice(0, 2))) ?? null
}

export async function getSpecimenPhotos(specimenId: number): Promise<EntryRow[]> {
  const specimens = await listRows('specimen'); const sp = specimens.find(r => Number(r.id) === specimenId)
  if (!sp) return []; const code = String(sp['标本编号'] ?? '')
  const photos = await listRows('photo'); return photos.filter(p => String(p['编号照片'] ?? '') === code)
}

export async function getSpecimenSamples(specimenId: number): Promise<EntryRow[]> {
  const specimens = await listRows('specimen'); const sp = specimens.find(r => Number(r.id) === specimenId)
  if (!sp) return []; const method = String(sp['保存方式'] ?? '')
  const samples = await listRows('sample'); return samples.filter(s => String(s['样品类型'] ?? '').includes(method.slice(0, 2)))
}
