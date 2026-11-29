import { z } from 'zod'

export const investmentAccountSchema = z.object({
  name: z.string()
    .min(1, 'Account name is required.')
    .max(50, 'Name must be 50 characters or fewer'),
})

export type InvestmentAccountFormValues = z.infer<typeof investmentAccountSchema>
