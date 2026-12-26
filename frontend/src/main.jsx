import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import {
  ArrowRight,
  ArrowLeft,
  Gift,
  Ticket,
  Trophy,
  Users,
  ChevronDown,
  ChevronRight,
  Clock3,
  Wallet,
  Check,
  ShieldCheck,
  UserRound,
  Coins,
  Menu,
  Medal,
  Star,
  Info,
  PartyPopper,
  SlidersHorizontal,
} from "lucide-react";
import {
  day,
  prizes,
  fmt,
  date,
  scenarios,
  fresh,
  results,
  me,
  enter,
} from "./model";
import c from "./ui.module.css";
import {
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
} from "./components";
const key = "veloop.demo.v1";
function load() {
  try {
    return JSON.parse(localStorage.getItem(key)) || fresh();
  } catch {
    return fresh();
  }
}
function App() {
  const [state, save] = useState(load),
    [now, tick] = useState(Date.now),
    [route, go] = useState(location.hash),
    [modal, open] = useState(""),
    [all, expand] = useState(false);
  const { end, signed, wallet, entries, s } = state;
  const p = prizes.find((x) => route === "#/giveaway/" + x.id);
  const live = now < end,
    ready = now >= end + 15000,
    upcoming = now >= end + day && s !== "Claim expired";
  const next = end + 3 * day,
    remaining = (upcoming ? next : end) - now;
  const displayEnd = upcoming ? next + 14 * day : end;
  const status = live ? "Live" : upcoming ? "Upcoming" : "Ended";
  const history = results(state.previousWin, 1).map((w) => ({
    ...w,
    when: end - 17 * day,
    round: "Festival Drop",
  }));
  const joined = (x) => !upcoming && signed && entries.includes(x.id);
  const enough = p && wallet[p.currency] >= p.cost;
  const balance = p && wallet[p.currency];
  const close = () => open("");
  function navigate(path) {
    close();
    location.hash = path;
    if (route === path) scrollToSection(path);
  }
  function scrollToSection(path) {
    requestAnimationFrame(() => {
      const el = document.getElementById(path.slice(2));
      if (el) el.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }
  useEffect(() => {
    const onRoute = () => {
      go(location.hash);
      close();
    };
    window.addEventListener("hashchange", onRoute);
    let timer = setInterval(() => tick(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", onRoute);
    };
  }, []);
  useEffect(() => {
    scrollToSection(route);
    document.title = (p?.title || "Giveaways") + " · VELOOP Rewards";
  }, [route]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [state]);
  useEffect(() => {
    if (now >= next && s !== "Claim expired") {
      save({
        ...fresh(),
        end: next + 14 * day,
        wallet,
        signed,
        previousWin: state.win,
        notice: state.remind,
        previousClaims: state.claims,
      });
      close();
    }
    if (!live && modal === "Confirm participation") close();
    if (
      (modal === "Claim your prize" && now >= end + 7 * day) ||
      (modal === "Claim previous prize" && now >= end - 10 * day)
    )
      close();
  }, [now]);
  const account = () => open(signed ? "My wallet" : "Login required");
  const scenario = (choice) => {
    save(fresh(choice));
    tick(Date.now());
    close();
    navigate("#/");
  };
  const action = () => {
    if (!live && !upcoming) return navigate("#/winners");
    if (!signed) return account();
    if (upcoming) return save({ ...state, remind: !state.remind });
    if (joined(p)) return open("My entries");
    open(enough ? "Confirm participation" : "Insufficient balance");
  };
  const nav = (
    <>
      {[
        ["", "Giveaways", Gift],
        ["winners", "Winners", Trophy],
        ["guide", "How it works", Info],
      ].map(([hash, text, Icon]) => (
        <button
          key={text}
          className={
            (
              hash
                ? route === "#/" + hash
                : !["#/winners", "#/guide"].includes(route)
            )
              ? c.active
              : ""
          }
          onClick={() => navigate("#/" + hash)}
        >
          <Icon />
          {text}
        </button>
      ))}
    </>
  );
  const timer = (
    <Timer ms={remaining} label={upcoming ? "Next round in" : "Ends in"} />
  );
  const winners = (
    <Winners key={end} {...{ state, ready, history, open, now }} />
  );
  const demo = (
    <button onClick={() => open("Demo controls")}>
      <SlidersHorizontal />
      Demo controls
    </button>
  );
  return (
    <>
      <header>
        <div className={c.wrap}>
          <Logo />
          <nav>{nav}</nav>
          <div className={c.actions}>
            {signed ? (
              <>
                <button className={c.wallet} onClick={account}>
                  <span className={c.coin}>V</span>
                  {fmt(wallet.VEs)} VEs
                  <ChevronDown />
                </button>
                <button
                  className={c.avatar}
                  aria-label="Account menu"
                  onClick={() => open("My account")}
                >
                  AK
                </button>
              </>
            ) : (
              <button className={c.primary} onClick={account}>
                Log in
              </button>
            )}
            <button
              className={c.menu}
              aria-label="Menu"
              onClick={() => open("Menu")}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main className={c.wrap}>
        {state.notice && (
          <div className={c.line} role="status">
            Your new giveaway round is live!
            <button onClick={() => save({ ...state, notice: false })}>
              Dismiss
            </button>
          </div>
        )}
        {s === "Error" || s === "Loading" ? (
          <article className={c.empty}>
            {s === "Error"
              ? "Giveaways could not load. Please try again."
              : "Loading giveaways…"}
            <button className={c.primary} onClick={() => scenario("Live")}>
              {s === "Error" ? "Retry" : "Finish demo loading"}
            </button>
          </article>
        ) : p ? (
          <>
            <button className={c.back} onClick={() => navigate("#/prizes")}>
              <ArrowLeft /> Giveaway home
            </button>
            <div className={c.detail} style={{ "--tone": p.color }}>
              <div className={c.visual}>
                <img src={art(p.id)} alt={p.title} />
              </div>
              <div>
                <div className={c.line}>
                  <b className={c.badge}>{status}</b>
                  {(live || upcoming) && timer}
                </div>
                <h1>{p.title}</h1>
                <p>
                  {p.description} · {p.count}{" "}
                  {p.count === 1 ? "winner" : "winners"} ·{" "}
                  {fmt(p.users + Number(joined(p)))} participants
                </p>
                <div className={c.bill}>
                  <span>
                    Entry fee<b>{p.fee}</b>
                  </span>
                  {signed && (
                    <span>
                      Your balance
                      <b>
                        {fmt(balance)} {p.currency}
                      </b>
                    </span>
                  )}
                </div>
                <p>
                  One entry per account.{" "}
                  <a
                    href="#terms"
                    onClick={(e) => {
                      e.preventDefault();
                      document.querySelector("#rules").scrollIntoView();
                    }}
                  >
                    Review terms
                  </a>
                </p>
                <button className={c.primary} onClick={action}>
                  {upcoming
                    ? state.remind
                      ? "Reminder set · Undo"
                      : "Notify me"
                    : !live
                      ? "View winners"
                      : !signed
                        ? "Login to participate"
                        : joined(p)
                          ? "Participating · View entry"
                          : "Join for " + p.fee}
                  <ArrowRight />
                </button>
                {upcoming && state.remind && (
                  <p>
                    Reminder saved for this demo session. No notifications will
                    be sent.
                  </p>
                )}
                {live && signed && !joined(p) && !enough && (
                  <p>
                    You need {fmt(p.cost - balance)} more {p.currency}. Complete
                    eligible activities to earn more.
                  </p>
                )}
              </div>
            </div>
            <section>
              <h2>About the prize</h2>
              <p>
                {p.title} · {p.description}. {p.count}{" "}
                {p.count === 1 ? "person receives" : "people each receive"} one
                prize.{" "}
                {p.digital
                  ? "Vouchers are sent by email."
                  : "Winners provide a shipping address for delivery."}
              </p>
              <p>
                {date(displayEnd - 14 * day)} – {date(displayEnd)}
              </p>
            </section>
            <Guide />
            <Rules p={p} end={displayEnd} />
          </>
        ) : route === "#/login" ? (
          <article className={c.empty}>
            <UserRound />
            Try a VELOOP demo account. No credentials required.
            <button
              className={c.primary}
              onClick={() => {
                save({ ...state, signed: true });
                navigate(state.returnTo || "#/");
              }}
            >
              Continue as demo user
            </button>
          </article>
        ) : (
          <>
            <div className={c.hero}>
              <div className={c.orbits} />
              <img className={c.present} alt="" src={art("gift")} />
              <div className={c.copy}>
                <div className={c.eyebrow}>
                  <Star fill="currentColor" /> EXCLUSIVE GIVEAWAYS
                </div>
                <h1>
                  Giveaway <em>Rewards</em>
                </h1>
                <p>
                  {live
                    ? "Enter with your rewards for a chance to win premium tech and gift cards."
                    : upcoming
                      ? "The next round opens soon. Explore the prizes and set a reminder."
                      : "This round has closed. Check the results for your prize."}
                </p>
                <div className={c.ctas}>
                  <button
                    className={c.primary}
                    onClick={() =>
                      navigate(live || upcoming ? "#/prizes" : "#/winners")
                    }
                  >
                    {live || upcoming ? "Explore giveaways" : "View winners"}
                    <ArrowRight />
                  </button>
                  {(live || upcoming) && timer}
                </div>
              </div>
            </div>
            <Ticker
              items={history.filter(
                (w, i, a) => a.findIndex((x) => x.p === w.p) === i,
              )}
            />
            {ready && winners}
            <section id="prizes" className={c.prizes}>
              <div className={c.line}>
                <h2>Featured giveaways</h2>
                <button className={c.link} onClick={() => expand(!all)}>
                  {all ? "Show featured" : "View all 6"}
                  <ArrowRight />
                </button>
              </div>
              <div className={c.grid}>
                {prizes.slice(0, all ? 6 : 4).map((x) => (
                  <a
                    className={c.card}
                    key={x.id}
                    href={"#/giveaway/" + x.id}
                    style={{ "--tone": x.color }}
                  >
                    <div className={c.line}>
                      <small className={c.rank}>
                        <Medal />
                        {x.rank}
                      </small>
                      <small className={c.badge}>{status}</small>
                    </div>
                    <div className={c.photo}>
                      <img src={art(x.id)} alt="" />
                    </div>
                    <h3>{x.title}</h3>
                    <p>
                      {x.description} · {x.count}{" "}
                      {x.count === 1 ? "winner" : "winners"}
                    </p>
                    <div className={c.meta}>
                      <Users />
                      {fmt(x.users + Number(joined(x)))}
                      <Clock3 />
                      {live || upcoming
                        ? clock(remaining)
                            .slice(0, 3)
                            .map((v, i) => v + "dhm"[i])
                            .join(" ")
                        : "Ended"}
                    </div>
                    <div className={c.cardAction}>
                      {upcoming
                        ? "Notify me"
                        : !live
                          ? "See results"
                          : joined(x)
                            ? "✓ Participating"
                            : "Join now · " + x.fee}
                      <ArrowRight />
                    </div>
                  </a>
                ))}
              </div>
            </section>
            <div className={c.stats}>
              {[
                [Gift, prizes.length, "Giveaways"],
                [
                  Users,
                  fmt(prizes.reduce((a, x) => a + x.users, 0) + entries.length),
                  "Participations",
                ],
                [Trophy, history.length, "Prizes per round"],
                [Ticket, signed ? entries.length : 0, "My entries"],
              ].map(([Icon, num, text]) => (
                <button
                  key={text}
                  onClick={() =>
                    text === "My entries"
                      ? open(signed ? "My entries" : "Login required")
                      : navigate(
                          text === "Prizes per round"
                            ? "#/winners"
                            : "#/prizes",
                        )
                  }
                >
                  <Icon />
                  <div>
                    <b>{num}</b>
                    <small>{text}</small>
                  </div>
                </button>
              ))}
            </div>
            <Guide />
            {!ready && winners}
            <Rules end={end} />
          </>
        )}
        <footer>
          <div>
            <Logo />
            <button onClick={() => navigate("#/")}>Giveaway home</button>
            <button onClick={() => navigate("#/rules")}>Rules & terms</button>
            {["Privacy", "Support"].map((t) => (
              <button key={t} onClick={() => open(t)}>
                {t}
              </button>
            ))}
            {demo}
          </div>
          <p>
            <ShieldCheck /> Frontend demo · Simulated balances, entries and
            winners. No real prizes or payments.
          </p>
        </footer>
      </main>
      {modal && (
        <Modal key={modal} title={modal} close={close}>
          {modal === "Menu" && (
            <div className={c.list}>
              {nav}
              {demo}
            </div>
          )}
          {modal === "My account" && (
            <div className={c.list}>
              <p>AK · Demo account</p>
              <button onClick={account}>
                <Wallet />
                My wallet
              </button>
              <button onClick={() => open("My entries")}>
                <Ticket />
                My entries ({entries.length})
              </button>
              {demo}
              <button
                onClick={() => {
                  save({ ...state, signed: false });
                  close();
                }}
              >
                Log out
              </button>
            </div>
          )}
          {modal === "My wallet" && (
            <>
              <p>Demo balances · Earn more through eligible activities.</p>
              {Object.entries(wallet).map(([k, n]) => (
                <div key={k} className={c.row}>
                  <Coins />
                  {fmt(n)} {k}
                </div>
              ))}
            </>
          )}
          {modal === "My entries" && (
            <>
              {!entries.length && (
                <p>No entries yet. Choose a giveaway to get started.</p>
              )}
              {prizes.filter(joined).map((x) => (
                <button
                  key={x.id}
                  className={c.row}
                  onClick={() => navigate("#/giveaway/" + x.id)}
                >
                  {x.title} · {x.fee}
                  <ChevronRight />
                </button>
              ))}
              <button
                className={c.primary}
                onClick={() => navigate(live ? "#/prizes" : "#/winners")}
              >
                {live ? "Explore giveaways" : "View results"}
              </button>
            </>
          )}
          {modal === "Login required" && (
            <>
              <p>Sign in to your VELOOP Rewards account to participate.</p>
              <button
                className={c.primary}
                onClick={() => {
                  save({ ...state, returnTo: route });
                  navigate("#/login");
                }}
              >
                Log in or create account
              </button>
            </>
          )}
          {modal === "Insufficient balance" && (
            <>
              <p>
                Your balance is {fmt(balance)} {p.currency}. You need{" "}
                {fmt(p.cost - balance)} more {p.currency} for this prize.
              </p>
              <button onClick={account}>
                View wallet <ArrowRight />
              </button>
            </>
          )}
          {modal === "Confirm participation" && p && (
            <>
              <h3>{p.title}</h3>
              <div className={c.bill}>
                {[
                  ["Entry fee", p.cost],
                  ["Your balance", balance],
                  ["After joining", balance - p.cost],
                ].map(([k, n]) => (
                  <span key={k}>
                    {k}
                    <b>
                      {fmt(n)} {p.currency}
                    </b>
                  </span>
                ))}
              </div>
              <p>
                By confirming, you accept the demo rules and terms. Only your
                simulated balance changes.
              </p>
              <div className={c.line}>
                <button onClick={close}>Cancel</button>
                <button
                  className={c.primary}
                  onClick={() => {
                    const updated = enter(state, p, Date.now());
                    if (updated !== state) {
                      save(updated);
                      open("Entry confirmed");
                    } else close();
                  }}
                >
                  Confirm & join <Check />
                </button>
              </div>
            </>
          )}
          {modal === "Entry confirmed" && (
            <>
              <PartyPopper />
              <p>
                You’re participating in the {p.title} giveaway. Your entry is
                saved on this device.
              </p>
              <button className={c.primary} onClick={close}>
                View giveaway
              </button>
            </>
          )}
          {modal === "Claim previous prize" && state.previousWin && (
            <Claim
              prize={prizes.find((x) => x.id === state.previousWin)}
              submit={() => {
                if (signed && Date.now() < end - 10 * day)
                  save({
                    ...state,
                    previousClaims: { [state.previousWin]: "Claim submitted" },
                  });
                close();
              }}
            />
          )}
          {modal === "Claim your prize" && state.win && (
            <Claim
              prize={prizes.find((x) => x.id === state.win)}
              submit={() => {
                if (signed && Date.now() < end + 7 * day)
                  save({
                    ...state,
                    claims: { [state.win]: "Claim submitted" },
                  });
                close();
              }}
            />
          )}
          {modal === "Demo controls" && (
            <>
              <p>Choose a scenario to reset local demo progress.</p>
              <div className={c.options}>
                {scenarios.map((label) => (
                  <button key={label} onClick={() => scenario(label)}>
                    {label}
                  </button>
                ))}
              </div>
              {state.win && (
                <>
                  <p>Preview claim status</p>
                  <div className={c.options}>
                    {["Verification in progress", "Prize delivered"].map(
                      (label) => (
                        <button
                          key={label}
                          onClick={() => {
                            save({ ...state, claims: { [state.win]: label } });
                            close();
                          }}
                        >
                          {label}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
            </>
          )}
          {modal === "Privacy" && (
            <p>
              Only simulated progress and preferences are stored in this
              browser. Claim fields are discarded. Choose Live under Demo
              controls to reset your demo.
            </p>
          )}
          {modal === "Support" && (
            <p>
              For giveaway questions, contact your VELOOP administrator through
              the official team channel. Include the prize name and the issue.
              Never send passwords or claim details.
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
