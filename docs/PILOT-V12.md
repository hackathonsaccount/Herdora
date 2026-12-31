# Owner-led farm pilot

## What the trial should establish

Can an owner find a shortage, distinguish a delivery problem from a pump issue and leave a useful record for tomorrow? Begin with representative fictional entries. Choose the stock items with the owner and time the work on their usual morning route. No farm, participant or measured outcome is implied by this release.

## First session

- Choose the local time zone and accounting currency. Add each tank once. Enter herd and yard usage in litres per day. Use Records to link fields and their separate irrigation cycles.
- Add feed in kg and its price per kg. You can assign a herd later. For an existing stock record use **Link stock** to avoid duplicates. Set lead days and reserve days with the owner.
- In **Advanced view → Records**, add staff, equipment and an assignment. Link the water system to its pump. A field-only pump affects only that linked irrigation. A source pump affects the whole system.
- Review the current data alongside the farm’s usual records. Check whether the listed loads are still outstanding. Confirm whether the farm has a reliable way to measure opening quantities.

## Every morning

| Step | What to record | What to verify |
| --- | --- | --- |
| Count before consumption | Water in L and feed in kg | Check the physical reading and its date. Sensor data is a reference until an owner confirms a count. |
| Reconcile loads | Whether all of today’s deliveries have arrived | If only some arrived, update the schedule first. Saving an opening count clears earlier scheduled arrivals. Reschedule any outstanding loads. |
| Review the week | The first shortfall or reserve date for each source | Select the day for demand, deliveries, closing balance and causes of unmet demand. Check unlinked items separately. |
| Test one disruption | The scenario and any changed assumptions | Compare the same source and unit. A shortfall can occur before a later delivery even when the closing balance is positive. |
| Assign or follow up | Responsible person, due date and field note | Review existing requests. An approved draft adds no stock and sends no order. |
| Close the loop | Actual work performed or reason it remains open | Record an outcome. Check the field log and the next morning’s measured balance. |

## Collect evidence

Use one row per observed session in the blank [observation sheet](pilot-sessions.csv). Use a participant code, with permission, and omit personal or sensitive details. Track time from opening the dashboard to saving a verified count. Record which steps needed help. Ask the owner which decision changed and what they still verified elsewhere. A return visit is evidence of repeated use. Establish willingness to pay separately.

Review **History** after at least two mornings. It compares one day’s routine projected closing balance with the next morning’s count for the same source, name and unit. Signed variance is observed minus expected. The mean absolute difference averages the magnitude by unit over comparable readings. A skipped day, changed link or known delivery can prevent comparison. Unexpected deliveries and timing changes can still affect the result. The metric describes recorded differences and cannot establish forecast accuracy on its own.

Test the following failure cases before expanding the pilot.

- Enter zero for a tank, leave the feed blank and confirm that only the tank changes.
- Update counts from a second session and ensure an older open form cannot replace newer data.
- Test an outage with sufficient stock. Confirm that it produces an access check and no extra shortage draft.
- Reopen an approved shortage and verify that a pending draft is flagged for review. Only change delivery records after independent confirmation.
- Restart the pilot, sign in again and verify a recorded outcome. Restore a backup into a separate folder and compare the latest inventory revision.

## Model boundaries

The seven-day model uses scheduled irrigation, routine usage, estimated loads and the selected assumptions. Daily water demand rounds up to whole litres. Outages begin at the start of the forecast and reduce deliverable demand proportionally to hours unavailable. Offline equipment without a duration is treated as unavailable for the week and flagged for review. The model cannot infer actual pump capacity, future weather, biological needs, crop safety or supplier performance. Linked costs cover specified inputs, modelled repairs and expansion costs. Actual expenditure belongs in the cashbook.

A saved check captures the routine projection at the time of the count. Later changes do not rewrite old observations. The latest correction for each resource on a farm day appears in history. The displayed 31-day window is not a deletion schedule. Keep an appropriate retention plan and review local privacy and access requirements before using identifiable information.

## Before real operational reliance

Complete device and connectivity trials, compare projections with independently measured records, review access and retention, rehearse restores in the intended environment and obtain the owner’s sign-off. Investigate unexplained stock differences and duplicate work before scaling. For hosted use, release the matching backend and client to a staging environment first. External supplier decisions and professional animal care remain with the people responsible.
