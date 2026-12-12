import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'dryLength', label: '干样有效长', type: 'number', unit: 'mm', min: 10, max: 3000, step: 0.1 },
  { key: 'relaxedLength', label: '回干有效长', type: 'number', unit: 'mm', min: 10, max: 3000, step: 0.1 },
  { key: 'dryTurns', label: '干样捻回', type: 'number', unit: '回', min: 1, max: 3000, step: 1 },
  { key: 'relaxedTurns', label: '回干捻回', type: 'number', unit: '回', min: 1, max: 3000, step: 1 },
]

export const seedRecords: Item[] = [
  { id: 'hemp-1', name: '细麻一号', group: '手捻麻绳', note: '紧夹后读数', values: { dryLength: 250, relaxedLength: 241, dryTurns: 35, relaxedTurns: 33 } },
  { id: 'hemp-2', name: '细麻二号', group: '手捻麻绳', note: '靠近卷头', values: { dryLength: 250, relaxedLength: 246, dryTurns: 36, relaxedTurns: 36 } },
  { id: 'hemp-3', name: '本色麻三号', group: '手捻麻绳', note: '自然晾放过夜', values: { dryLength: 250, relaxedLength: 232, dryTurns: 34, relaxedTurns: 30 } },
  { id: 'cotton-1', name: '灰棉一号', group: '两股棉绳', note: '中段剪样', values: { dryLength: 250, relaxedLength: 245, dryTurns: 46, relaxedTurns: 45 } },
  { id: 'cotton-2', name: '灰棉二号', group: '两股棉绳', note: '端部回开试验', values: { dryLength: 250, relaxedLength: 245, dryTurns: 45, relaxedTurns: 42 } },
  { id: 'cotton-3', name: '原棉三号', group: '两股棉绳', note: '回干后略伸长', values: { dryLength: 250, relaxedLength: 252, dryTurns: 45, relaxedTurns: 45 } },
]
