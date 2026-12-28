import { request } from "../open/practice";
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
import "./mac.css";
const macLab =
  import.meta.env.DEV && !pilot && location.host === "127.0.0.1:5186";
import "../open/water.css";
import { attachWater } from "../open/Water";
if (macLab) {
  attachWater();
  monaco.editor.defineTheme("apricot", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "993B11", fontStyle: "bold" },
      { token: "comment", foreground: "646444" },
      { token: "number", foreground: "842051" },
      { token: "string", foreground: "145C4E" },
    ],
    colors: {
      "editor.background": "#FFFAF4",
      "editor.lineHighlightBackground": "#FFEDDA",
      "editorCursor.foreground": "#B94613",
      "editorLineNumber.foreground": "#856956",
      "editor.selectionBackground": "#FFD9AD",
    },
  });
}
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
function Divider({
  width,
  resize,
}: {
  width: number;
  resize: (x: number) => void;
}) {
  return (
    <input
      aria-label="Problem pane width"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons)
          resize(
            Math.max(28, Math.min(60, (100 * e.clientX) / window.innerWidth)),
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
  );
}
function SourceEditor({
  path,
  frozen,
  plain,
  source,
  edit,
  size,
  wrap,
}: {
  path: string;
  frozen?: boolean;
  plain: boolean;
  source: string;
  edit: (value: string) => void;
  size: number;
  wrap: boolean;
}) {
  return (
    <div className="editor">
      {plain ? (
        <textarea
          readOnly={frozen}
          aria-label="C++ source"
          value={source}
          style={{ fontSize: size }}
          onChange={(e) => edit(e.target.value)}
        />
      ) : (
        <Editor
          path={path}
          language="cpp"
          theme={macLab ? "apricot" : "vs-dark"}
          value={source}
          onChange={(v) => edit(v ?? "")}
          options={{
            fontSize: size,
            readOnly: frozen,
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
  );
}
type Exercise = {
  id: string;
  topic: string;
  level: string;
  name: string;
  text: string;
  trace?: string;
  starter?: string;
  samples?: string[][];
  hint?: string;
  path?: string;
};
function OfflineWorkspace() {
  const id = location.pathname.slice("/practice/".length);
  const { data: items, error } = useQuery<Exercise[]>({
    queryKey: ["practice"],
    queryFn: async () => {
      const r = await fetch("/lab/practice.json");
      if (!r.ok) throw Error();
      return r.json();
    },
    staleTime: Infinity,
    retry: false,
  });
  const task = items?.find((t) => t.id === id);
  if (!items || !task)
    return (
      <p role="status">
        {error || items ? (
          <>
            Exercise unavailable.{" "}
            <a href="/lab/#problems">Return to Problems</a>
          </>
        ) : (
          "Opening your workspace…"
        )}
      </p>
    );
  return <SelfPractice task={task} items={items} />;
}
function exerciseCode(t: Exercise) {
  return t.id.startsWith("nc")
    ? "N" + String(Number(t.id.slice(2)) + 1).padStart(3, "0")
    : t.id;
}
function SelfPractice({ task, items }: { task: Exercise; items: Exercise[] }) {
  const id = task.id,
    drill = id.startsWith("nc"),
    index = Number(id.slice(2));
  const cache = "cl.scratch." + id,
    study = drill ? "#interview/" + index : "#task/" + id;
  const addition = task.name === "Add Two Numbers";
  const starter =
    task.starter ||
    (addition
      ? `#include <iostream>
using namespace std;

struct Node {
    int digit;
    Node* next;
};

Node* readList() {
    int n, digit;
    if (!(cin >> n)) return nullptr;
    Node head{0, nullptr};
    Node* tail = &head;
    for (int i = 0; i < n && cin >> digit; ++i)
        tail = tail->next = new Node{digit, nullptr};
    return head.next;
}

int main() {
    Node* a = readList();
    Node* b = readList();

    // Add one column at a time. Print the digits in reverse order.
    return 0;
}`
      : `#include <iostream>
#include <vector>
using namespace std;

int main() {
    // Read your test case from cin and print the result to cout.
    return 0;
}`);
  const sample =
    task.samples?.[0] || (addition ? ["3 2 4 3\n3 5 6 4", "7 0 8"] : null);
  function get(k: string, v: string) {
    try {
      return sessionStorage.getItem(cache + k) ?? v;
    } catch {
      return v;
    }
  }
  function completed(): number[] {
    try {
      const a = JSON.parse(localStorage.getItem("nc-v1") || "[]");
      return Array.isArray(a) ? a.filter(Number.isInteger) : [];
    } catch {
      return [];
    }
  }
  const [source, setSource] = useState(() => get(".cpp", starter)),
    [stdin, input] = useState(() => get(".in", sample?.[0] || ""));
  const [width, resize] = useState(39),
    [page, go] = useState("Problem"),
    [plain, toggle] = useState(false),
    [wrap, setWrap] = useState(true),
    [size, font] = useState(15);
  const [done, mark] = useState(() => completed().includes(index)),
    [saved, save] = useState(true);
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState<{
      out: string;
      source: string;
      stdin: string;
    } | null>(null),
    [error, warn] = useState("");
  const [hint, show] = useState(""),
    [loading, wait] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("cl.lastPractice", study);
    } catch {}
  }, [study]);
  function remember(k: string, v: string) {
    try {
      sessionStorage.setItem(cache + k, v);
    } catch {
      save(false);
    }
  }
  function edit(v: string) {
    setSource(v);
    remember(".cpp", v);
  }
  function setInput(v: string) {
    input(v);
    remember(".in", v);
  }
  function complete() {
    const old = completed();
    try {
      localStorage.setItem(
        "nc-v1",
        JSON.stringify(
          done ? old.filter((x) => x !== index) : [...new Set([...old, index])],
        ),
      );
      mark(!done);
    } catch {
      warn("Could not save progress on this browser.");
    }
  }
  async function run() {
    setBusy(true);
    setResult(null);
    warn("");
    go("Results");
    try {
      const out = await request("run", { source, input: stdin });
      setResult({ out, source, stdin });
    } catch (e) {
      warn(String(e));
    } finally {
      setBusy(false);
    }
  }
  const changed =
    result && (result.source !== source || result.stdin !== stdin);
  const next = items[(items.indexOf(task) + 1) % items.length];
  return (
    <>
      <header className="mac">
        <strong>
          <Layers /> CognitiveLearn
        </strong>
        <div className="workspaceLinks">
          <a href="/lab/">Roadmap</a>
          <a href="/lab/#problems">Problems</a>
        </div>
        <div className="workspaceLinks rightTools">
          <a href="/lab/#history">Interviews</a>
          <a href={"/practice/" + next.id}>Next problem →</a>
        </div>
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
          <small>
            <BookOpen /> {task.topic.toUpperCase()}　/　{exerciseCode(task)}
          </small>
          <select
            aria-label="Practice problem"
            value={id}
            className="taskPicker"
            onChange={(e) => location.assign("/practice/" + e.target.value)}
          >
            {[...new Set(items.map((t) => t.topic))].map((topic) => (
              <optgroup key={topic} label={topic}>
                {items
                  .filter((t) => t.topic === topic)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {exerciseCode(t)} · {t.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <h1>{task.name}</h1>
          <div className="exerciseMeta">
            <span className="pill">{task.level}</span>
            {drill ? "Self-check" : "Practice variant"}
          </div>
          <p>{task.text}</p>
          {addition && (
            <>
              <figure className="listAddition">
                <small>EXAMPLE　·　342 + 465</small>
                {[
                  [2, 4, 3],
                  [5, 6, 4],
                  [7, 0, 8],
                ].map((digits, i) => (
                  <div key={i}>
                    <span>{["", "+", "="][i]}</span>
                    {digits.map((d, k) => (
                      <span key={k}>
                        {k > 0 && " → "}
                        <b>{d}</b>
                      </span>
                    ))}
                  </div>
                ))}
              </figure>
              <h3>Input and output</h3>
              <p>
                For this exercise, each line starts with a list length followed
                by its digits, units first. Print the sum’s digits in the same
                order, separated by spaces.
              </p>
            </>
          )}
          {sample && (
            <>
              <h3>Sample case</h3>
              <div className="sample">
                <pre>{sample[0]}</pre>→<code>{sample[1]}</code>
              </div>
            </>
          )}
          {task.trace && (
            <>
              <h3>Try tracing this case</h3>
              <p>{task.trace[0].toUpperCase() + task.trace.slice(1)}.</p>
            </>
          )}
          {!sample && (
            <p>
              Choose your own input format. Read from <code>cin</code> and print
              to <code>cout</code>. Compare the output with your prediction.
            </p>
          )}
          {task.hint && (
            <details>
              <summary>Show hint</summary>
              <p>{task.hint}</p>
            </details>
          )}
          <details className="coach">
            <summary>Qwen2.5 · Local AI hint</summary>
            <button
              disabled={loading || busy}
              onClick={async () => {
                wait(true);
                try {
                  show(await request("hint", { id }));
                } catch (e) {
                  show(String(e));
                } finally {
                  wait(false);
                }
              }}
            >
              {loading ? "Thinking…" : "Get a hint"}
            </button>
            <p role="status">{hint}</p>
          </details>
          <div className="practiceActions">
            <a className="invite" href={"/lab/#oral/" + id}>
              Practice interview
            </a>
            {drill ? (
              <a
                href={"https://neetcode.io" + task.path}
                target="_blank"
                rel="noopener noreferrer"
              >
                Original problem ↗
              </a>
            ) : (
              <a href={"/lab/" + study}>Sample predictions</a>
            )}
          </div>
        </aside>
        <Divider width={width} resize={resize} />
        <section>
          <article>
            <div className="bar">
              <b>
                <Code2 /> C++17
              </b>
              <small>
                {saved ? "Draft in this tab" : "Storage unavailable"}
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
              <button
                title="Reset"
                onClick={() => {
                  if (
                    confirm("Replace this draft and input with the starter?")
                  ) {
                    edit(starter);
                    setInput(sample?.[0] || "");
                    setResult(null);
                    warn("");
                  }
                }}
              >
                <RotateCcw />
              </button>
            </div>
            <SourceEditor
              path={"practice/" + id + ".cpp"}
              plain={plain}
              size={size}
              wrap={wrap}
              source={source}
              edit={edit}
            />
            <footer>
              <button
                onClick={() => {
                  go("Results");
                  requestAnimationFrame(() =>
                    document.getElementById("stdin")?.focus(),
                  );
                }}
              >
                Test input
              </button>
              <button
                disabled={busy || loading || !source.trim()}
                className={drill ? "" : "primary"}
                onClick={run}
              >
                <Play />
                {busy ? "Running…" : "Run"}
              </button>
              {drill ? (
                <button
                  className="primary"
                  aria-pressed={done}
                  onClick={complete}
                >
                  <Check />
                  {done ? "Completed · Undo" : "Mark complete"}
                </button>
              ) : (
                <a href={"/lab/" + study}>Check sample</a>
              )}
            </footer>
          </article>
          <div className="results">
            <b>
              <Terminal /> Results
            </b>
            <small className="live">C++17 · LOCAL RUNNER</small>
            <div className="caseGrid">
              <label>
                Standard input
                <textarea
                  id="stdin"
                  rows={3}
                  placeholder="Enter input here"
                  spellCheck={false}
                  maxLength={8192}
                  value={stdin}
                  onChange={(e) => setInput(e.target.value)}
                />
              </label>
              <div role="status">
                {busy ? (
                  "Checking isolation and running…"
                ) : error ? (
                  <p role="alert">{error}</p>
                ) : result ? (
                  <>
                    <b>
                      {changed
                        ? "Previous run · code or input changed"
                        : "Output"}
                    </b>
                    <pre>{result.out || "No output"}</pre>
                  </>
                ) : (
                  "Run uses isolated Docker. Review the output yourself. No hidden tests or automatic grading."
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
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
  useEffect(() => {
    if (macLab && info?.code && /^[A-Z]0[1-6]$/.test(info.code)) {
      try {
        localStorage.setItem("cl.lastPractice", "#task/" + info.code);
      } catch {}
    }
  }, [info?.code]);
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
        : macLab
          ? 350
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
      <header className={macLab ? "mac" : undefined}>
        <strong>
          <Layers /> CognitiveLearn
        </strong>
        {macLab ? (
          <div className="workspaceLinks">
            <a href="/lab/">Roadmap</a>
            <a href="/lab/#problems">Problems</a>
          </div>
        ) : (
          <>
            <span> / </span>Practice
          </>
        )}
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
              {macLab && info?.code && /^[A-Z]0[1-6]$/.test(info.code) && (
                <div className="practiceActions">
                  <a href={"/lab/#task/" + info.code}>Sample predictions</a>
                  <a className="invite" href={"/lab/#oral/" + info.code}>
                    Practice interview
                  </a>
                </div>
              )}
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
        <Divider width={width} resize={resize} />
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
            <SourceEditor
              path={initial.id + "/" + slug + "-v" + initial.number + ".cpp"}
              frozen={initial.frozen}
              plain={plain}
              source={source}
              edit={edit}
              size={size}
              wrap={wrap}
            />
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
                {macLab &&
                  result.verdict === "accepted" &&
                  job.kind === "submit" &&
                  job.mode === "docker" &&
                  !job.review_needed &&
                  !job.corrected && (
                    <a
                      className="oralLink"
                      href={"/lab/#oral/accepted-" + job.id}
                    >
                      Start a solution interview →
                    </a>
                  )}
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
    {macLab && location.pathname.startsWith("/practice/") ? (
      <OfflineWorkspace />
    ) : (
      <Pilot student={<App />} staff={<Staff />} />
    )}
  </QueryClientProvider>,
);
