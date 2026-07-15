<script setup lang="ts">
import { ref, computed } from 'vue'
import { statsFromText } from '../lib/stats'
import { formatNumber } from '../lib/highPrecision'
import { settings } from '../store/settings'

const text = ref('12.5, 18.3, 11.2, 19.8, 15.6, 22.1, 9.4, 17.0')

const dec = computed(() => (settings.precision < 0 ? 12 : settings.precision))
const opts = computed(() => ({ decimals: dec.value, grouping: settings.grouping }))

const result = computed(() => {
  try {
    const s = statsFromText(text.value)
    return {
      error: null as string | null,
      rows: [
        { label: '样本量 n', value: s.count.toString() },
        { label: '求和 Σx', value: formatNumber(s.sum, opts.value) },
        { label: '均值 Mean', value: formatNumber(s.mean, opts.value), strong: true },
        { label: '中位数 Median', value: formatNumber(s.median, opts.value) },
        { label: '最小值 Min', value: formatNumber(s.min, opts.value) },
        { label: '最大值 Max', value: formatNumber(s.max, opts.value) },
        { label: '极差 Range', value: formatNumber(s.range, opts.value) },
        { label: '方差(总体)', value: formatNumber(s.variancePop, opts.value) },
        { label: '方差(样本)', value: formatNumber(s.varianceSample, opts.value) },
        { label: '标准差(总体)', value: formatNumber(s.stddevPop, opts.value) },
        { label: '标准差(样本)', value: formatNumber(s.stddevSample, opts.value), strong: true },
        { label: '几何平均', value: formatNumber(s.geometricMean, opts.value) },
        { label: '调和平均', value: formatNumber(s.harmonicMean, opts.value) },
        { label: '变异系数 CV', value: formatNumber(s.coefficientOfVariation, opts.value) },
      ],
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : '计算错误', rows: [] as any[] }
  }
})

function loadSample() {
  text.value = '12.5, 18.3, 11.2, 19.8, 15.6, 22.1, 9.4, 17.0'
}
</script>

<template>
  <div class="stats">
    <label class="lbl">数据（用逗号 / 空格 / 换行分隔）</label>
    <textarea v-model="text" rows="4" placeholder="例如：12.5, 18.3, 11.2, ..."></textarea>
    <button class="sample" @click="loadSample">载入示例</button>

    <div v-if="result.error" class="error">{{ result.error }}</div>
    <div v-else class="result">
      <div v-for="(r, i) in result.rows" :key="i" class="row" :class="{ strong: r.strong }">
        <span class="k">{{ r.label }}</span>
        <span class="v">{{ r.value }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lbl {
  font-size: 12px;
  color: var(--text-dim);
}
textarea {
  width: 100%;
  resize: vertical;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 13px;
}
.sample {
  align-self: flex-start;
  font-size: 12px;
  padding: 4px 12px;
}
.result {
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
}
.row .k {
  color: var(--text-dim);
}
.row .v {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-weight: 500;
  text-align: right;
  word-break: break-all;
}
.row.strong .v {
  color: var(--accent);
  font-weight: 700;
}
.error {
  color: var(--danger);
  font-size: 13px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 8px 12px;
}
</style>
