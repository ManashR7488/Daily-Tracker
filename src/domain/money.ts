/**
 * All money is stored as whole paise (₹1 = 100 paise).
 * Integers avoid floating point errors like 0.1 + 0.2 = 0.30000000000000004.
 */
export type Paise = number

const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const withPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** ₹1,23,456 or ₹12.50. Negative values get a leading minus sign. */
export function formatMoney(paise: Paise): string {
  const abs = Math.abs(paise)
  const text = abs % 100 === 0 ? wholeRupees.format(abs / 100) : withPaise.format(abs / 100)
  return paise < 0 ? `−${text}` : text
}

/** Parses one plain number like "120", "12.5", ".5" or "12." into paise. */
export function parseRupees(text: string): Paise | null {
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(text)
  if (!match) return null
  const [, whole, fraction = ''] = match
  if (whole === '' && fraction === '') return null
  const rupees = whole === '' ? 0 : Number(whole)
  const paise = fraction === '' ? 0 : Number(fraction.padEnd(2, '0'))
  return rupees * 100 + paise
}

export const MAX_TERM_DIGITS = 7

/**
 * Evaluates what the user typed on the keypad, e.g. "120+180-20".
 * A trailing operator is ignored so the total stays visible while typing.
 * Returns null when there is nothing valid to show.
 */
export function evaluateAmount(expression: string): Paise | null {
  const expr = expression.replace(/\s/g, '').replace(/−/g, '-').replace(/[+-]$/, '')
  if (expr === '') return null
  const terms = expr.match(/[+-]?[^+-]+/g)
  if (!terms || terms.join('') !== expr) return null
  let total = 0
  for (const term of terms) {
    const sign = term.startsWith('-') ? -1 : 1
    const value = parseRupees(term.replace(/^[+-]/, ''))
    if (value === null) return null
    total += sign * value
  }
  return total
}

export function hasOperator(expression: string): boolean {
  return /[+−-]/.test(expression)
}

export type KeypadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | '+'
  | '−'
  | 'back'
  | 'clear'

/** Applies one keypad press to the expression, refusing input that would make it invalid. */
export function applyKey(expression: string, key: KeypadKey): string {
  if (key === 'clear') return ''
  if (key === 'back') return expression.slice(0, -1)

  const last = expression.at(-1) ?? ''
  const isOperator = (c: string) => c === '+' || c === '−'
  const currentTerm = expression.split(/[+−]/).at(-1) ?? ''

  if (isOperator(key)) {
    if (expression === '') return expression
    if (isOperator(last)) return expression.slice(0, -1) + key
    if (last === '.') return expression.slice(0, -1) + key
    return expression + key
  }

  if (key === '.') {
    if (currentTerm.includes('.')) return expression
    return expression + (currentTerm === '' ? '0.' : '.')
  }

  // Digit
  const [whole, fraction] = currentTerm.split('.')
  if (fraction !== undefined) {
    return fraction.length >= 2 ? expression : expression + key
  }
  if (whole === '0') return expression.slice(0, -1) + key
  if (whole.length >= MAX_TERM_DIGITS) return expression
  return expression + key
}

/** Turns paise back into keypad text, e.g. 45050 -> "450.5". */
export function paiseToInput(paise: Paise): string {
  const rupees = Math.floor(paise / 100)
  const rest = paise % 100
  if (rest === 0) return String(rupees)
  return `${rupees}.${String(rest).padStart(2, '0').replace(/0$/, '')}`
}
