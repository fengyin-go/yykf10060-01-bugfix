import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'note'
export const ENTITY = '野外笔记'
export const NAME = '野外笔记'
export const OPERATION_TERM = "保存笔记"
export const FIELDS = ["记录时间","记录地点","主题描述","待办标记","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["记录时间","记录地点","主题描述"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"保存笔记":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

// 跨模块查询方法
export async function getModuleStats(): Promise<{ total: number; pending: number; completed: number }> {
  const rows = await listRows('note')
  return { total: rows.length, pending: rows.filter(r => r.pending).length, completed: rows.filter(r => r.status === '已确认').length }
}
