# Rentora demonstration guide

Start with the [local installation steps](../README.md). With the development server running, open [localhost:5173/demo](http://localhost:5173/demo). In a locally built installation, use [localhost:5000/demo](http://localhost:5000/demo).

Rentora is a fictional Austin equipment marketplace. It stores bookings in local MongoDB. All payment events, holds, payouts, email, SMS and route updates stay inside the demonstration. Use sample details and evidence. No external service account or payment information is needed.

## Choose how to explore

- **Try a rental** opens the guided mini excavator search as Jamie. The amber strip at the top follows the rental and opens the next account or record. Make decisions in the actual forms. The guide never pays, authorizes a claim or accepts a handover for you.
- **Explore freely** opens the marketplace. You can browse and compare as a guest. Use **View as** for a sample identity, or **Sign in** for a password login.
- **View as** changes users in the same browser session. The previous account’s private records disappear and the selected account sees its own permissions. To return to a booking manually, use its `RN-…` reference.
- **Demo tools** is the three-dot menu on the green bar. It includes the simulated clock, local inbox, invitations and reset. On small screens, open the main navigation menu to find profile, saved equipment and messages.
- Exit the guide using the × in its amber strip. To continue, return to the demo page and resume. To repeat the original example, use **Reset demo**. Confirm only when you are ready to discard this workspace’s edits, files and invitations. Independent visitor workspaces stay intact.

## Local accounts

The demo-only password for every account below is `Rentora-Demo-2026!`. Click a role card on the demo page to enter directly. Expand **Other companies and accounts** for the last five. Sign in manually at [localhost:5173/login](http://localhost:5173/login).

| Account | Person and role | What to inspect |
|---|---|---|
| `jamie@rentora.test` | Jamie Brooks, renter | Saved equipment, checkout, rental timeline, handover code and receipts |
| `owner@canyon.test` | Avery Wilson, Canyon owner | Company settings, staff, prices, statements and payouts |
| `fleet@canyon.test` | Morgan Lee, Canyon fleet manager | Fleet calendar, serials, assignment, maintenance and inspections |
| `driver@canyon.test` | Chris Diaz, Canyon driver | Assigned deliveries, route simulation, handover and collection |
| `support@rentora.test` | Drew Evans, support agent | Assigned tickets, evidence, reviews and recommendations |
| `admin@rentora.test` | Sam Rivera, platform administrator | Companies, listings, commission, account access, disputes and audit |
| `owner@oakline.test` | Elena Park, Oakline owner | A separate rental company and its earnings |
| `owner@lonestar.test` | Reese Thomas, Lone Star owner | A third company’s listings, fleet and staff |
| `fleet@oakline.test` | Alex Mills, Oakline fleet manager | Compare calendar visibility with Canyon |
| `driver2@canyon.test` | Nico Reed, second Canyon driver | A different set of assigned stops |
| `taylor@rentora.test` | Taylor Beck, second renter | Separate bookings and competing reservations |

## One workspace in two browsers

1. In the first browser open **Demo tools → Invite a second browser**. Choose a role such as Jamie or the Canyon driver and create the invitation.
2. Copy the single-use link into another browser profile or private browsing window on the same computer. Use the same local application origin. Another tab in the original browsing profile would share its cookies.
3. Select **Join a demo** within ten minutes. This second session uses the invited role. Leave the first browser available to change roles and advance the clock.
4. For a convenient demonstration, keep Jamie open in the invited browser. Use the first browser for yard and driver tasks. Watch Jamie’s rental update and read the code directly at arrival. The invited user has no role or clock controls.
5. To check isolation, open the ordinary demo URL in a third independent browser profile without the invitation. The references and data belong to a separate workspace.

## Guided clean rental

The sample clock starts on Friday, April 10, 2026 at 9 AM in Austin. The featured window runs from Monday, April 13 at 9 AM through Wednesday, April 15 at 9 AM, Central Time. Keep those times and the default fictional site for this walkthrough. New booking references vary by run.

1. **Find the machine.** Choose **Try a rental**. Compare Canyon’s 1.8-ton Mini Excavator to another available vendor using **Compare** on each card. Select Canyon, or choose **Open Canyon** in the guide. Review the CAT 301.8, location, gallery, conditions, rate and deposit.
2. **Reserve.** Choose one unit, delivery and collection, and no extra accessories. Verify two days at $180, plus $40 each way. The amount charged is $440. The separate temporary deposit is $300. Select **Reserve now**. The ten-minute countdown starts when the server holds the stock.
3. **Confirm.** Leave the local payment simulator on its successful outcome. Accept the rental terms and select **Pay and reserve**. Copy the new booking reference. The rental is confirmed and has no physical handover yet.
4. **Prepare.** Use **Prepare unit** to open the same record as Morgan. The fleet calendar also shows the reservation for `CYN-ME-014`. Choose **Prepare machine**, verify the serial, meter, fuel, checklist and sample image, confirm the inspection, then save and mark ready. Assign Chris Diaz as driver.
5. **Deliver.** Advance to delivery and choose **Open stop**. As Chris select **Accept stop**, **Start route**, then **Mark arrived**. Choose **Renter code** to read Jamie’s six-digit code. Copy it, return via **Open stop**, then choose **Verify handover**. Enter the code, check the photo and condition, mark customer acknowledgement and complete the handover. If the code expires, request a fresh code in the renter’s booking.
6. **Receive and collect.** Use **Acknowledge** and select **Confirm receipt** as Jamie. Advance to collection. Choose **Collect unit**, then **Start collection** and **Record collection**. Review the return readings and photo and confirm customer acknowledgement. Save the collection.
7. **Inspect.** Choose **Inspect return** to open the booking with Morgan, then **Inspect return** on the booking. Compare return evidence to the departure record. Keep the damage option off, confirm the inspection and select **Clear return**. The deposit is released and the machine observes its turnaround buffer.
8. **Settle and review.** Choose **View earnings**. Check the statement for this booking as Avery. Use **Run payout**, read the confirmation, retain a meaningful reason and confirm success. Use **View receipt** as Jamie to check the released $300 and download the receipt. Select **Write a review**, enter a rating and comment, then submit.

The guide now offers **Damage case** on a different rental. The clean hire and its payout remain closed.

## Contested return

1. Open **Damage case** as Morgan. Alternatively, look in Canyon’s inspections queue for Jamie’s collected excavator with asset `CYN-ME-017`. This case is separate from the active seeded dispute about a bent guard.
2. Select **Inspect return**, review the evidence and keep **Report damage and open a claim** checked. Verify the item **Cracked side panel** for **$120**. Confirm the inspection and submit the damage claim. The deposit and vendor payout stay frozen.
3. Choose **Challenge claim** in the guide, or open that rental as Jamie. Review the photos, add an explanation and sample evidence and select **Challenge claim** in the form.
4. Open **Review evidence** as Drew. Compare the before and after photos and enter a recommendation of **$75**. Choose **Recommend resolution**, give a reason and confirm. Internal notes remain on the support side.
5. Open **Resolve claim** as Sam. Check the recommended $75 amount, provide a reason and approve it. Open **Final receipt** as Jamie. Verify the original rental invoice and separate damage adjustment. Review the vendor statement as Avery and check the unit’s service status in Fleet or Maintenance.

| Expected result | Clean return | $75 approved damage |
|---|---:|---:|
| Original rental payment | $440 | $440 |
| Initially held | $300 | $300 |
| Captured from hold | $0 | $75 |
| Released from hold | $300 | $225 |
| Final cost to Jamie | **$440** | **$515** |
| Commission on $360 equipment rental | $36 | $36 |
| Vendor entitlement | **$404** | **$479** |

Each column reconciles to the renter cost as vendor entitlement plus platform commission. A released authorization adds nothing to cash refunds or revenue.

## Clock, messages and recovery

- The clock icon advances simulated business time. Select a reference to jump to delivery, collection, inspection or payout time. Use **+1 hour** and **+1 day** for general changes. Advancing time affects the whole shared workspace. A jump to a past milestone never rewinds the clock. Use reset to replay from Friday.
- Checkout expires after ten minutes. Advancing the business clock also causes overdue holds to expire. Account links and handover codes use real elapsed time. When the guide reaches an expired or canceled rental, reset or reserve another machine before continuing.
- On a listing, **Ask vendor** creates an enquiry when you send the first message. Use **Get support** from a rental for a private ticket linked to that reference. Switch to the assigned support account to reply. Check the bell for alerts and **Local inbox** for email and SMS previews.
- To test sign-up, use a new fictional email. Open the verification link from the local inbox. For a vendor, complete company registration using the sample logo and document, then switch to admin to review the company. Sign in again manually with your new credentials. Only the seeded identities have role cards.
- For staff invitations, use the owner’s **Team** screen. Choose the staff role and branches and open the local invitation within the same workspace. These account setup links differ from the invitation for a second browser.
- To inspect a payment failure, start a separate checkout and choose a failure on the simulator. Keep any active demo booking reference before changing roles. After a network interruption, reload and check the booking timeline before retrying a payment, inspection or payout.
