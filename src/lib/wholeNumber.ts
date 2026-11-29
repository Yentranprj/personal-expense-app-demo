export const MAX_WHOLE_NUMBER_DIGITS = 15 // stays below Number.MAX_SAFE_INTEGER (16 digits)

const grouper = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0, useGrouping: true })

export function formatWholeNumber(n: number): string {
  return grouper.format(n)
}

export function parseWholeNumber(text: string): number | null {
  const d = text.replace(/\D/g, '')
  return d === '' ? null : Number(d)
}

export type DeleteDirection = 'backward' | 'forward' | null
export interface WholeNumberEdit {
  text: string
  caret: number
  value: number | null
}

/**
 * D-03: caret is tracked by digit count, not character index, so inserted/removed dots never move it.
 * prevText = text before the edit, rawText/rawCaret = what the input holds right after the browser edit.
 */
export function applyWholeNumberEdit(
  prevText: string,
  rawText: string,
  rawCaret: number,
  deleted: DeleteDirection,
): WholeNumberEdit {
  let digits = rawText.replace(/\D/g, '')
  const prevDigits = prevText.replace(/\D/g, '')
  let digitsBefore = (rawText.slice(0, rawCaret).match(/\d/g) ?? []).length

  // Backspace/Delete that only removed a dot: remove the neighbouring digit instead.
  if (deleted !== null && digits === prevDigits && rawText.length < prevText.length) {
    if (deleted === 'backward' && digitsBefore > 0) {
      digits = digits.slice(0, digitsBefore - 1) + digits.slice(digitsBefore)
      digitsBefore -= 1
    } else if (deleted === 'forward' && digitsBefore < digits.length) {
      digits = digits.slice(0, digitsBefore) + digits.slice(digitsBefore + 1)
    }
  }

  const stripped = digits.replace(/^0+(?=\d)/, '')
  digitsBefore = Math.max(0, digitsBefore - (digits.length - stripped.length))

  if (stripped.length > MAX_WHOLE_NUMBER_DIGITS) {
    return {
      text: prevText,
      caret: Math.max(0, Math.min(prevText.length, rawCaret - (rawText.length - prevText.length))),
      value: parseWholeNumber(prevText),
    }
  }

  const text = stripped === '' ? '' : formatWholeNumber(Number(stripped))
  let caret = 0
  if (digitsBefore > 0) {
    let seen = 0
    for (let i = 0; i < text.length; i++) {
      if (/\d/.test(text[i])) seen += 1
      if (seen === digitsBefore) {
        caret = i + 1
        break
      }
    }
  }
  return { text, caret, value: stripped === '' ? null : Number(stripped) }
}
