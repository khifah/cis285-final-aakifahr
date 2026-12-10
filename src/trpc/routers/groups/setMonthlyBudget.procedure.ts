import { Prisma } from '@/generated/prisma/client'
import { setMonthlyBudget } from '@/lib/api'
import { setMonthlyBudgetSchema } from '@/lib/schemas'
import { baseProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'

export const setMonthlyBudgetProcedure = baseProcedure
  .input(setMonthlyBudgetSchema)
  .mutation(async ({ input: { groupId, monthlyBudgetMinorUnits } }) => {
    try {
      return await setMonthlyBudget(groupId, monthlyBudgetMinorUnits)
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new TRPCError({ code: 'NOT_FOUND', cause: error })
      }
      throw error
    }
  })
