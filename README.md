# VELOOP Rewards

The [giveaway frontend](frontend/) runs on React and Vite. This demo uses simulated accounts, wallet balances and winner data.

## Run locally

Use Node.js 22.12 or newer.

```sh
cd frontend
npm ci
npm run dev
```

Run `npm test` and `npm run build` from the frontend directory to verify the project.

![Giveaway homepage](frontend/docs/desktop.png)

## Giveaway API

The [Express backend](backend/) runs independently of the frontend in Batch 3. See the [API guide](backend/README.md) for local setup, demo access and endpoint examples. MongoDB stores local API data across restarts. Do not use real personal information.

```sh
cd backend
npm ci
npm run setup
npm test
npm start
```

Run setup only once. Open [API health](http://127.0.0.1:4000/api/health) after starting the server.
Open VELOOP.code-workspace in VS Code to see both apps together. Each folder has its own package.json.
