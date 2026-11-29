# The challenge question, answered from the ward

> *How can healthcare providers increase patient capacity and improve the availability of essential medical
> supplies while reducing resource wastage, unnecessary procurement, and the environmental impact of healthcare
> operations?*

**Our answer:** start where the information is born, with the nurse. Nurses already say every fact the
hospital needs ("bed 2 is ready to go home but waiting for the bill", "tumetumia glavu nane", "oxytocin
tatu zimeexpire"). Today those facts end up on paper: the Kardex, bin cards, the Daily Bed Return. Nobody adds them
up until something runs out. HatuaCare captures them by voice, the nurse approves each one, and it lands as a row in
a **Google Sheet that is the ward's database**. Every number below is then worked out from those rows, in the sheet
itself and in the app.

| Part of the question | What a nurse says | What lands in Google Sheets | What the ward sees |
|---|---|---|---|
| **Increase patient capacity** | "Bed 2 ready for discharge, waiting for bill" · "discharged home" · "admitted" | **Patients**: rows saying *Ready to go home*, *Discharged*, *Admitted* | **Beds blocked now** and **bed-hours lost** (patients well enough to leave but still in a bed), average length of stay, discharge delay. Freeing a blocked bed costs nothing: it's capacity the hospital already has. Notes take seconds, not 2 to 4 hours, so nurse time goes back to patients. |
| **Availability of essential supplies** | "Tumetumia glavu 8" · "we have 40 cannulas left" · "tumepokea sindano 100" | **Supplies**: *Used*, *Counted*, *Received* rows | **On hand, daily use, days left** per item and ward; **Order now** before the stock runs out (lead time + buffer), **Stock-out: request now** when it has. |
| **Reduce resource wastage** | "Oxytocin 3 zimeexpire" · "2 bags of saline broken" · "received 60 oxytocin, expiry December 2026" | **Supplies**: *Expired*, *Wasted* rows; expiry date on receipts | **Money lost** to expiry and breakage; **may expire before use**: a batch the ward can't use up before its date, so it's used first or moved. |
| **Cut unnecessary procurement** | (same rows) | **Stock** tab (formulas) | **Overstocked: do not order**, the money tied up on shelves, and **transfers**: "Take 504 gloves from Maternity instead of buying". |
| **Lower environmental impact** | (same rows) | **Summary** tab (formulas) + weights in **Items** | **Kilograms of waste** by stream (infectious, sharps, pharmaceutical) and **kg CO₂e**, with the avoidable share from expiry and breakage shown separately. |

## Why Google Sheets is the database

- Nurses and in-charges already know it, and it's free. 2 of the 7 nurses we surveyed said the tool must be free,
  and 4 said the Ministry or county should pay.
- The ward in-charge can open the sheet and see everything with no app: **Summary** shows eight big numbers and **Stock** says
  what to do for each item, in plain words. Both are formulas over the rows HatuaCare writes.
- The county or sub-county pharmacist can see every ward's stock in one place and move items between wards before
  buying more.
- No lock-in: the data can be downloaded as CSV or Excel at any time.
- HatuaCare reads and writes it through a small Apps Script (`apps_script/Code.gs`). If the network drops, rows wait
  on the device and go up later.

## Example from the template (fictional data, 14 days, 2 wards)

- Female Medical runs **out of gloves** while Maternity holds **2,860, about 286 days' worth**. The sheet says
  *do not order* for Maternity (KSh 22,600 tied up) and *move 504 to Female Medical* instead of buying.
- **8 oxytocin ampoules expired** and a new batch of 60 expires in December. At 3 a day, about 12 will expire
  unused unless they're moved or used first.
- **Bed 2 in Maternity** was ready for discharge but still in the bed the next day, waiting for the bill.
- Expiry and breakage cost **KSh 1,010** and **≈1.5 kg CO₂e** that did not need to happen.

## Honest limits

- Unit prices and weights in **Items** are example values: each facility should enter its own KEMSA or supplier
  prices.
- The carbon factor (1.074 kg CO₂e per kg incinerated) comes from a UK hospital study (Rizan et al., 2021). It is
  approximate for Kenyan incinerators and open burning.
- "Days left" assumes the last 14 days of use carry on. That's fine on a stable ward but slow to catch a sudden surge.
- The 32-country case-study data is synthetic and has no supply columns, so this part of the answer is a ward-level
  prototype built from our nurse survey, not a finding from the dataset.
