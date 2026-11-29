import { Circle } from '@phosphor-icons/react'
interface StepProgressProps {
  currentStep: number
  totalSteps: number
}

export function StepProgress({ currentStep, totalSteps }: StepProgressProps) {
  return (
    <div className="flex items-center justify-between mb-6" aria-label={`Step ${currentStep} of ${totalSteps}`}>
      <div className="flex items-center gap-1">
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepNum = i + 1
          const isFilled = stepNum <= currentStep
          return (
            <span
              key={stepNum}
              className={isFilled ? 'text-[var(--emerald-600)] text-sm' : 'text-[var(--zinc-300)] text-sm'}
            >
              <Circle weight={isFilled ? 'fill' : 'regular'} size={12} aria-hidden="true" />
            </span>
          )
        })}
      </div>
      <span className="text-sm text-[var(--zinc-500)]">Step {currentStep} of {totalSteps}</span>
    </div>
  )
}
