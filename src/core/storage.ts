import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

function isState(data: unknown): data is State {
  if (!data || typeof data !== 'object') return false
  const state = data as State
  return Array.isArray(state.items) && Array.isArray(state.runs)
    && Array.isArray(state.handoffs) && ['operator', 'reviewer', 'reader'].includes(state.role)
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return isState(data) ? data : undefined
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

/**
 * 同一浏览器内可能同时开着多个页面（例如两位老师共用一台电脑）。
 * 任一页面写入后，其余页面通过 storage 事件拿到最新状态，无需手动刷新。
 */
export function watchExternalChanges(handleChange: (state: State) => void) {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {}
  function listener(event: StorageEvent) {
    if (event.key !== key) return
    const next = readState()
    if (next) handleChange(next)
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
