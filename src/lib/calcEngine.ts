import { D, Decimal, CONSTANTS, factorial, Num } from './highPrecision'

type TokenType = 'num' | 'op' | 'lparen' | 'rparen' | 'comma' | 'func' | 'const'

interface Token {
  type: TokenType
  value: string
}

// 运算符优先级（数值越大越优先）
const PREC: Record<string, number> = {
  '+': 2,
  '-': 2,
  '*': 3,
  '/': 3,
  '%': 3,
  'u-': 4,
  '^': 5,
}
const RIGHT_ASSOC: Record<string, boolean> = { '^': true, 'u-': true }
const POSTFIX: Record<string, boolean> = { '!': true }

type FuncImpl = (args: Decimal[]) => Decimal

const FUNCS: Record<string, { arity: number; fn: FuncImpl }> = {
  sqrt: { arity: 1, fn: ([a]) => a.sqrt() },
  cbrt: { arity: 1, fn: ([a]) => a.pow(new Decimal(1).div(3)) },
  exp: { arity: 1, fn: ([a]) => a.exp() },
  ln: { arity: 1, fn: ([a]) => a.ln() },
  log: { arity: 1, fn: ([a]) => a.log() },
  log2: { arity: 1, fn: ([a]) => a.log(2) },
  abs: { arity: 1, fn: ([a]) => a.abs() },
  floor: { arity: 1, fn: ([a]) => a.floor() },
  ceil: { arity: 1, fn: ([a]) => a.ceil() },
  round: { arity: 1, fn: ([a]) => a.round() },
  sign: {
    arity: 1,
    fn: ([a]) => (a.gt(0) ? D(1) : a.lt(0) ? D(-1) : D(0)),
  },
  sin: { arity: 1, fn: ([a]) => D(Math.sin(toRad(a.toNumber()))) },
  cos: { arity: 1, fn: ([a]) => D(Math.cos(toRad(a.toNumber()))) },
  tan: { arity: 1, fn: ([a]) => D(Math.tan(toRad(a.toNumber()))) },
  asin: { arity: 1, fn: ([a]) => D(toDeg(Math.asin(a.toNumber()))) },
  acos: { arity: 1, fn: ([a]) => D(toDeg(Math.acos(a.toNumber()))) },
  atan: { arity: 1, fn: ([a]) => D(toDeg(Math.atan(a.toNumber()))) },
  pow: { arity: 2, fn: ([a, b]) => a.pow(b) },
  hypot: { arity: 2, fn: ([a, b]) => a.pow(2).plus(b.pow(2)).sqrt() },
  min: { arity: 2, fn: ([a, b]) => (a.lt(b) ? a : b) },
  max: { arity: 2, fn: ([a, b]) => (a.gt(b) ? a : b) },
  fact: { arity: 1, fn: ([a]) => factorial(a) },
}

type AngleMode = 'rad' | 'deg'
let angleMode: AngleMode = 'rad'

/** 设置三角函数角度制（'rad' 弧度 / 'deg' 角度）。 */
export function setAngleMode(m: AngleMode): void {
  angleMode = m
}

const toRad = (x: number): number => (angleMode === 'deg' ? (x * Math.PI) / 180 : x)
const toDeg = (x: number): number => (angleMode === 'deg' ? (x * 180) / Math.PI : x)


const FUNC_NAMES = Object.keys(FUNCS)
const CONST_NAMES = Object.keys(CONSTANTS)

/** 词法分析：将表达式字符串拆分为 token 序列。 */
function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const n = input.length

  while (i < n) {
    const ch = input[i]

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++
      continue
    }

    // 数字（含小数与科学计数法）
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i
      let seenDot = false
      let seenExp = false
      while (j < n) {
        const c = input[j]
        if (c >= '0' && c <= '9') {
          j++
        } else if (c === '.' && !seenDot && !seenExp) {
          seenDot = true
          j++
        } else if ((c === 'e' || c === 'E') && !seenExp) {
          seenExp = true
          j++
          if (j < n && (input[j] === '+' || input[j] === '-')) j++
        } else {
          break
        }
      }
      const num = input.slice(i, j)
      if (num === '.' || num.endsWith('.') || /e[+-]?$/.test(num)) {
        throw new Error(`无效的数字：${num}`)
      }
      tokens.push({ type: 'num', value: num })
      i = j
      continue
    }

    // 标识符（函数名 / 常量）
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i
      while (j < n && /[a-zA-Z0-9_]/.test(input[j])) j++
      const word = input.slice(i, j)
      const isFunc = j < n && input[j] === '('
      if (isFunc) {
        if (!FUNC_NAMES.includes(word)) {
          throw new Error(`未知函数：${word}`)
        }
        tokens.push({ type: 'func', value: word })
      } else {
        if (!CONST_NAMES.includes(word)) {
          throw new Error(`未知标识符：${word}`)
        }
        tokens.push({ type: 'const', value: word })
      }
      i = j
      continue
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' })
      i++
      continue
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' })
      i++
      continue
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' })
      i++
      continue
    }
    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }

    throw new Error(`无法识别的字符：${ch}`)
  }

  return tokens
}

/** 将中缀 token 序列转换为后缀（RPN）表达式。 */
function toRPN(tokens: Token[]): Token[] {
  const output: Token[] = []
  const ops: Token[] = []

  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k]
    const prev = tokens[k - 1]

    if (tok.type === 'num' || tok.type === 'const') {
      output.push(tok)
      continue
    }

    if (tok.type === 'func') {
      ops.push(tok)
      continue
    }

    if (tok.type === 'comma') {
      while (ops.length && ops[ops.length - 1].value !== '(') {
        output.push(ops.pop()!)
      }
      if (!ops.length) throw new Error('逗号位置错误')
      continue
    }

    if (tok.type === 'lparen') {
      ops.push(tok)
      continue
    }

    if (tok.type === 'rparen') {
      while (ops.length && ops[ops.length - 1].value !== '(') {
        output.push(ops.pop()!)
      }
      if (!ops.length) throw new Error('括号不匹配')
      ops.pop() // 弹出 '('
      if (ops.length && ops[ops.length - 1].type === 'func') {
        output.push(ops.pop()!)
      }
      continue
    }

    if (tok.type === 'op') {
      // 判断一元运算符
      let value = tok.value
      if (value === '-' || value === '+') {
        const afterStart = prev == null
        const afterOp =
          prev && (prev.type === 'op' || prev.type === 'lparen' || prev.type === 'comma')
        if (afterStart || afterOp) {
          if (value === '-') {
            value = 'u-'
          } else {
            continue // 一元正号忽略
          }
        }
      }

      if (POSTFIX[value]) {
        // 后缀运算符（阶乘）直接入输出
        output.push({ type: 'op', value })
        continue
      }

      const prec = PREC[value]
      while (ops.length) {
        const top = ops[ops.length - 1]
        if (top.type !== 'op') break
        const topPrec = PREC[top.value]
        const higher = topPrec > prec
        const equalRight = topPrec === prec && !RIGHT_ASSOC[value]
        if (higher || equalRight) {
          output.push(ops.pop()!)
        } else {
          break
        }
      }
      ops.push({ type: 'op', value })
      continue
    }
  }

  while (ops.length) {
    const top = ops.pop()!
    if (top.type === 'lparen') throw new Error('括号不匹配')
    output.push(top)
  }

  return output
}

/** 计算后缀表达式，返回高精度结果。 */
function evalRPN(rpn: Token[]): Decimal {
  const stack: Decimal[] = []

  const pop1 = (): Decimal => {
    const v = stack.pop()
    if (v == null) throw new Error('表达式不完整')
    return v
  }

  for (const tok of rpn) {
    if (tok.type === 'num') {
      stack.push(D(tok.value))
    } else if (tok.type === 'const') {
      stack.push(CONSTANTS[tok.value])
    } else if (tok.type === 'func') {
      const def = FUNCS[tok.value]
      const args: Decimal[] = []
      for (let a = 0; a < def.arity; a++) args.unshift(pop1())
      stack.push(def.fn(args))
    } else if (tok.type === 'op') {
      if (tok.value === '!') {
        const a = pop1()
        stack.push(factorial(a))
      } else if (tok.value === 'u-') {
        stack.push(pop1().neg())
      } else {
        const b = pop1()
        const a = pop1()
        switch (tok.value) {
          case '+':
            stack.push(a.plus(b))
            break
          case '-':
            stack.push(a.minus(b))
            break
          case '*':
            stack.push(a.mul(b))
            break
          case '/':
            if (b.isZero()) throw new Error('除数不能为零')
            stack.push(a.div(b))
            break
          case '%':
            if (b.isZero()) throw new Error('模数不能为零')
            stack.push(a.mod(b))
            break
          case '^':
            stack.push(a.pow(b))
            break
          default:
            throw new Error(`未知运算符：${tok.value}`)
        }
      }
    }
  }

  if (stack.length !== 1) {
    throw new Error('表达式不完整或存在多余操作数')
  }
  return stack[0]
}

/** 高精度计算入口：解析并计算表达式字符串。 */
export function evaluate(expression: string): Decimal {
  const trimmed = expression.trim()
  if (!trimmed) throw new Error('表达式为空')
  const tokens = tokenize(trimmed)
  if (tokens.length === 0) throw new Error('表达式为空')
  const rpn = toRPN(tokens)
  return evalRPN(rpn)
}

/** 列出可用函数名（用于 UI 提示）。 */
export function availableFunctions(): string[] {
  return FUNC_NAMES
}

export type { Num }
