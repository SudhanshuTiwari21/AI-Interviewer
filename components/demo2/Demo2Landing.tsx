"use client";

import { useEffect, useRef, useState } from "react";

const ASSET = "/demo1/assets";
const PHOTO = "/demo2";

const STEPS = [
  { id: "lesson", label: "Lesson", photo: `${PHOTO}/lesson.jpg`, alt: "A student writing notes in an open textbook" },
  { id: "quiz", label: "Quiz", photo: `${PHOTO}/quiz.jpg`, alt: "A learner filling in an answer sheet" },
  { id: "exam", label: "Exam", photo: `${PHOTO}/exam.jpg`, alt: "A student writing an exam in a classroom" },
  { id: "hiro", label: "Hiro", photo: `${PHOTO}/hiro.jpg`, alt: "Hiro, the SelectWise interviewer" },
  { id: "coach", label: "Coach", photo: `${PHOTO}/coach.jpg`, alt: "A coach reviewing notes with a learner" },
] as const;

const LINES = [
  { id: "clear", text: "The price felt clear.", right: false },
  { id: "stop", text: "I would stop the old plan if support stayed.", right: true },
  { id: "page", text: "The page looked fine.", right: false },
] as const;

const NOTES = [
  { id: "quote", label: "The quote", text: "A customer said the plan was clear. That is not the same as saying what they would give up." },
  { id: "gap", label: "The gap", text: "The written case named the price and skipped the trade-off." },
  { id: "next", label: "Next", text: "Hiro asks what they would stop selling. The coach opens that answer first." },
] as const;

type Step = (typeof STEPS)[number]["id"];
type Note = (typeof NOTES)[number]["id"];

function readAnswer(text: string) {
  const trade = /\b(stop(?:ped|ping)?|drop(?:ped|ping)?|cut|trade|instead|gave up|give up)\b/i.test(text);
  const mine = /\b(i|i['’]m|i['’]ve|my|myself)\b/i.test(text);
  const customer = /\b(customers?|clients?|users?|they|them|she|he)\b/i.test(text);
  let question = "Start with the decision. What did you change, and who felt it?";
  if (text.trim().split(/\s+/).length >= 6 && !mine) question = "You described the plan. Which part of that decision was yours?";
  else if (text.trim().split(/\s+/).length >= 6 && !trade) question = "What did you stop doing to make that plan possible?";
  else if (text.trim().split(/\s+/).length >= 6 && !customer) question = "Who noticed the change, and what did they say?";
  else if (text.trim().split(/\s+/).length >= 6) question = "If the customer pushed back on price, what would you defend first?";
  return {
    question,
    checks: [
      ["Your decision", mine],
      ["A trade-off", trade],
      ["The customer", customer],
    ] as const,
  };
}

export function Demo2Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [step, setStep] = useState<Step>("lesson");
  const [line, setLine] = useState<string | null>(null);
  const [note, setNote] = useState<Note>("quote");
  const [draft, setDraft] = useState("");
  const [answer, setAnswer] = useState("");
  const [thinking, setThinking] = useState(false);
  const [reply, setReply] = useState<ReturnType<typeof readAnswer> | null>(null);
  const weekRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!thinking) return;
    const timer = window.setTimeout(() => {
      setReply(readAnswer(answer));
      setThinking(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [thinking, answer]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function updateWeek() {
      frame = 0;
      if (media.matches) return;
      const night = document.getElementById("hiro");
      if (night) {
        const rect = night.getBoundingClientRect();
        const mid = rect.top + rect.height / 2 - window.innerHeight / 2;
        const shift = Math.max(-28, Math.min(28, mid * -0.05));
        night.style.setProperty("--hiro-shift", `${shift.toFixed(1)}px`);
      }
      const section = weekRef.current;
      const pin = pinRef.current;
      if (!section || !pin) return;
      const stickyTop = window.innerWidth <= 640 ? 84 : 88;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const start = sectionTop - stickyTop;
      const end = sectionTop + section.offsetHeight - window.innerHeight;
      const travel = end - start;
      if (travel <= 0) return;
      const progress = Math.min(1, Math.max(0, (window.scrollY - start) / travel));
      const scaled = progress * STEPS.length;
      const index = Math.min(STEPS.length - 1, Math.floor(scaled === STEPS.length ? STEPS.length - 1 : scaled));
      const next = STEPS[index].id;
      setStep((current) => (current === next ? current : next));
      const local = Math.min(1, Math.max(0, scaled - index));
      section.style.setProperty("--week-progress", progress.toFixed(4));
      section.style.setProperty("--week-shift", `${((local - 0.5) * 36).toFixed(1)}px`);
      section.style.setProperty("--week-drift", `${((0.5 - local) * 18).toFixed(1)}px`);
    }

    function onScroll() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateWeek);
    }

    updateWeek();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    media.addEventListener("change", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      media.removeEventListener("change", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  function goToStep(id: Step) {
    setStep(id);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const section = weekRef.current;
    const pin = pinRef.current;
    if (!section || !pin) return;
    const index = STEPS.findIndex((item) => item.id === id);
    const stickyTop = window.innerWidth <= 640 ? 84 : 88;
    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    const start = sectionTop - stickyTop;
    const travel = section.offsetHeight - window.innerHeight;
    const target = start + ((index + 0.42) / STEPS.length) * travel;
    section.style.setProperty("--week-progress", (index / (STEPS.length - 1)).toFixed(4));
    window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const index = STEPS.findIndex((item) => item.id === step);
    weekRef.current?.style.setProperty("--week-progress", (index / (STEPS.length - 1)).toFixed(4));
  }, [step]);

  function submitAnswer(text: string) {
    const clean = text.trim();
    if (!clean || thinking) return;
    setAnswer(clean);
    setDraft("");
    setReply(null);
    setThinking(true);
  }

  const activeNote = NOTES.find((item) => item.id === note) ?? NOTES[0];
  const activeStep = STEPS.find((item) => item.id === step) ?? STEPS[0];
  const nav = [
    ["#week", "The week"],
    ["#hiro", "Hiro"],
    ["#coaching", "Coaching"],
    ["#pricing", "Pricing"],
  ] as const;

  return (
    <div className="demo2">
      <a className="skip" href="#main">Skip to content</a>

      <header className={`top${menuOpen ? " open" : ""}`}>
        <div className="top-bar">
          <a className="brand" href="#main" aria-label="SelectWise home">
            <img src={`${ASSET}/selectwise-lockup-tight.png`} width={168} height={30} alt="selectwise" />
          </a>
          <nav className="nav" aria-label="Main">
            {nav.map(([href, label]) => (
              <a key={href} href={href}>{label}</a>
            ))}
          </nav>
          <div className="top-actions">
            <a className="login" href="/login">Log in</a>
            <a className="btn btn-blue btn-sm" href="/signup">Join academy</a>
            <button className="menu-btn" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <span /><span />
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className="menu" aria-label="Mobile">
            {nav.map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
            ))}
            <a href="/login" onClick={() => setMenuOpen(false)}>Log in</a>
          </nav>
        ) : null}
      </header>

      <main id="main">
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">SelectWise Academy · preview</p>
              <h1>Study the week. Then defend it.</h1>
              <p className="lede">A lesson, a check, and an exam stay in one classroom. Hiro asks what the score cannot. A coach opens that answer before the meeting.</p>
              <div className="actions">
                <a className="btn btn-light" href="#week">Open the studio</a>
                <a className="btn btn-line" href="/interview/setup">Try Hiro</a>
              </div>
              <ul className="status">
                <li><b>Open</b> Hiro and coaching</li>
                <li><b className="soon">Preview</b> Classroom, practice, exams</li>
              </ul>
            </div>

            <figure className="hero-shot">
              <img src={`${PHOTO}/hero.jpg`} alt="A student studying notes under a desk lamp" width={1800} height={1200} />
              <figcaption>
                <span>Sample lesson</span>
                <b>Pricing a new plan</b>
              </figcaption>
              <img className="hero-hiro" src={`${PHOTO}/hiro.jpg`} alt="" width={900} height={768} />
            </figure>
          </div>
        </section>

        <section className="week-scroll" id="week" aria-labelledby="week-h" ref={weekRef}>
          <div className="week-pin wrap" ref={pinRef}>
          <div className="section-head week-head">
            <h2 id="week-h">One studio for the whole week.</h2>
          </div>

          <div className="studio">
            <div className="week-track" role="tablist" aria-label="Week steps">
              <span className="week-track-line" aria-hidden="true">
                <span className="week-track-fill" />
              </span>
              {STEPS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  data-step={item.id}
                  data-reached={index <= STEPS.findIndex((entry) => entry.id === step) ? "true" : "false"}
                  aria-selected={step === item.id}
                  onClick={() => goToStep(item.id)}
                >
                  <span className="week-track-node" />
                  <b>{item.label}</b>
                </button>
              ))}
            </div>

            <article className="reader">
              <figure className={`shot shot-${step}`}>
                <img src={activeStep.photo} alt={activeStep.alt} width={1800} height={1200} />
              </figure>

              {step === "lesson" ? (
                <div className="doc">
                  <p className="kicker">Sample lesson · 8 min</p>
                  <h3>Pricing a new plan</h3>
                </div>
              ) : null}

              {step === "quiz" ? (
                <div className="doc">
                  <p className="kicker">Sample check</p>
                  <h3>Which line is the real objection?</h3>
                  <div className="lines">
                    {LINES.map((item) => (
                      <button key={item.id} type="button" aria-pressed={line === item.id} className={line === item.id && item.right ? "right" : ""} onClick={() => setLine(item.id)}>
                        {item.text}
                      </button>
                    ))}
                  </div>
                  <p className="hint" aria-live="polite">
                    {line == null ? "Choose the line that names what they would give up." : line === "stop" ? "Yes. The objection is the old plan, held in place by support." : "That line is polite. Look for the sentence with a cost in it."}
                  </p>
                </div>
              ) : null}

              {step === "exam" ? (
                <div className="doc">
                  <p className="kicker">Sample exam · Friday</p>
                  <h3>Write the pricing case.</h3>
                </div>
              ) : null}

              {step === "hiro" ? (
                <div className="doc">
                  <p className="kicker">Hiro · open now</p>
                  <h3>What would you stop selling to make this plan work?</h3>
                </div>
              ) : null}

              {step === "coach" ? (
                <div className="doc">
                  <p className="kicker">Coach session · open now</p>
                  <h3>The meeting starts from the brief.</h3>
                  <a className="btn btn-ink" href="/schedule">See coaches</a>
                  <p className="hint">Coaches set their own price. You see it before you book.</p>
                </div>
              ) : null}
            </article>

            <aside className="evidence" id="coaching">
              <img src={activeStep.photo} alt="" width={640} height={420} />
              <p className="kicker">What travels forward</p>
              <ol>
                <li><b>Quote</b><span>Stop the old plan</span></li>
                <li><b>Gap</b><span>Trade-off missing</span></li>
                <li><b>Ask</b><span>Hiro’s follow-up</span></li>
              </ol>
            </aside>
          </div>
          </div>
        </section>

        <section className="section wrap" aria-labelledby="notes-h">
          <div className="section-head notes-head">
            <h2 id="notes-h">The brief is the product.</h2>
          </div>
          <div className="notes">
            <div className="note-tabs" role="group" aria-label="Brief notes">
              {NOTES.map((item) => (
                <button key={item.id} type="button" aria-pressed={note === item.id} onClick={() => setNote(item.id)}>{item.label}</button>
              ))}
            </div>
            <article className="note-card" aria-live="polite">
              <img src={`${PHOTO}/exam.jpg`} alt="" width={900} height={600} />
              <div>
                <small>{activeNote.label}</small>
                <p>{activeNote.text}</p>
              </div>
            </article>
          </div>
        </section>

        <section className="night" id="hiro" aria-labelledby="hiro-h">
          <div className="wrap">
            <div className="night-head">
              <p className="eyebrow">Hiro is open</p>
              <h2 id="hiro-h">A score cannot answer the next question.</h2>
              <p>Try a short sample. The full interview uses your resume and role. ₹199 in India, $19 elsewhere.</p>
            </div>
            <div className="hiro-stage">
              <figure className="hiro-portrait">
                <img src={`${PHOTO}/hiro.jpg`} alt="Hiro, the SelectWise interviewer" width={900} height={768} />
                <figcaption>
                  <span>Hiro</span>
                  <b>Asks what the score left out</b>
                </figcaption>
              </figure>
              <div className="console">
                <div className="console-top">
                  <b>Sample interview</b>
                  <small>From this week’s pricing case</small>
                </div>
                <div className="log" aria-live="polite">
                  <p>You changed the plan. What did the customer stop buying?</p>
                  {answer ? <p className="you">{answer}</p> : null}
                  {thinking ? <p className="thinking">Hiro is reading that…</p> : null}
                  {reply ? <p>{reply.question}</p> : null}
                  {reply ? (
                    <ul className="heard">
                      {reply.checks.map(([label, ok]) => (
                        <li key={label} className={ok ? "yes" : "no"}>{label}{ok ? "" : " · missing"}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                {!answer ? (
                  <div className="try">
                    <button type="button" onClick={() => submitAnswer("We launched the new plan and customers seemed happy with it.")}>We launched the new plan and customers seemed happy with it.</button>
                    <button type="button" onClick={() => submitAnswer("I stopped the old plan, kept support, and two customers moved in the first week.")}>I stopped the old plan, kept support, and two customers moved in the first week.</button>
                    <form onSubmit={(event) => { event.preventDefault(); submitAnswer(draft); }}>
                      <label className="sr" htmlFor="demo2-answer">Your answer</label>
                      <input id="demo2-answer" value={draft} maxLength={280} placeholder="Or type your own answer" onChange={(event) => setDraft(event.target.value)} />
                      <button type="submit">Send</button>
                    </form>
                  </div>
                ) : (
                  <div className="after">
                    <a className="btn btn-blue btn-sm" href="/interview/setup">Do a full interview</a>
                    <button className="btn btn-line btn-sm" type="button" onClick={() => { setAnswer(""); setReply(null); setThinking(false); }}>Try another answer</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="section wrap" id="pricing" aria-labelledby="price-h">
          <h2 id="price-h">Hiro is open now. The academy is next.</h2>
          <div className="price">
            <article>
              <small>In India</small>
              <strong>₹199</strong>
              <p>per Hiro interview, via Razorpay</p>
            </article>
            <article>
              <small>Everywhere else</small>
              <strong>$19</strong>
              <p>per Hiro interview, via PayPal</p>
            </article>
            <article>
              <small>Coaching</small>
              <strong>Set by the coach</strong>
              <p>You see the price before you book. Course pricing is not on this page.</p>
              <a className="btn btn-ink" href="/schedule">See coaches</a>
            </article>
          </div>
        </section>

        <section className="wrap">
          <div className="close">
            <div>
              <h2>Defend the lesson, not just the score.</h2>
              <p>Create an account, or try Hiro while the academy is being built.</p>
            </div>
            <div className="actions">
              <a className="btn btn-light" href="/signup">Create account</a>
              <a className="btn btn-line" href="/interview/setup">Try Hiro</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer wrap">
        <img src={`${ASSET}/selectwise-lockup-tight.png`} width={148} height={26} alt="selectwise" />
        <nav aria-label="Footer">
          <a href="#week">The week</a>
          <a href="/interview/setup">Start Hiro</a>
          <a href="/schedule">Book a coach</a>
          <a href="/privacy-policy">Privacy</a>
          <a href="/terms-and-conditions">Terms</a>
          <a href="mailto:hello@selectwise.in">hello@selectwise.in</a>
        </nav>
        <p>Preview page. The live site stays at <a href="/">www.selectwise.in</a>. Sample photos from Pexels. © 2027 SelectWise.</p>
      </footer>
    </div>
  );
}
