# F3 · Monthly budget

## Existing system

Spliit is a Next.js application. App Router pages render React components, the browser's tRPC client calls server procedures over HTTP, and the procedures use shared code in `src/lib/`. Prisma sends database operations to PostgreSQL. The [component diagram](../../design/final/architecture.puml) shows these calls and the expense write path. The [data model](../../design/final/data-model.puml) shows that each expense belongs to one group, while a group can have many expenses. The group owns the currency configuration. Each expense has an `expenseDate`, an `amount` stored in group-currency minor units, and an `isReimbursement` flag. The current schema has no budget field.

Adding an expense reaches the database through these steps:

1. `src/app/groups/[groupId]/expenses/create/page.tsx` renders `CreateExpenseForm` from `ExpensePage`. In `src/app/groups/[groupId]/expenses/expense-form.tsx`, `ExpenseForm` uses `form.handleSubmit(submit)`. The `submit` function converts monetary values to minor units and invokes `onSubmit`.
2. In `src/app/groups/[groupId]/expenses/create-expense-form.tsx`, the `onSubmit` callback calls `createExpenseMutateAsync` from `trpc.groups.expenses.create.useMutation()`. The client in `src/trpc/client.tsx` sends the request via `httpBatchLink`. In `src/app/api/trpc/[trpc]/route.ts`, `handler` calls `handleRequest`, which passes `appRouter` to `fetchRequestHandler`.
3. `appRouter` in `src/trpc/routers/_app.ts` mounts `groupsRouter`, which mounts `groupExpensesRouter` from `src/trpc/routers/groups/expenses/index.ts`. Its `create` entry is `createGroupExpenseProcedure` in `src/trpc/routers/groups/expenses/create.procedure.ts`. The procedure validates the request using `expenseFormSchema` from `src/lib/schemas.ts` and calls `createExpense`.
4. In `src/lib/api.ts`, `createExpense` calls `getGroup` to load the group and check that the payer and split participants belong to it. It calls `logActivity`, which writes a `CREATE_EXPENSE` activity through `prisma.activity.create`. It then calls `prisma.expense.create` with nested writes for participant shares, document records, and a recurrence link when applicable. `createPrismaClient` in `src/lib/prisma.ts` constructs the Prisma client with the PostgreSQL adapter.
5. The procedure returns `{ expenseId }`. `CreateExpenseForm` calls `utils.groups.expenses.invalidate()` and `utils.groups.stats.invalidate()` without input filters, then uses `router.push` to navigate to the group page.

Stats already uses a single overview query for the page. `getStatsOverviewProcedure` calls `getGroup` and `getGroupExpenses`, then derives totals from the requested date range. In `src/lib/totals.ts`, `filterExpensesByDateRange` compares date-only values using inclusive bounds, and `getTotalGroupSpending` sums signed expense amounts while excluding reimbursements.

## Existing code I will change

| Source | Planned change |
| --- | --- |
| `prisma/schema.prisma` | Add an optional budget amount to `Group`. Add a migration under `prisma/migrations/`. |
| `src/app/groups/[groupId]/edit/edit-group.tsx` | Mount a separate Monthly budget form below `GroupForm`, using the group already loaded by `groups.getDetails`. The budget gets its own save action. |
| `src/lib/schemas.ts`, `src/trpc/routers/groups/index.ts`, and `src/lib/api.ts` | Define the budget input schema, register a new `setMonthlyBudget` procedure, and add the data-access function that updates the group amount. |
| `src/trpc/routers/groups/stats/overview.procedure.ts` | Extend the existing response with the monthly budget and month-to-date spending, using the group and expenses the procedure already loads. |
| `src/app/groups/[groupId]/stats/page.client.tsx` | Have `TotalsPageClient` supply the current local date and display a monthly budget card above the range-filtered summaries. |
| `messages/en-US.json` | Add copy for the input, save feedback, comparison, and over-budget status. |

## Requirements

| ID | Given | When | Then |
| --- | --- | --- | --- |
| F3.1 | A user opens the settings for an existing group and enters a positive amount representable in the group's currency. | The user saves the monthly budget. | The server stores the amount on that group, the form confirms the save, and reopening settings shows the saved amount. |
| F3.2 | A group has a budget of $500.00. | A caller sends zero or a negative amount directly to the server mutation. | The server returns a validation error, performs no budget write, and the saved budget remains $500.00. |
| F3.3 | A group has a $500.00 budget, $260.00 in ordinary expenses in the current month to date, a posted $70.00 recurring expense, a converted expense recorded as $40.00 in the group currency, and a negative $50.00 expense in the same window. There are also reimbursements, prior-month expenses, and future-dated expenses. | The user opens Stats or changes its date filter. | The current-month budget card shows $320.00 spent against $500.00 and $180.00 remaining. Reimbursements, prior-month expenses, and future-dated expenses contribute $0.00. |
| F3.4 | A group has a $500.00 budget. | Month-to-date spending rises from $500.00 to $560.00. | Stats highlights the budget card and displays “Over budget by $60.00.” At exactly $500.00, it shows $0.00 remaining without the over-budget highlight. |

**Nonfunctional requirement.** The budget card must add zero HTTP requests and zero database queries to a Stats overview load. Derive its data from the group and expenses already fetched by `groups.stats.overview`.

**Out of scope**

- Per-participant or per-category budgets, and multiple budgets within a group.
- Different limits for individual months, budget history, rollover, and notifications.
- Clearing a saved budget and automatic conversion of budgets when a group changes currency.
- Preventing expense creation when a group exceeds its budget.

## Design

**Storage.** Add `monthlyBudgetMinorUnits Int?` to `Group` in the proposed migration `20261209000000_add_group_monthly_budget`. A nullable column with no default leaves existing and newly created groups unconfigured until they save a budget. Add a PostgreSQL check constraint allowing `NULL` or a strictly positive amount. The same cap applies each month until replaced. Like stored expense amounts, the budget is interpreted in the group's current currency. A currency change reinterprets the stored minor-unit count and performs no exchange-rate conversion.

**Budget save.** Register `groups.setMonthlyBudget` via `setMonthlyBudgetProcedure` in a new `src/trpc/routers/groups/setMonthlyBudget.procedure.ts`. The browser accepts a major-unit amount and uses the group's currency precision to reject excessive fractional digits before converting with `amountAsMinorUnits` from `src/lib/utils.ts`. The procedure uses the proposed `setMonthlyBudgetSchema` to require a nonempty `groupId` and a numeric `monthlyBudgetMinorUnits` that is an integer from 1 through 2,147,483,647, the positive PostgreSQL `integer` range. Invalid input returns tRPC `BAD_REQUEST` before the data-access function runs. For valid input, `setMonthlyBudget` in `src/lib/api.ts` calls `prisma.group.update` to change only the budget column and return the saved minor-unit amount. Map a missing group to tRPC `NOT_FOUND`. The client displays an error on failure and refreshes the group details and Stats overview caches on success. The [budget-save sequence](../../design/final/sequence.puml) shows both outcomes.

**Stats read.** Extend `groups.stats.overview` with an optional `today` input. `TotalsPageClient` passes the inclusive local end date from `getRangeForPeriod('thisMonth')` in `src/app/groups/[groupId]/stats/stats-range.ts`, matching the existing Stats calendar convention. Validate `today` as a real `YYYY-MM-DD` date and derive the first of that month from the same value on the server. If the date is omitted, use the server's current UTC date for compatibility with existing callers.

Compute the comparison from `allExpenses` for the selected group before applying the Stats date filter. Use `filterExpensesByDateRange` with the first of the month and today as inclusive bounds on `expenseDate`. A backdated expense counts in the month of its expense date regardless of when it was entered. Use `getTotalGroupSpending` to sum the signed `amount` in group-currency minor units, including posted recurring expense rows and converted expenses at their stored group-currency amounts. Negative non-reimbursement amounts reduce the total. Exclude reimbursements, dates outside the window, and scheduled recurrence instances that have yet to become expense rows. A month with no qualifying entries totals zero.

Return `monthlyBudget: null` for an unconfigured group, or an object with `month` (`YYYY-MM`), `limitMinorUnits`, and `spentMinorUnits`. Compare the integer amounts directly. Format the values using the existing group-currency formatting. Display “Over budget” and the excess amount when spending is strictly greater than the limit. Use text as well as color so the status is readable without color cues. For an unconfigured group, the card can link to Edit group to set a budget.

**UI sketch**

```text
Edit group                             Stats
┌─────────────────────────────┐        ┌────────────────────────────────┐
│ Monthly budget (USD)        │        │ Monthly budget · December 2026 │
│ [ 500.00                  ] │        │ $560.00 spent of $500.00       │
│ [ Save budget ]             │        │ Over budget by $60.00          │
└─────────────────────────────┘        └────────────────────────────────┘
```

## Test results

| Requirement | How it was tested | Result |
| --- | --- | --- |
| F3.1 — Save a positive monthly budget | Sent a real tRPC HTTP mutation for $575.00 on the seeded group, checked the returned value, then read it through `groups.getDetails` before restoring $500.00. Jest also covered valid integer bounds. | **Passed** for persistence and the settings read. Browser save confirmation and reopening the settings form are **unverified**. |
| F3.2 — Reject zero and negative amounts on the server | Sent zero, a negative integer, a fractional value, and an out-of-range value to the real mutation. Checked for `BAD_REQUEST` and re-read the unchanged $500.00 budget after each request. Separately checked that PostgreSQL rejects a direct zero write. | **Passed**. |
| F3.3 — Compare current-month spending with the budget | Jest covered inclusive dates, prior and future expenses, reimbursements, a posted recurring expense, a converted amount, and a negative amount. Real Stats HTTP requests returned $560.00 against $500.00 for both the default range and a range in January 2000, where the regular spending total was zero. | **Passed** for calculation and range-independent API data. Browser date-filter interaction is **unverified**. |
| F3.4 — Highlight overspending | Jest rendered the budget card below the cap, at the cap, one cent above the cap, and $60.00 above it. Checked the visible status text and presence of a destructive alert. | **Passed** in the component test. Full browser rendering is **unverified**. |
| Nonfunctional — No additional requests or database queries | The HTTP smoke test counted one request per overview load. An instrumented tRPC caller recorded five Prisma operations on the same group with and without a configured budget. | **Passed** for one overview request and zero budget-specific Prisma operations. |

`npm test` passed all 536 tests across 46 suites in the two configured time zones. `npm run check-types` exited successfully. The local migration applied successfully. Running `npm run seed:demo` twice left `final-demo` with three participants, five expenses, and a $500.00 budget.
