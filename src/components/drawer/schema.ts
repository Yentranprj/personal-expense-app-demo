import { toSeriesDate } from '@/lib/recurrence'
import { z } from 'zod'

export const transactionSchema = z.object({
  direction: z.enum(['income', 'expense', 'fund-in', 'fund-out']),
  category_id: z.string().optional(),
  fund_id: z.string().optional(),
  goal_id: z.string().uuid().nullable().optional(),
  investment_account_id: z.string().uuid().nullable().optional(),
  amount: z.number({ error: 'Enter an amount greater than 0' }).int('Enter a whole number').positive('Enter an amount greater than 0'),
  date: z.string().min(1, 'Please select a date'),
  description: z.string().max(255).optional(),
  isRecurring: z.boolean().optional(),
})
  // `when: () => true`: zod skips refinements while another field has an issue. The wizard validates the
  // category/fund step BEFORE the amount exists, so without this the rule never fired until the final Save.
  .refine(
    (d) => !(d.direction === 'income' || d.direction === 'expense') || Boolean(d.category_id),
    { path: ['category_id'], message: 'Please select a category', when: () => true },
  )
  .refine(
    (d) => !(d.direction === 'fund-in' || d.direction === 'fund-out') || Boolean(d.fund_id),
    { path: ['fund_id'], message: 'Please select a fund', when: () => true },
  )

export type TransactionFormValues = z.infer<typeof transactionSchema>

export const defaultValues: Partial<TransactionFormValues> = {
  direction: 'expense',
  date: toSeriesDate(new Date()),
  description: '',
  goal_id: null,
  investment_account_id: null,
  isRecurring: false,
}
