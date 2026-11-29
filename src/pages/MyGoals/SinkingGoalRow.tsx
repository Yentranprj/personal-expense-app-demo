import { Archive, ArrowCounterClockwise, DotsSixVertical, PencilSimple, Trash } from '@phosphor-icons/react'
import { useState, useRef, useEffect, useId } from 'react'
import { toast } from 'sonner'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { sinkingGoalSchema, type SinkingGoalFormValues } from './schema'
import {
  useUpdateSinkingGoal,
  useDeleteSinkingGoal,
  useArchiveSinkingGoal,
  useUnarchiveSinkingGoal,
  useMoveGoalBalance,
  useWithdrawGoalBalance,
} from '@/hooks/useFunds'
import { fetchLinkedTransactionCount, fetchGoalOnlyRowStats } from '@/queries/funds'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { ProgressBar } from './ProgressBar'
import { goalHue } from './goalHue'
import { GoalActionsMenu, type GoalAction } from './GoalActionsMenu'
import type { SinkingGoalBalance } from '@/types/domain'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { Chip } from '@/components/shared/Chip'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'

const EMPTY_REASSIGN_TARGETS: SinkingGoalBalance[] = []

const ERROR = 'mt-1 text-[13px] text-[var(--rose-600)]'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const BTN_SECONDARY = 'h-9 px-4 rounded-lg text-sm font-medium bg-[var(--canvas)] border border-[var(--hairline)] text-[var(--body)] hover:bg-[var(--surface-soft)] disabled:opacity-50 transition-colors pointer-coarse:min-h-11 ' + FOCUS
const BTN_DESTRUCTIVE = 'h-9 px-4 rounded-lg text-sm font-medium bg-[var(--destructive)] hover:bg-[var(--destructive-hover)] text-[var(--text-on-brand)] disabled:opacity-50 transition-colors pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--destructive)]'
const RADIO_CARD = 'block rounded-lg border px-3 py-2 cursor-pointer transition-colors pointer-coarse:min-h-11 focus-within:ring-2 focus-within:ring-[color:var(--emerald-700)]'

const INPUT = 'h-9 w-full rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--zinc-600)] ' + FOCUS
const BTN_PRIMARY = 'h-9 px-4 rounded-lg text-sm font-medium bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] text-[var(--text-on-brand)] disabled:opacity-50 transition-colors pointer-coarse:min-h-11 ' + FOCUS

function radioCardClass(selected: boolean, disabled: boolean) {
  const state = selected
    ? 'border-[var(--emerald-700)] bg-[var(--emerald-50)] text-[var(--emerald-700)]'
    : 'border-[var(--hairline)] hover:bg-[var(--surface-soft)] text-[var(--ink)]'
  return `${RADIO_CARD} ${state}${disabled ? ' opacity-50 cursor-not-allowed' : ''}`
}

type DeleteChoice = 'move' | 'withdraw' | 'leave'
const CHOICES: { value: DeleteChoice; label: string; helper: string }[] = [
  { value: 'move', label: 'Move to another goal', helper: 'Pick the goal that takes the balance.' },
  { value: 'withdraw', label: 'Withdraw to cash', helper: 'Takes the balance out of the Sinking fund.' },
  { value: 'leave', label: 'Leave it in the Sinking fund', helper: 'The money stays in the fund, but no goal holds it.' },
]

interface SinkingGoalRowProps {
  goal: SinkingGoalBalance
  /** @deprecated unused since Phase 16 (per-goal accent removed); drop together with the SinkingGoalsList call sites. */
  index: number
  /** Archived display mode: no drag handle, no reorder buttons, Unarchive instead of Archive. */
  archived?: boolean
  /** Non-archived goals other than this one — the "move balance to" target options. */
  reassignTargets?: SinkingGoalBalance[]
}

export function SinkingGoalRow({
  goal,
  archived = false,
  reassignTargets = EMPTY_REASSIGN_TARGETS,
}: SinkingGoalRowProps) {
  const [mode, setMode] = useState<'display' | 'editing' | 'deleting'>('display')
  const [linkedCount, setLinkedCount] = useState<number | null>(null)
  const [goalOnly, setGoalOnly] = useState<{ count: number; total: number } | null>(null)
  const [targetGoalId, setTargetGoalId] = useState('')
  const [choice, setChoice] = useState<DeleteChoice | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  // Re-entry guard: the ref blocks a second click in the same tick, the state disables the buttons.
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const [expanded, setExpanded] = useState(false)
  const regionId = useId()

  const updateMutation = useUpdateSinkingGoal()
  const deleteMutation = useDeleteSinkingGoal()
  const archiveMutation = useArchiveSinkingGoal()
  const unarchiveMutation = useUnarchiveSinkingGoal()
  const moveMutation = useMoveGoalBalance()
  const withdrawMutation = useWithdrawGoalBalance()
  const { formatCompact } = useFormatCurrency()

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: goal.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const hue = goalHue(goal.id)
  const pct = goal.target_amount === 0 ? 0 : Math.round(Math.min(goal.balance / goal.target_amount, 1) * 100)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SinkingGoalFormValues>({
    resolver: zodResolver(sinkingGoalSchema),
    defaultValues: { name: goal.name, target_amount: goal.target_amount },
  })

  useEffect(() => {
    if (mode === 'editing') nameInputRef.current?.focus()
  }, [mode])

  function handleEnterEdit() {
    reset({ name: goal.name, target_amount: goal.target_amount })
    setMode('editing')
  }

  function handleCancelEdit() { setMode('display') }

  async function onSave(values: SinkingGoalFormValues) {
    await updateMutation.mutateAsync({ id: goal.id, patch: { name: values.name, target_amount: values.target_amount } })
    setMode('display')
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') handleCancelEdit()
  }

  async function handleDeleteInitiate() {
    if (busyRef.current) return
    busyRef.current = true
    setTargetGoalId('')
    setChoice(null)
    setLoadingDetails(true)
    try {
      const [count, stats] = await Promise.all([fetchLinkedTransactionCount(goal.id), fetchGoalOnlyRowStats(goal.id)])
      setLinkedCount(count)
      setGoalOnly(stats)
      setMode('deleting')
    } catch {
      toast.error("Couldn't load this goal's details. Try again.")
    } finally {
      busyRef.current = false
      setLoadingDetails(false)
    }
  }

  // The mutation hooks already toast and roll back their cache on failure; catching here keeps the
  // dialog open (so the user can retry or cancel) and avoids an unhandled rejection. One action at a time.
  async function runExclusive(action: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      await action()
    } catch { /* handled by hook */ } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function handleConfirmDelete() {
    return runExclusive(() => deleteMutation.mutateAsync({ id: goal.id }))
  }

  function handleMoveAndDelete() {
    const targetGoal = reassignTargets.find(g => g.id === targetGoalId)
    if (!targetGoal) return
    return runExclusive(async () => {
      if (goal.balance > 0) {
        await moveMutation.mutateAsync({
          fromGoalId: goal.id,
          fromGoalName: goal.name,
          toGoalId: targetGoal.id,
          toGoalName: targetGoal.name,
          amount: goal.balance,
        })
      }
      const vars = goal.balance > 0 ? { id: goal.id, movedTo: targetGoal.name } : { id: goal.id }
      await deleteMutation.mutateAsync(vars)
    })
  }

  function handleWithdrawAndDelete() {
    return runExclusive(async () => {
      if (goal.balance > 0) {
        await withdrawMutation.mutateAsync({ goalId: goal.id, goalName: goal.name, amount: goal.balance })
      }
      await deleteMutation.mutateAsync(goal.balance > 0 ? { id: goal.id, withdrawn: true } : { id: goal.id })
    })
  }

  function handleDeleteGoal() {
    if (!hasBalance || choice === 'leave') return handleConfirmDelete()
    if (choice === 'withdraw') return handleWithdrawAndDelete()
    if (choice === 'move') return handleMoveAndDelete()
  }

  const hasBalance = goal.balance > 0
  const deleteDisabled = busy || (hasBalance && (choice === null || (choice === 'move' && !targetGoalId)))

  // Goal-only rows are deleted with the goal, not de-linked, so only fund-linked rows "lose" their goal.
  const fundLinkedCount = (linkedCount ?? 0) - (goalOnly?.count ?? 0)

  const amountInk = archived ? 'text-[var(--zinc-600)]' : 'text-[var(--ink)]'
  const deleteItem: GoalAction = { label: 'Delete', icon: <Trash size={16} aria-hidden="true" />, onSelect: handleDeleteInitiate, disabled: loadingDetails, busy: loadingDetails, danger: true }
  const editItem: GoalAction = { label: 'Edit', icon: <PencilSimple size={16} aria-hidden="true" />, onSelect: handleEnterEdit }
  const menuItems: GoalAction[] = archived
    ? [editItem, { label: 'Unarchive', icon: <ArrowCounterClockwise size={16} aria-hidden="true" />, onSelect: () => unarchiveMutation.mutateAsync(goal.id) }, deleteItem]
    : [
        editItem,
        { label: 'Archive', icon: <Archive size={16} aria-hidden="true" />, onSelect: () => archiveMutation.mutateAsync(goal.id) },
        deleteItem,
      ]

  return (
    <div ref={setNodeRef} style={style} className={isDragging ? 'opacity-50' : undefined}>
      {/* Phone (R-17): 2 lines + tap-to-expand. @2xl: one line handle | dot | name | bar | pct | amounts | menu */}
      <div className={`relative rounded-lg px-4 py-3 ${archived ? 'border border-[var(--hairline)] bg-[var(--canvas)]' : hue.tint}`}>

        {mode === 'editing' ? (
          <form onSubmit={handleSubmit(onSave)}>
            <div className="flex items-start gap-2 flex-wrap">
              <div className="flex-1 min-w-32">
                <input
                  type="text"
                  {...register('name')}
                  ref={(e) => {
                    register('name').ref(e)
                    ;(nameInputRef as React.MutableRefObject<HTMLInputElement | null>).current = e
                  }}
                  placeholder="Name"
                  className={INPUT}
                  onKeyDown={handleKeyDown}
                />
                {errors.name && <p className={ERROR}>{errors.name.message}</p>}
              </div>
              <div className="w-36">
                <Controller
                  name="target_amount"
                  control={control}
                  render={({ field }) => (
                    <WholeNumberInput
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onBlur={field.onBlur}
                      onChange={(v) => field.onChange(v ?? undefined)}
                      placeholder="Target (₫)"
                      className={INPUT}
                      onKeyDown={handleKeyDown}
                    />
                  )}
                />
                {errors.target_amount && <p className={ERROR}>{errors.target_amount.message}</p>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={BTN_PRIMARY}
                >
                  {isSubmitting ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className={BTN_SECONDARY}
                >
                  Discard edits
                </button>
              </div>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 @2xl:flex-nowrap">
              {/* Drag handle on every width (R-25): the only reorder control; touch-none so only the handle captures touch and the row still scrolls. */}
              {!archived && (
                <button
                  type="button"
                  aria-label="Drag to reorder"
                  className={`relative z-10 shrink-0 p-1 rounded text-[var(--zinc-400)] hover:text-[var(--zinc-500)] cursor-grab active:cursor-grabbing touch-none transition-colors ${FOCUS} ${TOUCH_TARGET}`}
                  {...attributes}
                  {...listeners}
                >
                  <DotsSixVertical size={16} weight="bold" aria-hidden="true" />
                </button>
              )}

              {!archived && <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${hue.bg}`} />}

              <span className={`min-w-0 flex-1 break-words @2xl:truncate text-[15px] leading-6 @2xl:text-base font-medium ${amountInk} @2xl:flex-none @2xl:w-48`}>{goal.name}</span>
              {archived && <Chip tone="neutral">Archived</Chip>}

              <span className={`shrink-0 text-[15px] @2xl:text-base @2xl:order-2 @2xl:w-14 @2xl:text-right font-bold leading-none tabular-nums ${archived ? 'text-[var(--zinc-600)]' : hue.text}`}>
                {pct}%
              </span>

              <div className="relative z-10 focus-within:z-30 @2xl:order-4">
                <GoalActionsMenu label={goal.name} items={menuItems} />
              </div>

              {/* Phone line 2: full-width bar under the whole row (handle now sits first, R-25) */}
              <div className="basis-full @2xl:order-1 @2xl:basis-auto @2xl:flex-1">
                <ProgressBar
                  value={goal.target_amount === 0 ? 0 : goal.balance / goal.target_amount}
                  colorClass={archived ? 'bg-[var(--progress-fill-muted)]' : hue.bg}
                  trackClassName={archived ? undefined : hue.track}
                  heightClass="h-1"
                />
              </div>

              <div className="hidden @2xl:block @2xl:order-3 @2xl:w-36 @2xl:text-right">
                <p className={`text-base font-bold tabular-nums ${amountInk}`}>{formatCompact(goal.balance)}</p>
                <p data-allow-inline-figure className="text-[13px] tabular-nums text-[var(--zinc-600)]">
                  <span>Target</span> <span>{formatCompact(goal.target_amount)}</span>
                </p>
              </div>
            </div>

            {/* Phone tap-to-expand stat blocks. Collapsed = hidden, expanded = grid. */}
            <div id={regionId} className={`${expanded ? 'grid' : 'hidden'} @2xl:hidden mt-3 grid-cols-2 gap-4`}>
              <div>
                <p className="text-[13px] text-[var(--zinc-600)]">Saved</p>
                <p className={`text-[15px] leading-6 font-bold tabular-nums ${amountInk}`}>{formatCompact(goal.balance)}</p>
              </div>
              <div>
                <p className="text-[13px] text-[var(--zinc-600)]">Target</p>
                <p className={`text-[15px] leading-6 font-bold tabular-nums ${amountInk}`}>{formatCompact(goal.target_amount)}</p>
              </div>
            </div>

            {/* Last in the surface so it paints over ProgressBar's relative root; the menu (z-10) stays above it */}
            <button
              type="button"
              aria-label={`Show saved and target for ${goal.name}`}
              aria-expanded={expanded}
              aria-controls={regionId}
              onClick={() => setExpanded(v => !v)}
              className={`absolute inset-0 rounded-lg @2xl:hidden ${FOCUS}`}
            />
          </>
        )}
      </div>

      <AlertDialog.Root
        open={mode === 'deleting'}
        onOpenChange={(open) => { if (!open && !busyRef.current) setMode('display') }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <AlertDialog.Content
            onEscapeKeyDown={(e) => { if (busyRef.current) e.preventDefault() }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-[var(--canvas)] border border-[var(--hairline)] rounded-xl p-6 w-[420px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto focus:outline-none"
          >
            <AlertDialog.Title className="text-sm font-bold text-[var(--ink)]">
              Delete "{goal.name}"?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-1 text-sm text-[var(--body)]">
              {hasBalance ? 'Choose where the balance goes.' : "This can't be undone."}
            </AlertDialog.Description>
            {hasBalance && (
              <div className="mt-3">
                <p className="text-[13px] text-[var(--zinc-600)]">Balance</p>
                <p className="text-[17px] font-bold text-[var(--ink)] tabular-nums">{formatCompact(goal.balance)}</p>
              </div>
            )}

            {hasBalance && (
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- radio-card group, <fieldset> has no radiogroup semantics
              <div role="radiogroup" aria-label="Where the balance goes" className="mt-4 flex flex-col gap-2">
                {CHOICES.map(({ value, label, helper }) => {
                  const noTargets = value === 'move' && reassignTargets.length === 0
                  return (
                    <label key={value} className={radioCardClass(choice === value, busy || noTargets)}>
                      <input
                        type="radio"
                        name={`delete-choice-${goal.id}`}
                        className="sr-only"
                        checked={choice === value}
                        onChange={() => setChoice(value)}
                        disabled={busy || noTargets}
                      />
                      <span className={`block text-sm font-medium ${choice === value ? 'text-[var(--emerald-700)]' : 'text-[var(--ink)]'}`}>{label}</span>
                      <span className="block text-[13px] text-[var(--zinc-600)]">
                        {noTargets ? 'No other active goals to move to.' : helper}
                      </span>
                    </label>
                  )
                })}
              </div>
            )}

            {hasBalance && choice === 'move' && (
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- radio-card group, <fieldset> has no radiogroup semantics
              <div role="radiogroup" aria-label="Move balance to" className="mt-2 ml-4 flex flex-col gap-2 max-h-48 overflow-y-auto">
                {reassignTargets.map((t) => (
                  // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- input is nested; text comes from {t.name}
                  <label key={t.id} className={radioCardClass(targetGoalId === t.id, busy)}>
                    <input
                      type="radio"
                      name={`move-target-${goal.id}`}
                      className="sr-only"
                      checked={targetGoalId === t.id}
                      onChange={() => setTargetGoalId(t.id)}
                      disabled={busy}
                    />
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{t.name}</span>
                      <span className="shrink-0 text-[13px] tabular-nums text-[var(--zinc-600)]">
                        {formatCompact(t.balance)} / {formatCompact(t.target_amount)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            {(fundLinkedCount > 0 || (goalOnly && goalOnly.count > 0)) && (
              <div className="mt-4 space-y-1 text-[13px] text-[var(--zinc-600)]">
                {fundLinkedCount > 0 && (
                  <p>{`${fundLinkedCount} transaction${fundLinkedCount === 1 ? '' : 's'} will lose their goal label.`}</p>
                )}
                {goalOnly && goalOnly.count > 0 && (
                  <p>{`Also removes ${goalOnly.count} goal ${goalOnly.count === 1 ? 'assignment' : 'assignments'} (${formatCompact(goalOnly.total)}).`}</p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              {!archived && (
                <button
                  type="button"
                  className={`${BTN_SECONDARY} mr-auto`}
                  disabled={busy}
                  onClick={() => runExclusive(async () => { await archiveMutation.mutateAsync(goal.id); setMode('display') })}
                >
                  Archive instead
                </button>
              )}
              <AlertDialog.Cancel asChild>
                <button type="button" className={BTN_SECONDARY} disabled={busy}>Keep</button>
              </AlertDialog.Cancel>
              <button type="button" className={BTN_DESTRUCTIVE} disabled={deleteDisabled} onClick={handleDeleteGoal}>
                {busy ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
