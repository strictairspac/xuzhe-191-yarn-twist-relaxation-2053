<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { planContinuation } from '../domain/cutting'
import ResultPanel from '../components/ResultPanel.vue'
import ContinuationPanel from '../components/ContinuationPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const ropeAvailable = ref(1010)
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
// 交接页最新一张已签发的早课首单
const latestSignedRun = computed(() => {
  const signedId = app.state.handoffs[0]?.runId
  return signedId ? app.state.runs.find(row => row.id === signedId) : undefined
})
const continuation = computed(() => {
  const signedRun = latestSignedRun.value
  const signedHandoff = app.state.handoffs[0]
  if (!signedRun || !signedHandoff) return undefined
  const ids = signedRun.inputs.map(entry => entry.split(' · ').pop() ?? '')
  const items = app.state.items.filter(item => ids.includes(item.id))
  // 首单定格下料长：优先取签发凭证里冻结的值；旧凭证回退到演算快照指标
  let originalCut = Number(signedHandoff.frozenCut)
  if (!Number.isFinite(originalCut)) {
    const metric = signedRun.result.metrics.find(row => row.label === '统一下料长')
    originalCut = Number((metric?.value ?? '').match(/\d+/)?.[0] ?? NaN)
  }
  if (!Number.isFinite(originalCut) || !originalCut) return undefined
  const rope = Number.isFinite(ropeAvailable.value) && ropeAvailable.value > 0 ? ropeAvailable.value : 0
  if (!rope) return undefined
  return planContinuation(items, signedRun.parameters, signedRun.scenario, originalCut, rope)
})
function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="检查输入快照和演算结论，签发后在首单旁直接查看余绳续剪建议。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入</small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.state.role !== 'reviewer'" @click="error = workspace.sign(run.id, note)">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
      </div>
      <div class="result-stack">
        <ResultPanel :result="run.result" />
        <section v-if="latestSignedRun" class="panel">
          <h2>余绳盘点</h2>
          <label class="field"><span>手边净绳长度<small>mm，不计剪口损耗</small></span>
            <input v-model.number="ropeAvailable" type="number" min="1" step="1" />
          </label>
        </section>
        <ContinuationPanel v-if="continuation" :plan="continuation" />
        <section v-else class="empty">尚无已签发首单，或首单选样已被删除，暂不能生成续剪建议。</section>
      </div>
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
