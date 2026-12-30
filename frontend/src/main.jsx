import React, { useState, useEffect, useRef, useMemo } from "react";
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
} from "lucide-react";
import { fmt, date, mapEvents, timeLeft, label } from "./model";
import { api, snapshot } from "./api";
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
  Loader,
} from "./components";
function App() {
  const [data, setData] = useState(null),
    [route, go] = useState(location.hash),
    [now, tick] = useState(Date.now),
    [modal, setModal] = useState(""),
    [all, expand] = useState(false),
    [busy, setBusy] = useState(false),
    [problem, fail] = useState(""),
    [offline, setOffline] = useState(""),
    [target, select] = useState(null),
    [previous, change] = useState(false),
    [reminders, remind] = useState([]),
    [notice, notify] = useState("");
  const version = useRef(0),
    lock = useRef(false),
    loginReturn = useRef("#/");
  const open = (name) => {
    fail("");
    setModal(name);
  };
  function close() {
    if (!lock.current) open("");
  }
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
  async function refresh() {
    const v = ++version.current;
    try {
      const result = await snapshot();
      if (v !== version.current) return false;
      setData(result);
      tick(Date.now() + result.offset);
      setOffline("");
      return true;
    } catch (e) {
      if (v === version.current) {
        setOffline(e.message);
        setData(null);
        open("");
      }
      return false;
    }
  }
  useEffect(() => {
    const onRoute = () => {
      go(location.hash);
      open("");
    };
    const update = () => {
      if (!lock.current && !document.hidden) refresh();
    };
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("focus", update);
    const poll = setInterval(update, 30000);
    refresh();
    return () => {
      clearInterval(poll);
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("focus", update);
    };
  }, []);
  useEffect(() => {
    if (data) scrollToSection(route);
  }, [route, !!data]);
  useEffect(() => {
    if (!data) return;
    const timer = setInterval(() => tick(Date.now() + data.offset), 1000);
    const times = data.current
      .map((x) => timeLeft(x, Date.now() + data.offset))
      .filter((x) => x >= 0);
    const boundary = times.length
      ? setTimeout(
          () => {
            if (!lock.current) refresh();
          },
          Math.min(...times, 2147483000) + 150,
        )
      : null;
    return () => {
      clearInterval(timer);
      clearTimeout(boundary);
    };
  }, [data]);
  useEffect(() => {
    if (!data) return;
    const started = data.current.find(
      (x) => reminders.includes(x.id) && x.status === "ACTIVE",
    );
    if (started) {
      notify(started.title + " is open for entries.");
      remind((items) => items.filter((id) => id !== started.id));
    }
    if (
      (modal === "My account" && !data.session.role) ||
      (modal === "Confirm participation" &&
        !data.current.some(
          (g) => g.id === target?.id && g.status === "ACTIVE",
        )) ||
      (modal === "Claim your prize" &&
        !data.entries.some(
          (e) => e.giveawayId === target?.id && e.claimStatus === "AVAILABLE",
        )) ||
      (modal === "Draw winners" &&
        (!data.past.some((g) => g.id === target?.id && g.status === "ENDED") ||
          data.session.role !== "admin")) ||
      (modal &&
        data.session.role !== "member" &&
        [
          "My wallet",
          "My entries",
          "Confirm participation",
          "Claim your prize",
          "Insufficient balance",
          "Entry confirmed",
          "Claim submitted",
        ].includes(modal))
    ) {
      open("");
      notify(
        "Your session or giveaway has changed. Please check the current status.",
      );
    }
  }, [data]);
  async function submit(path, body, success) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    version.current++;
    try {
      await api(path, body);
      if (await refresh()) success();
    } catch (e) {
      if (e.code === "LOGIN_REQUIRED") {
        open("");
        await refresh();
        notify(e.message);
      } else {
        if (e.code !== "INVALID_CREDENTIALS" && e.code !== "INVALID_LOGIN")
          await refresh();
        fail(e.message);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const model = useMemo(() => (data ? mapEvents(data) : null), [data]);
  if (!data)
    return (
      <main className={c.wrap}>
        {offline ? (
          <article className={c.empty}>
            <Gift />
            <h2>Unable to load giveaways</h2>
            <p role="alert">{offline}</p>
            <button
              className={c.primary}
              onClick={() => {
                setOffline("");
                refresh();
              }}
            >
              Retry
            </button>
          </article>
        ) : (
          <Loader />
        )}
      </main>
    );
  const { session, wallet, ledger } = data,
    { events, prizes, history, past } = model;
  const signed = session.role === "member",
    admin = session.role === "admin";
  const p = [...events.values()].find((x) => route === "#/giveaway/" + x.id);
  const focus = p || prizes.find((x) => x.status === "ACTIVE") || prizes[0];
  const live = focus?.status === "ACTIVE",
    upcoming = focus?.status === "UPCOMING";
  const remaining = focus ? timeLeft(focus, now) : 0;
  const status = focus ? label(focus) : "";
  const entries = [...events.values()].filter((g) => g.mine?.joined);
  const joined = (x) => x.mine?.joined;
  const balance = p && wallet?.[p.currency],
    enough = p && balance >= p.cost;
  const account = () =>
    open(signed ? "My wallet" : admin ? "My account" : "Log in");
  const login = (body, trialPath = "session/trial") =>
    submit(body ? "session" : trialPath, body || {}, () => {
      open("");
      if (route === "#/login") location.hash = loginReturn.current;
    });
  const action = () => {
    if (!live && !upcoming) {
      change(p.status === "ARCHIVED");
      return navigate("#/winners");
    }
    if (upcoming)
      return remind((ids) =>
        ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id],
      );
    if (!signed) return account();
    if (joined(p)) return open("My entries");
    select(p);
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
    <Winners
      {...{ prizes, past, history, admin, busy, previous, change }}
      claim={(g) => {
        select(g);
        open("Claim your prize");
      }}
      draw={(g) => {
        select(g);
        open("Draw winners");
      }}
    />
  );
  const demo = (
    <button
      onClick={() => {
        close();
        refresh();
      }}
    >
      Refresh data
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
                  VE
                </button>
              </>
            ) : (
              <button className={c.primary} onClick={account}>
                {admin ? "Admin" : "Log in"}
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
        {notice && (
          <div className={c.banner} role="status">
            {notice}
            <button onClick={() => notify("")}>Dismiss</button>
          </div>
        )}
        {problem && !modal && <p role="alert">{problem}</p>}
        {p ? (
          <>
            <button className={c.back} onClick={() => navigate("#/prizes")}>
              <ArrowLeft />
              Giveaway home
            </button>
            <div className={c.detail} style={{ "--tone": p.color }}>
              <div className={c.visual}>
                <img src={art(p.prizeId)} alt={p.title} />
              </div>
              <div>
                <div className={c.line}>
                  <b className={c.badge}>{status}</b>
                  {(live || upcoming) && timer}
                </div>
                <h1>{p.title}</h1>
                <p>
                  {p.description} · {p.count}{" "}
                  {p.count === 1 ? "winner" : "winners"} · {fmt(p.users)}{" "}
                  participants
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
                <button
                  className={c.primary}
                  disabled={
                    admin || busy || ((live || upcoming) && remaining <= 0)
                  }
                  onClick={action}
                >
                  {admin
                    ? "Admin · View only"
                    : (live || upcoming) && remaining <= 0
                      ? "Checking giveaway status…"
                      : upcoming
                        ? reminders.includes(p.id)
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
                {upcoming && reminders.includes(p.id) && (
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
                {date(p.startsAt)} – {date(p.endsAt)}
              </p>
            </section>
            <Guide />
            <Rules p={p} end={p.endsAt} />
          </>
        ) : route.startsWith("#/giveaway/") ? (
          <div className={c.empty}>
            Giveaway unavailable <a href="#/">Return home</a>
          </div>
        ) : route === "#/login" ? (
          <div className={c.empty}>
            <button onClick={account}>Open account</button>
          </div>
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
            {history.length > 0 && <Ticker items={history} />}
            <section id="prizes" className={c.prizes}>
              <div className={c.line}>
                <h2>Featured giveaways</h2>
                <button
                  hidden={prizes.length <= 4}
                  className={c.link}
                  onClick={() => expand(!all)}
                >
                  {all ? "Show featured" : "View all " + prizes.length}
                  <ArrowRight />
                </button>
              </div>
              {!prizes.length && (
                <p>
                  No giveaways are open right now. Check previous winners below.
                </p>
              )}
              <div className={c.grid}>
                {prizes.slice(0, all ? prizes.length : 4).map((x) => {
                  const live = x.status === "ACTIVE",
                    upcoming = x.status === "UPCOMING",
                    remaining = timeLeft(x, now);
                  return (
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
                        <small className={c.badge}>{label(x)}</small>
                      </div>
                      <div className={c.photo}>
                        <img src={art(x.prizeId)} alt="" />
                      </div>
                      <h3>{x.title}</h3>
                      <p>
                        {x.description} · {x.count}{" "}
                        {x.count === 1 ? "winner" : "winners"}
                      </p>
                      <div className={c.meta}>
                        <Users />
                        {fmt(x.users)}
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
                  );
                })}
              </div>
            </section>
            <div className={c.stats}>
              {[
                [Gift, prizes.length, "Giveaways"],
                [
                  Users,
                  fmt(prizes.reduce((a, x) => a + x.users, 0)),
                  "Participations",
                ],
                [Trophy, history.length, "Previous winners"],
                [Ticket, signed ? entries.length : 0, "My entries"],
              ].map(([Icon, num, text]) => (
                <button
                  key={text}
                  onClick={() =>
                    text === "My entries"
                      ? open(
                          signed
                            ? "My entries"
                            : admin
                              ? "My account"
                              : "Log in",
                        )
                      : navigate(
                          text === "Previous winners"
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
            {winners}
            <Rules />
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
            <ShieldCheck /> Local review · Entries and claims are saved in
            MongoDB. No real prizes or payments.{" "}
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
          {problem && <p role="alert">{problem}</p>}
          {modal === "Log in" && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  login(Object.fromEntries(new FormData(e.currentTarget)));
                }}
              >
                <p>Sign in to see your wallet, entries and prize claims.</p>
                <label>
                  Username
                  <input name="username" required autoComplete="username" />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                </label>
                <button disabled={busy} className={c.primary}>
                  {busy ? "Signing in…" : "Sign in"}
                </button>
              </form>
              {session.trial && (
                <div className={c.trial}>
                  <p>
                    Local trial · Choose a role to test entries or draw winners.
                  </p>
                  <button
                    disabled={busy}
                    className={c.link}
                    onClick={() => login()}
                  >
                    Try demo account <ArrowRight />
                  </button>
                  <button
                    disabled={busy}
                    className={c.link}
                    onClick={() => login(null, "session/trial-admin")}
                  >
                    Try admin draw <Trophy />
                  </button>
                </div>
              )}
            </>
          )}
          {modal === "My account" && (
            <div className={c.list}>
              <p>{admin ? "Administrator" : "Member"} · VELOOP Rewards</p>
              {signed && (
                <>
                  <button onClick={account}>
                    <Wallet />
                    My wallet
                  </button>
                  <button onClick={() => open("My entries")}>
                    <Ticket />
                    My entries ({entries.length})
                  </button>
                </>
              )}
              {admin && (
                <button onClick={() => navigate("#/winners")}>
                  Manage draws
                </button>
              )}
              {demo}
              <button
                disabled={busy}
                onClick={() =>
                  submit("session/logout", {}, () => {
                    open("");
                    notify("Signed out.");
                    change(false);
                  })
                }
              >
                {busy ? "Signing out…" : "Log out"}
              </button>
            </div>
          )}
          {modal === "My wallet" && signed && (
            <>
              <p>Available balances</p>
              {Object.entries(wallet).map(([k, n]) => (
                <div key={k} className={c.row}>
                  <Coins />
                  {fmt(n)} {k}
                </div>
              ))}
              <h3 className={c.ledger}>Entry history</h3>
              {!ledger.length && <p>No wallet debits yet.</p>}
              {ledger.map((tx) => (
                <div className={c.row} key={tx.transactionId}>
                  <div>
                    {events.get(tx.giveawayId)?.title || tx.giveawayId}
                    <small>{date(tx.createdAt)}</small>
                  </div>
                  <b>
                    −{fmt(tx.amount)} {tx.currency}
                  </b>
                </div>
              ))}
            </>
          )}
          {modal === "My entries" && (
            <>
              {!entries.length && (
                <p>No entries yet. Choose a giveaway to get started.</p>
              )}
              {entries.map((x) => (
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
          {modal === "Insufficient balance" && signed && p && (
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
          {modal === "Confirm participation" && signed && p && (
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
                By confirming, you accept the giveaway terms. The fee will be
                deducted from your test wallet.
              </p>
              <div className={c.line}>
                <button onClick={close}>Cancel</button>
                <button
                  className={c.primary}
                  disabled={
                    busy ||
                    !enough ||
                    remaining <= 0 ||
                    joined(p) ||
                    p.fee !== target.fee
                  }
                  onClick={() =>
                    submit(
                      "giveaways/" + encodeURIComponent(p.id) + "/join",
                      {
                        expectedFee: {
                          amount: target.amount,
                          currency: target.currency,
                        },
                      },
                      () => open("Entry confirmed"),
                    )
                  }
                >
                  {busy ? "Joining giveaway…" : "Confirm & join"} <Check />
                </button>
              </div>
              {target.fee !== p.fee && (
                <p>
                  The fee changed. Close this window and review the new fee.
                </p>
              )}
            </>
          )}
          {modal === "Entry confirmed" && p && (
            <>
              <PartyPopper className={c.celebrate} />
              <p>
                You’re participating in the {p.title} giveaway. Your entry is
                saved to your account.
              </p>
              <button className={c.primary} onClick={close}>
                View giveaway
              </button>
            </>
          )}
          {modal === "Claim your prize" && target && (
            <>
              <p>
                Verified winner · {target.id} · Claim by{" "}
                {date(target.mine.claimDeadline)}
              </p>
              <Claim
                prize={target}
                busy={busy}
                submit={(body) =>
                  submit(
                    "giveaways/" + encodeURIComponent(target.id) + "/claim",
                    body,
                    () => open("Claim submitted"),
                  )
                }
              />
            </>
          )}
          {modal === "Claim submitted" && (
            <p>
              Your claim for {target.title} is recorded. Check Winners for its
              status.
            </p>
          )}
          {modal === "Draw winners" && (
            <>
              <p>
                Finalize the draw for {target.title}? This can only be done
                once.
              </p>
              <button
                className={c.primary}
                disabled={busy}
                onClick={() =>
                  submit(
                    "admin/giveaways/" +
                      encodeURIComponent(target.id) +
                      "/draw",
                    {},
                    () => {
                      open("");
                      change(true);
                    },
                  )
                }
              >
                {busy ? "Selecting…" : "Finalize draw"}
              </button>
            </>
          )}
          {modal === "Privacy" && (
            <p>
              Use fictional data only. Claim details are encrypted on the
              server. A random identifier stored in this browser helps detect
              repeated entries. The session expires after 15 minutes.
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
