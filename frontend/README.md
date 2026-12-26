# VELOOP Rewards · Giveaway frontend

A React and Vite demo where members spend simulated reward balances to enter six giveaways, review results and try prize claims. All identities, counts, dates and results are illustrative. No real accounts, payments, deliveries or notification services are connected.

![Desktop giveaway page](docs/desktop.png)

## Run locally

Use Node.js 22.12 or newer and npm. Open a terminal in the frontend folder.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To verify and preview the production bundle, run the following commands.

```sh
npm test
npm run build
npm run preview
```

The build outputs a static site in `dist/`. Hash routes such as `#/giveaway/iphone` work on static hosts. No public deployment has been made. Keep project artwork private pending sharing approval.

## Walkthrough

1. Open **View all 6**. Each prize has its own details page. The initial wallet has 850 VEs, 1,200 SVEs and 1,500 Tokens. The ₹20 voucher demonstrates a shortfall of 500 Tokens.
2. Review the fee, rules and balance. Cancel to keep the balance intact or confirm once. Reload to check the saved entry in the AK menu.
3. Use **Demo controls** in the footer to reset progress and simulate a visitor, low balance, countdown, selection, upcoming round, error or loading screen. Loading is held for inspection. Select **Live** to reset.
4. Try **Physical winner** and **Voucher winner**. Only the winning demo account gets the claim action. Enter fictional data only. Fields are discarded on submit. The demo saves the status and allows inspection of verification and delivery states.
5. Compare the current draw with **Previous winners**. Fixture data simulates results after a 15-second review period. The next round opens three days after closing. The expired scenario deliberately freezes that cycle for inspection.

## Implementation

| Location | Responsibility |
| --- | --- |
| src/main.jsx | Routes, local session, giveaway lifecycle, wallet and confirmation dialogs |
| src/components.jsx | Countdown, rotating announcements, accessible native dialogs, guide, rules, winners and claims |
| src/model.js | Prize catalog, fees, currencies, mock identities, scenarios and entry checks |
| src/model.test.js | Node tests for six prize types, invalid entries, duplicate prevention and result distribution |
| src/ui.module.css | CSS Modules, four/two/one-column layouts, focus styling and reduced motion |
| src/art/ | Supplied VELOOP Drive artwork converted to WebP |
| public/mark.svg | Custom demo brand mark |
| docs/ | Desktop and mobile screenshots and font license |

The ticker pauses on hover and has manual controls. Reduced-motion preferences stop the automatic rotation and decorative movement. The browser stores mock progress under `veloop.demo.v1`. Clear local site data or choose Live to reset.

[Mobile screenshot](docs/mobile.png)

## Backend handoff

Replace the local fixtures and demo controls with authenticated giveaway, wallet, participation, result and claim APIs. The server must enforce identity, eligibility, currency, timing, one-time entry and transactional debits. It must return authoritative winners and claim status. Do not use browser balances, simulated winners or local account state for real prizes. Confirm eligibility, refund policy, fulfillment deadlines and support contacts before launch.
