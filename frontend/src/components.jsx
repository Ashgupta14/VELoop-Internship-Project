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
import { date } from "./model";
import c from "./ui.module.css";
const assets = import.meta.glob("./art/*.webp", {
  eager: true,
  import: "default",
});
const art = (id) =>
  assets["./art/" + id + ".webp"] || assets["./art/gift.webp"];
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
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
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
          "The server selects eligible entries at random after closing. Check Winners for results. Each prize lists its own number of winners.",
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
                  date(p.startsAt) +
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
function Claim({ prize: p, submit, busy }) {
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <h3>{p.title}</h3>
      <p>
        Use fictional details only. The server encrypts your delivery details.
        No real prize will be sent.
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
            name={
              {
                "Email address": "email",
                "Full name": "name",
                "Phone number": "phone",
                "Complete address": "address",
                City: "city",
                State: "state",
                "PIN code": "pin",
              }[label]
            }
            minLength={2}
            maxLength={p.digital ? 254 : 120}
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
      <button disabled={busy} className={c.primary}>
        {busy ? "Submitting claim…" : "Submit claim"}
      </button>
    </form>
  );
}
function Loader() {
  const [i, next] = useState(0);
  const words = [
    "Preparing your rewards…",
    "Checking active giveaways…",
    "Loading prize details…",
  ];
  useEffect(() => {
    const timer = setInterval(() => next((x) => (x + 1) % 3), 2400);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className={c.loader} role="status">
      <img alt="" src={art("gift")} />
      <h2>{words[i]}</h2>
      <div className={c.skeletons} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
function Winners({
  prizes,
  past,
  history,
  claim,
  admin,
  draw,
  busy,
  previous,
  change,
}) {
  const won = past.filter((g) => g.mine?.won);
  const pending = past.filter((g) => g.status === "ENDED");
  return (
    <section id="winners">
      <div className={c.tabs}>
        {["Winners", "Previous winners"].map((text, i) => (
          <button
            key={text}
            aria-pressed={previous === !!i}
            onClick={() => change(!!i)}
          >
            {text}
          </button>
        ))}
      </div>
      {won.map((g) => (
        <div className={c.reward} key={g.id}>
          <img src={art(g.prizeId)} alt="" />
          <div>
            <small>Verified winner · {g.id}</small>
            <h3>You won {g.title}!</h3>
            <small>Claim deadline · {date(g.mine.claimDeadline)}</small>
          </div>
          {g.mine.claimStatus === "AVAILABLE" ? (
            <button className={c.primary} onClick={() => claim(g)}>
              Claim prize
            </button>
          ) : (
            <b>
              {{
                SUBMITTED: "Claim submitted",
                EXPIRED: "Claim expired",
                PROCESSING: "Under review",
                COMPLETED: "Prize delivered",
              }[g.mine.claimStatus] || g.mine.claimStatus}
            </b>
          )}
        </div>
      ))}
      {!previous ? (
        <>
          {pending.map((g) => (
            <div key={g.id} className={c.row}>
              <div>
                {g.title}
                <small>Draw pending · Entries closed</small>
              </div>
              {admin && (
                <button disabled={busy} onClick={() => draw(g)}>
                  Draw winners
                </button>
              )}
            </div>
          ))}
          <div className={c.empty}>
            <Trophy />
            {prizes.some((g) => g.status === "ACTIVE")
              ? "Winners are announced after each giveaway closes."
              : "No active draws right now."}
            <button className={c.link} onClick={() => change(true)}>
              See previous winners <ChevronRight />
            </button>
          </div>
        </>
      ) : (
        <>
          {!history.length && <p>No previous winners yet.</p>}
          {history.map(({ p, mask, when }, i) => (
            <div key={p.id + i} className={c.row}>
              <img alt="" src={art(p.prizeId)} />
              <div>
                <b>{p.title}</b>
                <small>
                  {p.rank} · {p.id} · {date(when)}
                </small>
              </div>
              <span>{mask} · Winner</span>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
export {
  Timer,
  Logo,
  Modal,
  Guide,
  Rules,
  Ticker,
  Claim,
  Winners,
  clock,
  art,
  Loader,
};
