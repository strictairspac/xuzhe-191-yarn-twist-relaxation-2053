import type { Finding, Item, Parameters, Result } from '../core/types'

export function evaluate(items: Item[], parameters: Parameters): Result {
  const wanted = Number(parameters.target) + 2 * Number(parameters.endAllowance)
  const lengthLimit = Number(parameters.maxLengthChange)
  const twistLimit = Number(parameters.maxTwistChange)
  const data = items.map(item => {
    const dry = Number(item.values.dryLength)
    const relaxed = Number(item.values.relaxedLength)
    const dryTwist = 1000 * Number(item.values.dryTurns) / dry
    const relaxedTwist = 1000 * Number(item.values.relaxedTurns) / relaxed
    const shrinkage = 100 * (1 - relaxed / dry)
    const twistShift = 100 * (relaxedTwist / dryTwist - 1)
    const cut = Math.ceil(wanted * dry / relaxed)
    const warnings = [
      Math.abs(shrinkage) > lengthLimit && '长度变化超限',
      Math.abs(twistShift) > twistLimit && '捻密变化超限',
    ].filter(Boolean)
    return { item, dryTwist, relaxedTwist, shrinkage, twistShift, cut, warnings }
  })
  const passing = data.filter(row => !row.warnings.length)
  const rejected = data.length - passing.length
  const maxShrinkage = data.reduce((max, row) => Math.max(max, row.shrinkage), 0)
  const sharedCut = passing.reduce((max, row) => Math.max(max, row.cut), 0)
  const findings = data.map(({ item, dryTwist, relaxedTwist, shrinkage, twistShift, cut, warnings }): Finding => ({
    id: item.id,
    title: item.name,
    value: `${cut} mm`,
    detail: `每米 ${dryTwist.toFixed(1)} → ${relaxedTwist.toFixed(1)} 回，线捻度变化 ${twistShift.toFixed(1)}%，缩率 ${shrinkage.toFixed(1)}%。${warnings.length ? warnings.join('、') + '，先复测。' : '可纳入本次下料。'}`,
    tone: warnings.length ? 'warn' : 'good',
  }))
  return {
    headline: !data.length ? '等待干湿对照样条' : rejected ? '有样条需复测' : '选中样条均可纳入下料',
    summary: `成品和两端所需总长为 ${wanted} mm。统一下料时取通过样条预留长度的最大值。`,
    metrics: [
      { label: '可用试条', value: `${passing.length} / ${data.length}`, detail: '同时符合两项变化限值' },
      { label: '统一下料长', value: sharedCut ? `${sharedCut} mm` : '待复测', detail: '可用样条的最大建议备料长' },
      { label: '最大缩率', value: `${maxShrinkage.toFixed(1)}%`, detail: '按长度缩短幅度计算' },
    ],
    findings,
    plot: { title: '各条试绳的长度变化', unit: '%', variant: 'range', marks: data.map(row => ({ label: row.item.name, value: row.shrinkage, limit: row.shrinkage < 0 ? -lengthLimit : lengthLimit, group: row.item.group })) },
  }
}
