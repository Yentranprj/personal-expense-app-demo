// D-01 (Phase 22): the one field for whole numbers (VND amounts, FIRE multiplier, day of month). Emits number | null, never the formatted string.
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, InputHTMLAttributes, KeyboardEvent, Ref } from 'react'
import { applyWholeNumberEdit, formatWholeNumber, parseWholeNumber } from '@/lib/wholeNumber'
import type { DeleteDirection } from '@/lib/wholeNumber'

export type WholeNumberInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'inputMode'
> & {
  value: number | null | undefined
  onChange: (value: number | null) => void
  ref?: Ref<HTMLInputElement>
}

function toText(value: number | null | undefined): string {
  return value == null ? '' : formatWholeNumber(value)
}

export function WholeNumberInput({ value, onChange, ref, onKeyDown, autoComplete, ...rest }: WholeNumberInputProps) {
  const [text, setText] = useState(() => toText(value))
  const [prevValue, setPrevValue] = useState(value)
  const [editSeq, setEditSeq] = useState(0)
  const pendingCaret = useRef<number | null>(null)
  const lastKey = useRef<DeleteDirection>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  // Adjust state while rendering: follow external value changes only.
  if (value !== prevValue) {
    setPrevValue(value)
    if (parseWholeNumber(text) !== (value ?? null)) setText(toText(value))
  }

  const mergedRef = useCallback(
    (el: HTMLInputElement | null) => {
      inputRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )

  useLayoutEffect(() => {
    const caret = pendingCaret.current
    pendingCaret.current = null
    const el = inputRef.current
    if (caret !== null && el && document.activeElement === el) el.setSelectionRange(caret, caret)
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- editSeq is the trigger: bumped on every change event so the caret is restored even when the text is unchanged
  }, [editSeq])

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const collapsed = e.currentTarget.selectionStart === e.currentTarget.selectionEnd
    if (e.key === 'Backspace' && collapsed) lastKey.current = 'backward'
    else if (e.key === 'Delete' && collapsed) lastKey.current = 'forward'
    else lastKey.current = null
    onKeyDown?.(e)
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const native = e.nativeEvent as InputEvent
    const deleted: DeleteDirection =
      native.inputType === 'deleteContentBackward'
        ? 'backward'
        : native.inputType === 'deleteContentForward'
          ? 'forward'
          : lastKey.current
    lastKey.current = null
    const raw = e.target.value
    const rawCaret = e.target.selectionStart ?? raw.length
    const edit = applyWholeNumberEdit(text, raw, rawCaret, deleted)
    setText(edit.text)
    // Rejected junk (letter, minus): put the caret back exactly where it was, even next to a dot.
    const rejected = edit.text === text && raw.length > text.length
    pendingCaret.current = rejected ? Math.max(0, Math.min(text.length, rawCaret - (raw.length - text.length))) : edit.caret
    setEditSeq((n) => n + 1)
    if (edit.value !== parseWholeNumber(text)) onChange(edit.value)
  }

  return (
    <input
      {...rest}
      ref={mergedRef}
      type="text"
      inputMode="numeric"
      autoComplete={autoComplete ?? 'off'}
      value={text}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
    />
  )
}
