# VELOOP giveaway API

Batch 3 runs Express against a real MongoDB replica set. The React demo still runs independently. No real funds, deliveries or user accounts are involved. Use fictional claim details only.

## Start on Windows, macOS or Linux

Use Node.js 22.12 or newer. In the backend directory run the following commands.

```sh
npm ci
npm run setup
npm test
npm start
```

Setup creates an ignored .env file with unique member and administrator tokens. It refuses to overwrite an existing file. Run it only once. Keep tokens out of commits, screenshots and browser bundles. The server binds to 127.0.0.1 and refuses production mode. Development watch mode is available with `npm run dev`. Wallet changes and entries survive restarts.

## Try the demo in PowerShell

Open a second terminal in the backend directory.

```powershell
$api = "http://127.0.0.1:4000/api"
$settings = Get-Content .env -Raw | ConvertFrom-StringData
$headers = @{ Authorization = "Bearer $($settings.MEMBER_TOKEN)" }
Invoke-RestMethod "$api/health"
Invoke-RestMethod "$api/giveaways/current"
Invoke-RestMethod "$api/wallet" -Headers $headers
Invoke-RestMethod "$api/giveaways/iphone/join" -Method Post -Headers $headers -ContentType "application/json" -Body '{}'
Invoke-RestMethod "$api/giveaways/iphone/my-status" -Headers $headers
Invoke-RestMethod "$api/wallet/transactions" -Headers $headers
```

The first iPhone entry costs 250 VEs, leaving 600 VEs. Repeating it returns HTTP 409 without a second debit. The demo wallet also starts with 1,200 SVEs and 1,500 Tokens. The ₹20 voucher requires 2,000 Tokens and demonstrates insufficient funds.

## API reference

All paths below start with /api. Send JSON for writes and Authorization with a Bearer token on protected requests. Success returns `{"data":...}`. Errors return `{"error":"CODE"}`. Dates are Unix milliseconds. The default browser origin is http://localhost:5173.

| Method and path | Access | Purpose |
| --- | --- | --- |
| GET /health | Public | Read process and storage status |
| GET /giveaways/current | Public | List active and upcoming events, ordered by opening time |
| GET /giveaways/previous | Public | List ended and archived events |
| GET /giveaways/previous/winners | Public | Read finalized results using masked names |
| GET /giveaways/:id | Public | Read prize, currency, fee, event times and participant count |
| GET /giveaways/:id/winners | Public | Read finalized flag and public winners |
| GET /giveaways/:id/my-status | Member | Check entry, win and claim deadline |
| POST /giveaways/:id/join | Member | Enter with {} or a matching giveawayId only |
| POST /giveaways/:id/claim | Member | Submit once within seven days of selection |
| GET /giveaways/:id/my-claim | Member | Read status and deadline without contact details |
| GET /wallet | Member | Read separate currency balances |
| GET /wallet/transactions | Member | Read successful debits |
| POST /admin/giveaways/:id/draw | Admin | Finalize an ended event once with {} |

Active IDs are iphone, watch, airpods, amazon-2000, amazon-500 and amazon-20. The upcoming event next-iphone has a separate entry key. The member already won past-watch and past-amazon-500 in the demo. Try the following example bodies on their respective claim endpoints.

```json
{"name":"Demo Member","phone":"9000000000","address":"Test Street","city":"Bhilai","state":"Chhattisgarh","pin":"490001"}
```

```json
{"email":"demo@example.com"}
```

The service uses the event configuration to validate the prize type. The API never returns delivery fields. Error categories include 400 for invalid input, 401 for missing credentials, 403 for blocked actions, 404 for unknown events, 409 for entry and draw conflicts, 413 for payloads over 8 KB and 429 after 30 write attempts per minute per IP.

## Local database

The first start downloads MongoDB 7.0.24. The local single-member replica set listens only on loopback, port 27138. Its files live in the ignored .mongo folder. This development database lacks database-level authentication. Use only on a trusted private computer with fictional data. Keep .env private and preserve CLAIM_KEY with the database. If upgrading Batch 2, add a new random 32-byte hex CLAIM_KEY to the local .env before starting. The setup script refuses to overwrite a file.

An optional MONGO_URI must reference a dedicated replica set or sharded cluster. External databases are never seeded automatically. Existing demo credentials are for local use only.

The wallet debit, event counter, participation, ledger and successful audit record share a transaction. The event lock serializes draws with entries. Compound unique indexes prevent duplicate entries, winners and claims. Delivery details are encrypted with AES-256-GCM and excluded from normal reads. Tests use a temporary replica, including an actual restart on port 27149. The original in-memory service remains a test fixture.

In the downloadable trial ZIP, Start-Trial.cmd runs a separate disposable MongoDB instance. Its walkthrough resets on exit. Run npm start in backend to use the persistent database.
