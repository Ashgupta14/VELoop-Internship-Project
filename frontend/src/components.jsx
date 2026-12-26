import React, { useState, useEffect, useRef } from "react";

import {
  Ticket,
  Trophy,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check,
  UserRound,
  Coins,
  X,
  Pause,
  Play,
  PartyPopper,
} from "lucide-react";
import { day, prizes, date, results, me, enter } from "./model";
import c from "./ui.module.css";
const assets = import.meta.glob("./art/*.webp", {
  eager: true,
  import: "default",
});
const art = (id) => assets["./art/" + id + ".webp"];
function clock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return [
    Math.floor(t / 86400),
    Math.floor(t / 3600) % 24,
    Math.floor(t / 60) % 60,
    t % 60,
  ].map((n) => String(n).padStart(2, "0"));
}
function Timer({ ms, label }) {
  return (
    <div className={c.timer}>
      <small>{label}</small>
      <strong>
        {clock(ms).map((v, i) => (
          <React.Fragment key={i}>
            {i > 0 && <i>:</i>}
            {v}
            <span>{"dhms"[i]}</span>
          </React.Fragment>
        ))}
      </strong>
    </div>
  );
}
function Logo() {
  return (
    <a href="#/" className={c.logo}>
      <img src="./mark.svg" alt="" />{" "}
      <b>
        VELOOP<small>REWARDS</small>
      </b>
    </a>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialogtitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <div className={c.line}>
          <h2 id="dialogtitle">{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
const steps = [
  [UserRound, "Sign in", "Use your VELOOP account."],
  [Coins, "Earn rewards", "Complete eligible tasks for VEs, SVEs or Tokens."],
  [Ticket, "Join a giveaway", "Choose a prize and confirm its fee."],
  [Trophy, "Check results", "Return after the draw to claim a win."],
];
function Guide() {
  return (
    <section id="guide">
      <h2>How it works</h2>
      <div className={c.steps}>
        {steps.map(([Icon, title, text], i) => (
          <div key={title}>
            <Icon />
            <small>0{i + 1}</small>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
function Rules({ p, end }) {
  return (
    <section id="rules">
      <h2>{p ? "Terms & conditions" : "Giveaway FAQs"}</h2>
      <p>Demo rules · Final terms are subject to VELOOP approval.</p>
      {[
        [
          "Who can enter?",
          "Sign in with one eligible account and keep enough of the required currency in your wallet. One entry per prize per round. Tasks earn currency, not extra entries. Duplicate accounts or fraudulent activity may lead to disqualification.",
        ],
        [
          "What happens to my balance?",
          (p ? p.fee : "The displayed fee") +
            " is deducted once you confirm. Currencies cannot be combined. The refund policy is awaiting confirmation.",
        ],
        [
          "How are winners selected?",
          "In this demo, results are simulated. The proposed draw selects eligible entries at random after closing. Check Winners for results. Each prize lists its own number of winners.",
        ],
        [
          "How do I claim a prize?",
          "Open Winners while signed in and submit your claim within seven days. Physical prizes require delivery details. Digital vouchers only need an email address. Use fictional details in this demo.",
        ],
        ...(p
          ? [
              [
                "Important information",
                p.title +
                  " · " +
                  p.count +
                  " winner(s) · " +
                  p.fee +
                  " per entry. Open from " +
                  date(end - 14 * day) +
                  " until " +
                  date(end) +
                  ". Check eligibility and wallet balance before entering. Follow platform rules. Claims are subject to verification.",
              ],
            ]
          : []),
      ].map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <ChevronDown />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
function Ticker({ items }) {
  const [i, set] = useState(0),
    [pause, toggle] = useState(
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [hover, h] = useState(false);
  const step = (n) => set((x) => (x + n + items.length) % items.length);
  useEffect(() => {
    if (pause || hover) return;
    const t = setInterval(() => step(1), 6000);
    return () => clearInterval(t);
  }, [pause, hover, items.length]);
  const w = items[i % items.length];
  return (
    <div
      className={c.ticker}
      onMouseEnter={() => h(true)}
      onMouseLeave={() => h(false)}
    >
      <b>
        <Trophy /> Previous winners · Demo
      </b>
      <span key={i}>
        {w.mask} won <strong>{w.p.title}</strong>
      </span>
      <button aria-label="Previous announcement" onClick={() => step(-1)}>
        <ChevronLeft />
      </button>
      <button
        aria-label={pause ? "Play" : "Pause"}
        onClick={() => toggle(!pause)}
      >
        {pause ? <Play /> : <Pause />}
      </button>
      <button aria-label="Next announcement" onClick={() => step(1)}>
        <ChevronRight />
      </button>
    </div>
  );
}
function Claim({ prize: p, submit }) {
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <h3>{p.title}</h3>
      <p>
        Demo only. Use fictional details. Nothing entered here is saved or sent.
      </p>
      {(p.digital
        ? ["Email address"]
        : [
            "Full name",
            "Phone number",
            "Complete address",
            "City",
            "State",
            "PIN code",
          ]
      ).map((label) => (
        <label key={label}>
          {label}
          <input
            required
            maxLength={150}
            type={p.digital ? "email" : "text"}
            inputMode={
              ["Phone number", "PIN code"].includes(label)
                ? "numeric"
                : undefined
            }
            pattern={
              p.digital
                ? ".+@.+[.].+"
                : label === "Phone number"
                  ? "[6-9][0-9]{9}"
                  : label === "PIN code"
                    ? "[1-9][0-9]{5}"
                    : ".*\\S.*"
            }
            title={
              label === "Phone number"
                ? "10-digit Indian mobile number"
                : label === "PIN code"
                  ? "6-digit Indian PIN"
                  : label
            }
          />
        </label>
      ))}
      <button className={c.primary}>Submit claim</button>
    </form>
  );
}
function Winners({ state, ready, history, open, now }) {
  const [previous, set] = useState(false),
    [limit, show] = useState(6);
  const rows = previous ? history : ready ? results(state.win, 0) : [];
  const mine = state.signed && rows.find((w) => w.id === me);
  const claimEnd = mine && (mine.when || state.end) + 7 * day;
  const status =
    mine &&
    ((previous ? state.previousClaims : state.claims)?.[mine.p.id] ||
      (now >= claimEnd ? "Claim expired" : ""));
  return (
    <section id="winners">
      <div className={c.tabs}>
        {["Winners", "Previous winners"].map((name, i) => (
          <button
            key={name}
            aria-pressed={previous === !!i}
            onClick={() => {
              set(!!i);
              show(6);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {mine && (
        <article className={c.award}>
          <PartyPopper />
          <h2>You won {mine.p.title}!</h2>
          <p>
            {mine.round || "Reward Rush"} · Verified demo winner · Claim by{" "}
            {date(claimEnd)}
          </p>
          {status ? (
            <strong>{status}</strong>
          ) : (
            <button
              className={c.primary}
              onClick={() =>
                open(previous ? "Claim previous prize" : "Claim your prize")
              }
            >
              Claim your prize
            </button>
          )}
        </article>
      )}
      {!previous &&
        ready &&
        !mine &&
        state.signed &&
        state.entries.length > 0 && (
          <p>
            No win this round. Your next chance starts{" "}
            {date(state.end + 3 * day)}.
          </p>
        )}
      {!rows.length ? (
        <div className={c.empty}>
          <Trophy />
          {now < state.end
            ? "Winners will be announced after the giveaway closes."
            : "Checking entries and finalizing results…"}
        </div>
      ) : (
        <>
          {rows.slice(0, limit).map(({ p, id, mask, when, round }) => (
            <div className={c.row} key={id}>
              <img src={art(p.id)} alt="" />
              <div>
                <b>{p.title}</b>
                <small>
                  {p.rank} · {round || "Reward Rush"} ·{" "}
                  {date(when || state.end)}
                </small>
              </div>
              <span>{id === me && state.signed ? "You" : mask} · Winner</span>
            </div>
          ))}
          {rows.length > 6 && (
            <button
              className={c.more}
              onClick={() => show(limit === 6 ? rows.length : 6)}
            >
              {limit === 6 ? "Show all winners" : "Show fewer"}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export { Timer, Logo, Modal, Guide, Rules, Ticker, Claim, Winners, clock, art };
