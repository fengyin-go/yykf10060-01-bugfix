import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'photo'
export const ENTITY = '生境拍照'
export const NAME = '生境拍照'
export const OPERATION_TERM = "确认照片"
export const FIELDS = ["拍摄时间","拍摄地点","拍摄内容","编号照片","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["拍摄时间","拍摄地点","拍摄内容"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认照片":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

export async function getPhotoSpecimens(photoId: number): Promise<EntryRow[]> {
  const photos = await listRows('photo'); const photo = photos.find(r => Number(r.id) === photoId)
  if (!photo) return []; const ref = String(photo['编号照片'] ?? '')
  const specimens = await listRows('specimen'); return specimens.filter(s => String(s['标本编号'] ?? '') === ref)
}

export async function getPhotosByLocation(location: string): Promise<EntryRow[]> {
  const photos = await listRows('photo'); return photos.filter(p => String(p['拍摄地点'] ?? '').includes(location.slice(0, 2)))
}

export async function getPhotoHabitat(photoId: number): Promise<EntryRow | null> {
  const photos = await listRows('photo'); const photo = photos.find(r => Number(r.id) === photoId)
  if (!photo) return null; const content = String(photo['拍摄内容'] ?? '')
  const habitats = await listRows('habitat'); return habitats.find(h => String(h['植被类型'] ?? '').includes(content.slice(0, 2))) ?? null
}
