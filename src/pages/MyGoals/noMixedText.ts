// Test-only helper (R-16): finds rendered text that mixes a figure into a sentence.
const BLOCK = 'div,p,section,ul,ol,li,h1,h2,h3,h4,h5,h6,form,table'
const SKIP = '[data-allow-inline-figure],[role="dialog"],[role="alertdialog"],[role="tooltip"],[aria-hidden="true"],[class*="group-hover:block"]'
const ALLOWED_WORDS = new Set(['yrs', 'mo', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])
const ALLOWED_TEXT = new Set(['last 6 months'])

export function noMixedText(root: HTMLElement): string[] {
  const bad: string[] = []
  for (const el of root.querySelectorAll('*')) {
    if (el.querySelector(BLOCK) || el.closest(SKIP)) continue
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!/\d/.test(text) || ALLOWED_TEXT.has(text)) continue
    const words = text.match(/[A-Za-z]{2,}/g) ?? []
    if (words.some(w => !ALLOWED_WORDS.has(w.toLowerCase()))) bad.push(text)
  }
  return bad
}
