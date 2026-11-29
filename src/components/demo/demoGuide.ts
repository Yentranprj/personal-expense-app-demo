// DEPRECATED 2026-11-14: wording may be reused by the step tour; not mounted. Flagged for manual removal.
// Demo-only page intros (public demo build). One place for all wording so the redesign
// only has to edit text here. Keep each intro to a title and a few short points.
export interface DemoGuideEntry {
  title: string
  points: string[]
}

export const DEMO_GUIDE: Record<string, DemoGuideEntry> = {
  '/': {
    title: 'Your month at a glance',
    points: [
      'Freedom bought: how many months your savings would cover if income stopped.',
      'In, out and kept for the month, where the kept money went, and what you spent it on.',
      'Try it: add a transaction with the + button and watch the numbers update. Switch This month / Last month at the top.',
    ],
  },
  '/goals': {
    title: 'Your long-term goals',
    points: [
      'FIRE goal: how close you are to financial independence, and the age you would reach it at your current pace.',
      'Emergency fund: how many months of spending it covers.',
      'Sinking goals: save up for planned purchases. Try adding one.',
    ],
  },
  '/analytics': {
    title: 'Where the year’s money went',
    points: [
      'Income split into spent, invested and saved, then monthly trends and spending by category.',
      'Year over year: how this year compares with last year.',
    ],
  },
  '/investments': {
    title: 'Your investment accounts',
    points: [
      'How much you have put into each account and how much you have cashed out, with every contribution listed.',
    ],
  },
  '/transactions': {
    title: 'Every entry in one list',
    points: [
      'Search or filter, then edit or delete any transaction.',
      'Recurring bills like rent can repeat every month by themselves.',
    ],
  },
  '/settings': {
    title: 'Set the app up your way',
    points: [
      'FIRE settings, display currency, expense categories, investment accounts and recurring transactions.',
    ],
  },
}
