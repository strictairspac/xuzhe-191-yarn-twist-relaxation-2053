import type { Item, Parameters } from '../core/types'

export type CutRow = {
  id: string
  name: string
  group: string
  dryLength: number
  relaxedLength: number
  shrinkage: number
  twistShift: number
  cut: number
  retest: boolean
  warnings: string[]
}

export type GaugeOption = {
  length: number
  pieces: number
  remainder: number
  gaugeMoved: boolean
  /** 是否赶在开课前剪完可发 */
  readyBeforeClass: boolean
  readyTiming: string
  /** 是否满足两位老师各拿一条 */
  servesTwo: boolean
}

export type CutPlan = {
  scenario: string
  parameters: Parameters
  wanted: number
  lengthLimit: number
  twistLimit: number
  rows: CutRow[]
  passingRows: CutRow[]
  retestRows: CutRow[]
  /** 按最新读数与原合格标准算出的最短安全下料长（毫米，整毫米向上取整） */
  safeCut: number
  /** 首单签发时定格的统一下料长（毫米） */
  originalCut: number
  ropeAvailable: number
  /** 推荐的安全整毫米续剪定尺 */
  recommendedLength: number
  recommendedPieces: number
  recommendedRemainder: number
  gaugeMoved: boolean
  readyTiming: string
  /** 两个硬约束（开课前可发、两人各一条）能否同时满足 */
  bothGoalsMet: boolean
  gaugeOptions: GaugeOption[]
}

function rowFor(item: Item, wanted: number, lengthLimit: number, twistLimit: number): CutRow {
  const dryLength = Number(item.values.dryLength)
  const relaxedLength = Number(item.values.relaxedLength)
  const dryTwist = 1000 * Number(item.values.dryTurns) / dryLength
  const relaxedTwist = 1000 * Number(item.values.relaxedTurns) / relaxedLength
  const shrinkage = 100 * (1 - relaxedLength / dryLength)
  const twistShift = 100 * (relaxedTwist / dryTwist - 1)
  const cut = Math.ceil(wanted * dryLength / relaxedLength)
  const warnings = [
    Math.abs(shrinkage) > lengthLimit && '长度变化超限',
    Math.abs(twistShift) > twistLimit && '捻密变化超限',
  ].filter(Boolean) as string[]
  return {
    id: item.id, name: item.name, group: item.group,
    dryLength, relaxedLength, shrinkage, twistShift, cut,
    warnings, retest: warnings.length > 0,
  }
}

/**
 * 续剪沿用首单的选样与参数，按当前最新读数重新演算：
 * 合格标准与首单一致（长变化、捻密变化限值），不合格试条只列复测、不参与定尺。
 *
 * 定尺在「最短安全下料长」与「首单挡尺定格长」两个安全档之间选择：
 * - 短于最短安全下料长会欠长，不可取；
 * - 移动挡尺要等到开课后才能剪，挡尺不动才能开课前发绳。
 */
export function planContinuation(
  items: Item[],
  parameters: Parameters,
  scenario: string,
  originalCut: number,
  ropeAvailable: number,
): CutPlan | undefined {
  if (!items.length) return undefined
  const wanted = Number(parameters.target) + 2 * Number(parameters.endAllowance)
  const lengthLimit = Number(parameters.maxLengthChange)
  const twistLimit = Number(parameters.maxTwistChange)
  const rows = items.map(item => rowFor(item, wanted, lengthLimit, twistLimit))
  const passingRows = rows.filter(row => !row.retest)
  const retestRows = rows.filter(row => row.retest)
  const safeCut = passingRows.reduce((max, row) => Math.max(max, row.cut), 0)
  if (!safeCut) return undefined

  const describe = (length: number): GaugeOption => {
    const gaugeMoved = length !== originalCut
    const pieces = Math.floor(ropeAvailable / length)
    const readyBeforeClass = !gaugeMoved
    return {
      length,
      pieces,
      remainder: ropeAvailable - pieces * length,
      gaugeMoved,
      readyBeforeClass,
      readyTiming: gaugeMoved ? '需移动挡尺，开课后才能剪' : '挡尺不动，开课前即可剪完',
      servesTwo: pieces >= 2,
    }
  }

  const gaugeOptions = [describe(safeCut), describe(originalCut)]
    .filter((option, index, all) => all.findIndex(row => row.length === option.length) === index)
    .sort((a, b) => a.length - b.length)

  // 老师的首要硬约束是“开课时就有绳可发”。在所有开课前可剪的安全档里，
  // 取可剪条数最多的一档；若没有任一档能同时满足两人各一条，则如实标注。
  const beforeClassOptions = gaugeOptions.filter(option => option.readyBeforeClass)
  const recommended = (beforeClassOptions.length
    ? beforeClassOptions.sort((a, b) => b.pieces - a.pieces)[0]
    : gaugeOptions[0])
  const bothGoalsMet = recommended.readyBeforeClass && recommended.servesTwo

  return {
    scenario, parameters, wanted, lengthLimit, twistLimit, rows, passingRows, retestRows,
    safeCut, originalCut, ropeAvailable,
    recommendedLength: recommended.length,
    recommendedPieces: recommended.pieces,
    recommendedRemainder: recommended.remainder,
    gaugeMoved: recommended.gaugeMoved,
    readyTiming: recommended.readyTiming,
    bothGoalsMet,
    gaugeOptions,
  }
}
