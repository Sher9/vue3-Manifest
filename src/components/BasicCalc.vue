<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { evaluate, availableFunctions } from '../lib/calcEngine'
import { formatNumber } from '../lib/highPrecision'
import { settings } from '../store/settings'
import { addHistory } from '../store/history'
import { pendingExpr } from '../store/ui'

const expr = ref('')
const error = ref('')

interface Key {
  label: string
  insert?: string
  action?: 'back' | 'clear' | 'equals' | 'percent'
  cls?: string
}

const mainKeys: Key[][] = [
  [
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '⌫', action: 'back', cls: 'util' },
    { label: 'AC', action: 'clear', cls: 'util' },
    { label: '÷100', action: 'percent', cls: 'util' },
  ],
  [
    { label: '7', insert: '7' },
    { label: '8', insert: '8' },
    { label: '9', insert: '9' },
    { label: '÷', insert: '/', cls: 'op' },
    { label: '^', insert: '^', cls: 'op' },
  ],
  [
    { label: '4', insert: '4' },
    { label: '5', insert: '5' },
    { label: '6', insert: '6' },
    { label: '×', insert: '*', cls: 'op' },
    { label: '√', insert: 'sqrt(', cls: 'fn' },
  ],
  [
    { label: '1', insert: '1' },
    { label: '2', insert: '2' },
    { label: '3', insert: '3' },
    { label: '−', insert: '-', cls: 'op' },
    { label: 'ln', insert: 'ln(', cls: 'fn' },
  ],
  [
    { label: '0', insert: '0' },
    { label: '.', insert: '.' },
    { label: ',', insert: ',' },
    { label: '+', insert: '+', cls: 'op' },
    { label: '=', action: 'equals', cls: 'eq' },
  ],
]

const fnKeys: string[] = ['sin', 'cos', 'tan', 'log', 'abs', 'fact', 'min', 'max', 'pow', 'pi', 'e']

const preview = computed(() => {
  if (!expr.value.trim()) return ''
  try {
    const r = evaluate(expr.value)
    return formatNumber(r, {
      decimals: settings.precision < 0 ? null : settings.precision,
      grouping: settings.grouping,
    })
  } catch {
    return ''
  }
})

function press(k: Key) {
  if (k.action === 'back') {
    expr.value = expr.value.slice(0, -1)
    error.value = ''
  } else if (k.action === 'clear') {
    expr.value = ''
    error.value = ''
  } else if (k.action === 'percent') {
    applyPercent()
  } else if (k.action === 'equals') {
    compute()
  } else if (k.insert != null) {
    expr.value += k.insert
    error.value = ''
  }
}

function applyPercent() {
  const m = expr.value.match(/(-?\d*\.?\d+(?:[eE][+-]?\d+)?)$/)
  if (!m) return
  const num = m[0]
  const start = m.index ?? 0
  expr.value = expr.value.slice(0, start) + `(${num}/100)`
}

function compute() {
  if (!expr.value.trim()) return
  try {
    const r = evaluate(expr.value)
    addHistory({
      expr: expr.value,
      result: formatNumber(r, {
        decimals: settings.precision < 0 ? null : settings.precision,
        grouping: settings.grouping,
      }),
      tab: '基础',
      time: Date.now(),
    })
    expr.value = r.toString()
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : '计算错误'
  }
}

function insertFn(name: string) {
  expr.value += name.endsWith('(') ? name : name + '('
  error.value = ''
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    compute()
  } else if (e.key === 'Backspace') {
    // 允许输入框默认删除
  }
}

watch(pendingExpr, (v) => {
  if (v) {
    expr.value = v
    error.value = ''
    pendingExpr.value = ''
  }
})
</script>

<template>
  <div class="basic">
    <div class="display">
      <input
        v-model="expr"
        class="expr"
        placeholder="输入表达式，如 100000*(1+0.06/12)^120"
        @keydown="onKey"
        spellcheck="false"
      />
      <div class="preview" :class="{ err: error }">
        <template v-if="error">{{ error }}</template>
        <template v-else>= {{ preview || '0' }}</template>
      </div>
    </div>

    <div class="grid">
      <button
        v-for="(k, i) in mainKeys.flat()"
        :key="i"
        :class="['key', k.cls || 'num']"
        @click="press(k)"
      >
        {{ k.label }}
      </button>
    </div>

    <div class="fnbar">
      <button v-for="f in fnKeys" :key="f" class="fnkey" @click="insertFn(f)">
        {{ f === 'pi' ? 'π' : f === 'e' ? 'e' : f + '(' }}
      </button>
    </div>

    <p class="hint">
      支持函数：{{ availableFunctions().join('、') }}；常量 π、e；运算符 + − × ÷ ^ % 与阶乘 !
    </p>
  </div>
</template>

<style scoped>
.basic {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.display {
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 10px 12px;
}
.expr {
  width: 100%;
  border: none;
  background: transparent;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 15px;
  padding: 2px 0;
}
.preview {
  margin-top: 6px;
  font-size: 20px;
  font-weight: 600;
  text-align: right;
  color: var(--accent);
  word-break: break-all;
  min-height: 26px;
}
.preview.err {
  color: var(--danger);
  font-size: 14px;
  font-weight: 500;
}
.grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.key {
  height: 42px;
  font-size: 16px;
  font-weight: 600;
}
.key.op {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: transparent;
}
.key.eq {
  background: var(--accent);
  color: #fff;
  border-color: transparent;
}
.key.eq:hover {
  background: var(--accent);
  filter: brightness(1.05);
}
.key.fn,
.key.util {
  background: var(--panel-2);
}
.fnbar {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
}
.fnkey {
  height: 34px;
  font-size: 12px;
  background: var(--panel-2);
}
.hint {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--text-dim);
  line-height: 1.5;
}
</style>
