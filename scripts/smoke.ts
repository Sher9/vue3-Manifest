import { evaluate } from '../src/lib/calcEngine'
import { futureValue, loanPayment, npv, irr } from '../src/lib/financial'
import { computeStats } from '../src/lib/stats'
import { D } from '../src/lib/highPrecision'

function show(label: string, v: string) {
  console.log(label.padEnd(34), v)
}

show('0.1 + 0.2', evaluate('0.1+0.2').toString())
show('2 ^ 10', evaluate('2^10').toString())
show('sqrt(2)^2', evaluate('sqrt(2)^2').toFixed(20))
show('unary -2^3', evaluate('-2^3').toString())
show('100000*(1+0.06/12)^120', evaluate('100000*(1+0.06/12)^120').toString())
show('FV(100000,0.5%/mo,120)', futureValue(D(100000), D(0.06).div(12), 120).toString())
show('loanPMT(1e6,4.9%/12,360)', loanPayment(D(1000000), D(0.049).div(12), 360).toString())
const cf = ['-1000', '300', '400', '500'].map((s) => D(s))
show('NPV(8%, cf)', npv(D(0.08), cf).toString())
show('IRR(cf)', (irr(cf) as any).toString())
const s = computeStats(['12.5', '18.3', '11.2', '19.8', '15.6', '22.1', '9.4', '17.0'].map((x) => D(x)))
show('mean', s.mean.toString())
show('stddev(sample)', s.stddevSample.toFixed(6))
show('median', s.median.toString())
