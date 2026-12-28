import { apiFetch, SignOut, pilot, Pilot } from "./Pilot";
import { ClassAccess, Staff } from "./Classroom";
import { Lesson, type Guide } from "./Lesson";
import { Progress, type Profile } from "./Progress";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  BookOpen,
  History,
  Lightbulb,
  Play,
  ArrowUp,
  Code2,
  RotateCcw,
  WrapText,
  Layers,
  Check,
  Terminal,
} from "lucide-react";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/editor/editor.api.js";
import "monaco-editor/languages/definitions/cpp/register.js";
import Worker from "monaco-editor/editor/editor.worker.js?worker";
import "./style.css";
Object.assign(window, { MonacoEnvironment: { getWorker: () => new Worker() } });
loader.config({ monaco });
type Row = {
  input: string;
  expected: string;
  actual: string;
  error?: string;
  passed: boolean;
};
type Attempt = {
  statement?: string;
  version: string;
  review_needed: boolean;
  prior?: { version: string; verdict: string };
  corrected?: string;
  offer?: { number: number; reason: string };
  change?: string;
  slug: string;
  title: string;
  feedback_status: string;
  feedback?: { source: string; explanation: string; rating?: string };
  id: string;
  source: string;
  kind: string;
  mode: string;
  status: string;
  created: number;
  hints: number;
  result?: { rows: Row[]; verdict: string; skipped?: number; message: string };
};
type Session = {
  number: number;
  frozen: boolean;
  slug: string;
  source: string;
  id: string;
  hints: string[];
  guided?: boolean;
  lesson?: Guide;
  revision: number;
  mode: string;
};
type Task = {
  title: string;
  description: string;
  example: string;
  starter: string;
  samples: Row[];
};
async function api(path: string, method = "GET", body?: unknown, key?: string) {
  const r = await apiFetch("/api/v1/" + path, {
    method,
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      "X-Practice": "1",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Request failed. Check the connection and try again.",
    );
  return data;
}
function App() {
  const { data, error } = useQuery({
    queryKey: ["init"],
    queryFn: async () => {
      const parts = location.pathname.split("/");
      const slug =
        parts[1] === "attempts"
          ? (await api("submissions/" + encodeURIComponent(parts[2]))).slug
          : parts[1] === "solve"
            ? parts[2]
            : "two-sum";
      const session = await api(
        "sessions?slug=" + encodeURIComponent(slug),
        "POST",
      );
      return [
        session,
        await api("problems/" + slug + "?number=" + session.number),
      ] as [Session, Task];
    },
    staleTime: Infinity,
  });
  if (!data)
    return (
      <p role="status">
        {error
          ? "This task is unavailable. Return to /solve/two-sum or check the API."
          : "Opening your workspace…"}
      </p>
    );
  return <Practice initial={data[0]} task={data[1]} />;
}
function Practice({ initial, task }: { initial: Session; task: Task }) {
  const [source, edit] = useState(initial.source),
    [saved, mark] = useState(initial.source),
    [hints, setHints] = useState(initial.hints),
    [guide, showGuide] = useState(initial.lesson),
    [revealing, setRevealing] = useState(false);
  const slug = initial.slug;
  const profile = useQuery<Profile>({
    queryKey: ["profile"],
    queryFn: () => api("me/profile"),
    refetchInterval: 60000,
  });
  const menu = profile.data?.catalogue ?? [];
  const info = menu.find((t) => t.slug === slug);
  const prerequisite = menu.find((t) => t.slug === info?.pre);
  const pair = !/^[a-z]0[1-8]$/.test(slug);
  const next = menu.find((t) => t.slug === profile.data?.path?.next);
  const revision = useRef(initial.revision);
  const [saving, busy] = useState(false),
    [conflict, setConflict] = useState<Session>(),
    [saveError, setSaveError] = useState(false);
  const [page, go] = useState(
      location.pathname.startsWith("/attempts/") ? "Results" : "Problem",
    ),
    [history, show] = useState(false),
    [plain, toggle] = useState(false),
    [wrap, setWrap] = useState(true),
    [size, font] = useState(15);
  const [width, resize] = useState(39),
    [message, alertUser] = useState(""),
    [pending, setPending] = useState("");
  const [id, select] = useState(location.pathname.split("/attempts/")[1] || "");
  const retry = useRef<{ source: string; kind: string; key: string } | null>(
    null,
  );
  const list = useQuery<Attempt[]>({
    queryKey: ["history"],
    queryFn: () => api("me/history"),
    refetchOnWindowFocus: true,
  });
  const current = useQuery<Attempt>({
    queryKey: ["job", id],
    enabled: !!id,
    queryFn: () => api("submissions/" + id),
    refetchInterval: (q) =>
      q.state.data?.status === "completed"
        ? q.state.data.feedback_status === "pending"
          ? 1500
          : false
        : 800,
  });
  const job = current.data,
    result = job?.result;
  useEffect(() => {
    if (result) {
      void list.refetch();
      void profile.refetch();
    }
  }, [result, job?.feedback_status]);
  useEffect(() => {
    if (source === saved || saving || conflict || saveError) return;
    const timer = setTimeout(async () => {
      busy(true);
      try {
        const r = await api(
          "sessions/" + initial.id + "/draft?slug=" + slug,
          "PUT",
          {
            source,
            revision: revision.current,
            number: initial.number,
          },
        );
        revision.current = r.revision;
        mark(source);
      } catch (e) {
        if (String(e).includes("another tab")) {
          try {
            setConflict(await api("sessions?slug=" + slug, "POST"));
          } catch {
            setSaveError(true);
          }
        } else setSaveError(true);
      } finally {
        busy(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [source, saved, saving, conflict, saveError]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (source !== saved) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [source, saved]);
  function openJob(value: string) {
    select(value);
    window.history.replaceState({}, "", "/attempts/" + value);
    go("Results");
    show(false);
    alertUser("");
  }
  async function submit(kind: string) {
    if (pending) return;
    setPending(kind);
    try {
      if (retry.current?.source !== source || retry.current.kind !== kind)
        retry.current = { source, kind, key: crypto.randomUUID() };
      const r = await api(
        "submissions",
        "POST",
        { source, kind, session_id: initial.id, slug, number: initial.number },
        retry.current.key,
      );
      retry.current = null;
      openJob(r.id);
      void list.refetch();
    } catch (e) {
      alertUser(String(e));
    } finally {
      setPending("");
    }
  }
  async function regrade() {
    if (
      !job?.offer ||
      pending ||
      !confirm(
        "Allow the isolated judge to run your saved submission again on revision " +
          job.offer.number +
          "? Both verdicts will be kept. The new result will replace the old one in eligible learning reports.",
      )
    )
      return;
    setPending("regrade");
    try {
      const r = await api(
        "submissions/" + job.id + "/regrade",
        "POST",
        { number: job.offer.number, allow: true },
        crypto.randomUUID(),
      );
      openJob(r.id);
      void list.refetch();
    } catch (e) {
      alertUser(String(e));
    } finally {
      setPending("");
    }
  }
  const waiting = !!pending || (!!id && !current.error && !result);
  const runner = useQuery<{ mode: string }>({
    queryKey: ["runner"],
    queryFn: () => api("runner"),
    refetchInterval: 8000,
    enabled: pilot,
    retry: false,
  });
  const locked =
    initial.frozen ||
    (pilot
      ? runner.isError || (runner.data?.mode ?? initial.mode) !== "remote"
      : initial.mode === "locked");
  const simulated = initial.mode === "fake";
  function replace(code: string) {
    if (
      (source === saved && source === task.starter) ||
      confirm("Replace your current draft?")
    ) {
      edit(code);
      go("Code");
    }
  }
  return (
    <>
      <header>
        <strong>
          <Layers /> CognitiveLearn
        </strong>
        <span> / </span>Practice
        <ClassAccess />
        {profile.data && (
          <Progress
            active={slug}
            data={profile.data}
            action={async (path, method, body) => {
              await api(path, method, body);
              await profile.refetch();
              if (id) await current.refetch();
            }}
          />
        )}
        <button
          onClick={() => {
            show(!history);
            go("Problem");
          }}
        >
          <History /> {history ? "Problem" : "History"}
        </button>
        <SignOut />
      </header>
      <nav>
        {["Problem", "Code", "Results"].map((x) => (
          <button key={x} aria-pressed={page === x} onClick={() => go(x)}>
            {x}
          </button>
        ))}
      </nav>
      <main
        data-page={page}
        style={{ gridTemplateColumns: width + "% 8px minmax(0,1fr)" }}
      >
        <aside>
          {history ? (
            <>
              <h2>History</h2>
              {list.isError
                ? "Unable to load history."
                : list.data?.length === 0
                  ? "No attempts yet."
                  : list.data?.map((j) => (
                      <button
                        className="entry"
                        key={j.id}
                        onClick={() =>
                          j.slug === slug
                            ? openJob(j.id)
                            : location.assign("/attempts/" + j.id)
                        }
                      >
                        {j.title} ·{" "}
                        {j.version.split("-v").at(-1) &&
                          "v" + j.version.split("-v").at(-1)}{" "}
                        {j.review_needed && "· Review needed"} · {j.kind} ·{" "}
                        {j.result?.verdict.replaceAll("_", " ") || j.status}
                        <small>
                          {new Date(j.created * 1000).toLocaleString()} ·{" "}
                          {j.hints ? "Assisted" : "No hints"}{" "}
                          {j.mode === "fake" ? "· Simulated" : ""}
                        </small>
                      </button>
                    ))}
            </>
          ) : (
            <>
              <small>
                <BookOpen /> {info?.topic.toUpperCase()} &nbsp; / &nbsp;{" "}
                {info?.code ?? "PRACTICE"}
              </small>
              <select
                className="taskPicker"
                aria-label="Practice problem"
                value={slug}
                onChange={(e) => location.assign("/solve/" + e.target.value)}
              >
                {[...new Set(menu.map((t) => t.topic))].map((topic) => (
                  <optgroup key={topic} label={topic}>
                    {menu
                      .filter((t) => t.topic === topic)
                      .map((t) => (
                        <option key={t.slug} value={t.slug}>
                          {t.code && t.code + " · "}
                          {t.title}
                          {profile.data?.path?.solved.includes(t.slug)
                            ? " ✓"
                            : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              {initial.frozen && (
                <p role="status">
                  Paused for correction. Draft changes will not be saved.
                </p>
              )}
              <h1>{task.title}</h1> <small>Revision {initial.number}</small>{" "}
              <b className="pill">{info?.difficulty}</b>
              <div className="skillLine">
                {info?.skill}
                {prerequisite && (
                  <>
                    {" "}
                    · Review{" "}
                    <a href={"/solve/" + prerequisite.slug}>
                      {prerequisite.title}
                    </a>
                  </>
                )}
              </div>
              <p>
                {task.description}{" "}
                {pair &&
                  "Print the two zero-based indices in either order. Any valid pair works."}
              </p>
              {slug === "two-sum" && (
                <figure>
                  <small>EXAMPLE &nbsp; · &nbsp; TARGET 9</small>
                  <div className="array">
                    {[2, 7, 11, 15].map((v, i) => (
                      <div key={v}>
                        <b>{v}</b>
                        {i}
                      </div>
                    ))}
                  </div>
                  <div>
                    2 + 7 = 9 &nbsp; → &nbsp; Print <code>0 1</code>
                  </div>
                </figure>
              )}
              {pair && (
                <>
                  <h3>Input and output</h3>
                  <p>
                    Read <code>n target</code>, then n integers. If no pair
                    exists, print <code>NONE</code>. Use 64-bit arithmetic for
                    complements.
                  </p>
                  <p>
                    0 ≤ n ≤ 100,000
                    <br />
                    {["pair-budget", "relay"].includes(slug) ? "0" : "−10⁹"} ≤
                    values and target ≤ 10⁹{" "}
                    {["pair-difference", "sensor-gap"].includes(slug) &&
                      " · Target ≥ 0"}
                  </p>
                </>
              )}
              <h3>Sample cases</h3>
              {task.samples.map((s) => (
                <div key={s.input} className="sample">
                  <pre>{s.input}</pre>
                  <code>→ &nbsp; {s.expected}</code>
                </div>
              ))}
              {pair && <p>Equal values are allowed at distinct positions.</p>}
              <div className="hint">
                {initial.guided ? (
                  <>
                    <h3>Guided practice</h3>
                    <p>
                      Opening the first hint marks future submissions as
                      assisted. Earlier grades stay unchanged.
                    </p>
                    {guide && <Lesson data={guide} hints={hints} />}
                  </>
                ) : (
                  hints.map((h, i) => (
                    <p key={i}>
                      <b>Hint {i + 1}</b> {h}
                    </p>
                  ))
                )}
                <button
                  disabled={initial.frozen || revealing || hints.length === 3}
                  onClick={async () => {
                    setRevealing(true);
                    try {
                      const result = await api(
                        "sessions/" +
                          initial.id +
                          "/hints?slug=" +
                          slug +
                          "&number=" +
                          initial.number +
                          "&level=" +
                          (hints.length + 1) +
                          (initial.guided ? "&guided=true" : ""),
                        "POST",
                      );
                      if (initial.guided) {
                        showGuide(result.lesson);
                        setHints(result.hints);
                      } else setHints(result);
                    } catch (e) {
                      alertUser(String(e));
                    } finally {
                      setRevealing(false);
                    }
                  }}
                >
                  <Lightbulb />{" "}
                  {hints.length === 3
                    ? "All hints opened"
                    : initial.guided
                      ? [
                          "Start prerequisite lesson",
                          "Explore the algorithm",
                          "Show pseudocode",
                        ][hints.length]
                      : "Reveal hint"}{" "}
                  · {hints.length}/3
                </button>
                {!initial.guided && (
                  <p>Opening a hint marks future attempts as assisted.</p>
                )}
              </div>
            </>
          )}
        </aside>
        <input
          aria-label="Problem pane width"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.buttons)
              resize(
                Math.max(
                  28,
                  Math.min(60, (100 * e.clientX) / window.innerWidth),
                ),
              );
          }}
          type="range"
          min="28"
          max="60"
          value={width}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
              e.preventDefault();
              resize(
                Math.min(
                  60,
                  Math.max(28, width + (e.key === "ArrowLeft" ? -1 : 1)),
                ),
              );
            }
          }}
          readOnly
        />
        <section>
          <article>
            <div className="bar">
              <b>
                <Code2 /> C++17
              </b>
              <small>
                {saving || source !== saved ? (
                  "Unsaved"
                ) : (
                  <>
                    <Check /> Saved
                  </>
                )}
              </small>
              <button onClick={() => toggle(!plain)}>
                {plain ? "Editor" : "Plain text"}
              </button>
              <button
                title="Font size"
                onClick={() => font(size === 19 ? 13 : size + 2)}
              >
                Aa
              </button>
              <button
                title="Wrap lines"
                aria-pressed={wrap}
                onClick={() => setWrap(!wrap)}
              >
                <WrapText />
              </button>
              <button title="Reset" onClick={() => replace(task.starter)}>
                <RotateCcw />
              </button>
            </div>
            {saveError && (
              <button onClick={() => setSaveError(false)}>
                Couldn’t save · Retry
              </button>
            )}
            {conflict && (
              <details open>
                <summary>Draft changed elsewhere. Compare saved copy</summary>
                <pre>{conflict.source}</pre>
                {["Keep mine", "Use saved"].map((v, i) => (
                  <button
                    key={v}
                    onClick={() => {
                      revision.current = conflict.revision;
                      mark(conflict.source);
                      if (i) edit(conflict.source);
                      setConflict(undefined);
                    }}
                  >
                    {v}
                  </button>
                ))}
              </details>
            )}
            <div className="editor">
              {plain ? (
                <textarea
                  readOnly={initial.frozen}
                  aria-label="C++ source"
                  value={source}
                  style={{ fontSize: size }}
                  onChange={(e) => edit(e.target.value)}
                />
              ) : (
                <Editor
                  path={
                    initial.id + "/" + slug + "-v" + initial.number + ".cpp"
                  }
                  language="cpp"
                  theme="vs-dark"
                  value={source}
                  onChange={(v) => edit(v ?? "")}
                  options={{
                    fontSize: size,
                    readOnly: initial.frozen,
                    minimap: { enabled: false },
                    wordWrap: wrap ? "on" : "off",
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    padding: { top: 14 },
                    tabFocusMode: true,
                  }}
                />
              )}
            </div>
            <footer>
              {locked && <small>Draft only</small>}
              {task.example && !initial.frozen && (
                <button onClick={() => replace(task.example)}>
                  Load example
                </button>
              )}
              <button
                disabled={waiting || locked}
                onClick={() => submit("run")}
              >
                <Play /> {pending === "run" ? "Running…" : "Run"}
              </button>
              <button
                className="primary"
                disabled={waiting || locked}
                onClick={() => submit("submit")}
              >
                Submit <ArrowUp />
              </button>
            </footer>
          </article>
          <div className="results" aria-live="polite">
            <b>
              <Terminal /> Results
            </b>{" "}
            {locked ? (
              <small>GRADING LOCKED</small>
            ) : (job?.mode ?? initial.mode) === "fake" ? (
              <small>LOCAL SIMULATION</small>
            ) : (
              <small className="live">
                C++17 ·{" "}
                {(job?.mode ?? initial.mode) === "docker"
                  ? "LOCAL RUNNER"
                  : "REMOTE RUNNER"}
              </small>
            )}
            {message || current.isError ? (
              <p role="alert">
                {message || "Result unavailable. Check history."}
              </p>
            ) : result ? (
              <>
                <small>Graded on {job.version}</small>
                {job.statement && (
                  <details>
                    <summary>Statement at submission</summary>
                    <p>{job.statement}</p>
                  </details>
                )}
                {job.review_needed && (
                  <p>This revision has been flagged for review.</p>
                )}
                {job.offer && (
                  <div className="routeNote">
                    <b>Revision {job.offer.number} available</b>
                    <p>{job.offer.reason}</p>
                    <button disabled={waiting || locked} onClick={regrade}>
                      Allow regrade
                    </button>
                  </div>
                )}
                {job.corrected && (
                  <a href={"/attempts/" + job.corrected}>Open regrade →</a>
                )}
                {job.prior && (
                  <div className="routeNote">
                    Previous verdict on {job.prior.version} ·{" "}
                    {job.prior.verdict.replaceAll("_", " ")}
                    <p>{job.change}</p>
                  </div>
                )}
                <h3 className={result.verdict === "accepted" ? "pass" : "fail"}>
                  {result.verdict.replaceAll("_", " ")} · {job.kind} ·{" "}
                  {job.hints ? "Assisted" : "No hints"}{" "}
                  {job.mode === "fake" ? "· Simulated" : ""}
                </h3>
                {result.verdict === "compile_error" ? (
                  <pre className="diagnostic">{result.message}</pre>
                ) : (
                  <p>{result.message}</p>
                )}
                {profile.data?.enabled && job.feedback_status === "pending" && (
                  <p>Preparing feedback…</p>
                )}
                {profile.data?.enabled && job.feedback && (
                  <div className="feedback">
                    <b>Practice feedback</b>{" "}
                    <span className="tipSource">
                      {job.feedback.source === "model"
                        ? "Local Qwen · guided tip"
                        : "Practice note"}
                    </span>
                    <p>{job.feedback.explanation}</p>
                    {next && !pair && (
                      <div className="routeNote">
                        {profile.data?.path?.reason}{" "}
                        {next.slug !== slug && (
                          <a href={"/solve/" + next.slug}>Try {next.title} →</a>
                        )}
                      </div>
                    )}
                    <div className="rating">
                      {job.feedback.rating
                        ? "Feedback recorded"
                        : (["helpful", "flagged"] as const).map((r) => (
                            <button
                              key={r}
                              onClick={async () => {
                                try {
                                  await api(
                                    "submissions/" +
                                      job.id +
                                      "/rating?rating=" +
                                      r,
                                    "PUT",
                                  );
                                  await current.refetch();
                                } catch (e) {
                                  alertUser(String(e));
                                }
                              }}
                            >
                              {r === "helpful" ? "Helpful" : "Report issue"}
                            </button>
                          ))}
                    </div>
                  </div>
                )}
                {!!result.skipped && <p>{result.skipped} checks skipped.</p>}
                {job.source !== source && (
                  <details>
                    <summary>View graded snapshot · Draft differs</summary>
                    <pre>{job.source}</pre>
                  </details>
                )}
                {result.rows.map((r) => (
                  <div className="sample" key={r.input}>
                    <pre>{r.input}</pre>
                    <span>Expected {r.expected}</span>
                    <span>
                      {r.error ? (
                        r.error.replaceAll("_", " ")
                      ) : (
                        <>
                          {r.passed ? "Passed" : "Received"}{" "}
                          <code>{r.actual || "(no output)"}</code>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </>
            ) : waiting ? (
              <p>
                {job?.status === "queued"
                  ? "Queued for grading…"
                  : "Compiling and checking your submission…"}
              </p>
            ) : (
              <p>
                {locked
                  ? "Drafts save to your account. Grading is paused while the isolated judge is unavailable."
                  : "Run checks the samples. Submit includes private cases."}
                {initial.mode === "docker" &&
                  "Each case has 2 CPU seconds, 256 MiB of memory and 64 KiB of output."}
              </p>
            )}
            {simulated && (
              <p>
                This demo checks only the starter, the built-in example and its
                one-line correction. Load the example to begin. Open hints under
                Problem for help.
              </p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <Pilot student={<App />} staff={<Staff />} />
  </QueryClientProvider>,
);
