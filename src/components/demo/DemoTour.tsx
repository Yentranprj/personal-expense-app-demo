import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { TOUR_STEPS, TOUR_END, TOUR_DONE_KEY, TOUR_START_EVENT, placeCard, dotFor, type TourStep } from './tourSteps'

type Phase = 'closed' | 'invite' | number // number: index into TOUR_STEPS; TOUR_STEPS.length = end card

function readDone(): boolean {
  try {
    return localStorage.getItem(TOUR_DONE_KEY) === '1'
  } catch {
    return false
  }
}

const BTN_BASE = 'rounded-lg px-3.5 py-1.5 text-sm font-semibold pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1'
const BTN_NEXT = `${BTN_BASE} bg-[var(--emerald-700)] text-[var(--text-on-brand)] hover:opacity-90`
const BTN_BACK = `${BTN_BASE} border border-[var(--hairline)] text-[var(--ink)] hover:bg-[var(--surface-soft)]`
const CLOSE_BTN = 'absolute top-2 right-2 inline-flex size-8 pointer-coarse:size-11 items-center justify-center rounded-md text-lg leading-none text-[var(--zinc-500)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]'
// Phone: pinned above the bottom tab bar so it never covers what it talks about.
const PHONE_PIN = 'max-md:inset-x-3 max-md:bottom-[calc(env(safe-area-inset-bottom)+76px)]'

/** Demo-only opt-in tour: invite card on the first visit, then one pulsing dot and one short
 *  card per stop. Non-blocking (no dimming); × or Esc ends it; replay from the demo strip. */
export function DemoTour() {
  const [phase, setPhase] = useState<Phase>(() => (readDone() ? 'closed' : 'invite'))

  const close = useCallback(() => {
    setPhase('closed')
    try {
      localStorage.setItem(TOUR_DONE_KEY, '1')
    } catch {
      // Storage blocked: the invite just shows again next visit.
    }
  }, [])

  useEffect(() => {
    const start = () => setPhase(0)
    window.addEventListener(TOUR_START_EVENT, start)
    return () => window.removeEventListener(TOUR_START_EVENT, start)
  }, [])

  useEffect(() => {
    if (phase === 'closed') return
    const onKey = (e: KeyboardEvent) => {
      // Leave Esc to an open app dialog (e.g. the Add Transaction drawer) first.
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"][data-state="open"]')) close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [phase, close])

  if (phase === 'closed') return null
  if (phase === 'invite') return <Invite onStart={() => setPhase(0)} onClose={close} />
  const isEnd = phase >= TOUR_STEPS.length
  return (
    <Stop
      key={phase}
      step={isEnd ? TOUR_END : TOUR_STEPS[phase]}
      label={isEnd ? null : `${phase + 1} of ${TOUR_STEPS.length}`}
      onBack={phase > 0 && !isEnd ? () => setPhase(phase - 1) : null}
      onNext={isEnd ? close : () => setPhase(phase + 1)}
      nextLabel={isEnd ? 'Got it' : phase === TOUR_STEPS.length - 1 ? 'Done' : 'Next'}
      onClose={close}
    />
  )
}

function Invite({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  return (
    <section
      aria-labelledby="demo-tour-invite"
      className={`fixed z-40 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] shadow-2xl md:right-6 md:bottom-6 md:w-[316px] ${PHONE_PIN}`}
    >
      <div aria-hidden="true" className="flex h-[104px] items-end justify-center bg-linear-135 from-[var(--emerald-100)] to-[var(--blue-100)] md:h-[122px]">
        <div className="w-[200px] rounded-t-xl bg-[var(--canvas)] px-3.5 pt-3 pb-3.5 shadow-lg">
          <p className="text-xs font-semibold tracking-wider text-[var(--zinc-500)]">FREEDOM BOUGHT</p>
          <div className="mt-2 h-[5px] rounded-full bg-[var(--zinc-200)]">
            <div className="h-full w-1/3 rounded-full bg-[var(--emerald-500)]" />
          </div>
          <p className="mt-1.5 text-xs text-[var(--zinc-500)]">months of runway</p>
        </div>
      </div>
      <button type="button" aria-label="Close tour" onClick={onClose} className={`${CLOSE_BTN} bg-[var(--canvas)]`}>×</button>
      <div className="px-[18px] pt-4 pb-[18px]">
        <h2 id="demo-tour-invite" className="text-[17px] font-semibold text-[var(--ink)]">Welcome to the demo</h2>
        <p className="mt-1 mb-3 text-sm text-[var(--body)]">See how many months of freedom your savings buy. It’s all sample data, so <span className="pointer-coarse:hidden">click</span><span className="hidden pointer-coarse:inline">tap</span> anything.</p>
        <button
          type="button"
          onClick={onStart}
          className="rounded-md text-[15px] font-semibold text-[var(--emerald-700)] pointer-coarse:min-h-11 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]"
        >
          Start the tour <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  )
}

interface StopProps {
  step: TourStep
  label: string | null
  onBack: (() => void) | null
  onNext: () => void
  nextLabel: string
  onClose: () => void
}

function Stop({ step, label, onBack, onNext, nextLabel, onClose }: StopProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [box, setBox] = useState<{ left: number; top: number; right: number; bottom: number } | null>(null)
  const [lost, setLost] = useState(false)
  const dotRef = useRef<HTMLSpanElement>(null)
  const cardRef = useRef<HTMLDialogElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  // The tour opens the stop's page by itself (once per stop; the visitor may wander after).
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- run once per stop (component is keyed by step)
  useEffect(() => { if (pathname !== step.path) navigate(step.path) }, [])
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), [])

  // The visitor left this stop's page on their own: end the tour rather than point at the
  // wrong page. "Take the tour" replays it.
  const arrived = useRef(false)
  useEffect(() => {
    if (pathname === step.path) arrived.current = true
    else if (arrived.current) onClose()
  }, [pathname, step.path, onClose])

  // Find the target, scroll it into view once, then follow it (page scroll, resize, late layout).
  useEffect(() => {
    let el: Element | null = null
    let scrolled = false
    let frames = 0
    let raf = 0
    const find = () =>
      Array.from(document.querySelectorAll(`[data-tour="${step.target}"]`)).find((e) => e.getClientRects().length > 0) ?? null
    const tick = () => {
      if (!el?.isConnected) el = find()
      if (el) {
        if (!scrolled) {
          el.scrollIntoView({ block: window.matchMedia('(max-width: 767px)').matches ? 'start' : 'center' })
          scrolled = true
        }
        const r = el.getBoundingClientRect()
        setBox((b) => (b && b.left === r.left && b.top === r.top && b.right === r.right && b.bottom === r.bottom ? b : { left: r.left, top: r.top, right: r.right, bottom: r.bottom }))
        setLost(false)
      } else {
        setBox(null) // target gone (page changed): never leave the dot at a stale spot
        if (++frames > 240) setLost(true) // ~4 s: show the card without a dot rather than nothing
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step.target])

  const dot = box ? dotFor(box, window.innerWidth) : null
  const place = dot ? placeCard(dot, window.innerWidth, window.innerHeight) : null

  // Coordinates come from measuring the page, so they are set as CSS variables (no token can
  // hold them); colours, spacing and type all stay on tokens/classes.
  useLayoutEffect(() => {
    if (!dot || !place) return
    dotRef.current?.style.setProperty('--dx', `${dot.x}px`)
    dotRef.current?.style.setProperty('--dy', `${dot.y}px`)
    const card = cardRef.current
    card?.style.setProperty('--cx', `${place.left}px`)
    card?.style.setProperty('--cy', `${place.top}px`)
    card?.style.setProperty('--co', `${Math.min(Math.max(dot.x - place.left - 6, 16), 296)}px`)
    card?.style.setProperty('--ct', `${Math.max(dot.y - place.top - 6, 12)}px`)
  })

  const where = place
    ? `md:left-[var(--cx)] md:top-[var(--cy)] ${place.side === 'above' ? 'md:-translate-y-full' : ''}`
    : lost
      ? 'md:right-6 md:bottom-6'
      : 'md:right-6 md:bottom-6 md:invisible'
  const caret =
    place?.side === 'right'
      ? '-left-[7px] top-[var(--ct)] border-b border-l'
      : place?.side === 'below'
        ? '-top-[7px] left-[var(--co)] border-t border-l'
        : '-bottom-[7px] left-[var(--co)] border-r border-b'

  return (
    <>
      {dot && (
        <span ref={dotRef} aria-hidden="true" className={`pointer-events-none fixed top-[var(--dy)] left-[var(--dx)] z-40 -translate-x-1/2 -translate-y-1/2 ${dot.small ? 'size-4' : 'size-[22px]'}`}>
          <span className="absolute inset-0 rounded-full bg-[var(--emerald-400)] opacity-60 animate-ping motion-reduce:animate-none" />
          <span className="absolute inset-0 rounded-full border-2 border-[var(--emerald-500)]" />
          <span className={`absolute rounded-full bg-[var(--emerald-500)] ring-2 ring-[var(--canvas)] ${dot.small ? 'inset-[4px]' : 'inset-[5px]'}`} />
        </span>
      )}
      <dialog
        ref={cardRef}
        open
        aria-labelledby="demo-tour-title"
        className={`fixed z-40 m-0 rounded-xl border border-[var(--emerald-300)] bg-[var(--canvas)] px-[18px] pt-4 pb-3.5 shadow-xl md:w-80 ${PHONE_PIN} ${where}`}
      >
        {place && <i aria-hidden="true" className={`absolute size-3 rotate-45 border-[var(--emerald-300)] bg-[var(--canvas)] max-md:hidden ${caret}`} />}
        <button type="button" aria-label="Close tour" onClick={onClose} className={CLOSE_BTN}>×</button>
        <h2 id="demo-tour-title" className="mr-7 text-base font-semibold text-[var(--ink)]">{step.title}</h2>
        <p className="mt-1 mb-3 text-sm text-[var(--body)]">{step.body}</p>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-[var(--zinc-500)]">{label}</span>
          <span className="flex gap-2">
            {onBack && <button type="button" onClick={onBack} className={BTN_BACK}>Back</button>}
            <button ref={nextRef} type="button" onClick={onNext} className={BTN_NEXT}>{nextLabel}</button>
          </span>
        </div>
      </dialog>
    </>
  )
}
