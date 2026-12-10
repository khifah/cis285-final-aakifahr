import { getCurrencyFromGroup } from '@/lib/utils'
import { render, screen } from '@testing-library/react'
import messages from '../../../../../messages/en-US.json'
import { MonthlyBudgetCard } from './monthly-budget-card'

jest.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations:
    () =>
    (
      key: keyof typeof messages.MonthlyBudget,
      values: Record<string, string> = {},
    ) =>
      messages.MonthlyBudget[key].replace(
        /\{(\w+)\}/g,
        (_, name: string) => values[name],
      ),
}))

it.each([
  [49999, '$0.01 remaining', false],
  [50000, '$0.00 remaining', false],
  [50001, 'Over budget by $0.01', true],
  [56000, 'Over budget by $60.00', true],
] as const)(
  'displays the correct budget status for %i minor units',
  (spentMinorUnits, expected, overBudget) => {
    render(
      <MonthlyBudgetCard
        budget={{ month: '2026-12', limitMinorUnits: 50000, spentMinorUnits }}
        currency={getCurrencyFromGroup({
          currency: '$',
          currencyCode: 'USD',
        })}
        groupId="demo"
      />,
    )

    expect(screen.getByText(expected)).toBeTruthy()
    expect(screen.queryByRole('alert') !== null).toBe(overBudget)
  },
)
