# Partner accounts and transactions

Part of the [PRD](prd.md). The company and each partner share one account across all of that partner's warehouses.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| FIN-08 | An admin sets the opening balance once per partner in Opening balance under Settlements. Choose a fixed currency. Subtract the amount already settled from the signed opening amount in the partner's view. Both inputs default to zero with no linked products. Allow multiple optional product links across categories. Pool all administrators on the company side and identify the actual operator. | Must | Stated | Implemented |
| FIN-09 | Either party can register a payment with amount, payment date, optional notes and optional proof using Record payment in Records once the account is open. Registration gives neither approval. An admin and the actual partner must separately confirm the same details. Only the second confirmation posts the payment, once. Acting as a partner cannot confirm for either side. | Must | Stated | Implemented |
| FIN-10 | Price a sheet by unit prices per model on the combined available and shipped quantities or by a single total. Historical quantities can be entered without money because prior payments are covered by the opening balance. Keep old sheets quantity-only. Preview the amount, credit used and projected balance. Admin completion applies marks and posts the amount atomically. Reopening or reversing a posted sheet records an equal opposite entry. | Must | Stated | Implemented |
| FIN-11 | Show each partner balance once in its own currency in the All partners view of Settlements. Show the partner summary for a selected account. Group partner account activity and warehouse settlement sheets on the separate Records page, with the scope of each clearly marked. List opening, payment, settlement and reversal entries with amounts, running balances, dates and source details. Keep pending payments separate. The company and partner see opposite balance signs. Match access to the partner on every request. | Must | Stated | Implemented |

## Design

Keep the original status counts, where recorded, in the settlement and
reversal details. Apply the unit price once to the sum for each product.

The admin overview lists accounts separately, including partners without
a warehouse. Selecting a partner or following a warehouse link opens that
partner's details. Never assume the first account for a payment or opening
balance.

Records is a separate page under Settlements. It contains no sheet editor. Admins
can select a partner here, including one without a warehouse. Partners
see only their own account. Before setup, display zero with no linked
products. No account, opening entry or currency is created by viewing a
default. Direct admins to Opening balance and explain the pending
currency selection to partners. Once set up, offer Record payment in Records. Settlements and reversals post through
FIN-10. Opening Records never posts a transaction.

Opening balance is a separate admin view. Choose only the partner,
including one without a warehouse. The amount applies across that partner's
warehouses. Enter the signed opening amount before deductions and the
nonnegative amount already settled in the same currency. The server
subtracts the latter once, in integer cents, and posts the result as the
only opening entry. The result can be negative. Keep both inputs with
that entry for review. Earlier entries have a zero deduction and retain
their original balances. The deduction creates no payment or settlement
and does not change posted settlement totals.

Save the selected catalog IDs and a snapshot of the product codes
and categories with the opening entry. Links document the opening agreement.
They do not transfer stock, mark units settled or assign a price. Older
entries without links have an empty selection. Show the original opening
amount and products, even after later payments or catalog edits.

Cash is recorded in integer hundredths of the account currency. Choose CAD,
USD or CNY at setup. Payment amounts add to the partner's balance. Settlement
amounts subtract from it. A positive partner balance is unused advance
payment. A negative partner balance is due from the company. Show the company
view with the opposite sign. Paid and net settled totals exclude opening
credit. Use posting order for running balances and keep the payment date
separate from the posting timestamp. Do not count a trial, draft, unconfirmed
payment, disposal, offset or restoration as a cash transaction.

One account covers all warehouses of its partner. Show outstanding replacement
units across those warehouses in the summary, but keep the allocation and
comparison specific to each warehouse and product. Unit balances never
convert into currency. A partner can see only their account. A payment is
immutable after registration. The party that entered it must still confirm.
A second admin cannot supply the partner confirmation. The second approval
and the credit share a single database batch. Keep original settlement
details in each posted event so later draft changes cannot rewrite history.
Use the original snapshot for a reversal even if product codes or warehouse
names changed between the two entries.
