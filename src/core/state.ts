import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, watchExternalChanges, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { Item, Parameters, Role, Snapshot, State } from './types'

/**
 * 并发保存的关键：不把整页状态整体覆盖写回，而是按记录字段做三路合并。
 * 两个编辑窗各自只改一条试条时，先保存的一方写入后，后保存的一方会先
 * 重读存储里的最新状态，再只合并自己改动过的字段，两处修正都不会丢失。
 * 若双方改的是同一字段，后保存者明确提交的新值生效，并在编辑窗给出提示。
 */
function reconcileItems(stored: Item[], editing: Item, base?: Item): Item[] {
  const index = stored.findIndex(item => item.id === editing.id)
  if (index < 0) return [...stored, editing]
  const current = stored[index]
  // base 是编辑窗打开时的快照；与 base 相同的字段视为未改动，保留存储里的新值。
  const values = { ...current.values }
  for (const [key, value] of Object.entries(editing.values)) {
    if (!base || base.values[key] !== value) values[key] = value
  }
  const merged: Item = {
    ...current,
    ...editing,
    name: base && base.name === editing.name ? current.name : editing.name,
    group: base && base.group === editing.group ? current.group : editing.group,
    note: base && base.note === editing.note ? current.note : editing.note,
    values,
  }
  return stored.map(item => item.id === editing.id ? merged : item)
}

function latestState(): State {
  // 其他标签页可能刚写入过，保存前以存储中的最新状态为基底。
  return readState() ?? seedState()
}

function seedState(): State {
  return { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
}

export function createWorkspace() {
  let current: State = readState() ?? seedState()
  const observers = new Set<() => void>()

  watchExternalChanges(next => {
    current = next
    for (const refresh of observers) refresh()
  })

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...latestState(), role }) },
    save(source: Item, base?: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      const stateBase = latestState()
      if (!item.id) return commit({ ...stateBase, items: [...stateBase.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...stateBase, items: reconcileItems(stateBase.items, item, base) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const base = latestState()
      return commit({ ...base, items: base.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const base = latestState()
      const items = base.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...base, runs: [run, ...base.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const base = latestState()
      const targetRun = base.runs.find(run => run.id === runId)
      if (!targetRun) return '这份演算记录已经不存在。'
      if (base.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      // 签发瞬间把统一下料长定格进凭证，续剪读数变化后仍可对照首单原档
      const cutMetric = targetRun.result.metrics.find(metric => metric.label === '统一下料长')
      const frozenCut = Number((cutMetric?.value ?? '').match(/\d+/)?.[0] ?? NaN)
      const handoffs = [{
        runId, at: new Date().toISOString(), note: note.trim(),
        ...(Number.isFinite(frozenCut) ? { frozenCut } : {}),
      }, ...base.handoffs]
      return commit({ ...base, handoffs })
    },
  }
}

export const workspace = createWorkspace()
