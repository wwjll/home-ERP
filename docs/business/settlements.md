# Settlements

> Part of the PRD ([`prd.md`](prd.md)). Quantities are in units.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| FIN-01 | Default admins to All partners when no partner or warehouse is selected. Show a read-only comparison for the selected scope under Finance → Statistics → By product. Reference = available + shipped. A returned box no longer counts as shipped. Exclude pending, boxed and disposed quantities. Show disposal counts separately. | Must | Stated | Implemented |
| FIN-02 | Under Settlements, use a dedicated New page for product selection and draft editing. Enter from New, the summary pencil or a draft in Records. Choose a product category and keep a selection across categories. Generate a local sheet, then enter separate available and shipped counts for each selected product, including historical entries. Each product needs a positive whole total. Preview the sheet before confirmation. Trial quantities update the chart and differences without writing data. | Must | Stated | Implemented |
| FIN-03 | Save a draft with warehouse, per-product quantities by status, optional notes, creator and time. Only admin completion marks unsettled units of those products in that warehouse. Split partial lines. Count the settled flags in the reference once, including legacy marks. Completion also posts priced sheets under FIN-10. Physical status stays unchanged. | Must | Stated | Implemented |
| FIN-04 | Partners enter and edit drafts in their own warehouses. Admins can do so in any warehouse. Completion locks a sheet. Partners can request editing. Admins can decline or reopen. Retain reversed sheets and audit every transition. | Must | Stated | Implemented |
| FIN-05 | Flag excess in red. Reject saving and completion if any selected product exceeds the unsettled quantity of either requested status, even for historical entries. Recheck quantities and reject stale submissions as a whole. | Must | Stated | Implemented |
| FIN-06 | Disposing of marked units creates a supplementary sheet for the same warehouse, product and quantity, including when immediately covered. Clear the marks on those units. Transfer them to existing unsettled available units first. Apply any shortfall automatically when processing makes new units available. Keep every offset in history. | Must | Stated | Implemented |
| FIN-07 | Balance is the outstanding units for each warehouse and product, positive for the partner and negative for admins. Restoration first cancels the original supplement's remaining units and restores those marks. Return already covered units as unsettled. Leave replacement marks intact. | Must | Stated | Implemented |

## Design

[Partner accounts and transactions](transactions.md) defines the two pricing
methods and the quantity-only historical option. Supplementary sheets have
no monetary effect. Complete or release stock and money in the same batch.

All partners includes every partner visible to the admin, even if there
is only one. Check for excess within each warehouse and product. Choose a
warehouse before starting a trial. Partners and admins acting as a partner
remain in that partner's scope.

Statistics uses the same warehouse scope, stock quantities and settlement
marks as reconciliation. Its By product view excludes local trials and
offers no selection, editing or posting controls.

New in the sidebar and the pencil in Settlements
open the category step. Use the product catalog categories with an
Uncategorized group for blank values. Selection spans categories within
one warehouse. Generating the sheet is local. Enter whole counts for
available and shipped separately. A blank counts as zero. The sum must
be 1 to 100,000 per product. New keeps an active trial and asks before leaving
a saved draft being edited. Neither action creates a sheet.
New and Records have distinct page titles and links. Show the wizard only
on New. Keep its current step and unsaved inputs while consulting Records
in the same warehouse. After saving, show Records for that warehouse.
The Records page lists the selected warehouse's sheets, including drafts,
quantity-only sheets and reversals. The partner's posted transactions
cover all their warehouses and have a separate running balance.
Editing a saved draft opens quantity entry with its products and quantities filled in. Exiting clears
the local trial and leaves saved sheets unchanged.

Check the effective role, warehouse and revision inside the write queue.
Acting as a partner uses partner rights. Drafts do not reserve stock or
affect the comparison. Check the unsettled counts of each status at save
and recheck capacity at completion. Never substitute one status for another.
Within each status take the oldest units first, breaking ties by line ID.
Keep earlier totals without inferring historical allocations. Only sheets
without a split retain shipped-first allocation. When editing such a draft,
suggest that split using current stock and require review before saving.
An older client cannot overwrite a split with totals alone. Split only when needed, preserving receipts, dates, notes and box
membership. A box retains its marks while outside the comparison. Returned
boxes leave the shipped count. Never add the off-stock copies, shipments
or sheet quantities to the stock totals.

An edit request leaves all marks in force. An admin may decline or reopen.
Reopening or reversing a completed sheet releases its current marks,
including transferred and boxed units, and retires its outstanding balance.
A reopened sheet takes effect again on completion. Only admins can reverse
a completed sheet. Drafts can be reversed by either authorized editor.
Retain the supplement history. Pre-existing marks with no sheet stay
independent of sheet reversals.

A supplementary sheet records the source, disposal reason, quantity and
remaining units. Reject a stale confirmation when the quantity or the
number of units to be matched has changed. Apply existing eligible stock oldest first. Processing
applies newly available units to the oldest outstanding supplement first.
Never use pending, boxed, shipped, disposed, already settled, other product
or other warehouse stock for an offset. A receipt alone has no effect.
Restore against the original supplement only, even for partial restores.
Split mixed results. Restoration does not trigger another offset. Repeated
disposal of a replacement creates a new supplement. Neither offsets nor
restorations create receipts or outbound orders.

For each product subtract current marks and trial units from the reference.
Show remaining and excess separately. Net difference = remaining − excess.
Balance is separate from this difference. For example, dispose of two of ten
settled units with no replacement available. Balance is +2 for the partner.
Process one replacement, then restore both originals. Of eleven available
units, ten are settled and one is unsettled. Balance returns to zero.

See [Web UI](../ui/style.md#settlements).
