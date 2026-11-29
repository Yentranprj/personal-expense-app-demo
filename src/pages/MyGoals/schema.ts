import { z } from 'zod'

export const sinkingGoalSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(50, 'Name must be 50 characters or fewer'),
  target_amount: z.number()
    .int('Must be a whole number')
    .min(1000, 'Target must be at least ₫1.000'),
})

export type SinkingGoalFormValues = z.infer<typeof sinkingGoalSchema>
