import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'species'
export const ENTITY = '物种名录'
export const NAME = '物种名录'
export const OPERATION_TERM = "确认物种"
export const FIELDS = ["物种名称","科属分类","保护等级","分布区域","登记编号","负责人","生效版本","附注"]
export const REQUIRED_FIELDS = ["物种名称","科属分类"]
export const STATUS_ORDER = ["草稿","待确认","已确认","已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认物种":"已确认","提交确认":"待确认","撤回记录":"已撤回"}

export function validate(values: Record<string, string>): string[] { return REQUIRED_FIELDS.filter(f => !values[f]?.trim()) }
export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }
export function domainSnapshot(rows: EntryRow[]) { return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus: Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length])) } }

// 跨模块查询方法
export async function getModuleStats(): Promise<{ total: number; pending: number; completed: number }> {
  const rows = await listRows('species')
  return { total: rows.length, pending: rows.filter(r => r.pending).length, completed: rows.filter(r => r.status === '已确认').length }
}
