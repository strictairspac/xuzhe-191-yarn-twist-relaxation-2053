/**
 * 独立验证脚本：不依赖浏览器，用内存存储模拟两个标签页的并发保存。
 * 运行：node --test scripts/verify.test.mts
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

type Stored = Record<string, string>
type Listener = (event: { key: string | null }) => void

function makeLocalStorage(initial: Stored = {}) {
  const storage: Stored = { ...initial }
  const listeners = new Set<Listener>()
  return {
    storage,
    getItem: (key: string) => (key in storage ? storage[key] : null),
    setItem(key: string, value: string) {
      storage[key] = value
      for (const listener of listeners) listener({ key })
    },
    removeItem(key: string) {
      delete storage[key]
      for (const listener of listeners) listener({ key })
    },
    addListener(listener: Listener) { listeners.add(listener) },
    removeListener(listener: Listener) { listeners.delete(listener) },
  }
}

async function loadWorkspace(storage: ReturnType<typeof makeLocalStorage>) {
  const local = storage
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: local.getItem.bind(local),
      setItem: local.setItem.bind(local),
      removeItem: local.removeItem.bind(local),
    },
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      addEventListener: (_: string, fn: Listener) => local.addListener(fn),
      removeEventListener: (_: string, fn: Listener) => local.removeListener(fn),
    },
  })
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => 'id-' + Math.random().toString(16).slice(2) },
  })
  const stateModule = await import('../src/core/state.ts')
  return stateModule
}

const parameters = { target: 450, endAllowance: 12, maxLengthChange: 8, maxTwistChange: 8 }

function updated(seed: any, id: string, relaxedLength: number) {
  const item = JSON.parse(JSON.stringify(seed.find((row: any) => row.id === id)))
  item.values.relaxedLength = relaxedLength
  return item
}

test('续剪演算：最新读数下最短安全下料长 505 mm，本色麻三号复测', async () => {
  const { planContinuation } = await import('../src/domain/cutting.ts')
  const { seedRecords } = await import('../src/domain/records.ts')
  const items = seedRecords.map(item => JSON.parse(JSON.stringify(item)))
  items.find(item => item.id === 'hemp-1')!.values.relaxedLength = 235
  items.find(item => item.id === 'hemp-3')!.values.relaxedLength = 225
  const plan = planContinuation(items, parameters, '普通挂件', 511, 1010)!
  assert.ok(plan)
  assert.equal(plan.safeCut, 505)
  assert.deepEqual(plan.retestRows.map(row => row.id), ['hemp-3'])
  assert.equal(plan.originalCut, 511)
  const hemp3 = plan.rows.find(row => row.id === 'hemp-3')!
  assert.equal(hemp3.retest, true)
  assert.equal(hemp3.cut, Math.ceil(474 * 250 / 225))
  // 最短安全下料长仍是 505，但它要移动挡尺、开课后才能剪
  assert.equal(plan.safeCut, 505)
  const safeOption = plan.gaugeOptions.find(option => option.length === 505)!
  assert.equal(safeOption.pieces, 2)
  assert.equal(safeOption.readyBeforeClass, false)
  assert.equal(safeOption.servesTwo, true)
  // 推荐档：保“开课时就有绳可发”，沿用 511 mm 挡尺，剪 1 条
  assert.equal(plan.recommendedLength, 511)
  assert.equal(plan.recommendedPieces, 1)
  assert.equal(plan.gaugeMoved, false)
  assert.equal(plan.bothGoalsMet, false)
  const gaugeOption = plan.gaugeOptions.find(option => option.length === 511)!
  assert.equal(gaugeOption.pieces, 1)
  assert.equal(gaugeOption.readyBeforeClass, true)
  assert.equal(gaugeOption.servesTwo, false)
  // 首单原始读数下的统一下料长仍是 511
  const { evaluate } = await import('../src/domain/analysis.ts')
  const original = evaluate(seedRecords, parameters)
  assert.equal(original.metrics.find(metric => metric.label === '统一下料长')?.value, '511 mm')
  // 两条修正后的可用试条各自备料长
  const hemp1 = plan.rows.find(row => row.id === 'hemp-1')!
  assert.equal(hemp1.cut, Math.ceil(474 * 250 / 235))
  assert.equal(hemp1.retest, false)
})

test('两个标签页并发保存不同试条：两处修正都不丢失且即时同步', async () => {
  const storage = makeLocalStorage()
  const tabA = (await loadWorkspace(storage)).createWorkspace()
  const tabB = (await loadWorkspace(storage)).createWorkspace()
  const { seedRecords } = await import('../src/domain/records.ts')

  const saveA = updated(seedRecords, 'hemp-3', 225)
  const saveB = updated(seedRecords, 'hemp-1', 235)

  const errA = tabA.save(saveA)
  assert.equal(errA, '')
  // B 页未刷新，仍持有打开时的旧状态，随后保存另一条
  const errB = tabB.save(saveB)
  assert.equal(errB, '')

  const finalA = tabA.state().items
  const finalB = tabB.state().items
  for (const items of [finalA, finalB]) {
    assert.equal(items.find(item => item.id === 'hemp-3')!.values.relaxedLength, 225)
    assert.equal(items.find(item => item.id === 'hemp-1')!.values.relaxedLength, 235)
    assert.equal(items.find(item => item.id === 'hemp-2')!.values.relaxedLength, 246)
  }
  assert.equal(finalA.length, 6)
})

test('旧页保存同一记录的其他字段不会覆盖新页已保存的读数', async () => {
  const storage = makeLocalStorage()
  const tabA = (await loadWorkspace(storage)).createWorkspace()
  const tabB = (await loadWorkspace(storage)).createWorkspace()
  const { seedRecords } = await import('../src/domain/records.ts')

  // 甲先把本色麻三号回干长改为 225 并保存
  assert.equal(tabA.save(updated(seedRecords, 'hemp-3', 225)), '')
  // 乙从早已打开的旧页编辑同一条，只改备注，读数仍是旧的 232
  const stale = updated(seedRecords, 'hemp-3', 232)
  stale.note = '乙补的备注'
  // 旧页打开时的基准快照（读数 232、原备注）
  const staleBase = JSON.parse(JSON.stringify(seedRecords.find((row: any) => row.id === 'hemp-3')))
  assert.equal(tabB.save(stale, staleBase), '')

  const merged = tabB.state().items.find(item => item.id === 'hemp-3')!
  assert.equal(merged.values.relaxedLength, 225)
  assert.equal(merged.note, '乙补的备注')
})

test('重开编辑窗后两根试条的修正值仍在', async () => {
  const storage = makeLocalStorage()
  const workspace = (await loadWorkspace(storage)).createWorkspace()
  const { seedRecords } = await import('../src/domain/records.ts')
  workspace.save(updated(seedRecords, 'hemp-3', 225))
  workspace.save(updated(seedRecords, 'hemp-1', 235))
  // 模拟重开：重新从存储装载一个工作区
  const reopened = (await loadWorkspace(storage)).createWorkspace()
  assert.equal(reopened.state().items.find(item => item.id === 'hemp-3')!.values.relaxedLength, 225)
  assert.equal(reopened.state().items.find(item => item.id === 'hemp-1')!.values.relaxedLength, 235)
})
