import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Currency } from '@/lib/currency'
import { formatCurrency } from '@/lib/utils'
import type { AppRouterOutput } from '@/trpc/routers/_app'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'

export function MonthlyBudgetCard({
  budget,
  currency,
  groupId,
}: {
  budget: AppRouterOutput['groups']['stats']['overview']['monthlyBudget']
  currency: Currency
  groupId: string
}) {
  const t = useTranslations('MonthlyBudget')
  const locale = useLocale()
  const balance = budget ? budget.limitMinorUnits - budget.spentMinorUnits : 0
  const overBudget = balance < 0

  return (
    <Card className={overBudget ? 'mb-4 border-destructive' : 'mb-4'}>
      <CardHeader>
        <CardTitle>
          {budget
            ? t('titleWithMonth', {
                month: new Intl.DateTimeFormat(locale, {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                }).format(new Date(`${budget.month}-01T00:00:00Z`)),
              })
            : t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {budget ? (
          <>
            <p>
              {t('comparison', {
                spent: formatCurrency(currency, budget.spentMinorUnits, locale),
                budget: formatCurrency(
                  currency,
                  budget.limitMinorUnits,
                  locale,
                ),
              })}
            </p>
            {overBudget ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {t('overBudget', {
                    amount: formatCurrency(currency, -balance, locale),
                  })}
                </AlertDescription>
              </Alert>
            ) : (
              <p>
                {t('remaining', {
                  amount: formatCurrency(currency, balance, locale),
                })}
              </p>
            )}
          </>
        ) : (
          <Link
            className="underline"
            href={`/groups/${groupId}/edit#monthly-budget`}
          >
            {t('setBudget')}
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
