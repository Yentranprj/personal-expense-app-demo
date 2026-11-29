import type { TransactionDirection } from '@/types/domain'

export type ChipTone = TransactionDirection | 'neutral'

export interface DirectionStyle {
  label: string
  tone: ChipTone
  amountClass: string
  borderClass: string
  tileClass: string
  description: string
}

export const DIRECTIONS: Record<TransactionDirection, DirectionStyle> = {
  income: {
    label: 'Income',
    tone: 'income',
    amountClass: 'text-[var(--income)]',
    borderClass: 'border-l-[color:var(--income)]',
    tileClass: 'border-[var(--emerald-500)] bg-[var(--emerald-50)]',
    description: 'Money received',
  },
  expense: {
    label: 'Expense',
    tone: 'expense',
    amountClass: 'text-[var(--expense)]',
    borderClass: 'border-l-[color:var(--expense)]',
    tileClass: 'border-[var(--orange-500)] bg-[var(--orange-50)]',
    description: 'Money spent',
  },
  'fund-in': {
    label: 'Fund In',
    tone: 'fund-in',
    amountClass: 'text-[var(--fund-in)]',
    borderClass: 'border-l-[color:var(--fund-in)]',
    tileClass: 'border-[var(--blue-500)] bg-[var(--blue-50)]',
    description: 'Move money to a fund',
  },
  'fund-out': {
    label: 'Fund Out',
    tone: 'fund-out',
    amountClass: 'text-[var(--fund-out)]',
    borderClass: 'border-l-[color:var(--fund-out)]',
    tileClass: 'border-[var(--purple-500)] bg-[var(--purple-50)]',
    description: 'Withdraw from a fund',
  },
}

export const DIRECTION_ORDER: readonly TransactionDirection[] = ['income', 'expense', 'fund-in', 'fund-out']

export function getDirection(d: string | null | undefined): DirectionStyle | undefined {
  return d && Object.hasOwn(DIRECTIONS, d) ? DIRECTIONS[d as TransactionDirection] : undefined
}

export const CHIP_TONE_CLASSES: Record<ChipTone, string> = {
  income: 'bg-[var(--emerald-100)] text-[var(--emerald-700)]',
  expense: 'bg-[var(--orange-100)] text-[var(--orange-700)]',
  'fund-in': 'bg-[var(--blue-100)] text-[var(--blue-700)]',
  'fund-out': 'bg-[var(--purple-100)] text-[var(--purple-700)]',
  neutral: 'bg-[var(--zinc-100)] text-[var(--zinc-700)]',
}

export const AMOUNT_FALLBACK_CLASS = 'text-[var(--zinc-600)]'
