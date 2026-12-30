# VELOOP Rewards

Batch 6 tests the integrated React, Express and MongoDB application. A dashboard refresh now uses one API call and one consistent database snapshot. The server checks the displayed fee again before a debit. Visitors can browse events and results. Members can enter giveaways, review wallet charges and submit prize claims. Administrators can draw winners after an event closes. Use fictional details only. The wallet and prizes are for local testing.

## Try all six batches together

Install Node.js 22.12 or newer with npm. On Windows, extract the full ZIP and double-click **Start-Trial.cmd**. Keep the terminal open. The launcher installs dependencies, builds React and starts a temporary MongoDB replica set. Downloads require internet access.

1. Open [the local trial](http://127.0.0.1:4100) once the terminal says it is ready. Choose **Log in** and **Try demo account**.
2. Open the iPhone giveaway. Cancel once to keep 850 VEs, then confirm a 250 VE entry. Refresh and open the wallet to check the 600 VE balance and single debit.
3. Expand the giveaway list and try the ₹20 voucher. It needs 2,000 Tokens and the member has 1,500. Check that the balance stays unchanged.
4. Open **Winners**. Two earlier wins let you try a physical delivery form and a digital voucher claim. Use sample data and refresh to check both statuses.
5. Sign out. Choose **Log in → Try admin draw**. Open **Winners → Draw winners → Finalize draw**. The closed sample round has one eligible member. The live iPhone giveaway stays open.
6. Check **Previous winners** for the trial-iphone result. Sign out to switch back to the member and see the new win. Press Ctrl+C in the terminal to stop. Restarting this trial resets all sample data.

On macOS or Linux run these commands from the project root.

```sh
(cd frontend && npm ci && npm run build)
(cd backend && npm ci && node preview.js)
```

## Develop in VS Code with persistent data

Open **VELOOP.code-workspace** or run **Open-VSCode.cmd** on Windows. Start two terminals at the project root.

First terminal for the [API and database](backend/README.md)

```sh
cd backend
npm ci
npm run setup
npm start
```

Second terminal for the [frontend](frontend/README.md)

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost on port 5173](http://localhost:5173). Use member or admin with the corresponding MEMBER_PASSWORD or ADMIN_PASSWORD generated in backend/.env. Keep the file private. After initial setup, use npm start and npm run dev in the respective folders. Local data persists under backend/.mongo. Keep the same secrets to access encrypted claims.

## Verify changes

Run npm test in each folder and npm run build in frontend. The API tests create isolated databases. The project is configured for local review. Public deployment and real prize fulfillment are outside this build.

## Repeat the browser test

[qa/browser.py](qa/browser.py) exercises a fresh trial using Playwright for Python. It checks the request count, cancellation, changed prices, duplicate prevention, wallet history, upcoming reminders, insufficient funds, claim forms, role restrictions, draw finalization and connection recovery. It checks the Winners page for horizontal overflow at 320, 390, 768 and 1440 pixels.

With a fresh trial running on port 4100, run the following commands in a separate terminal from the repository root. Python and Playwright are only needed for this optional test. The test makes entries and claims in the temporary trial, so restart the trial before repeating it.

```sh
python -m pip install playwright
python -m playwright install chromium
python qa/browser.py
```
