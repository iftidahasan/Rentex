# MVP Acceptance Tests

All tests must use persisted database records and verify server-side behavior.

## A. Organization and access
- [ ] Create an individual landlord organization.
- [ ] Create a property management organization.
- [ ] Add two owners to one management organization.
- [ ] Verify users cannot read or modify another organization's records.
- [ ] Verify property owner and property organization IDs must match.

## B. Property hierarchy
- [ ] Create multiple properties.
- [ ] Create multiple buildings, floors and units.
- [ ] Prevent duplicate unit numbers within the same floor.
- [ ] Verify occupancy status changes when an active agreement is created/ended.

## C. Tenant and agreement
- [ ] Register tenant and assign to vacant unit.
- [ ] Create agreement with rent, deposit, start date and due day.
- [ ] Prevent overlapping active agreements for the same unit.
- [ ] Preserve tenant and agreement history after move-out.

## D. Rent and payments
- [ ] Generate monthly invoice for active agreement.
- [ ] Prevent duplicate invoice generation for same agreement/period.
- [ ] For a ৳15,000 invoice, record ৳10,000: expected outstanding ৳5,000.
- [ ] Record another ৳5,000: expected outstanding ৳0 and status paid.
- [ ] Reverse a payment and verify balances recalculate correctly.
- [ ] Retry a payment request and verify it is not double-posted.
- [ ] Verify advance/overpayment behavior follows documented rules.

## E. Expenses and reports
- [ ] Record ৳2,000 maintenance expense against a property.
- [ ] Verify expense appears only in the correct property/owner reports.
- [ ] Verify dashboard totals reconcile to invoices, payments and expenses.
- [ ] Verify date filters use Asia/Dhaka business dates.

## F. UX and persistence
- [ ] Primary workflows work on desktop.
- [ ] Primary workflows work on mobile viewport.
- [ ] Empty/loading/error/success states are usable.
- [ ] Reload and verify records persist.
- [ ] No dashboard metrics are hardcoded.

## G. Rent reminders (P1)
Run these only after the P0 rent/payment workflow passes. Use persisted records and verify server-side behavior.

- [ ] Normalize `01712345678` to `8801712345678`.
- [ ] Normalize `+8801712345678` to `8801712345678`.
- [ ] Handle spaces/hyphens in a valid number without corrupting it.
- [ ] Reject a missing, empty, short, alphabetic or non-Bangladesh number with a clear error; do not open WhatsApp.
- [ ] Verify a Bengali (Bangla) message is URL-encoded as UTF-8 and line breaks survive; no broken characters appear in WhatsApp.
- [ ] Verify the English message is generated with the required fields.
- [ ] Verify the message contains the correct tenant name, property name, building/unit, billing month, due date and organization name.
- [ ] For a BDT 15,000 invoice with BDT 10,000 in posted payments, verify the message shows BDT 5,000 outstanding.
- [ ] Verify reversed/voided payments are excluded from the outstanding amount used in the message.
- [ ] Verify a fully paid invoice has no active reminder action and the server rejects a direct reminder request.
- [ ] Verify draft and void invoices do not offer a reminder action.
- [ ] Verify the WhatsApp link is `https://wa.me/8801XXXXXXXXX?text=...` with the normalized number and prefilled message.
- [ ] Verify the `text` query parameter is percent-encoded (spaces, line breaks and Bangla characters) rather than containing raw unencoded text.
- [ ] Verify WhatsApp or WhatsApp Web opens with the correct recipient and message; the landlord must press Send manually.
- [ ] Verify reminder history records tenant ID, invoice ID, channel, timestamp, initiating user and status `opened_whatsapp`.
- [ ] Verify the reminder history timestamp uses Asia/Dhaka business time and the initiating user is the logged-in user.
- [ ] Verify no UI, API response, log or history row claims `sent` or `delivered`.
- [ ] Verify the client cannot submit a `sent` or `delivered` status; the server accepts only the documented channel and sets `opened_whatsapp`.
- [ ] Verify cancelling the preview does not create a reminder history row.
- [ ] Verify a blocked popup or failed WhatsApp navigation shows a clear error and does not create an `opened_whatsapp` history row.
- [ ] Verify editing the message does not change the invoice, payments or outstanding balance, and the authoritative outstanding remains visible.
- [ ] Verify SMS is visible but disabled, labeled "Coming Soon", and makes no provider call or network send.
- [ ] Verify a user from another organization cannot fetch reminder context, create a reminder or read history for the invoice (404/403, no data leak).
- [ ] Verify a user without the required role cannot create a reminder, even by calling the API directly.
- [ ] Verify the reminder action, preview and history are usable on mobile and desktop; popup-blocked behavior shows a clear error.
- [ ] Verify accessible labels and keyboard operation for the reminder dialog/actions.

## Demo scenario
Create one organization, two owners, two properties, at least two buildings and ten units. Register tenants, generate rent invoices, record partial and full payments, show outstanding dues, add an expense and demonstrate accurate property/owner reporting.

If P1 reminders are ready, also open a partially paid invoice, preview a Bangla or English reminder, open WhatsApp with the prefilled message (do not send during the demo), show the `opened_whatsapp` history row and the disabled SMS "Coming Soon" option. If reminders are not ready, skip this step without affecting the P0 demo.
