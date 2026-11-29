import { X } from '@phosphor-icons/react'
import { toSeriesDate } from '@/lib/recurrence'
import { useState, useEffect } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useUI } from '@/context/UIContext'
import { useFunds } from '@/hooks/useFunds'
import { useUpdateTransaction } from '@/hooks/useTransactions'
import { transactionSchema, defaultValues, type TransactionFormValues } from './schema'
import { StepProgress } from './StepProgress'
import { StepDirection } from './StepDirection'
import { StepCategoryOrFund } from './StepCategoryOrFund'
import { StepGoalPicker } from './StepGoalPicker'
import { StepInvestmentAccountPicker } from './StepInvestmentAccountPicker'
import { StepAmount } from './StepAmount'
import { StepDate } from './StepDate'
import { StepDescription } from './StepDescription'
import { StepSummary } from './StepSummary'
import { DrawerNavButtons } from './DrawerNavButtons'
import { getStepKinds } from './stepKinds'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'

export function AddTransactionDrawer() {
  const { isAddTransactionOpen, closeAddTransaction, editingTransaction } = useUI()
  const [currentStep, setCurrentStep] = useState(1)

  // AUD-04: fund ids only matter while the drawer is open; do not fetch on every page load.
  const { data: funds } = useFunds({ enabled: isAddTransactionOpen })
  const updateMutation = useUpdateTransaction()

  const methods = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      ...defaultValues,
      date: toSeriesDate(new Date()),
    },
  })

  const { control } = methods

  // Determine Sinking fund ID dynamically from useFunds() data
  const sinkingFund = (funds ?? []).find((f) => f.name === 'Sinking')
  const sinkingFundId = sinkingFund?.id
  const investmentFund = (funds ?? []).find((f) => f.name === 'Investment')
  const investmentFundId = investmentFund?.id

  // Show goal picker step IFF fund-in or fund-out AND selected fund=Sinking (D-16)
  const watchedDirection = useWatch({ control, name: 'direction' })
  const watchedFundId = useWatch({ control, name: 'fund_id' })
  const isFundDirection = watchedDirection === 'fund-in' || watchedDirection === 'fund-out'
  const showGoalPicker = isFundDirection && watchedFundId === sinkingFundId && !!sinkingFundId
  const showInvestmentPicker = isFundDirection && watchedFundId === investmentFundId && !!investmentFundId

  const TOTAL_STEPS = showGoalPicker || showInvestmentPicker ? 7 : 6

  // Pre-fill form when editing an existing transaction (D-10)
  // RESEARCH.md Pitfall 3: must use useEffect with [editingTransaction] dependency
  useEffect(() => {
    if (editingTransaction) {
      methods.reset({
        direction: editingTransaction.direction as TransactionFormValues['direction'],
        category_id: editingTransaction.category_id ?? undefined,
        fund_id: editingTransaction.fund_id ?? undefined,
        goal_id: editingTransaction.goal_id ?? null,
        investment_account_id: editingTransaction.investment_account_id ?? null,
        amount: editingTransaction.amount,
        date: editingTransaction.date,
        description: editingTransaction.description ?? '',
      })
    } else {
      methods.reset({
        ...defaultValues,
        date: toSeriesDate(new Date()),
      })
    }
    // oxlint-disable-next-line react/set-state-in-effect -- resets wizard step alongside form reset when a different transaction is opened; part of the same reset pattern below
    setCurrentStep(1)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- RESEARCH.md Pitfall 3: must use useEffect with [editingTransaction] dependency only
  }, [editingTransaction])

  const handleClose = () => {
    closeAddTransaction()
    setTimeout(() => {
      methods.reset({
        ...defaultValues,
        date: toSeriesDate(new Date()),
      })
      setCurrentStep(1)
    }, 300)
  }

  const handleSaveSuccess = () => {
    handleClose()
  }

  // onSave for edit mode — passed to StepSummary as override
  const handleEditSave = editingTransaction
    ? async () => {
        const values = methods.getValues()
        await updateMutation.mutateAsync({
          id: editingTransaction.id,
          payload: {
            direction: values.direction,
            category_id: values.category_id ?? null,
            fund_id: values.fund_id ?? null,
            goal_id: values.goal_id ?? null,
            investment_account_id: values.investment_account_id ?? null,
            amount: values.amount,
            date: values.date,
            description: values.description ?? null,
          },
        })
      }
    : undefined

  const goNext = () => setCurrentStep((s) => Math.min(s + 1, TOTAL_STEPS))
  const goBack = () => setCurrentStep((s) => Math.max(s - 1, 1))

  // Steps are identified by kind (see stepKinds.ts); the pickers insert one step and shift the rest.
  const stepKinds = getStepKinds({ showGoalPicker, showInvestmentPicker })
  const stepKind = stepKinds[currentStep - 1]
  const getStepContent = () => {
    switch (stepKind) {
      case 'direction': return <StepDirection onNext={goNext} />
      case 'categoryOrFund': return <StepCategoryOrFund onNext={goNext} />
      case 'goal': return <StepGoalPicker onNext={goNext} />
      case 'investment': return <StepInvestmentAccountPicker onNext={goNext} />
      case 'amount': return <StepAmount />
      case 'date': return <StepDate />
      case 'description': return <StepDescription onSkip={goNext} />
      case 'summary': return <StepSummary onSaveSuccess={handleSaveSuccess} onSave={handleEditSave} />
      default: return null
    }
  }

  // Back also shows on the final review step (DrawerNavButtons hides Next there) so an earlier step can be fixed.
  const showNavButtons = currentStep >= 2

  const drawerTitle = editingTransaction ? 'Edit Transaction' : 'Add Transaction'

  return (
    <Dialog.Root
      open={isAddTransactionOpen}
      onOpenChange={(open) => {
        if (!open) handleClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] max-w-[calc(100vw-2rem)] max-h-[85dvh] bg-[var(--canvas)] rounded-xl shadow-xl z-50 flex flex-col animate-modal-in focus:outline-none"
          aria-label={drawerTitle}
        >
          <Dialog.Title className="sr-only">{drawerTitle}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {editingTransaction ? 'Edit an existing transaction' : 'Log a new income, expense, or fund movement'}, step by step.
          </Dialog.Description>

          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--zinc-200)] shrink-0">
            <h1 className="text-xl font-bold text-[var(--zinc-900)]">{drawerTitle}</h1>
            <Dialog.Close
              onClick={handleClose}
              aria-label="Close drawer"
              className={`text-[var(--zinc-400)] hover:text-[var(--zinc-600)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded p-1 transition-colors ${TOUCH_TARGET}`}
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6">
            <StepProgress currentStep={currentStep} totalSteps={TOTAL_STEPS} />

            <FormProvider {...methods}>
              {getStepContent()}

              {showNavButtons && (
                <DrawerNavButtons
                  onBack={goBack}
                  onNext={goNext}
                  currentStep={currentStep}
                  totalSteps={TOTAL_STEPS}
                  stepKind={stepKind}
                />
              )}
            </FormProvider>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
