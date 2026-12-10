import { setMonthlyBudgetSchema } from './schemas'
import { getMonthlyBudgetOverview } from './totals'

describe('monthly budget', () => {
  it.each([0, -1, 1.5, 2_147_483_648, '50000', NaN, Infinity])(
    'rejects %p in the server mutation input',
    (monthlyBudgetMinorUnits) => {
      expect(
        setMonthlyBudgetSchema.safeParse({
          groupId: 'demo',
          monthlyBudgetMinorUnits,
        }).success,
      ).toBe(false)
    },
  )

  it('accepts positive integers through the PostgreSQL integer limit', () => {
    for (const amount of [1, 50000, 2_147_483_647]) {
      expect(
        setMonthlyBudgetSchema.parse({
          groupId: 'demo',
          monthlyBudgetMinorUnits: amount,
        }),
      ).toEqual({ groupId: 'demo', monthlyBudgetMinorUnits: amount })
    }
  })

  it('sums signed group-currency expenses in the inclusive month-to-date window', () => {
    const expenses = [
      { date: '2026-11-30', amount: 99999 },
      { date: '2026-12-01', amount: 26000 },
      { date: '2026-12-03', amount: 7000, recurrenceRule: 'MONTHLY' },
      { date: '2026-12-04', amount: 4000, originalAmount: 5000 },
      { date: '2026-12-09', amount: -5000 },
      { date: '2026-12-09', amount: 9000, isReimbursement: true },
      { date: '2026-12-10', amount: 88888 },
    ].map(({ date, ...expense }) => ({
      isReimbursement: false,
      ...expense,
      expenseDate: new Date(`${date}T00:00:00Z`),
    }))

    expect(getMonthlyBudgetOverview(50000, expenses, '2026-12-09')).toEqual({
      month: '2026-12',
      limitMinorUnits: 50000,
      spentMinorUnits: 32000,
    })
    expect(getMonthlyBudgetOverview(50000, expenses, '2027-01-01')).toEqual({
      month: '2027-01',
      limitMinorUnits: 50000,
      spentMinorUnits: 0,
    })
    expect(getMonthlyBudgetOverview(null, expenses, '2026-12-09')).toBeNull()
  })
})
