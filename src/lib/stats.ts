import { D, Decimal, parseNumberList } from './highPrecision'

/**
 * 统计计算库（面向大数据场景的基础描述性统计）。
 * 所有指标基于 Decimal 高精度运算，避免累计浮点误差。
 */

export interface StatsResult {
  count: number
  sum: Decimal
  mean: Decimal
  median: Decimal
  min: Decimal
  max: Decimal
  range: Decimal
  variancePop: Decimal
  varianceSample: Decimal
  stddevPop: Decimal
  stddevSample: Decimal
  geometricMean: Decimal
  harmonicMean: Decimal
  coefficientOfVariation: Decimal
}

function sortedCopy(xs: Decimal[]): Decimal[] {
  return [...xs].sort((a, b) => a.cmp(b))
}

export function computeStats(xs: Decimal[]): StatsResult {
  const count = xs.length
  if (count === 0) {
    throw new Error('数据为空')
  }

  const sum = xs.reduce((acc, x) => acc.plus(x), D(0))
  const mean = sum.div(count)

  const sorted = sortedCopy(xs)
  const min = sorted[0]
  const max = sorted[count - 1]
  const range = max.minus(min)

  const mid = Math.floor(count / 2)
  const median =
    count % 2 === 1
      ? sorted[mid]
      : sorted[mid - 1].plus(sorted[mid]).div(2)

  const sqDiffSum = xs.reduce((acc, x) => {
    const d = x.minus(mean)
    return acc.plus(d.pow(2))
  }, D(0))

  const variancePop = sqDiffSum.div(count)
  const varianceSample = count > 1 ? sqDiffSum.div(count - 1) : D(0)
  const stddevPop = variancePop.sqrt()
  const stddevSample = varianceSample.sqrt()

  // 几何平均：仅支持全正数
  let geometricMean = D(0)
  if (xs.every((x) => x.gt(0))) {
    const logSum = xs.reduce((acc, x) => acc.plus(x.ln()), D(0))
    geometricMean = logSum.div(count).exp()
  }

  // 调和平均：仅支持全正数
  let harmonicMean = D(0)
  if (xs.every((x) => x.gt(0))) {
    const invSum = xs.reduce((acc, x) => acc.plus(D(1).div(x)), D(0))
    harmonicMean = D(count).div(invSum)
  }

  const coefficientOfVariation = mean.isZero() ? D(0) : stddevSample.div(mean.abs())

  return {
    count,
    sum,
    mean,
    median,
    min,
    max,
    range,
    variancePop,
    varianceSample,
    stddevPop,
    stddevSample,
    geometricMean,
    harmonicMean,
    coefficientOfVariation,
  }
}

/** 从文本解析并统计。 */
export function statsFromText(text: string): StatsResult {
  const xs = parseNumberList(text)
  return computeStats(xs)
}
