import Decimal from 'decimal.js'

// 高精度配置：40 位有效数字，四舍五入，适配金融/银行/大数据场景。
Decimal.set({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -12,
  toExpPos: 30,
  maxE: 9e15,
  minE: -9e15,
})

export { Decimal }

export type Num = Decimal.Value

/** 构造高精度 Decimal 的便捷函数。 */
export function D(value: Num): Decimal {
  return new Decimal(value)
}

export const CONSTANTS: Record<string, Decimal> = {
  pi: new Decimal(Math.PI),
  e: new Decimal(Math.E),
}

export interface FormatOptions {
  /** 固定小数位；为 null 时保留完整精度。 */
  decimals?: number | null
  /** 是否使用千位分隔符。 */
  grouping?: boolean
  /** 分组分隔符，默认 ","。 */
  groupSep?: string
  /** 小数分隔符，默认 "."。 */
  decimalSep?: string
}

/**
 * 将高精度数值格式化为可读字符串。
 * 超过显示范围的极大/极小值会以科学计数法呈现。
 */
export function formatNumber(value: Decimal, opts: FormatOptions = {}): string {
  const { decimals = null, grouping = true, groupSep = ',', decimalSep = '.' } = opts

  let d = value
  if (decimals != null && decimals >= 0) {
    d = d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP)
  }

  const str = d.toString()
  if (str.toLowerCase().includes('e')) {
    return str // 科学计数法直接返回
  }

  const neg = str.startsWith('-')
  let body = neg ? str.slice(1) : str
  let [intPart, fracPart] = body.split('.')

  if (!intPart) intPart = '0'
  if (grouping) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, groupSep)
  }

  let out = fracPart != null ? `${intPart}${decimalSep}${fracPart}` : intPart
  return (neg ? '-' : '') + out
}

/** 将字符串解析为数值数组（用于统计模式的多值输入）。 */
export function parseNumberList(text: string): Decimal[] {
  const parts = text
    .split(/[\s,;，；\n\r\t]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  const result: Decimal[] = []
  for (const p of parts) {
    try {
      result.push(new Decimal(p))
    } catch {
      // 跳过无法解析的片段
    }
  }
  return result
}

/** 阶乘（仅支持非负整数，带上限保护）。 */
export function factorial(n: Decimal): Decimal {
  if (!n.isInteger() || n.isNegative()) {
    throw new Error('阶乘仅支持非负整数')
  }
  const limit = 100000
  if (n.gt(limit)) {
    throw new Error(`阶乘上限为 ${limit}`)
  }
  let res = D(1)
  for (let i = 2; i <= n.toNumber(); i++) {
    res = res.mul(i)
  }
  return res
}
