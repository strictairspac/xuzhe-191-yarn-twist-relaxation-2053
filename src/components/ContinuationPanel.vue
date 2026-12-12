<script setup lang="ts">
import { numberLabel } from '../core/workspace'
import type { CutPlan } from '../domain/cutting'

defineProps<{ plan: CutPlan }>()
</script>

<template>
  <section class="panel continuation" data-testid="continuation">
    <div class="actions">
      <h2>余绳续剪建议</h2>
      <StatusPill tone="good">按最新读数演算</StatusPill>
    </div>
    <p>
      沿用首单「{{ plan.scenario }}」的 {{ plan.rows.length }} 根选样与参数（成品 {{ plan.parameters.target }} mm、
      每端余量 {{ plan.parameters.endAllowance }} mm、长变化限值 {{ plan.parameters.maxLengthChange }}%、
      捻密限值 {{ plan.parameters.maxTwistChange }}%），合格标准不变；净绳 {{ plan.ropeAvailable }} mm，不计剪口损耗。
    </p>

    <div class="metrics">
      <div class="metric"><dt>最短安全下料长</dt><dd><strong>{{ plan.safeCut }} mm</strong><small>合格试条备料长的最大值，整毫米向上取整</small></dd></div>
      <div class="metric"><dt>首单定格下料长</dt><dd><strong>{{ plan.originalCut }} mm</strong><small>签发时的统一下料长，仅作历史对照</small></dd></div>
      <div class="metric"><dt>需复测试条</dt><dd><strong>{{ plan.retestRows.length }} 条</strong><small>{{ plan.retestRows.length ? plan.retestRows.map(row => row.name).join('、') : '本批无需复测' }}</small></dd></div>
    </div>

    <div class="cut-callout" data-testid="cut-callout">
      <h3>续剪定尺：{{ plan.recommendedLength }} mm × {{ plan.recommendedPieces }} 条</h3>
      <p>
        净绳可剪 <strong>{{ plan.recommendedPieces }}</strong> 条，余头 {{ plan.recommendedRemainder }} mm。
        {{ plan.readyTiming }}，<strong>开课时就有绳可发</strong>。
      </p>
      <p v-if="!plan.bothGoalsMet" class="muted">
        本批余绳无法同时满足「开课前发绳」与「两人各一条」：
        挡尺停在 {{ plan.originalCut }} mm 时，{{ plan.ropeAvailable }} mm 净绳只够剪 1 条；
        改成最短安全下料长 {{ plan.safeCut }} mm 虽能剪 2 条，却要移动挡尺、开课后才能剪。
        要保开课发绳，建议本批按 {{ plan.recommendedLength }} mm 剪 1 条，另一条待开课后移挡尺续剪或另领净绳。
      </p>
      <p v-else class="muted">该定尺开课前可剪且够两人各一条。</p>
    </div>

    <div class="table-scroll">
      <table aria-label="续剪定尺对照">
        <thead><tr>
          <th scope="col">续剪定尺</th><th scope="col">可剪条数</th><th scope="col">余头</th><th scope="col">挡尺</th><th scope="col">何时能发</th><th scope="col">两人各一条</th>
        </tr></thead>
        <tbody>
          <tr v-for="option in plan.gaugeOptions" :key="option.length" :aria-selected="option.length === plan.recommendedLength">
            <th scope="row">{{ option.length }} mm <StatusPill v-if="option.length === plan.recommendedLength" tone="good">推荐</StatusPill></th>
            <td>{{ option.pieces }} 条</td>
            <td>{{ option.remainder }} mm</td>
            <td>{{ option.gaugeMoved ? `移动（${plan.originalCut} → ${option.length} mm）` : '不动' }}</td>
            <td>{{ option.readyTiming }}</td>
            <td><StatusPill :tone="option.servesTwo ? 'good' : 'warn'">{{ option.servesTwo ? '够两条' : '只够一条' }}</StatusPill></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="table-scroll">
      <table aria-label="试条最新读数与复测标记">
        <thead><tr>
          <th scope="col">试条</th><th scope="col">干样有效长</th><th scope="col">回干有效长</th>
          <th scope="col">缩率</th><th scope="col">捻密变化</th><th scope="col">单条备料长</th><th scope="col">状态</th>
        </tr></thead>
        <tbody>
          <tr v-for="row in plan.rows" :key="row.id">
            <th scope="row">{{ row.name }}</th>
            <td>{{ row.dryLength }} mm</td>
            <td>{{ row.relaxedLength }} mm</td>
            <td>{{ numberLabel(row.shrinkage) }}%</td>
            <td>{{ numberLabel(row.twistShift) }}%</td>
            <td>{{ row.retest ? '—' : `${row.cut} mm` }}</td>
            <td><StatusPill :tone="row.retest ? 'warn' : 'good'">{{ row.retest ? '复测：' + row.warnings.join('、') : '可用' }}</StatusPill></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="muted">复测试条不参与统一定尺；待复测合格后再纳入下一批续剪。首单已剪批次仍按签发时的 {{ plan.originalCut }} mm 执行，本建议只针对余绳续剪。</p>
  </section>
</template>
