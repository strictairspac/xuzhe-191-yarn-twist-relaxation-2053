<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fields } from '../domain/records'
import type { Item } from '../core/types'
import { useWorkspace } from '../store'
import FieldInput from './FieldInput.vue'

const props = defineProps<{ source: Item; onSave: (item: Item, base?: Item) => string; onRemove: (id: string) => string }>()
const emit = defineEmits<{ close: [] }>()
const app = useWorkspace()
const item = ref({ ...props.source, values: { ...props.source.values } })
// 打开编辑窗时的快照，作为并发保存的三路合并基准（自身在保存前不可变）
const base: Item = { ...props.source, values: { ...props.source.values } }
const confirm = ref(false)
const error = ref('')
const dialog = ref<HTMLElement>()
let previous: HTMLElement | null
// 另一页面（如共用电脑上的第二个标签页）保存过同一记录时给出提示，保存仍按字段合并。
const externalUpdate = computed(() => {
  if (!props.source.id) return undefined
  const latest = app.state.items.find(record => record.id === props.source.id)
  if (!latest || JSON.stringify(latest.values) === JSON.stringify(item.value.values)) return undefined
  return latest
})
onMounted(() => {
  previous = document.activeElement as HTMLElement | null
  dialog.value?.querySelector('input')?.focus()
})
onBeforeUnmount(() => { previous?.focus() })
function finish(message: string) {
  if (message) error.value = message
  else emit('close')
}
function reloadLatest() {
  if (!externalUpdate.value) return
  item.value = { ...externalUpdate.value, values: { ...externalUpdate.value.values } }
  error.value = ''
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="editor-heading">
      <div class="editor-title"><h2 id="editor-heading">{{ source.id ? '编辑记录' : '新增记录' }}</h2><AppButton @click="$emit('close')">关闭</AppButton></div>
      <p v-if="externalUpdate" class="feedback" role="status">
        该记录已在另一页面更新。直接保存会按字段合并，不会覆盖对方修改的其他读数；也可以
        <button type="button" class="text-button" @click="reloadLatest">重读最新值</button>。
      </p>
      <form class="form-grid" novalidate @submit.prevent="finish(onSave(item, base))">
        <label class="field"><span>记录名称</span><input v-model="item.name" /></label>
        <label class="field"><span>记录分组</span><input v-model="item.group" /></label>
        <div class="form-grid compact"><FieldInput v-for="field in fields" :key="field.key" :field="field"
          :value="item.values[field.key] ?? ''" @change="item.values[field.key] = $event" /></div>
        <label class="field"><span>备注</span><textarea v-model="item.note" rows="2" /></label>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <div class="actions action-row"><AppButton primary type="submit">保存记录</AppButton>
          <AppButton v-if="source.id" @click="confirm ? finish(onRemove(item.id)) : (confirm = true)">{{ confirm ? '确认删除' : '删除记录' }}</AppButton>
        </div>
      </form>
    </section>
  </div>
</template>
