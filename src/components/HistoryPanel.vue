<script setup lang="ts">
import { history, clearHistory } from '../store/history'

const emit = defineEmits<{ (e: 'use', item: { expr: string }): void }>()

function fmtTime(t: number): string {
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<template>
  <div class="history">
    <div class="head">
      <span>历史记录</span>
      <button v-if="history.length" class="clear" @click="clearHistory">清空</button>
    </div>
    <div v-if="!history.length" class="empty">暂无记录</div>
    <ul v-else class="list">
      <li v-for="(h, i) in history" :key="i" @click="emit('use', { expr: h.expr })">
        <div class="expr">{{ h.expr }}</div>
        <div class="res">{{ h.result }}</div>
        <div class="meta">{{ h.tab }} · {{ fmtTime(h.time) }}</div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.history {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-dim);
  margin-bottom: 6px;
}
.clear {
  font-size: 11px;
  padding: 2px 8px;
}
.empty {
  color: var(--text-dim);
  font-size: 12px;
  text-align: center;
  padding: 20px 0;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  flex: 1;
}
.list li {
  padding: 8px 10px;
  border-radius: 8px;
  margin-bottom: 4px;
  background: var(--panel-2);
  cursor: pointer;
}
.list li:hover {
  background: var(--accent-soft);
}
.expr {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
  color: var(--text-dim);
  word-break: break-all;
}
.res {
  font-size: 14px;
  font-weight: 600;
  color: var(--accent);
  word-break: break-all;
}
.meta {
  font-size: 10px;
  color: var(--text-dim);
  margin-top: 2px;
}
</style>
