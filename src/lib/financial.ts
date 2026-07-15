import { D, Decimal } from './highPrecision'

/**
 * 金融计算库（全部基于 Decimal 高精度运算）。
 *
 * 约定：利率参数一律为「每期利率的小数形式」，例如年利率 6% 按月计息时，
 * 每期利率 = 0.06 / 12 = 0.005。
 */

/** 复利终值：FV = PV * (1 + r)^n */
export function futureValue(pv: Decimal, r: Decimal, n: Decimal | number): Decimal {
  return pv.mul(D(1).plus(r).pow(n))
}

/** 复利现值：PV = FV / (1 + r)^n */
export function presentValue(fv: Decimal, r: Decimal, n: Decimal | number): Decimal {
  return fv.div(D(1).plus(r).pow(n))
}

/** 年金终值（期末年金）：FV = PMT * ((1 + r)^n - 1) / r */
export function futureValueAnnuity(pmt: Decimal, r: Decimal, n: Decimal | number): Decimal {
  if (r.isZero()) return pmt.mul(n)
  const f = D(1).plus(r).pow(n)
  return pmt.mul(f.minus(1).div(r))
}

/** 年金现值（期末年金）：PV = PMT * (1 - (1 + r)^-n) / r */
export function presentValueAnnuity(pmt: Decimal, r: Decimal, n: Decimal | number): Decimal {
  if (r.isZero()) return pmt.mul(n)
  const f = D(1).plus(r).pow(n)
  return pmt.mul(D(1).minus(D(1).div(f)).div(r))
}

/** 等额本息每期还款额：PMT = P * r / (1 - (1 + r)^-n) */
export function loanPayment(principal: Decimal, r: Decimal, n: Decimal | number): Decimal {
  if (r.isZero()) return principal.div(n)
  const f = D(1).plus(r).pow(n)
  return principal.mul(r).div(D(1).minus(D(1).div(f)))
}

/** 名义利率转有效年利率：EAR = (1 + i/m)^m - 1 */
export function effectiveAnnualRate(nominal: Decimal, m: Decimal | number): Decimal {
  return D(1).plus(nominal.div(m)).pow(m).minus(1)
}

/** 净现值：NPV = Σ cf_t / (1 + rate)^t */
export function npv(rate: Decimal, cashflows: Decimal[]): Decimal {
  let acc = D(0)
  for (let t = 0; t < cashflows.length; t++) {
    acc = acc.plus(cashflows[t].div(D(1).plus(rate).pow(t)))
  }
  return acc
}

/** 内部收益率（IRR）：二分法求解 NPV(rate)=0。无解时返回 null。 */
export function irr(cashflows: Decimal[], maxIter = 200): Decimal | null {
  if (cashflows.length < 2) return null
  let lo = D(-0.9999)
  let hi = D(10)
  let fLo = npv(lo, cashflows)
  let fHi = npv(hi, cashflows)
  if (fLo.mul(fHi).gt(0)) {
    // 在 [-0.9999, 10] 内无符号变化，尝试扩大上界
    hi = D(100)
    fHi = npv(hi, cashflows)
    if (fLo.mul(fHi).gt(0)) return null
  }
  for (let k = 0; k < maxIter; k++) {
    const mid = lo.plus(hi).div(2)
    const fMid = npv(mid, cashflows)
    if (fMid.abs().lt(1e-12)) return mid
    if (fLo.mul(fMid).lt(0)) {
      hi = mid
      fHi = fMid
    } else {
      lo = mid
      fLo = fMid
    }
  }
  return lo.plus(hi).div(2)
}

/** 复合年增长率：CAGR = (end/start)^(1/periods) - 1 */
export function cagr(start: Decimal, end: Decimal, periods: Decimal | number): Decimal {
  if (start.isZero()) throw new Error('起始值不能为零')
  return end.div(start).pow(D(1).div(periods)).minus(1)
}

/** 翻倍所需年限（72 法则 / 69.3 法则）。rate 为小数形式。 */
export function ruleOf72(rate: Decimal): Decimal {
  if (rate.isZero()) throw new Error('利率不能为零')
  return D(72).div(rate.mul(100))
}

/** 单期还款明细。 */
export interface AmortRow {
  period: number
  payment: Decimal
  principalPaid: Decimal
  interestPaid: Decimal
  remaining: Decimal
}

/** 生成等额本息摊销计划。 */
export function amortizationSchedule(
  principal: Decimal,
  r: Decimal,
  n: number,
): AmortRow[] {
  const pmt = loanPayment(principal, r, n)
  const rows: AmortRow[] = []
  let balance = principal
  for (let t = 1; t <= n; t++) {
    const interest = balance.mul(r)
    let principalPaid = pmt.minus(interest)
    let payment = pmt
    if (t === n) {
      // 末期调整尾差
      principalPaid = balance
      payment = balance.plus(interest)
    }
    balance = balance.minus(principalPaid)
    if (balance.abs().lt(1e-9)) balance = D(0)
    rows.push({
      period: t,
      payment,
      principalPaid,
      interestPaid: interest,
      remaining: balance,
    })
  }
  return rows
}
