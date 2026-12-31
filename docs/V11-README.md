# HERDORA ONE · V11

HERDORA connects livestock care, fields, water, equipment, staff and purchasing in one farm workspace. A farmer can model a disruption, trace its effects and decide what to do next. The default calculations work without an AI subscription.

[Open HERDORA](https://herdora.muhammad-har-7613.chatgpt.site/) · [Interactive whole-farm demo](https://herdora.muhammad-har-7613.chatgpt.site/demo?whole=1) · [Clinic demo](https://herdora.muhammad-har-7613.chatgpt.site/demo?clinic=1)

## Start with the daily brief

[Open Atlas](https://herdora.muhammad-har-7613.chatgpt.site/atlas) to try the interactive preview. Choose the demo and select Home for the daily brief. Select a Mapbox layer for imagery and nearby services. Select a task or review the FreeAI ranking after reading the sharing notice. Open Business to model a change and export the assumptions. The main farm workspace contains an Advanced view for the full operations simulator.

See [V11 features and limitations](docs/V11.md). No purchase or payment is required to use this demo.

## Demo for judges

1. Open the whole-farm demo and choose **Open the farm**. This creates an isolated fictional session with 73 animals, two fields and a farm team. Initial loading can take several seconds.
2. Open **Advanced view**. On **Today**, note the 20,400 L baseline. **Farm twin** connects the water tank to the North reservoir, East pump, its operator and two fields.
3. Choose **Simulate a heatwave**. The sample assumes 20% additional water demand and 15% higher feed prices. These are editable planning inputs.
4. **Balanced** forecasts 24,480 L over seven days. The sample tank starts with 24,000 L, so 480 L is unmet. Estimated linked costs rise from USD 559.68 to USD 646.08. A discount of 5% is a purchasing target in both calculations.
5. Compare the three strategies. Conservative targets irrigation efficiency. Growth uses list prices. Switch on expansion to compare different increases in acreage, herd size and staffing demand.
6. Open **Risk Radar**. Check the evidence, consequence and missing information behind the water and pump alerts. The optional FreeAI action ranks existing risk categories using summary information.
7. In **Action plan**, select the reservoir purchase draft and East pump service check. Select **Review selection**. Nothing has been ordered or sent.
8. Choose **Approve**. View the internal draft under **Records → Purchase drafts**, or check work under **Assignments**. A care reminder appears under **Tasks**.
9. Open **Report** and choose **Export**. Show the assumptions, projected shortage, evidence and saved follow-ups. In **HERDORA One**, try “What happens if water consumption increases by 20%?” or “Which fields need attention?”

The demo uses fictional records. Practice activity is separate from a real farm login. A new practice farm starts with the original figures. The previously recorded films cover earlier livestock and clinic workflows.

## Start locally

Use Node 24 and npm. From this directory run `npm ci`, then `npm run dev`. The Vite preview uses an ephemeral local PostgreSQL-compatible test instance and an in-memory file adapter. Use fictional data. The preview never needs production credentials. Restarting it resets its data.

Run `npm run typecheck`, `npm test`, `npm run test:pg` and `npm run build`. For the server environment, database migration, production hosting and connectivity test, see [ENVIRONMENT.md](ENVIRONMENT.md). For the implementation map, evidence, limits and follow-up work, see [docs/V10.md](docs/V10.md) and [TESTING.md](TESTING.md).

## Working with your own farm

Register a farmer account. Add livestock and a group. Set a zone and currency in Settings. Record an inventory count for each tank, feed stock and other supplies. For water, use litres and put the herd and yard rate alone in daily usage. Enter field irrigation separately. Include confirmed or expected deliveries in inventory only once.

Add staff and equipment under Records. Link the water source to the tank and pump, then create a field. Link the ration to a herd and feed stock in kg. Add your budget and expansion assumptions. Use dated field logs, weather readings, harvest lots and cashbook entries. The estimates become more useful as you fill in missing inputs.

Use Settings to export workspace data or request deletion. Save a single-use recovery code before you need it. The code must be kept private. A reset invalidates existing sessions. Speak to a qualified veterinarian about animal care, and verify field conditions and supplier terms before acting.
