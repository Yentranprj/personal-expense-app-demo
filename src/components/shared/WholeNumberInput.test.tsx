// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WholeNumberInput } from './WholeNumberInput'

afterEach(cleanup)

function Harness({ initial, spy }: { initial: number | null; spy: (v: number | null) => void }) {
  const [v, setV] = useState<number | null>(initial)
  return (
    <WholeNumberInput
      value={v}
      onChange={(n) => {
        spy(n)
        setV(n)
      }}
    />
  )
}

function lastCall(spy: ReturnType<typeof vi.fn>) {
  return spy.mock.calls[spy.mock.calls.length - 1][0]
}

describe('WholeNumberInput', () => {
  it('renders a text input with numeric keypad, no spinbutton', () => {
    render(<WholeNumberInput value={null} onChange={vi.fn()} />)
    const input = screen.getByRole('textbox')
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(screen.queryByRole('spinbutton')).toBeNull()
  })

  it('null and undefined render empty, a number renders grouped', () => {
    const { rerender } = render(<WholeNumberInput value={null} onChange={vi.fn()} placeholder="0" />)
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    rerender(<WholeNumberInput value={undefined} onChange={vi.fn()} placeholder="0" />)
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    rerender(<WholeNumberInput value={50000000} onChange={vi.fn()} placeholder="0" />)
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('50.000.000')
  })

  it('typing groups digits and emits the number', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={null} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.type(input, '50000000')
    expect(input.value).toBe('50.000.000')
    expect(lastCall(spy)).toBe(50000000)
  })

  it('drops letters, minus, dot, comma and e', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={null} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.type(input, 'a-.,e1')
    expect(input.value).toBe('1')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(1)
  })

  it('typing in the middle keeps the caret next to the typed digit', async () => {
    const user = userEvent.setup()
    render(<Harness initial={1000000} spy={vi.fn()} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.type(input, '5', { initialSelectionStart: 1, initialSelectionEnd: 1 })
    expect(input.value).toBe('15.000.000')
    expect(input.selectionStart).toBe(2)
  })

  it('Backspace across a dot removes the digit before it', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={12345} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    input.focus()
    input.setSelectionRange(3, 3)
    await user.keyboard('{Backspace}')
    expect(input.value).toBe('1.345')
    expect(input.selectionStart).toBe(1)
    expect(lastCall(spy)).toBe(1345)
  })

  it('Delete across a dot removes the digit after it', async () => {
    const user = userEvent.setup()
    render(<Harness initial={12345} spy={vi.fn()} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    input.focus()
    input.setSelectionRange(2, 2)
    await user.keyboard('{Delete}')
    expect(input.value).toBe('1.245')
    expect(input.selectionStart).toBe(3)
  })

  it('paste cleans junk', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={null} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.click(input)
    await user.paste('50,000,000 VND')
    expect(input.value).toBe('50.000.000')
    expect(lastCall(spy)).toBe(50000000)
  })

  it('clearing emits null', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={1000} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.clear(input)
    expect(input.value).toBe('')
    expect(lastCall(spy)).toBeNull()
  })

  it('follows external value changes', () => {
    const { rerender } = render(<WholeNumberInput value={1000} onChange={vi.fn()} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.value).toBe('1.000')
    rerender(<WholeNumberInput value={2000} onChange={vi.fn()} />)
    expect(input.value).toBe('2.000')
    rerender(<WholeNumberInput value={null} onChange={vi.fn()} />)
    expect(input.value).toBe('')
  })

  it('mouse wheel does not change the value', () => {
    render(<WholeNumberInput value={1000} onChange={vi.fn()} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    fireEvent.wheel(input, { deltaY: -100 })
    expect(input.value).toBe('1.000')
  })

  it('still calls consumer onKeyDown and onBlur and fills the ref', () => {
    const onKeyDown = vi.fn()
    const onBlur = vi.fn()
    const ref = { current: null as HTMLInputElement | null }
    render(<WholeNumberInput value={1} onChange={vi.fn()} onKeyDown={onKeyDown} onBlur={onBlur} ref={ref} />)
    const input = screen.getByRole('textbox')
    fireEvent.keyDown(input, { key: 'a' })
    fireEvent.blur(input)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(ref.current).toBe(input)
  })

  it('works with fireEvent.change', () => {
    const onChange = vi.fn()
    render(<WholeNumberInput value={null} onChange={onChange} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    fireEvent.change(input, { target: { value: '123000' } })
    expect(input.value).toBe('123.000')
    expect(onChange).toHaveBeenCalledWith(123000)
  })

  it.each(['a', '-'])('rejected key %s keeps the caret and does not emit', async (key) => {
    const user = userEvent.setup()
    const spy = vi.fn()
    render(<Harness initial={1000000} spy={spy} />)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.type(input, key, { initialSelectionStart: 2, initialSelectionEnd: 2 })
    expect(input.value).toBe('1.000.000')
    expect(input.selectionStart).toBe(2)
    expect(spy).not.toHaveBeenCalled()
  })
})
