<script setup lang="ts">
import { ref, computed } from 'vue'
import { D, formatNumber, parseNumberList } from '../lib/highPrecision'
import {
  futureValue,
  loanPayment,
  futureValueAnnuity,
  presentValueAnnuity,
  effectiveAnnualRate,
  npv,
  irr,
  cagr,
  ruleOf72,
  amortizationSchedule,
} from '../lib/financial'
import { settings } from '../store/settings'

interface Field {
  key: string
  label: string
  placeholder: string
  default: string
}
interface ResultLine {
  label: string
  value: string
  strong?: boolean
}
interface ToolResult {
  lines: ResultLine[]
  table?: { head: string[]; rows: string[][] }
}
interface Tool {
  id: string
  label: string
  fields: Field[]
  hint: string
  run: (v: Record<string, string>) => ToolResult
}

const pct = (d: ReturnType<typeof D>) =>
  formatNumber(d.mul(100), { decimals: settings.precision < 0 ? 6 : Math.min(settings.precision, 6), grouping: settings.grouping }) + '%'

const fmt = (d: ReturnType<typeof D>, dec = settings.precision < 0 ? null : settings.precision) =>
  formatNumber(d, { decimals: dec, grouping: settings.grouping })

const tools: Tool[] = [
  {
    id: 'compound',
    label: '复利终值 / 现值',
    hint: '按「每年复利次数」换算每期利率，计算 N 年后的终值及有效年利率。',
    fields: [
      { key: 'pv', label: '现值 PV', placeholder: '100000', default: '100000' },
      { key: 'rate', label: '年利率 (%)', placeholder: '6', default: '6' },
      { key: 'years', label: '年数', placeholder: '10', default: '10' },
      { key: 'm', label: '每年复利次数', placeholder: '12', default: '12' },
    ],
    run: (v) => {
      const pv = D(v.pv)
      const r = D(v.rate).div(100).div(D(v.m))
      const n = D(v.years).mul(D(v.m))
      const fv = futureValue(pv, r, n)
      const ear = effectiveAnnualRate(D(v.rate).div(100), D(v.m))
      return {
        lines: [
          { label: '复利终值 FV', value: fmt(fv), strong: true },
          { label: '总收益', value: fmt(fv.minus(pv)) },
          { label: '有效年利率 EAR', value: pct(ear) },
        ],
      }
    },
  },
  {
    id: 'loan',
    label: '贷款等额本息还款',
    hint: '输入年利率与年限，自动换算每期还款额、还款总额与总利息。',
    fields: [
      { key: 'p', label: '贷款本金', placeholder: '1000000', default: '1000000' },
      { key: 'rate', label: '年利率 (%)', placeholder: '4.9', default: '4.9' },
      { key: 'years', label: '贷款年限', placeholder: '30', default: '30' },
      { key: 'm', label: '每年还款次数', placeholder: '12', default: '12' },
    ],
    run: (v) => {
      const p = D(v.p)
      const r = D(v.rate).div(100).div(D(v.m))
      const n = D(v.years).mul(D(v.m)).toNumber()
      const pmt = loanPayment(p, r, n)
      const total = pmt.mul(n)
      return {
        lines: [
          { label: '每期还款', value: fmt(pmt), strong: true },
          { label: '还款总额', value: fmt(total) },
          { label: '总利息', value: fmt(total.minus(p)) },
        ],
      }
    },
  },
  {
    id: 'annuity',
    label: '年金终值 / 现值',
    hint: '每期固定存入 PMT，计算期末年金终值与现值。',
    fields: [
      { key: 'pmt', label: '每期存入 PMT', placeholder: '2000', default: '2000' },
      { key: 'rate', label: '年利率 (%)', placeholder: '5', default: '5' },
      { key: 'years', label: '年数', placeholder: '20', default: '20' },
      { key: 'm', label: '每年存入次数', placeholder: '12', default: '12' },
    ],
    run: (v) => {
      const pmt = D(v.pmt)
      const r = D(v.rate).div(100).div(D(v.m))
      const n = D(v.years).mul(D(v.m))
      const fva = futureValueAnnuity(pmt, r, n)
      const pva = presentValueAnnuity(pmt, r, n)
      return {
        lines: [
          { label: '年金终值 FVA', value: fmt(fva), strong: true },
          { label: '年金现值 PVA', value: fmt(pva) },
        ],
      }
    },
  },
  {
    id: 'npv',
    label: '净现值 NPV / 内部收益率 IRR',
    hint: '现金流用逗号分隔，首期通常为初始投资（负值）。',
    fields: [
      { key: 'rate', label: '折现率 (%)', placeholder: '8', default: '8' },
      { key: 'cf', label: '现金流 (逗号分隔)', placeholder: '-1000,300,400,500', default: '-1000,300,400,500' },
    ],
    run: (v) => {
      const rate = D(v.rate).div(100)
      const cf = parseNumberList(v.cf)
      if (cf.length < 2) throw new Error('现金流至少需要两个数值')
      const npvVal = npv(rate, cf)
      const irrVal = irr(cf)
      return {
        lines: [
          { label: '净现值 NPV', value: fmt(npvVal), strong: true },
          {
            label: '内部收益率 IRR',
            value: irrVal == null ? '无解（区间内无符号变化）' : pct(irrVal),
            strong: irrVal != null,
          },
          { label: '期数', value: String(cf.length) },
        ],
      }
    },
  },
  {
    id: 'cagr',
    label: '复合年增长率 CAGR',
    hint: '根据期初、期末与年数计算复合年增长率。',
    fields: [
      { key: 'start', label: '期初值', placeholder: '100', default: '100' },
      { key: 'end', label: '期末值', placeholder: '320', default: '320' },
      { key: 'years', label: '年数', placeholder: '8', default: '8' },
    ],
    run: (v) => {
      const g = cagr(D(v.start), D(v.end), D(v.years))
      return { lines: [{ label: '复合年增长率 CAGR', value: pct(g), strong: true }] }
    },
  },
  {
    id: 'ear',
    label: '有效年利率 EAR',
    hint: '将名义年利率按复利次数折算为有效年利率。',
    fields: [
      { key: 'rate', label: '名义年利率 (%)', placeholder: '6', default: '6' },
      { key: 'm', label: '每年复利次数', placeholder: '12', default: '12' },
    ],
    run: (v) => {
      const ear = effectiveAnnualRate(D(v.rate).div(100), D(v.m))
      return { lines: [{ label: '有效年利率 EAR', value: pct(ear), strong: true }] }
    },
  },
  {
    id: 'rule72',
    label: '72 法则（翻倍年限）',
    hint: '估算资金翻倍所需年限。',
    fields: [{ key: 'rate', label: '年利率 (%)', placeholder: '6', default: '6' }],
    run: (v) => {
      const y = ruleOf72(D(v.rate).div(100))
      return { lines: [{ label: '资金翻倍所需年数', value: fmt(y, 2) + ' 年', strong: true }] }
    },
  },
  {
    id: 'amort',
    label: '等额本息摊销计划',
    hint: '生成每期本金 / 利息 / 余额明细（预览前若干期）。',
    fields: [
      { key: 'p', label: '贷款本金', placeholder: '500000', default: '500000' },
      { key: 'rate', label: '年利率 (%)', placeholder: '4.9', default: '4.9' },
      { key: 'years', label: '贷款年限', placeholder: '30', default: '30' },
      { key: 'm', label: '每年还款次数', placeholder: '12', default: '12' },
    ],
    run: (v) => {
      const p = D(v.p)
      const r = D(v.rate).div(100).div(D(v.m))
      const n = D(v.years).mul(D(v.m)).toNumber()
      const rows = amortizationSchedule(p, r, n)
      const totalInterest = rows.reduce((acc, x) => acc.plus(x.interestPaid), D(0))
      const head = ['期', '还款', '本金', '利息', '余额']
      const tableRows = rows.slice(0, 24).map((x) => [
        String(x.period),
        fmt(x.payment, 2),
        fmt(x.principalPaid, 2),
        fmt(x.interestPaid, 2),
        fmt(x.remaining, 2),
      ])
      return {
        lines: [
          { label: '每期还款', value: fmt(rows[0].payment), strong: true },
          { label: '总利息', value: fmt(totalInterest) },
          { label: '总还款', value: fmt(rows[0].payment.mul(n)) },
        ],
        table: { head, rows: tableRows },
      }
    },
  },
]

const toolId = ref('compound')
const activeTool = computed(() => tools.find((t) => t.id === toolId.value)!)

const fieldValues = ref<Record<string, string>>({})
function resetFields() {
  const v: Record<string, string> = {}
  for (const f of activeTool.value.fields) v[f.key] = f.default
  fieldValues.value = v
}
resetFields()

const result = computed<ToolResult | { error: string }>(() => {
  try {
    return activeTool.value.run(fieldValues.value)
  } catch (e) {
    return { error: e instanceof Error ? e.message : '计算错误' }
  }
})

function onToolChange() {
  resetFields()
}
</script>

<template>
  <div class="fin">
    <label class="sel-label">计算工具</label>
    <select v-model="toolId" class="tool-select" @change="onToolChange">
      <option v-for="t in tools" :key="t.id" :value="t.id">{{ t.label }}</option>
    </select>

    <p class="hint">{{ activeTool.hint }}</p>

    <div class="fields">
      <label v-for="f in activeTool.fields" :key="f.key" class="field">
        <span>{{ f.label }}</span>
        <input v-model="fieldValues[f.key]" :placeholder="f.placeholder" />
      </label>
    </div>

    <div v-if="'error' in result" class="error">{{ result.error }}</div>
    <div v-else class="result">
      <div
        v-for="(ln, i) in result.lines"
        :key="i"
        class="line"
        :class="{ strong: ln.strong }"
      >
        <span class="lbl">{{ ln.label }}</span>
        <span class="val">{{ ln.value }}</span>
      </div>

      <table v-if="result.table" class="amt">
        <thead>
          <tr>
            <th v-for="h in result.table.head" :key="h">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, ri) in result.table.rows" :key="ri">
            <td v-for="(c, ci) in row" :key="ci">{{ c }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="result.table" class="hint">仅预览前 {{ result.table.rows.length }} 期。</p>
    </div>
  </div>
</template>

<style scoped>
.fin {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sel-label {
  font-size: 12px;
  color: var(--text-dim);
}
.tool-select {
  width: 100%;
}
.hint {
  margin: 0;
  font-size: 11px;
  color: var(--text-dim);
  line-height: 1.5;
}
.fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  color: var(--text-dim);
}
.field input {
  width: 100%;
}
.result {
  margin-top: 4px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.line {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.line .lbl {
  color: var(--text-dim);
  font-size: 13px;
}
.line .val {
  font-weight: 600;
  font-family: 'SFMono-Regular', Consolas, monospace;
  text-align: right;
  word-break: break-all;
}
.line.strong .val {
  color: var(--accent);
  font-size: 16px;
}
.error {
  color: var(--danger);
  font-size: 13px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 8px 12px;
}
.amt {
  width: 100%;
  border-collapse: collapse;
  margin-top: 4px;
  font-size: 11px;
}
.amt th,
.amt td {
  border: 1px solid var(--border);
  padding: 4px 6px;
  text-align: right;
}
.amt th {
  background: var(--accent-soft);
  color: var(--accent);
}
</style>
