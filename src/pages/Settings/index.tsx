import { useSettings } from '@/hooks/useSettings'
import { useCategories } from '@/hooks/useCategories'
import { FireSettingsCard } from './FireSettingsCard'
import { CurrencyCard } from './CurrencyCard'
import { CategoriesCard } from './CategoriesCard'
import { InvestmentAccountsCard } from './InvestmentAccountsCard'
import { RecurringSeriesCard } from './RecurringSeriesCard'
import { ProfileCard } from './ProfileCard'
import { SettingsLoadingSkeleton } from './SettingsLoadingSkeleton'

export function SettingsPage() {
  const { data: settings, isLoading: settingsLoading } = useSettings()
  const { isLoading: categoriesLoading } = useCategories()

  if (settingsLoading || categoriesLoading || !settings) {
    return <SettingsLoadingSkeleton />
  }

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6">
      <h1 className="text-2xl font-bold text-[var(--ink)]">Settings</h1>
      <div className="mt-6 space-y-8">
        <FireSettingsCard settings={settings} />
        <CurrencyCard settings={settings} />
        <CategoriesCard />
        <InvestmentAccountsCard />
        <RecurringSeriesCard />
        <ProfileCard settings={settings} />
      </div>
    </div>
  )
}
