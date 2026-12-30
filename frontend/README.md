# VELOOP React client

Follow the [project guide](../README.md) to run both services. Vite proxies /api to the local Express server on port 4000. Use http://localhost:5173 so the origin matches CLIENT_URL. Opening dist/index.html directly will not start the API.

- src/api.js reads a single uncached /api/dashboard response for each refresh. Member data is included only for a signed-in member. The session cookie is HttpOnly. A random device identifier is saved locally for the API's risk checks.
- src/model.js associates entries and draws with event IDs, including repeated prizes. Countdown times use the server clock.
- src/main.jsx refreshes on focus, every 30 seconds, at event boundaries and after writes. Reminders last while the page stays open.
- src/components.jsx includes the giveaway cards, results, claim forms and dialogs. Styles use CSS Modules.

Run npm test for model and request checks. Run npm run build to generate dist. For a local review of the built client use the root trial instructions.
