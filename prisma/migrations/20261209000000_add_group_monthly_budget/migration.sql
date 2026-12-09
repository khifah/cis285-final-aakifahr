-- AlterTable
ALTER TABLE "Group" ADD COLUMN     "monthlyBudgetMinorUnits" INTEGER;

ALTER TABLE "Group"
ADD CONSTRAINT "Group_monthlyBudgetMinorUnits_positive"
CHECK ("monthlyBudgetMinorUnits" > 0);
