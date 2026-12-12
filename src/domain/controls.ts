import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'target', label: '成品有效长', type: 'number', unit: 'mm', min: 50, max: 3000, step: 1 },
  { key: 'endAllowance', label: '每端另留', type: 'number', unit: 'mm', min: 0, max: 100, step: 1 },
  { key: 'maxLengthChange', label: '长变化限值', type: 'number', unit: '%', min: 0, max: 50, step: 0.1 },
  { key: 'maxTwistChange', label: '捻密变化限值', type: 'number', unit: '%', min: 0, max: 50, step: 0.1 },
]

export const scenarios: Scenario[] = [
  { name: '普通挂件', description: '先核对两种材质最宽松的下料档。', values: { target: 450, endAllowance: 12, maxLengthChange: 8, maxTwistChange: 8 } },
  { name: '束口短绳', description: '让穿孔两侧保持相近的尺寸和手感。', values: { target: 330, endAllowance: 20, maxLengthChange: 3, maxTwistChange: 4 } },
  { name: '分色提绳', description: '长度允许回缩，限制手感由捻密漂移带来的差异。', values: { target: 720, endAllowance: 25, maxLengthChange: 8, maxTwistChange: 3 } },
]
