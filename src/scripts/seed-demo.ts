import { prisma } from '@/lib/prisma'

const groupId = 'final-demo'
const participants = ['Alex', 'Jamie', 'Morgan'].map((name) => ({
  id: `${groupId}-${name.toLowerCase()}`,
  name,
  groupId,
}))

async function seedDemo() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const date = (monthOffset: number, day: number) =>
    new Date(Date.UTC(year, month + monthOffset, day))

  const expenses = [
    {
      key: 'groceries',
      title: 'Groceries',
      amount: 32000,
      expenseDate: date(0, 1),
      payer: participants[0],
    },
    {
      key: 'dinner',
      title: 'Group dinner',
      amount: 24000,
      expenseDate: date(0, now.getDate()),
      payer: participants[1],
    },
    {
      key: 'repayment',
      title: 'Repayment',
      amount: 10000,
      expenseDate: date(0, 1),
      payer: participants[2],
      isReimbursement: true,
    },
    {
      key: 'last-month',
      title: 'Last month’s supplies',
      amount: 18000,
      expenseDate: date(-1, 1),
      payer: participants[2],
    },
    {
      key: 'next-month',
      title: 'Next month’s reservation',
      amount: 12000,
      expenseDate: date(1, 1),
      payer: participants[0],
    },
  ]

  await prisma.$transaction(async (tx) => {
    const group = {
      name: 'Final Demo',
      currency: '$',
      currencyCode: 'USD',
      monthlyBudgetMinorUnits: 50000,
      deleteAt: null,
    }
    await tx.group.upsert({
      where: { id: groupId },
      create: { id: groupId, ...group },
      update: group,
    })

    for (const participant of participants) {
      await tx.participant.upsert({
        where: { id: participant.id },
        create: participant,
        update: { name: participant.name },
      })
    }

    for (const {
      key,
      payer,
      isReimbursement = false,
      ...expense
    } of expenses) {
      const id = `${groupId}-${key}`
      const beneficiaries = isReimbursement ? [participants[0]] : participants
      const data = {
        ...expense,
        groupId,
        paidById: payer.id,
        isReimbursement,
        categoryId: 0,
      }
      await tx.expense.upsert({
        where: { id },
        create: { id, ...data },
        update: data,
      })
      await tx.expensePaidFor.deleteMany({
        where: {
          expenseId: id,
          participantId: { notIn: beneficiaries.map(({ id }) => id) },
        },
      })
      for (const { id: participantId } of beneficiaries) {
        await tx.expensePaidFor.upsert({
          where: { expenseId_participantId: { expenseId: id, participantId } },
          create: { expenseId: id, participantId, shares: 1 },
          update: { shares: 1 },
        })
      }
    }
  })

  console.log(
    'Seeded /groups/final-demo/stats with $560.00 spent against a $500.00 budget.',
  )
}

seedDemo()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
