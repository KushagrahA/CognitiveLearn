import { useRef, useState } from "react";
import { X, ArrowRight } from "lucide-react";
type Metric = {
  title: string;
  n: number;
  d: number;
  value: number | null;
  minimum: number;
  before?: Metric;
  tasks: string[];
};
export type Profile = {
  enabled: boolean;
  since: number;
  catalogue: {
    slug: string;
    title: string;
    topic: string;
    skill: string;
    difficulty: string;
    code?: string;
    pre?: string;
  }[];
  groups?: Record<string, Profile["report"]>;
  path?: {
    solved: string[];
    next?: string;
    reason?: string;
    patterns: { note: string; tasks: string[] }[];
  };
  trace?: {
    bank?: boolean;
    practice?: string;
    id: string;
    label: string;
    question: string;
    choices: string[];
    status: string;
    lesson?: string;
    tasks: string[];
  };
  slots: {
    topic?: string;
    slug?: string;
    title: string;
    due: number;
    purpose: string;
  }[];
  report: {
    cutoff: number;
    rule: string;
    solved: number;
    unaided: number;
    first_pass: number;
    submits: number;
    compile_errors: number;
    assisted: number;
    recovered: number;
    initially_failed: number;
    metrics: Metric[];
    weekly: Metric[];
    patterns: Metric[];
    tasks: {
      name: string;
      slug: string;
      ids: string[];
      solved: boolean;
      hints: boolean;
    }[];
  };
};
const notes = [
  "Solved direct tasks, including assisted solves.",
  "Unaided solves on unseen matched checks scheduled at least seven days after instruction.",
  "Unaided solves in unfamiliar contexts.",
  "First accepted solutions reviewed as meeting the task complexity target. Requires a human review.",
  "Problems recovered after the priority pattern appeared. See the breakdown below.",
  "Change in unaided success from the first three to the latest three other matched tasks, in percentage points.",
  "Unaided solves in the latest active UTC week, grouped by first attempt.",
];
function rate(m: Metric) {
  return m.value == null
    ? "Not enough data"
    : (m.before && m.value > 0 ? "+" : "") + m.value + (m.before ? " pp" : "%");
}
const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function Progress({
  data,
  active,
  action,
}: {
  data: Profile;
  active: string;
  action: (path: string, method: string, body?: unknown) => Promise<void>;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { trace } = data;
  const [selection, chooseGroup] = useState<string>();
  const group =
    selection ??
    Object.keys(data.groups ?? {}).find((name) =>
      data.groups?.[name].tasks.some((t) => t.slug === active),
    ) ??
    "";
  const report = data.groups?.[group] ?? data.report;
  const hasGroups = Object.keys(data.groups ?? {}).length > 0;
  const next = data.catalogue.find((t) => t.slug === data.path?.next);
  const topics = [...new Set(data.catalogue.map((t) => t.topic))];
  async function send(path: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await action(path, method, body);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  function answer(choice: number) {
    void send("diagnostics/" + trace?.id + "/responses", "POST", { choice });
  }
  return (
    <>
      <button
        className="progressButton"
        onClick={() => panel.current?.showModal()}
      >
        Progress{trace?.status === "pending" ? " •" : ""}
      </button>
      <dialog ref={panel} className="progress" aria-label="Learning progress">
        <div className="heading">
          <div>
            <small>PRACTICE / INSIGHTS</small>
            <h2>Learning progress</h2>
          </div>
          <button
            aria-label="Close progress"
            onClick={() => panel.current?.close()}
          >
            <X />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!data.enabled ? (
          <>
            <p>
              Turn on learning insights to get feedback after each submission,
              track seven indicators and unlock personalised practice. This uses
              future graded submissions and platform hints in this browser
              profile.
            </p>
            <p>
              You can delete insights at any time and keep your code and grades.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send("me/consent", "PUT", { enabled: true })}
            >
              Enable learning insights
            </button>
          </>
        ) : (
          <>
            <p>
              {date(data.since)} – {date(report.cutoff)}
            </p>
            {data.path && (
              <>
                {next && (
                  <div className="routeNote">
                    <small>YOUR NEXT STEP</small>
                    <a className="next" href={"/solve/" + next.slug}>
                      {next.title} <ArrowRight />
                    </a>
                    {data.path.reason}
                  </div>
                )}
                {data.path.patterns.map((p) => (
                  <p key={p.note}>
                    Similar outputs on {p.tasks.length} tasks. {p.note}
                  </p>
                ))}
                <h3>Topic progress</h3>
                <div className="topicGrid">
                  {topics.map((topic) => {
                    const all = data.catalogue.filter((t) => t.topic === topic);
                    const done = all.filter((t) =>
                      data.path?.solved.includes(t.slug),
                    ).length;
                    return (
                      <details key={topic}>
                        <summary>
                          {topic} · {done}/{all.length}
                        </summary>
                        {all.map((t) => (
                          <a key={t.slug} href={"/solve/" + t.slug}>
                            {data.path?.solved.includes(t.slug) ? "✓ " : ""}
                            {t.title}
                          </a>
                        ))}
                      </details>
                    );
                  })}
                </div>
                <p>
                  Counts include open tasks only. Solving a matched skill can
                  schedule a new context after one day or a retention check
                  after seven days.
                </p>
              </>
            )}
            {hasGroups && (
              <>
                <h3>Compare matched tasks</h3>
                <select
                  className="taskPicker"
                  aria-label="Skill report"
                  value={group}
                  onChange={(e) => chooseGroup(e.target.value)}
                >
                  <option value="">Arrays · Distinct positions · Medium</option>
                  {Object.keys(data.groups ?? {}).map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </>
            )}
            <p>
              {group || "Arrays · Distinct positions · Medium"} · {report.rule}
            </p>
            <div className="summary">
              {report.solved} of {report.tasks.length} solved · {report.unaided}{" "}
              without hints · {report.first_pass} on first try
            </div>
            {trace && (
              <div className="trace">
                <small>QUICK CHECK</small>
                {trace.bank && trace.status==="pending" && <p>Two or more problems showed a similar result. This optional check won’t change your grades.</p>}
                <h3>{trace.label}</h3>
                <p>
                  {trace.tasks
                    .map(
                      (k) => data.catalogue.find((t) => t.slug === k)?.title ?? data.report.tasks.find((t) => t.slug === k)?.name ?? "Prior practice",
                    )
                    .join(" · ")}
                </p>
                {trace.status === "pending" ? (
                  <>
                    <p>{trace.question}</p>
                    {trace.choices.map((c, i) => (
                      <button key={c} disabled={busy} onClick={() => answer(i)}>
                        {c}
                      </button>
                    ))}
                    <button disabled={busy} onClick={() => answer(-1)}>
                      Skip this check
                    </button>
                  </>
                ) : trace.status === "failed" ? (
                  <>
                    <p>{trace.lesson}</p>
                    {trace.bank ? (
                      trace.practice ? <a className="next" href={"/solve/"+trace.practice}>Review {data.catalogue.find(t=>t.slug===trace.practice)?.title} <ArrowRight /></a> : <p>Try tracing the example above before returning to your code.</p>
                    ) : <details>
                      <summary>Try a guided trace</summary>Label the two values
                      in [4, 4] as positions 0 and 1. For target 8, compare both
                      values. Which indices would you print?
                      <details>
                        <summary>Check your answer</summary>0 1 or 1 0. Each
                        position appears once.
                      </details>
                    </details>}
                  </>
                ) : (
                  <p>
                    {trace.status === "correct"
                      ? "Correct. Check the corresponding condition in your code and try again."
                      : "Skipped. You can keep practising."}
                  </p>
                )}
              </div>
            )}
            <h3>Next practice</h3>
            {data.slots.map((x) =>
              x.slug ? (
                <a className="next" key={x.slug} href={"/solve/" + x.slug}>
                  {x.title} <ArrowRight />
                </a>
              ) : (
                <p key={x.purpose + x.due + x.topic}>
                  {x.topic && x.topic + " · "}
                  {x.purpose === "delayed"
                    ? "Retention check"
                    : "New context"}{" "}
                  · {new Date(x.due * 1000).toLocaleString()}
                </p>
              ),
            )}
            {!data.slots.length && (
              <p>
                {trace?.status === "pending"
                  ? trace.bank ? "You can keep practising while this check is open." : "Complete the check to schedule follow-ups."
                  : !data.path && report.tasks.length < 2
                    ? "Try another problem to compare your approach across tasks."
                    : "No new matched task due. You can revisit open problems below."}
              </p>
            )}
            {!data.path && (
              <div className="links">
                {data.catalogue.map((t) => (
                  <a key={t.slug} href={"/solve/" + t.slug}>
                    {t.title}
                  </a>
                ))}
              </div>
            )}
            <h3>Seven indicators</h3>
            <p>
              These indicators compare only tasks of the same difficulty and
              skill. Only graded submissions through the first pass count.
              Unaided means no platform hint.
            </p>
            <div className="metrics">
              {report.metrics.map((m, i) => (
                <details key={m.title}>
                  <summary>
                    {m.title}
                    <b>{rate(m)}</b>
                    <span>
                      {m.before && m.before.n + " / " + m.before.d + " → "}
                      {m.n} / {m.d} · minimum {m.minimum}
                      {m.before ? " per window" : ""}
                    </span>
                  </summary>
                  <p>{notes[i]}</p>
                  {[...(m.before?.tasks ?? []), ...m.tasks].map((k) => {
                    const t = report.tasks.find((t) => t.slug === k)!;
                    return (
                      <a key={k} href={"/attempts/" + t.ids.at(-1)}>
                        {t.name}{" "}
                      </a>
                    );
                  })}
                </details>
              ))}
            </div>
            {report.patterns.map((m) => (
              <p key={m.title}>
                {m.title} · recovered {m.n}/{m.d} · {rate(m)}
              </p>
            ))}
            {report.weekly.map((m) => (
              <p key={m.title}>
                {m.title} · {m.n}/{m.d} unaided · {rate(m)}
              </p>
            ))}
            <h3>Evidence</h3>
            <p>
              {report.submits} submissions · {report.compile_errors} compile
              errors · {report.assisted} tasks with hints · {report.recovered}/
              {report.initially_failed} initial failures resolved
            </p>
            {report.tasks.map((t) => (
              <div key={t.slug}>
                <b>{t.name}</b> · {t.solved ? "Solved" : "Open"}{" "}
                {t.hints ? "with hints" : ""}
                <div className="links">
                  {t.ids.map((id, i) => (
                    <a href={"/attempts/" + id} key={id}>
                      Attempt {i + 1}
                    </a>
                  ))}
                </div>
              </div>
            ))}
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Delete insights, feedback and review schedules? Grades and drafts stay available.",
                  )
                )
                  void send("me/consent", "PUT", { enabled: false });
              }}
            >
              Turn off and delete insights
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
