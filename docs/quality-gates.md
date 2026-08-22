# Definition of Done and Quality Gates

## Every implementation phase

- TypeScript typecheck, linting, formatting, and affected unit tests pass in CI.
- New API routes have request validation, authorization, error handling, and API documentation.
- New database changes include a reviewed migration, indexes for expected filters, seed-compatible fixtures, and rollback considerations.
- Business-changing operations have audit coverage and transaction tests for failures and duplicate submissions.
- UI is responsive, keyboard-operable, accessible to screen readers, loading/error/empty states are implemented, and forms preserve user input after validation errors.
- Docker Compose can start the required services from a fresh checkout using documented environment variables.

## Release gate for the MVP

- A Billing Staff user can log in, create/find a customer and product, complete a cash/UPI/card/credit or partial-payment sale, and print/download its invoice.
- The same sale changes stock exactly once, generates the correct GST totals, and shows the correct customer balance.
- A purchase updates supplier balance and stock exactly once.
- Stock adjustment and sale/purchase cancellation produce traceable movements and audit events.
- Dashboard numbers, product stock indicators, invoice lists, and core reports reconcile against underlying transactional records.
- Automated end-to-end tests cover happy paths and key failures: insufficient stock, duplicate completion request, invalid tax configuration, and unauthorized operation.
