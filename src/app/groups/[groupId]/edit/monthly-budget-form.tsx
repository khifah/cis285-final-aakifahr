'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Group } from '@/generated/prisma/browser'
import { setMonthlyBudgetSchema } from '@/lib/schemas'
import {
  amountAsMinorUnits,
  formatAmountAsDecimal,
  getCurrencyFromGroup,
} from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { useTranslations } from 'next-intl'
import { useState, type FormEvent } from 'react'

export function MonthlyBudgetForm({
  group,
}: {
  group: Pick<
    Group,
    'id' | 'currency' | 'currencyCode' | 'monthlyBudgetMinorUnits'
  >
}) {
  const t = useTranslations('MonthlyBudget')
  const utils = trpc.useUtils()
  const mutation = trpc.groups.setMonthlyBudget.useMutation({
    async onSuccess() {
      await Promise.all([
        utils.groups.getDetails.invalidate({ groupId: group.id }),
        utils.groups.stats.overview.invalidate({ groupId: group.id }),
      ])
    },
  })
  const [invalid, setInvalid] = useState(false)
  const currency = getCurrencyFromGroup(group)
  const budget = group.monthlyBudgetMinorUnits

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.reset()
    const value = String(new FormData(event.currentTarget).get('budget')).trim()
    const decimal = value.replace(',', '.')
    const input = setMonthlyBudgetSchema.safeParse({
      groupId: group.id,
      monthlyBudgetMinorUnits: amountAsMinorUnits(Number(decimal), currency),
    })
    if (
      !/^\d+(?:\.\d+)?$/.test(decimal) ||
      (decimal.split('.')[1]?.length ?? 0) > currency.decimal_digits ||
      !input.success
    ) {
      setInvalid(true)
      return
    }

    setInvalid(false)
    mutation.mutate(input.data)
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={submit}>
          <Label htmlFor="monthly-budget">
            {t('amount', { currency: currency.code || currency.symbol })}
          </Label>
          <Input
            key={`${budget}:${currency.code}`}
            id="monthly-budget"
            name="budget"
            inputMode="decimal"
            defaultValue={
              budget === null ? '' : formatAmountAsDecimal(budget, currency)
            }
            disabled={mutation.isPending}
            aria-invalid={invalid}
            aria-describedby={
              invalid || mutation.isError ? 'monthly-budget-error' : undefined
            }
            onChange={() => {
              setInvalid(false)
              if (mutation.isSuccess || mutation.isError) mutation.reset()
            }}
          />
          {(invalid || mutation.isError) && (
            <p
              id="monthly-budget-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {invalid ? t('invalid') : t('saveError')}
            </p>
          )}
          <Button type="submit" disabled={mutation.isPending}>
            {t('save')}
          </Button>
          {mutation.isSuccess && <p role="status">{t('saved')}</p>}
        </form>
      </CardContent>
    </Card>
  )
}
