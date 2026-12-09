# AI log

## Drafting the diagrams

> Inspect the existing Spliit code and draft two PlantUML diagrams without editing any files yet.
> 1. design/final/architecture.puml — a component diagram showing the browser, Next.js pages and components, tRPC routers, shared logic in src/lib/, Prisma, and PostgreSQL. Label the arrows to show what calls what. Include a short trace of what happens when I save a new expense, with the actual file paths and function names.
> 2. design/final/data-model.puml — a class diagram based on prisma/schema.prisma, including every model and enum, relationships, and multiplicities such as 1 and 0..*.
> Show me both drafts and the source files you used so I can check them before saving.

Inspected the expense form, tRPC mutation, Prisma writes, and Prisma schema. Drafted both diagrams in chat and listed the source files used.

## Saving the drafts

> Save the two drafts from your previous response to design/final/architecture.puml and design/final/data-model.puml. Keep the expense-creation trace with its source paths and function names. Record my prompt and a short summary of your work in AI_LOG.md. Show me the files you changed. Do not commit or push yet.

Saved the component and data model drafts under `design/final/`. The architecture diagram retains the expense-creation trace with its source paths and function names.

## Planning F3 · Monthly budget

> I’m choosing F3, Monthly budget. Create docs/final/feature-plan.md (about 2–3 pages) with four sections: Existing system, Existing code I will change, Requirements, and Design. Use the two diagrams already in design/final/ and trace how adding an expense reaches the database using actual file paths and function names.
>
> Write four Given/When/Then requirements: saving a positive monthly budget, rejecting zero or negative amounts on the server, showing the current month’s spending against the budget on Stats, and highlighting when spending exceeds the budget. Include one nonfunctional requirement and an out-of-scope list.
>
> Describe the proposed database field and migration name, tRPC procedures and validation, and a small UI sketch. Create design/final/sequence.puml for the budget save flow and record this prompt in AI_LOG.md. Stop after drafting the plan and diagram. Do not implement, commit, or push yet.

Reviewed the existing diagrams, group settings, and Stats data flow. Drafted the requirements and proposed storage, tRPC, and UI changes in `docs/final/feature-plan.md`, and documented the save and validation paths in `design/final/sequence.puml`.

## Reviewing the F3 planning files

> Review docs/final/feature-plan.md and the three PlantUML diagrams against the current Spliit code and the assignment requirements. Check the expense request trace, the four Given/When/Then requirements, and whether the budget design specifies which expenses count toward this month’s spending. Fix any gaps in the planning files and record the review and revisions in AI_LOG.md. Do not implement, commit, or push.

Checked the four plan sections and four Given/When/Then requirements against the assignment requirements stated in chat. Traced submission through the expense form, tRPC client and routers, `createExpense`, Prisma, and PostgreSQL. Corrected the cache invalidation scope in the plan and component diagram. Clarified the Prisma category relation and PostgreSQL foreign key in the data model, and explained how direct API calls reach server validation in the budget sequence.

Compared the budget calculation with `getGroupExpenses`, `filterExpensesByDateRange`, and `getTotalGroupSpending`. Documented the inclusive local month-to-date window and how the design handles backdated entries, posted and scheduled recurrences, converted amounts, negative amounts, and reimbursements. Revised F3.3 with a worked spending example.

## Implementing F3 · Monthly budget

> Implement F3 Monthly Budget on the current branch, feature/aakifahr-final. Read docs/final/feature-plan.md first and follow the committed requirements and design.
> Follow existing tRPC, Zod, shadcn/ui, and messages/en-US.json patterns. Validate budget amounts on the server.
> Update prisma/schema.prisma and create the new migration with npx prisma migrate dev-name<name from the plan>. Do not edit existing migrations or .devcontainer/.
> Add atleast 3 Jest unit test for the new logic. Cover invalid budget amounts, which expenses count toward monthly spending, and the threshold for showing "Over budget".
> Add an idempotent npm run seed:demo script that creates or updates the group final-demo with 3 participants, a budget, and sample expenses that demonstrate the feature
> Run npm test and npm run check-types. Fix any issues introduced by the feature and report the actual results.
> Add a Test results table to docs/final/feature-plan.md with each requirement, how it was tested, and its result. Mark anything not run as unverified. Update AI_LOG.md with this prompt and a summary
> List the changed files and how to try the feature. Do not create a branch, commit, or push.

Implemented the group budget field, server mutation and validation, settings form, and Stats budget comparison. Generated the migration with `prisma migrate dev --create-only --name add_group_monthly_budget`, used the timestamp in the plan, added a positivity check, applied the migration locally, and regenerated the Prisma client. Added an idempotent demo seed and Jest tests for validation, expense selection, and the over-budget threshold.

All 536 Jest tests and the TypeScript check passed. Real HTTP checks verified save persistence, rejected inputs, and range-independent spending. The instrumented overview used five Prisma operations with and without a budget. Verified the demo counts after two seed runs and recorded coverage and unverified browser interactions in the plan.
