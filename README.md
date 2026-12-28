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

The [Express backend](backend/) runs independently of the frontend through Batch 4. See the [API guide](backend/README.md) for local setup, demo access and endpoint examples. MongoDB stores local API data across restarts. Do not use real personal information.

```sh
cd backend
npm ci
npm run setup
npm test
npm start
```

Run setup only once. Open [API health](http://127.0.0.1:4000/api/health) after starting the server.
Open VELOOP.code-workspace in VS Code to see both apps together. Each folder has its own package.json.

## Cumulative trial package

In the downloadable Windows ZIP, extract all files before launching. Open-VSCode.cmd opens the entire workspace. Start-Trial.cmd installs the locked API dependencies and runs the walkthrough at http://127.0.0.1:4100. The initial launch requires internet access for npm and MongoDB. The trial database is temporary. The login flow uses fictional accounts. The standalone frontend uses separate simulated state until Batch 5.

To run the actual source from GitHub use the two terminal sequences above. Use the backend guide for authenticated API examples.
