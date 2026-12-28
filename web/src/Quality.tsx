import { useEffect, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  ListChecks,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { request } from "./Classroom";
import "./quality.css";

type Version = {
  number: number;
  status: string;
  created: number;
  reason: string;
  author: string;
  reviewer?: string;
  extra: number;
};
type Item = {
  slug: string;
  code: string;
  title: string;
  topic: string;
  skill: string;
  level: string;
  purpose: string;
  active: number;
  paused: boolean;
  available: boolean;
  public: number;
  hidden: number;
  history: Version[];
  baseline?: {
    review: string;
    cpp: number;
    hiddenProbes: number;
    publicProbes: number;
    collisions: number;
    signals: string[];
  };
};
type Cue = {
  tag: string;
  label: string;
  question?: string;
  hint?: string;
  outcomes?: Record<string, number>;
};
type Skill = {
  topic: string;
  skill: string;
  eligible: number;
  first: number | null;
  flagged: number | null;
  pending: number | null;
  patterns: { tag: string; count: number }[];
};
type Data = {
  asOf: number;
  minimum: number;
  cohort: string;
  locked: boolean;
  closed: boolean;
  items: Item[];
  skills: Skill[];
  cues: Cue[];
};
const review = (i: Item) => i.history[0]?.status === "review";
const mismatch = (i: Item) => !!i.baseline && i.baseline.review !== i.level;
const studio = (i: Item) =>
  "/staff/problems?task=" + encodeURIComponent(i.slug);
const tabs = [
  "Problem bank",
  "Misconceptions",
  "Diagnostics",
  "Revision history",
];
const levels = ["Easy", "Medium", "Hard"];
const filters = [
  "All checks",
  "Awaiting review",
  "Difficulty review",
  "Public-only probes",
  "Paused",
  "Missing audit",
];
const date = (v: number) => new Date(v * 1000).toLocaleString();
const label = (d: Data, t: string) =>
  d.cues.find((c) => c.tag === t)?.label ?? t;
export function Quality({
  cohort,
  expired,
}: {
  cohort: string;
  expired: () => void;
}) {
  const [data, set] = useState<Data>(),
    [error, warn] = useState(false),
    [tick, reload] = useState(0);
  const [tab, open] = useState(0),
    [query, search] = useState(""),
    [topic, choose] = useState(""),
    [level, rank] = useState(""),
    [filter, filterBy] = useState(0);
  useEffect(() => {
    let seq = 0;
    async function load() {
      const n = ++seq;
      try {
        const result: Data = await request("quality");
        if (n !== seq) return;
        if (result.cohort !== cohort) {
          set(undefined);
          expired();
          return;
        }
        set(result);
        warn(false);
      } catch (e) {
        if (n !== seq) return;
        set(undefined);
        warn(true);
        if ([401, 403].includes((e as { status: number }).status)) expired();
      }
    }
    function clear() {
      seq++;
      set(undefined);
    }
    void load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("pageshow", load);
    window.addEventListener("pagehide", clear);
    return () => {
      clearInterval(timer);
      seq++;
      window.removeEventListener("focus", load);
      window.removeEventListener("pageshow", load);
      window.removeEventListener("pagehide", clear);
    };
  }, [cohort, tick]);
  if (!data)
    return (
      <p role="status">
        {error ? "Report unavailable." : "Checking instructor access…"}{" "}
        {error && <button onClick={() => reload(tick + 1)}>Retry</button>}
      </p>
    );
  const d = data,
    items = d.items;
  const matches = (i: Item) =>
    [
      true,
      review(i),
      mismatch(i),
      i.baseline?.hiddenProbes === 0,
      i.paused,
      !i.baseline,
    ][filter];
  const shown = items.filter(
    (i) =>
      matches(i) &&
      (!topic || i.topic === topic) &&
      (!level || i.level === level) &&
      [i.code, i.title, i.skill, i.topic]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const reset = () => {
    choose("");
    rank("");
    search("");
    filterBy(0);
  };
  const jump = (n: number) => {
    reset();
    open(0);
    filterBy(n);
  };
  const versions = items
    .flatMap((i) => i.history.map((v) => ({ i, v })))
    .sort((a, b) => b.v.created - a.v.created);
  const checks = d.cues.filter((c) => c.question);
  const base = items.filter((i) => i.baseline);
  const stats = [
    {
      icon: BookOpen,
      title: "Problems",
      n: items.length,
      detail: new Set(items.map((i) => i.topic)).size + " topics",
      filter: 0,
    },
    {
      icon: ListChecks,
      title: "Hidden tests",
      n: items.reduce((a, i) => a + i.hidden, 0),
      detail: "Current versions",
      filter: 0,
    },
    {
      icon: ClipboardCheck,
      title: "Awaiting review",
      n: items.filter(review).length,
      detail: "Inspect revisions",
      filter: 1,
    },
    {
      icon: ShieldCheck,
      title: "Difficulty flags",
      n: items.filter(mismatch).length,
      detail: "Compare ratings",
      filter: 2,
    },
  ];
  return (
    <div className="quality">
      <div className="qLine">
        <a href="/staff">← Instructor dashboard</a>
        <span>
          {d.closed ? "Enrollment closed · " : ""}
          {d.locked ? "Study content pinned · " : ""}
          {date(d.asOf)}
        </span>
        <button onClick={() => reload(tick + 1)}>
          <RefreshCw /> Refresh
        </button>
      </div>
      <h1>Curriculum quality</h1>
      <div className="qStats">
        {stats.map(({ icon: Icon, title, n, detail, filter }) => (
          <button key={title} onClick={() => jump(filter)}>
            <Icon />
            <span>{title}</span>
            <b>{n}</b>
            <span>{detail} ↗</span>
          </button>
        ))}
      </div>
      <div className="qTabs" role="group" aria-label="Report views">
        {tabs.map((name, i) => (
          <button key={name} aria-pressed={tab === i} onClick={() => open(i)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <div className="qBox">
            <h2>Difficulty and test coverage</h2>
            <div className="qLevels">
              {levels.map((l) => {
                const n = items.filter((i) => i.level === l).length;
                return (
                  <button
                    key={l}
                    aria-pressed={level === l}
                    onClick={() => rank(level === l ? "" : l)}
                  >
                    {l} · {n}
                    <span style={{ width: (100 * n) / items.length + "%" }} />
                  </button>
                );
              })}
            </div>
            <p>
              Version 1 audit · {base.length} problems ·{" "}
              {base.reduce((a, i) => a + i.baseline!.cpp, 0).toLocaleString()}{" "}
              C++ comparisons. Skill ratings are provisional. Open a row to
              compare them with the plan.
            </p>
            <div className="qFilters">
              <input
                aria-label="Search bank"
                placeholder="Search ID, title or skill"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Topic"
                value={topic}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All topics</option>
                {Array.from(new Set(items.map((i) => i.topic))).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select
                aria-label="Quality filter"
                value={filter}
                onChange={(e) => filterBy(Number(e.target.value))}
              >
                {filters.map((t, i) => (
                  <option key={t} value={i}>
                    {t}
                  </option>
                ))}
              </select>
              <button onClick={reset}>Clear filters</button>
            </div>
            <p role="status">
              {shown.length} of {items.length} problems {level && " · " + level}
            </p>
            {shown.map((i) => (
              <details key={i.slug}>
                <summary>
                  <span className="qRow">
                    <b>{i.code}</b>
                    <span>
                      {i.title}
                      <small>
                        {i.topic} · {i.skill}
                      </small>
                    </span>
                    <span>
                      {i.level}
                      {mismatch(i) ? " • Review" : ""}
                    </span>
                    <span>
                      {i.public} public · {i.hidden} hidden
                    </span>
                    <span className={review(i) ? "qFlag" : ""}>
                      {review(i)
                        ? "In review"
                        : i.paused
                          ? "Paused"
                          : i.available
                            ? "Live"
                            : "Staff only"}
                    </span>
                  </span>
                </summary>
                <div className="qDetail">
                  <p>
                    Current v{i.active} ·{" "}
                    {i.purpose === "direct"
                      ? "Practice"
                      : i.purpose === "delayed"
                        ? "Retention"
                        : "Transfer"}{" "}
                    ·{" "}
                    {i.available
                      ? "Available subject to access rules"
                      : "Unavailable to learners"}
                  </p>
                  {i.baseline ? (
                    <>
                      <p>
                        Plan {i.level} · Skill review {i.baseline.review}.{" "}
                        {mismatch(i) &&
                          "Review the intended method before changing difficulty."}
                      </p>
                      <p>
                        v1 only · {i.baseline.cpp} C++ comparisons ·{" "}
                        {i.baseline.hiddenProbes} hidden and{" "}
                        {i.baseline.publicProbes} public wrong-answer probes ·{" "}
                        {i.baseline.collisions} individual constant-output
                        matches.
                      </p>
                      <p>
                        Tested cues ·{" "}
                        {i.baseline.signals
                          .map((t) => label(d, t))
                          .join(", ") || "Generic feedback"}
                      </p>
                    </>
                  ) : (
                    <p>Audit missing or outdated. Recheck this problem.</p>
                  )}
                  {i.history[0] && (
                    <p>
                      Latest v{i.history[0].number} · {i.history[0].status} ·{" "}
                      {i.history[0].extra} additional tests relative to v1.{" "}
                      {i.history[0].reason}
                    </p>
                  )}
                  <a href={studio(i)}>
                    Inspect in Problem Studio <ArrowUpRight />
                  </a>
                </div>
              </details>
            ))}
          </div>
        </>
      )}
      {tab === 1 && (
        <>
          <div className="qBox">
            <h2>Repeated signals by skill</h2>
            <p>
              One learner counts once per skill after two distinct graded bank
              problems shared with this class. A repeated signal requires two
              problems. Groups below {d.minimum} and small outcome counts are
              hidden.
            </p>
            {!d.skills.length && (
              <p className="qEmpty">
                No skill group meets the sharing threshold. Class rates are
                unavailable.
              </p>
            )}
            {d.skills.map((s) => {
              const count = (n: number | null) =>
                n === null ? "Hidden" : n + " of " + s.eligible;
              return (
                <div className="qDetail" key={s.topic + s.skill}>
                  <h3>
                    {s.topic} · {s.skill}
                  </h3>
                  <p>
                    {s.eligible} eligible · First submission passed unaided{" "}
                    {count(s.first)} · Pending follow-up {count(s.pending)} ·
                    Flagged feedback {count(s.flagged)}
                  </p>
                  {s.patterns.map((p) => (
                    <p key={p.tag}>
                      {label(d, p.tag)} · {count(p.count)}
                    </p>
                  ))}
                  {!s.patterns.length && <p>No reportable repeated signals.</p>}
                </div>
              );
            })}
          </div>
          <div className="qBox">
            <h2>Teaching cues</h2>
            <p>
              These are authored checks. A matching output alone cannot
              establish a misconception.
            </p>
            {d.cues.map((c) => (
              <details key={c.tag}>
                <summary>{c.label}</summary>
                <div className="qDetail">
                  <p>{c.hint || c.question}</p>v1 probes ·{" "}
                  {items
                    .filter((i) => i.baseline?.signals.includes(c.tag))
                    .map((i) => i.code)
                    .join(", ") || "No labelled example"}
                </div>
              </details>
            ))}
          </div>
        </>
      )}
      {tab === 2 && (
        <div className="qBox">
          <h2>Quick checks · {checks.length}</h2>
          <p>
            Use a question to plan a lab discussion. Outcomes use the latest
            check per learner and question, with separate consent. Small groups
            and distributions with fewer than {d.minimum} learners in any
            nonempty category stay private.
          </p>
          {checks.map((c) => (
            <div className="qDetail" key={c.tag}>
              <h3>{c.label}</h3>
              <p>{c.question}</p>
              {c.outcomes ? (
                <b>
                  {Object.entries(c.outcomes)
                    .map(([k, v]) => k + " " + v)
                    .join(" · ")}
                </b>
              ) : (
                <small>No reportable outcomes</small>
              )}
            </div>
          ))}
        </div>
      )}
      {tab === 3 && (
        <div className="qBox">
          <h2>Revision history · {versions.length}</h2>
          <p>
            Newest first. Dates show creation time. Draft tests do not count
            toward current coverage.
          </p>
          {!versions.length && (
            <p className="qEmpty">This class has no bank revisions yet.</p>
          )}
          {versions.map(({ i, v }) => (
            <div key={i.code + v.number} className="qDetail">
              <small>
                {date(v.created)} · {v.status} · {v.extra} extra tests
              </small>
              <h3>
                <a href={studio(i)}>
                  {i.code} · {i.title} · v{v.number} ↗
                </a>
              </h3>
              <p>{v.reason}</p>Author {v.author ?? "Unavailable"} · Reviewer{" "}
              {v.reviewer ?? "No decision recorded"} · Current v{i.active}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
