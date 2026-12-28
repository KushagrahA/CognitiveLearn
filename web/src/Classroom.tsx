import { apiFetch, SignOut, pilot } from "./Pilot";
import { useState, useEffect, useRef } from "react";
import {
  Layers,
  Users,
  CalendarClock,
  Repeat2,
  X,
  GraduationCap,
  ClipboardCheck,
  LogOut,
} from "lucide-react";
import "./classroom.css";
import { Quality } from "./Quality";
import { Studio } from "./Studio";

type Membership = {
  joined: boolean;
  review_after: number;
  cohort: string;
  alias: string;
  share: boolean;
  diagnostics: boolean;
  research: boolean;
  study_open: boolean;
  version: string;
  complexity: boolean;
  deadline?: number;
  terms?: string;
  progress: string[];
  analytics: boolean;
  suggestion?: string;
};
type Attempt = {
  task: string;
  date: number;
  verdict: string;
  hints: number;
  tag?: string;
  flagged: boolean;
  flag_id?: string;
  tip?: string;
  resolution?: string;
};
type Learner = {
  alias: string;
  id: string;
  solved: number;
  attempted: number;
  recurring: string[];
  attempts: Attempt[];
  suggestion?: string;
  followups: { due: number; done: boolean }[];
};
type Packet = {
  id: string;
  cutoff: number;
  tasks: {
    name: string;
    ids: string[];
    outcomes: string[];
    signals: { tag?: string; hints: number; version: string }[];
    review: boolean | null;
  }[];
  prior: { label: string; evidence: string[] }[];
};
type Desk = {
  csrf: string;
  role: string;
  alias: string;
  cohort: string;
  suppressed: boolean;
  pending: number;
  recurring: number;
  patterns: Record<string, number>;
  learners: Learner[];
  queue: Packet[];
  labels: Record<string, string>;
};
type Write = (path: string, body: unknown, method?: string) => Promise<void>;
const tasks: Record<string, string> = {
  "two-sum": "Two Sum",
  "pair-difference": "Pair Difference",
  "pair-mean": "Pair Mean",
};
const date = (t: number) => new Date(t * 1000).toLocaleString();
const words = (s: string) => s.replaceAll("_", " ");
export async function request(
  path: string,
  method = "GET",
  body?: unknown,
  csrf = "",
) {
  const response = await apiFetch("/api/v1/classes/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Practice": "1",
      "X-Class-Session": csrf,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Check the form and try again.",
      ),
      { status: response.status },
    );
  return data;
}
function Invitation({ staff, submit }: { staff: boolean; submit: Write }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const code = String(new FormData(form).get("code")).trim();
        form.reset();
        void submit(staff ? "login" : "join", { code });
      }}
    >
      <label>
        One-time invitation code
        <input
          name="code"
          required
          type="password"
          autoComplete="off"
          minLength={32}
          maxLength={90}
        />
      </label>
      <button className="primary">
        {staff ? "Open workspace" : "Join class"}
      </button>
    </form>
  );
}
export function ClassAccess() {
  const panel = useRef<HTMLDialogElement>(null);
  const [mine, set] = useState<Membership>();
  const [error, warn] = useState("");
  const [saved, mark] = useState(false);
  async function load() {
    set(await request("mine"));
  }
  const send: Write = async (path, body, method = "POST") => {
    try {
      warn("");
      await request(path, method, body);
      await load();
      mark(true);
    } catch (e) {
      warn(String(e));
    }
  };
  return (
    <>
      <button
        className="classButton"
        onClick={() => {
          mark(false);
          warn("");
          set(undefined);
          panel.current?.showModal();
          load().catch((e) => warn(String(e)));
        }}
      >
        <GraduationCap />
        Class
      </button>
      <dialog className="school join" ref={panel} aria-label="Class settings">
        <div className="row">
          <h2>My class</h2>
          <button
            aria-label="Close class"
            onClick={() => panel.current?.close()}
          >
            <X />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {mine && !mine.joined && (
          <>
            <p>
              Join with the student invitation from your class organiser.
              Sharing is optional.
            </p>
            <Invitation staff={false} submit={send} />
          </>
        )}
        {mine?.joined && (
          <>
            <small>
              {mine.cohort} · {mine.alias}
            </small>
            {mine.suggestion && (
              <p>
                Suggested practice ·{" "}
                <a href={"/solve/" + mine.suggestion}>
                  {tasks[mine.suggestion]}
                </a>
              </p>
            )}
            <p>
              Choose how future submissions are used. Sharing and research
              require learning insights in Progress. You can practise with
              sharing off.
            </p>
            <label className="choice">
              <input
                type="checkbox"
                checked={mine.share}
                disabled={!mine.analytics}
                onChange={(e) => {
                  mark(false);
                  set({
                    ...mine,
                    share: e.target.checked,
                    diagnostics: e.target.checked && mine.diagnostics,
                  });
                }}
              />
              Share my graded outcomes, dates, hints and flagged feedback with
              my instructor.
            </label>
            {mine.share && (
              <label className="choice">
                <input
                  type="checkbox"
                  checked={!!mine.diagnostics}
                  disabled={!mine.analytics}
                  onChange={(e) => {
                    mark(false);
                    set({ ...mine, diagnostics: e.target.checked });
                  }}
                />
                Include future quick check outcomes in anonymous class totals.
                My selected answers stay private.
              </label>
            )}
            {mine.study_open || mine.research ? (
              <>
                <h3>Optional classifier study</h3>
                {mine.terms && (
                  <div className="studyTerms">
                    {mine.terms}
                    <p>
                      Collection ends {date(mine.deadline!)} · {mine.version}
                    </p>
                  </div>
                )}
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={mine.research}
                    disabled={
                      !mine.analytics || (!mine.study_open && !mine.research)
                    }
                    onChange={(e) => {
                      mark(false);
                      set({
                        ...mine,
                        research: e.target.checked,
                        complexity: e.target.checked && mine.complexity,
                      });
                    }}
                  />
                  Allow two independent reviewers and a tie-breaker to label my
                  future graded attempts for classifier training and evaluation.
                  They see pseudonymous results, dates, error categories and
                  hint counts. They cannot see my source code.
                </label>
                {pilot && mine.research && mine.study_open && (
                  <>
                    <label className="choice">
                      <input
                        type="checkbox"
                        checked={mine.complexity}
                        onChange={(e) => {
                          mark(false);
                          set({ ...mine, complexity: e.target.checked });
                        }}
                      />
                      Also let the designated complexity assessor read future
                      accepted solutions before the third task to check
                      efficiency. Optional. No code goes into the training
                      export.
                    </label>
                    <div className="studySteps">
                      <b>Study progress · {mine.progress.length} / 3</b>
                      <p>
                        Save choices before starting. Use Submit on each task. A
                        wrong answer also counts. Run and service outages do not
                        count.
                      </p>
                      {Object.entries(tasks).map(([slug, name], i) => (
                        <div className="row" key={slug}>
                          {i + 1}. {name}
                          <span>
                            {mine.progress.includes(slug)
                              ? "Graded"
                              : "Pending"}
                          </span>
                        </div>
                      ))}
                      <p>
                        Reopen Class to refresh. The review history closes at
                        the first graded submission on the third distinct task.
                      </p>
                    </div>
                  </>
                )}
                <p>
                  Uncheck research and save to remove the active packet and
                  labels. Contact the organiser about offline copies. Turning
                  off code access stops future inspections.
                </p>
              </>
            ) : (
              <p>Research enrollment is closed. You can still practise.</p>
            )}
            <button
              className="primary"
              onClick={() =>
                send(
                  "choices",
                  {
                    share: mine.share,
                    diagnostics: !!mine.diagnostics,
                    research: mine.research,
                    complexity: mine.complexity,
                    version: mine.version,
                  },
                  "PUT",
                )
              }
            >
              Save choices
            </button>
            {saved && <p role="status">Saved</p>}
          </>
        )}
        {!pilot && (
          <a className="staffLink" href="/staff">
            Staff sign-in →
          </a>
        )}
      </dialog>
    </>
  );
}

function Instructor({ desk, send }: { desk: Desk; send: Write }) {
  const [selected, select] = useState("");
  const person = desk.learners?.find((l) => l.id === selected);
  if (desk.suppressed)
    return (
      <div className="card empty">
        <Users />
        <h2>Waiting for a group of five</h2>
        <p>
          Class reports unlock when five students share their progress and each
          submits two distinct problems. Each learner counts once for this
          skill.
        </p>
      </div>
    );
  return (
    <>
      <div className="stats">
        {(
          [
            [Users, "Eligible learners", desk.learners.length],
            [Repeat2, "With recurring errors", desk.recurring],
            [CalendarClock, "Open follow-ups", desk.pending],
          ] as const
        ).map(([Icon, label, n]) => (
          <div className="card" key={label}>
            <small>
              <Icon />
              {label}
            </small>
            <h2>{n}</h2>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Distinct positions</h2>
        <p>
          Counts include shared submissions from learners with two or more
          graded tasks.
        </p>
        {Object.entries(desk.patterns).map(([label, num]) => (
          <div className="row pattern" key={label}>
            {label}
            <progress value={num} max={desk.learners.length} />
            {num} / {desk.learners.length}
          </div>
        ))}
        {!desk.recurring && <p>No recurring patterns yet.</p>}
      </div>
      <div className="card">
        <h2>Learner evidence</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Learner</th>
                <th>Solved</th>
                <th>Recurring patterns</th>
                <th>Flagged tips</th>
              </tr>
            </thead>
            <tbody>
              {desk.learners.map((l) => (
                <tr key={l.id}>
                  <td>
                    <button onClick={() => select(l.id)}>{l.alias}</button>
                  </td>
                  <td>
                    {l.solved} / {l.attempted}
                  </td>
                  <td>{l.recurring.join(", ") || "—"}</td>
                  <td>{l.attempts.filter((a) => a.flagged).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {person && (
        <div className="card" key={person.id}>
          <div className="row">
            <h2>{person.alias}</h2>
            <button aria-label="Close details" onClick={() => select("")}>
              <X />
            </button>
          </div>
          {person.followups.map((f, i) => (
            <p key={i}>
              Follow-up · {date(f.due)} · {f.done ? "Completed" : "Open"}
            </p>
          ))}
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send(
                "suggest/" + person.id,
                { slug: new FormData(e.currentTarget).get("slug") },
                "PUT",
              );
            }}
          >
            <select
              aria-label="Practice suggestion"
              name="slug"
              defaultValue={person.suggestion}
            >
              {Object.entries(tasks).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button className="primary">Suggest practice</button>
          </form>
          {person.suggestion && <p>Suggested · {tasks[person.suggestion]}</p>}
          {person.attempts.map((a, i) => (
            <div key={i}>
              <p>
                {date(a.date)} · {a.task} · {words(a.verdict)} · {a.hints} hints{" "}
                {a.tag && " · " + words(a.tag)}{" "}
                {a.flagged && " · Feedback flagged"} {a.resolution}
              </p>
              {a.flag_id && (
                <>
                  <blockquote>{a.tip}</blockquote>
                  <div className="row">
                    {["kept", "withdrawn"].map((decision) => (
                      <button
                        key={decision}
                        onClick={() =>
                          send(
                            "flag/" + person.id + "/" + a.flag_id,
                            { decision },
                            "PUT",
                          )
                        }
                      >
                        {decision === "kept" ? "Keep tip" : "Withdraw tip"}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function Review({
  item,
  desk,
  send,
}: {
  item: Packet;
  desk: Desk;
  send: Write;
}) {
  const [label, choose] = useState("");
  const [evidence, set] = useState<string[]>([]);
  return (
    <form
      className="reviewGrid"
      onSubmit={(e) => {
        e.preventDefault();
        send("label/" + item.id, {
          label,
          evidence,
          secondary: new FormData(e.currentTarget).getAll("secondary"),
        });
      }}
    >
      <div className="card">
        <small>WINDOW · {item.id.slice(0, 8)}</small>
        <h2>Submission evidence</h2>
        <p>
          Through {date(item.cutoff)} · Select the attempts that support your
          decision.
        </p>
        {item.tasks.map((t) => (
          <div key={t.name}>
            <h3>{t.name}</h3>
            {t.ids.map((id, i) => (
              <label key={id} className="choice">
                <input
                  type="checkbox"
                  checked={evidence.includes(id)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...evidence, id]
                        : evidence.filter((k) => k !== id),
                    )
                  }
                />
                <div>
                  {id} · {words(t.outcomes[i])}
                  <p>
                    {words(t.signals[i].tag || "No confirmed error")} ·{" "}
                    {t.signals[i].hints} hints
                  </p>
                </div>
              </label>
            ))}
            {t.review !== null && (
              <p>Complexity target · {t.review ? "Met" : "Missed"}</p>
            )}
          </div>
        ))}
      </div>
      <div className="card">
        <small>RUBRIC · INDICES V1</small>
        <h2>
          {item.prior.length
            ? "Resolve disagreement"
            : "Primary teaching label"}
        </h2>
        {item.prior.map((v, i) => (
          <p key={i}>
            Review {i + 1} · {desk.labels[v.label]} · {v.evidence.join(", ")}
          </p>
        ))}
        <p>
          Use repeated evidence across distinct tasks. Choose no clear pattern
          when the evidence supports no dominant issue.
        </p>
        <p>
          Check invalid indices for boundary errors, identical positions for
          index reuse, and compile or runtime failures for implementation
          difficulty. Optimisation requires two reviewed misses on accepted
          solutions.
        </p>
        {Object.entries(desk.labels).map(([k, v]) => (
          <label className="choice" key={k}>
            <input
              type="radio"
              name="label"
              value={k}
              checked={label === k}
              onChange={() => choose(k)}
            />
            {v}
          </label>
        ))}
        <details key={label}>
          <summary>Secondary observations</summary>
          {Object.entries(desk.labels)
            .filter(([k]) => k !== label && k !== "no_pattern")
            .map(([k, v]) => (
              <label key={k} className="choice">
                <input type="checkbox" name="secondary" value={k} />
                {v}
              </label>
            ))}
        </details>
        <button className="primary" disabled={!label || !evidence.length}>
          Submit final decision
        </button>
      </div>
    </form>
  );
}
export function Staff() {
  const [desk, set] = useState<Desk>(),
    [error, warn] = useState(""),
    [notice, notify] = useState("");
  const seq = useRef(0);
  async function refresh() {
    const n = ++seq.current;
    try {
      const d = await request("desk");
      if (n === seq.current) set(d);
    } catch {
      if (n === seq.current) set(undefined);
    }
  }
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  const send: Write = async (path, body, method = "POST") => {
    warn("");
    notify("");
    seq.current++;
    try {
      await request(path, method, body, desk?.csrf);
      if (path === "logout") {
        set(undefined);
        return;
      }
      if (path.startsWith("label/")) notify("Decision recorded.");
    } catch (e) {
      warn(String(e));
    }
    await refresh();
  };
  const title =
    desk?.role === "instructor"
      ? "Instructor dashboard"
      : desk?.role === "adjudicator"
        ? "Disagreements"
        : "Review queue";
  const item = desk?.queue?.[0];
  return (
    <div className="school">
      <header>
        <strong>
          <Layers />
          CognitiveLearn
        </strong>
        {pilot ? <SignOut /> : <a href="/solve/two-sum">Practice</a>}
        {desk && !pilot && (
          <button onClick={() => send("logout", {})}>
            <LogOut />
            Sign out
          </button>
        )}
      </header>
      <div className="desk">
        {error && <p role="alert">{error}</p>}
        {!desk ? (
          <div className="card access">
            <GraduationCap />
            <h1>Staff sign-in</h1>
            <p>
              Use your private invitation to open the workspace assigned to your
              class.
            </p>
            {pilot ? (
              <p>Checking staff access…</p>
            ) : (
              <Invitation staff submit={send} />
            )}
          </div>
        ) : (
          <>
            <small>
              {desk.cohort} · {desk.alias}
            </small>
            {location.pathname === "/staff/quality" &&
            desk.role === "instructor" ? (
              <Quality
                key={desk.cohort + desk.alias + desk.csrf}
                cohort={desk.cohort}
                expired={() => {
                  seq.current++;
                  set(undefined);
                }}
              />
            ) : location.pathname === "/staff/problems" &&
              desk.role !== "adjudicator" ? (
              <Studio
                key={desk.cohort + desk.alias + desk.role + desk.csrf}
                csrf={desk.csrf}
                role={desk.role}
                expired={() => set(undefined)}
              />
            ) : (
              <>
                {desk.role === "instructor" && (
                  <p>
                    <a href="/staff/quality">Curriculum quality →</a>
                  </p>
                )}
                {desk.role !== "adjudicator" && (
                  <a href="/staff/problems">Open problem studio →</a>
                )}
                <h1>{title}</h1>
                {notice && <p role="status">{notice}</p>}
                {desk.role === "instructor" ? (
                  <Instructor desk={desk} send={send} />
                ) : item ? (
                  <>
                    <p>{desk.queue.length} awaiting your decision</p>
                    <Review
                      key={desk.csrf + item.id}
                      item={item}
                      desk={desk}
                      send={send}
                    />
                  </>
                ) : (
                  <div className="card empty">
                    <ClipboardCheck />
                    <h2>Queue clear</h2>
                    <p>
                      {desk.role === "reviewer"
                        ? "New histories appear after a consenting learner reaches the assigned review cutoff."
                        : "Disagreements appear after two independent reviews."}
                    </p>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
