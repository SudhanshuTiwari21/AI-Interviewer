"use client";

import { useEffect, useRef, useState } from "react";

const ASSET = "/demo1/assets";

const LEVELS = {
  easy: ["Warm-up questions on the basics", "Tell me about a product you use every day. What would you change?"],
  medium: ["A realistic mix of depth and trade-offs", "You cut two features before launch. How did you choose which ones?"],
  hard: ["Short, demanding, asks for numbers", "You say launch went well. Which number proves it, and which one doesn’t?"],
} as const;

const FIXES = {
  communication: ["Clear and calm, but long pauses before two answers.", "Buy time out loud: “Let me think about the order here.”"],
  depth: ["You named the method but not why it suited the problem.", "Add one line on the option you rejected."],
  problem: ["Good breakdown. You skipped checking your assumption.", "State the assumption, then say how you’d test it."],
  structure: ["Three answers opened with background. The result came last.", "Say the outcome in your first sentence, then explain."],
  ownership: ["Your strongest skill. You said what you did, not just the team.", "Keep it. Add what you’d do differently."],
} as const;

const SKILLS = [
  ["communication", "Communication", 78],
  ["depth", "Technical depth", 71],
  ["problem", "Problem solving", 76],
  ["structure", "Structure", 62],
  ["ownership", "Ownership", 83],
] as const;

const QUIZ = [
  { id: "w2", label: "Week 2", right: false },
  { id: "w5", label: "Week 5", right: true },
  { id: "w9", label: "Week 9", right: false },
] as const;

type Skill = keyof typeof FIXES;
type Level = keyof typeof LEVELS;

function Icon({ id }: { id: string }) {
  return (
    <svg className="ic" aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );
}

function Bars({ count }: { count: number }) {
  return (
    <span className="bars">
      {Array.from({ length: count }, (_, i) => {
        const h = Math.min(100, 22 + Math.abs(Math.sin(i * 1.7) * 48 + Math.sin(i * 0.6) * 30));
        return <i key={i} style={{ height: `${h.toFixed(0)}%` }} />;
      })}
    </span>
  );
}

function readAnswer(text: string) {
  const number = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|half|twice|double)\b/i.test(text);
  const mine = /\b(i|i['’]m|i['’]ve|my|myself)\b/i.test(text);
  const why = /\b(because|so that|instead|decided|chose|trade)\b/i.test(text);
  let question: string;
  if (text.split(/\s+/).length < 5) question = "That’s a start. What was the situation, and what did you do first?";
  else if (!mine) question = "You said what the group did. Which part of it was yours?";
  else if (!number) question = "How long did it take, and how did you know you’d learned it?";
  else if (!why) question = "That’s a clear result. What did you skip to get there that fast?";
  else question = "If you had one more week, what would you go back and learn properly?";
  return {
    question,
    checks: [
      ["Your own part", mine],
      ["A number", number],
      ["A reason", why],
    ] as const,
  };
}

export function Demo1Landing() {
  const oneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [overDark, setOverDark] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [ribbon, setRibbon] = useState<"idle" | "wait" | "go">("idle");
  const [level, setLevel] = useState<Level>("medium");
  const [skill, setSkill] = useState<Skill>("structure");
  const [day, setDay] = useState("Thu 14");
  const [slot, setSlot] = useState("6:30 pm");
  const [quiz, setQuiz] = useState<string | null>("w5");
  const [draft, setDraft] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [reply, setReply] = useState<ReturnType<typeof readAnswer> | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const wide = window.matchMedia("(min-width: 901px)");
    const closeOnWide = () => {
      if (wide.matches) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", closeOnWide);
    return () => {
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", closeOnWide);
    };
  }, []);

  useEffect(() => {
    const spots = ["learn", "hiro", "coaching", "pricing"].map((id) => document.getElementById(id));
    const onScroll = () => {
      const dark = document.getElementById("hiro");
      if (dark) {
        const box = dark.getBoundingClientRect();
        setOverDark(box.top < 60 && box.bottom > 30);
      }
      let next: string | null = null;
      let best = -Infinity;
      spots.forEach((spot) => {
        if (!spot) return;
        const box = spot.getBoundingClientRect();
        if (box.top < window.innerHeight * 0.4 && box.bottom > 120 && box.top > best) {
          best = box.top;
          next = spot.id;
        }
      });
      setCurrent(next);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const node = oneRef.current;
    if (!node || calm || !("IntersectionObserver" in window)) return;
    setRibbon("wait");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRibbon("go");
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!thinking || !answer) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setReply(readAnswer(answer));
      setThinking(false);
      againRef.current?.focus({ preventScroll: true });
    }, calm ? 0 : 1000);
    return () => window.clearTimeout(timer);
  }, [thinking, answer]);

  function submitAnswer(text: string) {
    const clean = text.trim();
    if (!clean) {
      inputRef.current?.focus();
      return;
    }
    setAnswer(clean);
    setReply(null);
    setThinking(true);
    setDraft("");
  }

  function resetTry() {
    setAnswer(null);
    setReply(null);
    setThinking(false);
    setDraft("");
    inputRef.current?.focus({ preventScroll: true });
  }

  const nav = [
    ["#learn", "Academy"],
    ["#hiro", "Hiro"],
    ["#coaching", "Coaching"],
    ["#pricing", "Pricing"],
  ] as const;

  const activeSkill = SKILLS.find(([id]) => id === skill) ?? SKILLS[3];

  return (
    <div className="demo1">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <symbol id="i-arrow" viewBox="0 0 20 20"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" /></symbol>
          <symbol id="i-mic" viewBox="0 0 20 20"><rect x="7.250" y="2.5" width="5.5" height="9.5" rx="2.750" /><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" /></symbol>
          <symbol id="i-check" viewBox="0 0 20 20"><path d="m4.5 10.5 3.5 3.5 7.5-8" /></symbol>
          <symbol id="i-doc" viewBox="0 0 20 20"><path d="M5 2.5h6.5L15.5 6.5v11H5zM11.5 2.5v4h4M7.5 10.5h5M7.5 13.5h3.5" /></symbol>
          <symbol id="i-cal" viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="13" rx="2.5" /><path d="M3 8h14M7 2.5V5M13 2.5V5" /></symbol>
          <symbol id="i-video" viewBox="0 0 20 20"><rect x="2.5" y="5" width="10.5" height="10" rx="2.5" /><path d="m13 9 4.5-2.5v7L13 11" /></symbol>
          <symbol id="i-send" viewBox="0 0 20 20"><path d="M10 16V4.5M5 9l5-5 5 5" /></symbol>
          <symbol id="i-play" viewBox="0 0 20 20"><path d="M7 4.5v11l8.5-5.5z" fill="currentColor" /></symbol>
        </defs>
      </svg>

      <a className="skip" href="#main">Skip to content</a>

      <header className={`site-header${menuOpen ? " open" : ""}${overDark ? " over-dark" : ""}`} id="header">
        <div className="glass">
          <div className="glass-inner">
            <a className="brand" href="#main" aria-label="SelectWise home">
              <img className="lockup" src={`${ASSET}/selectwise-lockup.svg`} width={1832} height={328} alt="selectwise" />
            </a>
            <nav className="nav" aria-label="Main">
              {nav.map(([href, label]) => (
                <a key={href} href={href} aria-current={current === href.slice(1) ? "true" : undefined}>{label}</a>
              ))}
            </nav>
            <div className="header-actions">
              <a className="login" href="/login">Log in</a>
              <a className="btn btn-blue btn-sm" href="/signup">Join academy</a>
              <button
                className="menu-btn"
                type="button"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="menu"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span /><span />
              </button>
            </div>
          </div>
        </div>
        <nav className="menu" id="menu" aria-label="Mobile" hidden={!menuOpen}>
          {nav.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
          ))}
          <div className="menu-foot">
            <a href="/login">Log in</a>
            <a href="/signup">Create account</a>
          </div>
        </nav>
      </header>

      <main id="main">
        <section className="hero">
          <div className="beams" aria-hidden="true"><i /><i /><i /></div>
          <div className="wrap">
            <div className="hero-copy">
              <div>
                <span className="preview-flag">SelectWise Academy</span>
                <h1>Learn the week. Then prove it.</h1>
              </div>
              <div className="hero-side">
                <p>Courses, practice, and exams in one classroom. Hiro and a coach close the week, so the lesson does not stop at the video.</p>
                <div className="actions">
                  <a className="btn btn-blue" href="#learn">See the academy <Icon id="i-arrow" /></a>
                  <a className="btn btn-ghost" href="/interview/setup">Try Hiro</a>
                </div>
              </div>
            </div>

            <div className="scene" role="img" aria-label="Sample academy week. The lesson and exam lead into a Hiro checkpoint, then a coach session with the week report attached.">
              <div className="win">
                <div className="win-bar">
                  <span className="win-title">Product course <em>Week 3 · Hiro checkpoint</em></span>
                  <span className="steps" aria-hidden="true"><b className="on" /><b className="on" /><b className="on" /><b className="now" /><b /></span>
                  <span className="rec"><i />12:48</span>
                </div>
                <div className="win-body">
                  <div className="tile">
                    <img src={`${ASSET}/hiro.jpg`} alt="" width={900} height={768} />
                    <span className="tile-name"><b>Hiro</b> <span className="wave"><i /><i /><i /><i /><i /></span></span>
                  </div>
                  <div className="ask">
                    <span className="tag">From this week’s lesson</span>
                    <p className="q">The chart <mark>speeds up after week 5</mark>. What would you check before you trust that?</p>
                    <div className="answer">
                      <div className="answer-top"><span>Your answer</span><span className="seg"><b>Voice</b><span>Text</span></span></div>
                      <p>I would look at whether the jump came from one campaign<span className="caret" /></p>
                      <div className="mic-row"><span className="mic"><Icon id="i-mic" /></span><Bars count={28} /></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="frag frag-cv">
                <div className="frag-head"><span className="fi"><Icon id="i-doc" /></span><span><b>This week’s lesson</b><small>Reading a growth chart</small></span></div>
                <span className="track"><i style={{ width: "68%" }} /></span>
                <p className="cv-hit">Quiz 3/3 · exam done</p>
                <small className="frag-note">68% of the product course</small>
              </div>

              <div className="frag frag-score">
                <svg className="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" /><circle className="val" cx="50" cy="50" r="42" pathLength={100} strokeDasharray="74 100" /><text x="50" y="59" textAnchor="middle">74</text></svg>
                <div><b>Week report</b><small>Exam 81 · fix structure</small></div>
              </div>

              <div className="frag frag-coach">
                <div className="date"><small>Thu</small><b>14</b></div>
                <div><b>Coach session</b><small>Report already attached</small></div>
              </div>
            </div>
          </div>
        </section>

        <section className="section wrap" aria-labelledby="why">
          <h2 id="why" className="h2">A course that ends at the video does not finish the job.</h2>
          <div className="cards3">
            <article className="pcard">
              <div className="pvis v1" aria-hidden="true">
                <div className="qs qs-a">Watch the growth chart.</div>
                <div className="qs qs-b">Read the notes later.</div>
                <div className="qs qs-c">
                  <span className="from"><Icon id="i-doc" />From this week’s lesson</span>
                  Where does growth start to speed up, and why?
                </div>
              </div>
              <h3>The lesson needs a check</h3>
              <p>A quiz sits on the same lesson, so the student finds out what stuck before leaving class.</p>
            </article>
            <article className="pcard">
              <div className="pvis v2" aria-hidden="true">
                <div className="bub me">Week 5. I got the quiz right.</div>
                <div className="bub hi"><img src={`${ASSET}/hiro-face.jpg`} alt="" width={160} height={160} /><span>What would you check before you trust that jump?</span></div>
                <div className="pause"><span className="dots"><i /><i /><i /></span>14 seconds of silence</div>
              </div>
              <h3>A quiz score is not the interview</h3>
              <p>Hiro takes the week’s lesson one step further and asks the second question.</p>
            </article>
            <article className="pcard">
              <div className="pvis v3" aria-hidden="true">
                <div className="mail"><b>Exam result</b><span className="ln w90" /><p>You scored 62. Try the next lesson.</p><span className="ln w60" /></div>
                <div className="why">
                  <span className="why-score">62</span>
                  <div><b>Structure</b><small>The result came last, after two minutes of context.</small></div>
                </div>
              </div>
              <h3>The coach should see the gap</h3>
              <p>The exam and the Hiro report name what to work on in the meeting.</p>
            </article>
          </div>
        </section>

        <section className="section wrap" aria-labelledby="one">
          <div className={`one${ribbon === "wait" ? " wait" : ""}${ribbon === "go" ? " go" : ""}`} id="oneplace" ref={oneRef}>
            <h2 id="one" className="h2">One classroom for the whole week.</h2>
            <div className="one-stage">
              <svg className="ribbon rib-d" viewBox="0 0 1200 520" fill="none" aria-hidden="true">
                <defs><linearGradient id="rg" x1="0" y1="0" x2="900" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#D5DEFF" /><stop offset=".55" stopColor="#B4C6FF" /><stop offset="1" stopColor="#4C6CF3" /></linearGradient></defs>
                <path pathLength={1} stroke="url(#rg)" strokeWidth="20" strokeLinecap="round" d="M-30 420C40 440 90 330 105 250C125 130 40 60 90 50C170 35 150 190 290 170C400 155 420 50 350 45C270 40 290 230 400 270C500 305 590 220 560 130C545 90 500 110 510 170C530 300 470 420 330 420C230 420 220 340 290 340C400 340 440 470 600 440C760 405 760 165 960 165" />
              </svg>
              <svg className="ribbon rib-m" viewBox="0 0 340 640" fill="none" aria-hidden="true">
                <path pathLength={1} stroke="#B9C9FF" strokeWidth="14" strokeLinecap="round" d="M60 40C200 10 330 60 270 130C220 190 60 120 60 210C60 300 300 200 290 300C280 380 170 350 170 520" />
              </svg>
              <ul className="bits">
                <li className="bit b1"><div className="mini m-note"><span className="ln w80" /><span className="ln w60" /><span className="ln w90" /><span className="ln w40" /></div>Lesson</li>
                <li className="bit b2"><div className="mini m-list"><span><i /><span className="ln w80" /></span><span><i /><span className="ln w60" /></span><span><i /><span className="ln w70" /></span></div>Quiz</li>
                <li className="bit b3"><div className="mini m-call"><Icon id="i-video" /></div>Live class</li>
                <li className="bit b4"><div className="mini m-memo"><Bars count={13} /></div>Exam</li>
                <li className="bit b5"><div className="mini m-sheet"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>Hiro report</li>
                <li className="bit b6"><div className="mini m-cal"><small>Thu</small><b>14</b></div>Coach time</li>
              </ul>
              <div className="hub">
                <div className="hub-tile"><img className="mark" src={`${ASSET}/selectwise-mark.svg`} width={392} height={328} alt="SelectWise" /></div>
                <ul className="hub-list">
                  <li><span>Courses and classroom</span><b className="soon">Being built</b></li>
                  <li><span>Practice and exams</span><b className="soon">Being built</b></li>
                  <li><span>Interview with Hiro</span><b className="live">Open</b></li>
                  <li><span>Coach sessions</span><b className="live">Open</b></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section wrap" id="learn" aria-labelledby="prod">
          <div className="split-head">
            <h2 id="prod" className="h2">The academy loop, in one place.</h2>
            <p>Hiro interviews and coaching are open today. Courses, classroom, practice, and exams are the academy release and are still being built. The screens use sample data.</p>
          </div>
          <div className="bento">
            <article className="panel p-practice">
              <div className="panel-copy">
                <h3>Lesson and quiz <span className="pill">Being built</span></h3>
                <p>A short lesson, then a check on what you just learned. Try the sample quiz.</p>
              </div>
              <div className="pv pv-practice">
                <div className="ui lesson" aria-hidden="true">
                  <div className="screen">
                    <span className="play"><Icon id="i-play" /></span>
                    <svg className="plot" viewBox="0 0 320 170" fill="none"><path d="M24 12v134h280" stroke="#9FB2EE" strokeWidth="2" /><path d="M24 146C110 140 170 110 290 26" stroke="#4C6CF3" strokeWidth="4" strokeLinecap="round" /><path d="M190 146V98" stroke="#6F8FFB" strokeWidth="2" strokeDasharray="5 5" /><circle cx="190" cy="98" r="6" fill="#fff" stroke="#3E5BDD" strokeWidth="3" /></svg>
                  </div>
                  <div className="lesson-meta"><b>Reading a growth chart</b><small>Lesson, 6 min</small></div>
                  <span className="track"><i /></span>
                </div>
                <div className="ui quiz">
                  <small>Check yourself</small>
                  <b>Where does growth start to speed up?</b>
                  {QUIZ.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`opt${quiz === option.id && option.right ? " right" : ""}`}
                      aria-pressed={quiz === option.id}
                      onClick={() => setQuiz(option.id)}
                    >
                      {option.label}
                      {quiz === option.id && option.right ? <Icon id="i-check" /> : null}
                    </button>
                  ))}
                  <span className="quiz-note" aria-live="polite">
                    {quiz == null ? "Pick an answer." : quiz === "w5" ? "Yes. The line bends up after week 5." : "Not yet. Look again at where the line bends up."}
                  </span>
                </div>
              </div>
            </article>

            <article className="panel p-report">
              <div className="panel-copy">
                <h3>Week report</h3>
                <p>Exam, Hiro, and the skill to fix, on one card. Pick a skill.</p>
              </div>
              <div className="pv">
                <div className="scoreboard">
                  <div className="score-hero">
                    <div className="dial" style={{ ["--score" as string]: "74" }}>
                      <b>74</b>
                      <small>Hiro</small>
                    </div>
                    <div className="score-meta">
                      <small>Week 3 · Product course</small>
                      <strong>Ready, with one gap</strong>
                      <div className="score-pills">
                        <span>Exam <b>81</b></span>
                        <span>Quiz <b>3/3</b></span>
                        <span>Coach <b>Thu</b></span>
                      </div>
                    </div>
                  </div>
                  <div className="skill-orbs" role="group" aria-label="Report skills">
                    {SKILLS.map(([id, label, score]) => (
                      <button key={id} type="button" aria-pressed={skill === id} onClick={() => setSkill(id)}>
                        <i style={{ ["--v" as string]: `${score}` }}><b>{score}</b></i>
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="fix-card" aria-live="polite">
                    <div className="fix-top"><span>{activeSkill[1]}</span><b>{activeSkill[2]}</b></div>
                    <p><em>Why</em>{FIXES[skill][0]}</p>
                    <p><em>Fix next</em>{FIXES[skill][1]}</p>
                  </div>
                </div>
              </div>
            </article>

            <article className="panel p-hiro">
              <div className="panel-copy">
                <h3>Hiro checkpoint</h3>
                <p>After the exam, Hiro interviews from the week’s work. Answer by voice or text.</p>
              </div>
              <div className="pv pv-hiro">
                <div className="ui setup">
                  <div className="row"><small>Target role</small><b>Product manager</b></div>
                  <div className="row"><small>Experience level</small><b>Junior</b></div>
                  <div className="row">
                    <small id="diff-l">Difficulty <em>Try it</em></small>
                    <div className="segment" role="group" aria-labelledby="diff-l">
                      {(["easy", "medium", "hard"] as const).map((item) => (
                        <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)}>
                          {item[0].toUpperCase() + item.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="ui asks">
                  <div className="asks-head"><img src={`${ASSET}/hiro-face.jpg`} alt="" width={160} height={160} /><span><b>Hiro</b><small>{LEVELS[level][0]}</small></span></div>
                  <p aria-live="polite">{LEVELS[level][1]}</p>
                  <div className="mic-row"><span className="mic"><Icon id="i-mic" /></span><Bars count={22} /></div>
                </div>
              </div>
            </article>

            <article className="panel p-coach" id="coaching">
              <div className="panel-copy">
                <h3>Coach, with the report open</h3>
                <p>The meeting starts from the exam gap and the Hiro score. Live class uses the same coach.</p>
              </div>
              <div className="pv">
                <div className="ui booking">
                  <div className="bk-head"><span className="avatar">PM</span><span><b>Product coach</b><small>Price set by the coach</small></span></div>
                  <div className="days" role="group" aria-label="Sample days">
                    {[["Tue", "12", "Tue 12"], ["Wed", "13", "Wed 13"], ["Thu", "14", "Thu 14"], ["Fri", "15", "Fri 15"]].map(([label, num, value]) => (
                      <button key={value} type="button" aria-pressed={day === value} onClick={() => setDay(value)}><small>{label}</small>{num}</button>
                    ))}
                  </div>
                  <div className="slots" role="group" aria-label="Sample times">
                    {["5:00 pm", "6:30 pm", "8:00 pm"].map((time) => (
                      <button key={time} type="button" aria-pressed={slot === time} onClick={() => setSlot(time)}>{time}</button>
                    ))}
                  </div>
                  <div className="bk-foot"><span aria-live="polite">{day}, {slot}</span><a className="btn btn-ink btn-sm" href="/schedule">See real times</a></div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="dark" id="hiro" aria-labelledby="hiro-h">
          <div className="dark-light" aria-hidden="true"><i /><i /></div>
          <div className="wrap">
            <div className="dark-head">
              <h2 id="hiro-h">Hiro is the interview at the end of the lesson.</h2>
              <p>An AI interviewer that listens to your answer before choosing what to ask next. Try one here.</p>
            </div>

            <div className="console">
              <div className="console-face"><img src={`${ASSET}/hiro.jpg`} alt="Hiro, the SelectWise AI interviewer" width={900} height={768} /><span className="tile-name"><b>Hiro</b> <span className="wave"><i /><i /><i /><i /><i /></span></span></div>
              <div className="console-chat">
                <div className="log" aria-live="polite">
                  <p className="msg hiro-msg">Tell me about a time you had to learn something quickly.</p>
                  {answer ? <p className="msg me-msg">{answer}</p> : null}
                  {thinking ? <p className="msg hiro-msg dots" aria-hidden="true"><i /><i /><i /></p> : null}
                  {reply ? <p className="msg hiro-msg">{reply.question}</p> : null}
                  {reply ? (
                    <div className="heard">
                      <span>Hiro heard</span>
                      {reply.checks.map(([label, ok]) => (
                        <b key={label} className={ok ? "yes" : "no"}>{label}{ok ? "" : ": missing"}</b>
                      ))}
                    </div>
                  ) : null}
                </div>
                {!answer ? (
                  <div>
                    <div className="samples" role="group" aria-label="Sample answers">
                      <button type="button" onClick={() => submitAnswer("We had a new tool at work, so we all learned it together.")}>We had a new tool at work, so we all learned it together.</button>
                      <button type="button" onClick={() => submitAnswer("I taught myself Excel in 4 days and cut our weekly report from 3 hours to 20 minutes.")}>I taught myself Excel in 4 days and cut our weekly report from 3 hours to 20 minutes.</button>
                    </div>
                    <form
                      id="try-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitAnswer(draft);
                      }}
                    >
                      <label className="sr" htmlFor="try-in">Your answer</label>
                      <input ref={inputRef} id="try-in" type="text" maxLength={280} autoComplete="off" placeholder="Or type your own answer" value={draft} onChange={(event) => setDraft(event.target.value)} />
                      <button type="submit" aria-label="Send answer"><Icon id="i-send" /></button>
                    </form>
                  </div>
                ) : null}
                {reply ? (
                  <div className="after">
                    <a className="btn btn-blue btn-sm" href="/interview/setup">Do a full interview</a>
                    <button className="btn btn-line btn-sm" type="button" ref={againRef} onClick={resetTry}>Try another answer</button>
                  </div>
                ) : null}
                <small className="console-note">A short scripted sample that runs in your browser. The full interview uses your resume and role.</small>
              </div>
            </div>

            <div className="cards3 dcards">
              <article className="dcard">
                <div className="dvis d1" aria-hidden="true">
                  <div className="cv"><span className="ln w60" /><span className="hit">This week’s lesson</span><span className="ln w90" /><span className="hit">Exam answer, Q7</span><span className="ln w70" /></div>
                  <div className="outs"><span>What did you check?</span><span>Which number moved?</span></div>
                </div>
                <h3>Starts from the week’s work</h3>
                <p>The lesson and the exam become the questions.</p>
              </article>
              <article className="dcard">
                <div className="dvis d2" aria-hidden="true">
                  <div className="call"><span className="call-top">Voice answer<b>01:12</b></span><Bars count={30} /><p>“…so I called the three customers who had left”</p></div>
                  <div className="toggle"><b><Icon id="i-mic" />Voice</b><span>Text</span></div>
                </div>
                <h3>Takes voice or text</h3>
                <p>Speak it out loud, or type when you can’t.</p>
              </article>
              <article className="dcard">
                <div className="dvis d3" aria-hidden="true">
                  <div className="qrow"><span>Q1</span><p>Clear result, said early</p><b>84</b></div>
                  <div className="qrow low"><span>Q2</span><p>No number behind the claim</p><b>58</b></div>
                  <div className="qrow"><span>Q3</span><p>Named the trade-off</p><b>79</b></div>
                  <div className="pdf"><Icon id="i-doc" />Report ready as PDF</div>
                </div>
                <h3>Scores every answer</h3>
                <p>The coach can open this before the meeting.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section wrap" id="pricing" aria-labelledby="price-h">
          <h2 id="price-h" className="h2">Hiro is open now. The academy is next.</h2>
          <div className="price">
            <div className="ticket">
              <div className="fare">
                <span className="where">In India</span>
                <strong>₹199</strong>
                <span className="per">per Hiro interview, via Razorpay</span>
              </div>
              <div className="fare">
                <span className="where">Everywhere else</span>
                <strong>$19</strong>
                <span className="per">per Hiro interview, via PayPal</span>
              </div>
              <div className="stub">
                <ul>
                  <li><Icon id="i-check" />Questions from your resume</li>
                  <li><Icon id="i-check" />Voice or text answers</li>
                  <li><Icon id="i-check" />Follow-ups and a scored report</li>
                </ul>
                <a className="btn btn-blue" href="/interview/setup">Start Hiro <Icon id="i-arrow" /></a>
              </div>
            </div>
            <div className="coach-price">
              <div className="tags" aria-hidden="true"><span><i>DS</i>Design coach<em /></span><span><i>PM</i>Product coach<em /></span></div>
              <div>
                <h3>Coaches set their own price</h3>
                <p>You see it before you book. Course pricing is not on this page.</p>
                <a className="link" href="/schedule">See coaches <Icon id="i-arrow" /></a>
              </div>
            </div>
          </div>
        </section>

        <section className="wrap">
          <div className="close">
            <div className="beams" aria-hidden="true"><i /><i /><i /></div>
            <div className="close-copy">
              <h2>The interview should come after the lesson, not instead of it.</h2>
              <div className="actions">
                <a className="btn btn-white" href="/signup">Create account <Icon id="i-arrow" /></a>
                <a className="btn btn-line" href="/interview/setup">Try Hiro</a>
              </div>
            </div>
            <div className="close-vis" aria-hidden="true">
              <div className="tile"><img src={`${ASSET}/hiro.jpg`} alt="" width={900} height={768} /></div>
              <div className="frag cq"><small>Hiro</small><b>Shall we begin?</b></div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer wrap">
        <div className="foot-brand">
          <img className="lockup" src={`${ASSET}/selectwise-lockup.svg`} width={1832} height={328} alt="selectwise" />
          <a className="mailto" href="mailto:hello@selectwise.in">hello@selectwise.in</a>
        </div>
        <nav aria-label="Footer">
          <div><h3>Academy</h3>
            <a href="#learn">Courses and classroom</a>
            <a href="/interview/setup">Start Hiro</a>
            <a href="/schedule">Book a coach</a>
            <a href="/signup">Create account</a></div>
          <div><h3>Company</h3>
            <a href="/about">About</a>
            <a href="/contact">Contact</a></div>
          <div><h3>Legal</h3>
            <a href="/privacy-policy">Privacy policy</a>
            <a href="/terms-and-conditions">Terms and conditions</a></div>
        </nav>
        <p className="copy">Preview page. The live site stays at <a href="/">www.selectwise.in</a>. © 2026 SelectWise.</p>
      </footer>
    </div>
  );
}
