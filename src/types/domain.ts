export interface FundBalance {
  id: string
  name: string
  goal_amount: number | null
  balance: number
}

export interface MonthlySummary {
  income: number
  expenses: number
  year: number
  month: number
}

export type TransactionDirection = 'income' | 'expense' | 'fund-in' | 'fund-out'

export interface TransactionFilters {
  dateFrom?: string
  dateTo?: string
  direction?: TransactionDirection
  categoryId?: string
  fundId?: string
  search?: string
  sortBy?: 'date' | 'amount'
  sortOrder?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

export interface SinkingGoalBalance {
  id: string
  name: string
  target_amount: number
  sort_order: number
  balance: number
  archived_at: string | null
}

export interface DerivedMetrics {
  netWorth: number
  fireProgress: number
  fireGoal: number
  // Annualized expenses feeding fireGoal (= annualExpenses * fireMultiplier when not overridden).
  // Lifted out of FireCard's own fireGoal/fireMultiplier back-derivation (2026-09-13 fix) so
  // there is exactly one place that annualizes lifetime.total_expenses.
  annualExpenses: number
  fireMultiplier: number
  isFireGoalOverridden: boolean
  emergencyBalance: number
  sinkingBalance: number
  investmentBalance: number
  monthlyIncome: number
  monthlyExpenses: number
  emergencyMonthsCovered: number
  avgMonthlyExpenses: number
  // Lifetime (all-history) must-have average, kept only for a hover reference on Emergency
  // Fund — avgMonthlyExpenses itself is now a trailing-12-month window, not lifetime.
  lifetimeAvgMonthlyExpenses: number
}

// --- Dashboard types (Phase 6) ---

export interface CategorySpending {
  name: string
  amount: number
}

export interface FundContribution {
  fund: string      // 'Emergency' | 'Sinking' | 'Investment'
  amount: number    // display value, clamped to >= 0
  // Phase 14.1: unclamped signed net (fund-in − fund-out) for the Block 3
  // "Unallocated" invariant math. Clamping here would overcount Unallocated
  // by exactly the clamped-away negative amount (14.1-RESEARCH.md Pitfall 3).
  netSigned: number
}

export interface PeriodTotals {
  income: number
  expense: number
}

// Phase 14.1 / 15.1 - payload for the Dashboard (no prior-period totals since 15.1 D-01).
export interface DashboardPeriodData {
  categorySpending: CategorySpending[]
  fundContributions: FundContribution[]
  latestTransactions: RecentTransaction[]   // period-INDEPENDENT: always the latest N
  totals: PeriodTotals
}

// Compact transaction type for dashboard display (read-only, no edit/delete)
export interface RecentTransaction {
  id: string
  date: string
  description: string | null
  direction: TransactionDirection
  amount: number
  categories: { id: string; name: string; direction: string | null; created_at: string | null } | null
  funds: { id: string; name: string; goal_amount: number | null; created_at: string | null } | null
}

// --- Analytics types (Phase 8) ---

export interface YtdTotals {
  income: number
  expense: number
  net: number
  // (Emergency fund net flow + Sinking fund net flow) / income, YTD. 0 when income is 0.
  // Redefined in Phase 12 (D-20) from the previous (income - expense) / income.
  // The old unrendered DerivedMetrics.savingsRate was removed in Phase 15.1 (AUD-13).
  savingsRate: number
  // Investment fund net flow (fund-in - fund-out) / income, YTD. 0 when income is 0.
  // Named `investmentRateYtd` because the old DerivedMetrics.investmentRate (balance / monthly
  // income, a different formula) existed when this was added; it was removed in Phase 15.1 (AUD-13).
  investmentRateYtd: number
  // Phase 21 D-01/D-02: Investment fund net flow (amount, negatives kept).
  invested: number
  // Phase 21 D-01/D-02: Emergency + Sinking fund net flow (amount, negatives kept).
  saved: number
}

// Phase 21 D-05: monthly net fund flow amounts; null (not 0) when the month has no rows of that kind.
export interface MonthlySavedInvestedPoint {
  month: string
  saved: number | null
  invested: number | null
}

// Phase 21 D-03: mean monthly spend over fully logged completed months; perMonth null when none qualify.
export interface RunRate {
  perMonth: number | null
  monthsCounted: number
}

export interface MonthlySeriesPoint {
  month: string // 'Jan'..'Dec'
  income: number
  expense: number
}

export interface MonthlyCategoryRow {
  month: string
  [categoryName: string]: string | number // categoryName keys are expense amounts for that month
}

export interface CategoryTotal {
  // An expense category name, or the literal 'Other' bucket label (D-05).
  name: string
  // Total expense amount for that category across the whole selected year, in VND.
  amount: number
}

export interface MonthlyRatePoint {
  month: string // 'Jan'..'Dec'
  // (Emergency fund net flow + Sinking fund net flow) for this month / this month's income (D-01).
  // null when the month has no income — the division has no meaningful value.
  // Deliberately null and NOT 0: on a continuous line chart a 0 reads as a real
  // "broke even" month, whereas null renders as a gap. The YTD tiles' 0-on-zero-income
  // convention (YtdTotals.savingsRate / YtdTotals.investmentRateYtd) is unchanged.
  savingsRate: number | null
  // Investment fund net flow for this month / this month's income (D-02). null on
  // zero-income months for the same reason. Negative values are allowed and never
  // clamped (D-03), matching the YTD tiles' negative-rate convention.
  investmentRate: number | null
}

export interface YoyMetric {
  current: number
  prior: number
  // null = no prior-year rows at all (D-16) OR prior-year sum is 0 (D-18, div-by-zero).
  // Both render as an em dash; never '+Infinity%' and never 'New'.
  pctChange: number | null
  // false = the prior-year query returned ZERO ROWS (D-17). A prior year with rows that
  // sum to 0 is a real zero year (priorHasData: true, prior: 0), not missing data.
  priorHasData: boolean
}

export interface YearlySummary {
  ytd: YtdTotals
  monthlySeries: MonthlySeriesPoint[]
  monthlyByCategory: MonthlyCategoryRow[]
  categoryNames: string[] // union of all expense category names with nonzero spend that year, for chart legends
  yoy: {
    currentYear: number // the YearSelector-selected year (D-14)
    priorYear: number // selectedYear - 1 (D-14)
    income: YoyMetric
    expense: YoyMetric
  }
  // Expense categories ranked descending by yearly total: at most the top 5, plus a
  // single 'Other' bucket summing every remaining category (D-05). The 'Other' entry is
  // omitted entirely when the remainder is 0 (i.e. 5 or fewer categories that year).
  topCategories: CategoryTotal[]
  // Exactly 12 entries, Jan..Dec, always present even for months with no transactions
  // (D-01/D-02). Feeds the combined Savings/Investment MoM line chart.
  monthlyRates: MonthlyRatePoint[]
  // Phase 21 D-05: 12 entries Jan..Dec of net saved/invested amounts.
  monthlySavedInvested: MonthlySavedInvestedPoint[]
  // Phase 21 D-06: distinct EXPENSE dates per month (12).
  monthlyLoggedDays: number[]
  // Phase 21 D-03: run-rate over fully logged completed months.
  runRate: RunRate
}
