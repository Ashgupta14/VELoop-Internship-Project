const messages = {
  INVALID_CREDENTIALS: "Check your username and password.",
  INVALID_LOGIN: "Please enter a valid username and password.",
  LOGIN_REQUIRED: "Your session has ended. Please log in again.",
  RATE_LIMITED: "Too many requests. Please wait a minute before trying again.",
  ALREADY_PARTICIPATING:
    "Your entry is already recorded. No additional fee was charged.",
  SUSPICIOUS_ACTIVITY:
    "This entry needs review. No fee was charged. Contact the VELOOP team.",
  PARTICIPATION_BLOCKED:
    "This account cannot participate. Contact the VELOOP team.",
  FORBIDDEN: "You don’t have access to this action.",
  GIVEAWAY_ENDED: "This giveaway has closed. Check Winners for results.",
  GIVEAWAY_NOT_ACTIVE: "This giveaway is not open yet.",
  CLAIM_NOT_ALLOWED:
    "This claim is unavailable. Check your claim status and deadline.",
  INVALID_CLAIM_DETAILS: "Check the delivery details and try again.",
  DRAW_FINALIZED: "The draw has already been completed.",
  DRAW_TOO_EARLY: "Wait until the giveaway closes to draw winners.",
};
let device;
function deviceID() {
  if (!device) {
    try {
      device = localStorage.getItem("veloop.device");
      if (!/^[a-f0-9-]{36}$/.test(device || "")) {
        device = crypto.randomUUID();
        localStorage.setItem("veloop.device", device);
      }
    } catch {
      device = crypto.randomUUID();
    }
  }
  return device;
}
export async function api(path, body) {
  const headers = { "X-Device-ID": deviceID() };
  if (body) headers["Content-Type"] = "application/json";
  let response, payload;
  try {
    response = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    payload = await response.json();
  } catch {
    throw Error(
      body
        ? "We couldn’t confirm that request. Refresh to check its status before trying again."
        : "Unable to reach the giveaway server. Check the connection and retry.",
    );
  }
  if (!response.ok || payload?.data == null) {
    const code = payload?.error;
    const message =
      messages[code] ||
      (String(code).startsWith("INSUFFICIENT_")
        ? "Your balance is too low for this entry."
        : "Unable to complete the request. Please try again.");
    throw Object.assign(Error(message), { code });
  }
  return payload.data;
}
export async function snapshot() {
  const [session, current, past, draws] = await Promise.all(
    [
      "session",
      "giveaways/current",
      "giveaways/previous",
      "giveaways/previous/winners",
    ].map((path) => api(path)),
  );
  const [wallet, entries, ledger] =
    session.role === "member"
      ? await Promise.all(
          ["wallet", "me/entries", "wallet/transactions"].map((path) =>
            api(path),
          ),
        )
      : [null, [], []];
  return {
    session,
    current,
    past,
    draws,
    wallet,
    entries,
    ledger,
    offset:
      (current[0]?.serverTime ?? past[0]?.serverTime ?? Date.now()) -
      Date.now(),
  };
}
