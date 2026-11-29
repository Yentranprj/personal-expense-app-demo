import type { Database } from '@/types/database'

type CategoryRow = Database['public']['Tables']['categories']['Row']
type FundRow = Database['public']['Tables']['funds']['Row']
type SettingsRow = Database['public']['Tables']['settings']['Row']
type InvestmentAccountRow = Database['public']['Tables']['investment_accounts']['Row']
type SinkingGoalRow = Database['public']['Tables']['sinking_goals']['Row']
type RecurringSeriesRow = Database['public']['Tables']['recurring_series']['Row']
type TransactionRow = Database['public']['Tables']['transactions']['Row']

// All dates are anchored to today at module evaluation — a hardcoded calendar year
// would make the demo stale the moment it shipped (D-12).
const TODAY = new Date()
const MONTHS_OF_HISTORY = 24 // D-12: 24 consecutive months ending this month, always spans 2+ calendar years

// Format local date components directly — do NOT round-trip through
// toISOString(), which converts to UTC first. All dates here are constructed
// at local midnight (new Date(year, month, day)); for any positive-UTC-offset
// timezone (including Asia/Ho_Chi_Minh, the exact locale this fixture targets),
// that conversion silently rolls the date back one day.
function iso(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function monthStart(monthsAgo: number): Date {
  return new Date(TODAY.getFullYear(), TODAY.getMonth() - monthsAgo, 1)
}

// Current month is clamped to today so the fixture never contains future-dated rows.
function dateInMonth(monthsAgo: number, day: number): Date {
  const d = monthsAgo === 0 ? Math.min(day, TODAY.getDate()) : day
  return new Date(TODAY.getFullYear(), TODAY.getMonth() - monthsAgo, d)
}

function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

// Next future occurrence of a given day-of-month, relative to today.
function nextOccurrence(day: number): Date {
  const candidate = new Date(TODAY.getFullYear(), TODAY.getMonth(), day)
  if (candidate <= TODAY) return new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, day)
  return candidate
}

// Deterministic PRNG (so resetMockStore() is byte-identical and tests are stable).
// Hand-rolled mulberry32 — no dependency needed for one small generator.
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(17_2026) // fixed seed — deterministic fixture

function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min
}

export const FUND_IDS = {
  emergency: 'fund-emergency',
  sinking: 'fund-sinking',
  investment: 'fund-investment',
} as const

// Matches the app's actual seed categories exactly (supabase/seed.sql) — 6 expense +
// 3 income, not an invented richer taxonomy. The demo should represent the product.
export const CATEGORY_IDS = {
  dailyLiving: 'cat-daily-living',
  eatingOut: 'cat-eating-out',
  mustPaid: 'cat-must-paid',
  transport: 'cat-transport',
  onlineShopping: 'cat-online-shopping',
  others: 'cat-others',
  education: 'cat-education',
  subscription: 'cat-subscription',
  entertainment: 'cat-entertainment',
  social: 'cat-social',
  beautyCare: 'cat-beauty-care',
  home: 'cat-home',
  salary: 'cat-salary',
  bonus: 'cat-bonus',
  otherIncome: 'cat-other-income',
} as const

const INVESTMENT_ACCOUNT_IDS = {
  tmef: 'inv-tmef',
  akbf: 'inv-akbf',
  vietfirst: 'inv-vietfirst',
  hv30: 'inv-hv30',
} as const

const SINKING_GOAL_IDS = {
  laptop: 'goal-laptop',
  danang: 'goal-danang',
  motorbike: 'goal-motorbike',
  oldCamera: 'goal-oldcamera',
} as const

const SEED_CREATED_AT = `${iso(monthStart(MONTHS_OF_HISTORY))}T00:00:00Z`

export const seedCategories: CategoryRow[] = [
  { id: CATEGORY_IDS.dailyLiving, name: 'Daily living', direction: 'expense', is_must_have: true, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.eatingOut, name: 'Eating out', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.mustPaid, name: 'Must paid', direction: 'expense', is_must_have: true, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.transport, name: 'Transport', direction: 'expense', is_must_have: true, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.onlineShopping, name: 'Online shopping', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.others, name: 'Miscellaneous', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.education, name: 'Education', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.subscription, name: 'Subscription', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.entertainment, name: 'Entertainment', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.social, name: 'Social', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.beautyCare, name: 'Beauty & care', direction: 'expense', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.home, name: 'Home', direction: 'expense', is_must_have: true, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.salary, name: 'Salary', direction: 'income', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.bonus, name: 'Bonus', direction: 'income', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
  { id: CATEGORY_IDS.otherIncome, name: 'Other income', direction: 'income', is_must_have: false, created_at: SEED_CREATED_AT, archived_at: null },
]

// Names are exactly 'Emergency' / 'Sinking' / 'Investment' (no "Fund" suffix) — every
// consumer (useDerivedMetrics, Dashboard, Analytics, AddTransactionDrawer, etc.) matches
// fund rows by this exact string; a longer display-style name silently zeroes every
// derived balance (Rule 1 fix, found while building funds.ts in 17-03).
export const seedFunds: FundRow[] = [
  { id: FUND_IDS.emergency, name: 'Emergency', goal_amount: 180_000_000, created_at: SEED_CREATED_AT },
  { id: FUND_IDS.sinking, name: 'Sinking', goal_amount: null, created_at: SEED_CREATED_AT },
  { id: FUND_IDS.investment, name: 'Investment', goal_amount: null, created_at: SEED_CREATED_AT },
]

// D-11: fictional — deliberately NOT a user's birthdate.
export const seedSettings: SettingsRow = {
  id: 1,
  fire_multiplier: 25,
  fire_goal_override: null,
  usd_exchange_rate: 25_400,
  starting_balance: 42_000_000,
  birthdate: '1996-04-18',
  emergency_fund_id: FUND_IDS.emergency,
  sinking_fund_id: FUND_IDS.sinking,
  investment_fund_id: FUND_IDS.investment,
}

// D-14: realistic Vietnamese fund types, fictional account names — current-value tracking
// was removed from this app (STATE.md Phase 8 / REQUIREMENTS Out of Scope).
export const seedInvestmentAccounts: InvestmentAccountRow[] = [
  { id: INVESTMENT_ACCOUNT_IDS.tmef, name: 'Trường Minh Equity Fund (TMEF)', created_at: SEED_CREATED_AT, current_value: null, current_value_updated_at: null },
  { id: INVESTMENT_ACCOUNT_IDS.akbf, name: 'An Khang Bond Fund (AKBF)', created_at: SEED_CREATED_AT, current_value: null, current_value_updated_at: null },
  { id: INVESTMENT_ACCOUNT_IDS.vietfirst, name: 'VietFirst Bank 12-month Term Deposit', created_at: SEED_CREATED_AT, current_value: null, current_value_updated_at: null },
  { id: INVESTMENT_ACCOUNT_IDS.hv30, name: 'Hải Vân VN30 Index ETF (HV30)', created_at: SEED_CREATED_AT, current_value: null, current_value_updated_at: null },
]

// D-13 edge cases: Laptop nearly complete, Đà Nẵng/Motorbike mid-progress, Old camera archived.
export const seedSinkingGoals: SinkingGoalRow[] = [
  { id: SINKING_GOAL_IDS.laptop, name: 'Laptop replacement', target_amount: 45_000_000, sort_order: 0, archived_at: null, created_at: SEED_CREATED_AT },
  { id: SINKING_GOAL_IDS.danang, name: 'Đà Nẵng trip', target_amount: 20_000_000, sort_order: 1, archived_at: null, created_at: SEED_CREATED_AT },
  { id: SINKING_GOAL_IDS.motorbike, name: 'Motorbike upgrade', target_amount: 60_000_000, sort_order: 2, archived_at: null, created_at: SEED_CREATED_AT },
  { id: SINKING_GOAL_IDS.oldCamera, name: 'Old camera fund', target_amount: 15_000_000, sort_order: 3, archived_at: `${iso(monthStart(4))}T00:00:00Z`, created_at: SEED_CREATED_AT },
]

// Series descriptions match their recurring transactions so Stop repeating finds them (owner 2026-11-15).
// D-08: one paused series (Streaming Subscription). D-13 (an overdue Apartment rent that popped the
// recurring-review modal on every demo load) reversed by the owner 2026-11-13: nothing is due on open.
export const seedRecurringSeries: RecurringSeriesRow[] = [
  {
    id: 'rec-salary', amount: 49_000_000, category_id: CATEGORY_IDS.salary, created_at: SEED_CREATED_AT,
    day_of_month: 5, description: 'Monthly salary', direction: 'income', fund_id: null, goal_id: null,
    investment_account_id: null, next_due_date: iso(new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 5)), status: 'active',
  },
  {
    id: 'rec-rent', amount: 11_000_000, category_id: CATEGORY_IDS.mustPaid, created_at: SEED_CREATED_AT,
    day_of_month: 1, description: 'Apartment rent', direction: 'expense', fund_id: null, goal_id: null,
    investment_account_id: null, next_due_date: iso(new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 1)), status: 'active',
  },
  {
    id: 'rec-internet', amount: 99_000, category_id: CATEGORY_IDS.subscription, created_at: SEED_CREATED_AT,
    day_of_month: 10, description: 'Cloud Storage Plan', direction: 'expense', fund_id: null, goal_id: null,
    investment_account_id: null, next_due_date: iso(nextOccurrence(10)), status: 'active',
  },
  {
    id: 'rec-fundcontrib', amount: 5_000_000, category_id: null, created_at: SEED_CREATED_AT,
    day_of_month: 8, description: 'Monthly fund contribution', direction: 'fund-in', fund_id: FUND_IDS.investment, goal_id: null,
    investment_account_id: INVESTMENT_ACCOUNT_IDS.tmef, next_due_date: iso(nextOccurrence(8)), status: 'active',
  },
  {
    // D-13: exercises the Settings pause/resume card.
    id: 'rec-streaming', amount: 260_000, category_id: CATEGORY_IDS.subscription, created_at: SEED_CREATED_AT,
    day_of_month: 20, description: 'Streaming Subscription', direction: 'expense', fund_id: null, goal_id: null,
    investment_account_id: null, next_due_date: iso(nextOccurrence(20)), status: 'paused',
  },
]

interface MerchantTemplate {
  category: keyof typeof CATEGORY_IDS
  names: string[]
  min: number
  max: number
  perMonth: [number, number]
  onlyMonthsAgo?: number[]
  isRecurring?: boolean
}

// Generic, fictional merchant texture (D-11) — plain Vietnamese business-category
// names, not slang/informal local-shop naming and not real-world brand names
// (several earlier names coincided with actual companies — Shopee, Lazada,
// Uniqlo, EVN, Sawaco, CGV, VietJet, iCloud — replaced with clearly fictional
// generic equivalents).
const MERCHANT_TEMPLATES: MerchantTemplate[] = [
  { category: 'dailyLiving', names: ['Local Market', 'Convenience Store', 'Fresh Grocery'], min: 150_000, max: 700_000, perMonth: [6, 9] },
  { category: 'eatingOut', names: ['Noodle House', 'Rice Restaurant', 'Grill House', 'Family Restaurant'], min: 80_000, max: 400_000, perMonth: [5, 8] },
  { category: 'eatingOut', names: ['Coffee Shop', 'Local Cafe', 'Corner Coffee'], min: 30_000, max: 90_000, perMonth: [8, 12] },
  { category: 'transport', names: ['Ride-hailing App', 'City Taxi', 'Gas Station'], min: 25_000, max: 300_000, perMonth: [6, 10] },
  { category: 'onlineShopping', names: ['Online Marketplace', 'E-commerce Order', 'Clothing Store'], min: 150_000, max: 2_400_000, perMonth: [2, 4] },
  { category: 'mustPaid', names: ['Electricity Utility', 'Water Utility'], min: 300_000, max: 1_400_000, perMonth: [2, 2] },
  { category: 'dailyLiving', names: ['Pharmacy', 'Medical Clinic'], min: 100_000, max: 1_800_000, perMonth: [0, 2] },
  { category: 'entertainment', names: ['Cinema', 'Entertainment Center'], min: 90_000, max: 450_000, perMonth: [1, 3] },
  { category: 'beautyCare', names: ['Beauty Store', 'Salon Service'], min: 180_000, max: 900_000, perMonth: [1, 2] },
  { category: 'subscription', names: ['Streaming Subscription', 'Cloud Storage Plan'], min: 30_000, max: 260_000, perMonth: [2, 2], isRecurring: true },
  { category: 'others', names: ['Flight Booking', 'Weekend Trip'], min: 1_200_000, max: 6_500_000, perMonth: [1, 1], onlyMonthsAgo: [3, 9, 15, 21] },
  { category: 'social', names: ['Birthday Gift', 'Holiday Gift'], min: 300_000, max: 3_000_000, perMonth: [0, 1] },
  { category: 'mustPaid', names: ['Life Insurance Premium'], min: 1_900_000, max: 1_900_000, perMonth: [1, 1], isRecurring: true },
]

// VND cash transactions rarely land on an arbitrary integer — round to the nearest
// 1,000 VND (the smallest circulating denomination) so amounts read as realistic
// prices, not randomly-precise numbers.
function roundVND(amount: number): number {
  return Math.round(amount / 1_000) * 1_000
}

function evenMonthlyAmounts(target: number, months: number): number[] {
  const base = Math.floor(target / months)
  const amounts: number[] = Array.from({ length: months }, () => base)
  amounts[amounts.length - 1] += target - base * months
  return amounts
}

// Index 0 = oldest month (monthsAgo = MONTHS_OF_HISTORY - 1), last index = current month.
const LAPTOP_AMOUNTS = evenMonthlyAmounts(43_200_000, MONTHS_OF_HISTORY) // -> ~43.2M total (D-13 nearly complete)
const DANANG_AMOUNTS = evenMonthlyAmounts(7_500_000, MONTHS_OF_HISTORY)
const MOTORBIKE_AMOUNTS = evenMonthlyAmounts(14_000_000, MONTHS_OF_HISTORY)

const INVESTMENT_ACCOUNT_ROTATION = [
  INVESTMENT_ACCOUNT_IDS.tmef, INVESTMENT_ACCOUNT_IDS.akbf, INVESTMENT_ACCOUNT_IDS.vietfirst, INVESTMENT_ACCOUNT_IDS.hv30,
]

function findDecemberMonthsAgo(): number {
  for (let m = 0; m < MONTHS_OF_HISTORY; m++) {
    if (monthStart(m).getMonth() === 11) return m
  }
  return 12 // fallback — shouldn't happen across a 24-month window
}
const BONUS_MONTHS_AGO = findDecemberMonthsAgo()

function makeRow(date: Date, fields: Omit<TransactionRow, 'id' | 'created_at' | 'date'>): TransactionRow {
  const d = iso(date)
  return { id: `txn-${txnCounter++}`, date: d, created_at: `${d}T09:00:00Z`, ...fields }
}

let txnCounter = 0
const transactions: TransactionRow[] = []

// ponytail: fixed-seed PRNG expansion, ~700 rows held in memory — fine for a demo, revisit only if the fixture grows past a few thousand rows
for (let monthsAgo = MONTHS_OF_HISTORY - 1; monthsAgo >= 0; monthsAgo--) {
  for (const tpl of MERCHANT_TEMPLATES) {
    const full = tpl.onlyMonthsAgo ? (tpl.onlyMonthsAgo.includes(monthsAgo) ? 1 : 0) : randInt(tpl.perMonth[0], tpl.perMonth[1])
    // Current month is only partly elapsed: scale the count to the days so far (min 1 if the
    // template fires at all) and spread rows over days 1..today instead of piling onto today.
    const occurs = monthsAgo === 0 && full > 0
      ? Math.max(1, Math.round(full * TODAY.getDate() / daysInMonth(TODAY)))
      : full
    const maxDay = monthsAgo === 0 ? TODAY.getDate() : 28
    for (let i = 0; i < occurs; i++) {
      const name = tpl.names[randInt(0, tpl.names.length - 1)]
      transactions.push(makeRow(dateInMonth(monthsAgo, randInt(1, maxDay)), {
        amount: roundVND(randInt(tpl.min, tpl.max)), direction: 'expense', category_id: CATEGORY_IDS[tpl.category],
        description: name, fund_id: null, goal_id: null, investment_account_id: null,
        is_recurring: tpl.isRecurring ?? false,
      }))
    }
  }

  // Rent — realistic mid-history increase (first 12 months of the window lower, then raised).
  // Includes the current month (rec-rent is no longer overdue; its next due date is next month).
  const rentAmount = monthsAgo >= 12 ? 10_500_000 : 11_000_000
  transactions.push(makeRow(dateInMonth(monthsAgo, 1), {
    amount: rentAmount, direction: 'expense', category_id: CATEGORY_IDS.mustPaid, description: 'Apartment rent',
    fund_id: null, goal_id: null, investment_account_id: null, is_recurring: true,
  }))

  // Salary — raise partway through the window.
  const salaryAmount = monthsAgo >= 14 ? 45_000_000 : 49_000_000
  transactions.push(makeRow(dateInMonth(monthsAgo, 5), {
    amount: salaryAmount, direction: 'income', category_id: CATEGORY_IDS.salary, description: 'Monthly salary',
    fund_id: null, goal_id: null, investment_account_id: null, is_recurring: true,
  }))

  // Freelance — roughly 1 month out of 3.
  // Skipped in the over-budget month (6 months ago) so its dip below income is visible.
  if (monthsAgo % 3 === 0 && monthsAgo !== 6) {
    transactions.push(makeRow(dateInMonth(monthsAgo, randInt(10, 25)), {
      amount: roundVND(randInt(4_000_000, 14_000_000)), direction: 'income', category_id: CATEGORY_IDS.otherIncome,
      description: 'Freelance — web build', fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
    }))
  }

  // Year-end Bonus — once, the most recent December inside the window.
  if (monthsAgo === BONUS_MONTHS_AGO) {
    transactions.push(makeRow(dateInMonth(monthsAgo, 20), {
      amount: 45_000_000, direction: 'income', category_id: CATEGORY_IDS.bonus, description: 'Year-end Bonus',
      fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
    }))
  }

  // Interest — once a month.
  transactions.push(makeRow(dateInMonth(monthsAgo, 28), {
    amount: roundVND(randInt(180_000, 420_000)), direction: 'income', category_id: CATEGORY_IDS.otherIncome, description: 'Interest',
    fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
  }))

  // Fund flows
  const mi = MONTHS_OF_HISTORY - 1 - monthsAgo
  transactions.push(makeRow(dateInMonth(monthsAgo, 8), {
    amount: 5_000_000, direction: 'fund-in', category_id: null, description: 'Monthly fund contribution',
    fund_id: FUND_IDS.investment, goal_id: null,
    investment_account_id: INVESTMENT_ACCOUNT_ROTATION[monthsAgo % INVESTMENT_ACCOUNT_ROTATION.length],
    is_recurring: true,
  }))
  transactions.push(makeRow(dateInMonth(monthsAgo, 3), {
    amount: 3_000_000, direction: 'fund-in', category_id: null, description: 'Emergency fund contribution',
    fund_id: FUND_IDS.emergency, goal_id: null, investment_account_id: null, is_recurring: false,
  }))
  transactions.push(makeRow(dateInMonth(monthsAgo, 15), {
    amount: LAPTOP_AMOUNTS[mi], direction: 'fund-in', category_id: null, description: 'Sinking fund: Laptop replacement',
    fund_id: FUND_IDS.sinking, goal_id: SINKING_GOAL_IDS.laptop, investment_account_id: null, is_recurring: false,
  }))
  transactions.push(makeRow(dateInMonth(monthsAgo, 16), {
    amount: DANANG_AMOUNTS[mi], direction: 'fund-in', category_id: null, description: 'Sinking fund: Đà Nẵng trip',
    fund_id: FUND_IDS.sinking, goal_id: SINKING_GOAL_IDS.danang, investment_account_id: null, is_recurring: false,
  }))
  transactions.push(makeRow(dateInMonth(monthsAgo, 17), {
    amount: MOTORBIKE_AMOUNTS[mi], direction: 'fund-in', category_id: null, description: 'Sinking fund: Motorbike upgrade',
    fund_id: FUND_IDS.sinking, goal_id: SINKING_GOAL_IDS.motorbike, investment_account_id: null, is_recurring: false,
  }))

  // Old camera fund: funded once early, fully withdrawn in the month it's archived.
  if (monthsAgo === 20) {
    transactions.push(makeRow(dateInMonth(monthsAgo, 18), {
      amount: 2_400_000, direction: 'fund-in', category_id: null, description: 'Sinking fund: Old camera fund',
      fund_id: FUND_IDS.sinking, goal_id: SINKING_GOAL_IDS.oldCamera, investment_account_id: null, is_recurring: false,
    }))
  }
  if (monthsAgo === 4) {
    transactions.push(makeRow(dateInMonth(monthsAgo, 18), {
      amount: 2_400_000, direction: 'fund-out', category_id: null, description: 'Sinking fund: withdrawn from "Old camera fund"',
      fund_id: FUND_IDS.sinking, goal_id: SINKING_GOAL_IDS.oldCamera, investment_account_id: null, is_recurring: false,
    }))
  }

  // D-13: one slightly-over-budget month — a visible dip in the MoM chart rather than a
  // uniformly positive series.
  if (monthsAgo === 6) {
    transactions.push(makeRow(dateInMonth(monthsAgo, 22), {
      amount: 10_000_000, direction: 'expense', category_id: CATEGORY_IDS.others, description: 'Flight Booking — surprise trip',
      fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
    }))
    transactions.push(makeRow(dateInMonth(monthsAgo, 23), {
      amount: 12_000_000, direction: 'expense', category_id: CATEGORY_IDS.onlineShopping, description: 'Online Marketplace — Lunar New Year haul',
      fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
    }))
  }
}

transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

export const seedTransactions: TransactionRow[] = transactions
