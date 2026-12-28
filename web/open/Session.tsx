import { practiceURL } from "./practice";
import { Spirit } from "./Tide";
import React, { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Mic,
  Square,
  AudioLines,
  Volume2,
  Trash2,
  Check,
  MessageSquare,
  RotateCcw,
  VolumeX,
} from "lucide-react";

type Evaluation = {
  source: string;
  feedback: string;
  next: string;
  quote?: string;
  understanding?: number;
  reasoning?: number;
};
type Prompt = { question: string; stage: string; source: string };
type Turn = Prompt & { answer: string; grade: Evaluation };
type RecordItem = {
  name: string;
  exercise: string;
  created: number;
  key: string;
  turns: Turn[];
  count: number;
};
type Task = { name: string; text: string };
const storageKey = "cl.local-interviews.v1";
function load(): RecordItem[] {
  try {
    const arr = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(
        (v: RecordItem) =>
          typeof v?.key === "string" &&
          typeof v.name === "string" &&
          typeof v.exercise === "string" &&
          Number.isFinite(v.created) &&
          [2, 3, 4, 5].includes(v.count) &&
          Array.isArray(v.turns) &&
          v.turns.length <= v.count &&
          v.turns.every((t) => {
            const g = t?.grade;
            return (
              g &&
              typeof t.question === "string" &&
              typeof t.answer === "string" &&
              t.question.length <= 340 &&
              t.answer.length <= 2200 &&
              [
                t.answer,
                t.question,
                t.stage,
                g.feedback,
                g.next,
                g.source,
                g.quote ?? "",
              ].every((x) => typeof x === "string") &&
              [g.understanding, g.reasoning].every(
                (x) => x === undefined || [0, 1, 2].includes(x),
              )
            );
          }),
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}
async function call(data: object, signal?: AbortSignal) {
  const r = await fetch("/lab/interview", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CL-Demo": "1" },
    body: JSON.stringify(data),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(47000)])
      : AbortSignal.timeout(47000),
  });
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "The previous turn is still processing. Try again shortly."
        : "Local service unavailable.",
    );
  return await r.json();
}
export function Invite({
  id,
  label = "Start interview",
}: {
  id: string;
  label?: string;
}) {
  return (
    <a className="invite" href={"#oral/" + id}>
      <AudioLines />
      {label}
      <ArrowRight />
    </a>
  );
}
function feedback(g: Evaluation) {
  return (
    <div className="rubric">
      <small>
        {g.source} ·{" "}
        {g.understanding === undefined
          ? "No score"
          : "Understanding " +
            g.understanding +
            "/2 · Reasoning " +
            g.reasoning +
            "/2"}
      </small>
      {g.quote && <blockquote>“{g.quote}”</blockquote>}
      <p>{g.feedback}</p>
      <p>
        <b>Next step</b> · {g.next}
      </p>
    </div>
  );
}
function Report({ turns }: { turns: Turn[] }) {
  const graded = turns.filter((t) => t.grade.understanding !== undefined);
  const points = (t: Turn) => t.grade.understanding! + t.grade.reasoning!;
  const rank = graded.slice().sort((a, b) => points(a) - points(b));
  const score = rank.reduce((n, t) => n + points(t), 0);
  const needsWork = rank.find((t) => points(t) < 4);
  return (
    <div className="report">
      <h2>
        {rank.length
          ? score + " / " + 4 * rank.length + " practice points"
          : "No scores available"}
      </h2>
      <p>
        {graded.length} of {turns.length} responses scored. AI feedback can be
        wrong and does not change your grades.
      </p>
      {needsWork && (
        <div className="takeaways">
          <p>
            Highest score <b>{rank.at(-1)!.stage}</b>
          </p>
          <p>
            Review <b>{needsWork.stage}</b>
          </p>
        </div>
      )}
      {needsWork ? (
        <p>{needsWork.grade.next}</p>
      ) : rank.length === turns.length && rank.length > 0 ? (
        <p>
          Full points on every question. Try a different solution and compare
          its memory use.
        </p>
      ) : null}
      {turns.map((t, i) => (
        <details key={i}>
          <summary>
            {i + 1} · {t.stage} ·{" "}
            {t.grade.reasoning === undefined ? "Unscored" : points(t) + "/4"}
          </summary>
          <h3>{t.question}</h3>
          <p className="myanswer">{t.answer}</p>
          {feedback(t.grade)}
        </details>
      ))}
    </div>
  );
}
export function Archives() {
  const [rows, set] = useState(load),
    [error, warn] = useState("");
  useEffect(() => {
    function sync() {
      set(load());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <>
      <div className="intro">
        <a href="#roadmap">
          <ArrowLeft />
          Roadmap
        </a>
        <h1>Interview history</h1>
        <p>
          Only interviews you chose to save appear here. Anyone using this
          browser profile can read them.
        </p>
      </div>
      <div className="interviewLaunch">
        <article>
          <section>
            <h2>
              <AudioLines />
              Practice a solution interview
            </h2>
            <p>
              Choose a problem or quick check. Explain your approach, trace an
              example and defend a trade-off. Get feedback after each answer.
            </p>
            <Invite id="A04" label="Try Two Sum" />
            <a href="#problems" className="browse">
              Browse 230 problems <ArrowRight />
            </a>
          </section>
        </article>
        <article className="shelf">
          <section>
            {error && <p role="alert">{error}</p>}
            {!rows.length && (
              <>
                <h2>No saved interviews</h2>
                <p>
                  Choose an exercise, start an interview and enable transcript
                  saving.
                </p>
              </>
            )}
            {rows.map((row) => (
              <div className="historyItem" key={row.key}>
                <details>
                  <summary>
                    {row.name} · {row.turns.length}/{row.count} ·{" "}
                    {new Date(row.created).toLocaleString()}
                  </summary>
                  <Report turns={row.turns} />
                </details>
                <button
                  aria-label={"Delete " + row.name}
                  onClick={() => {
                    if (!confirm("Delete this transcript from this browser?"))
                      return;
                    const remaining = load().filter((x) => x.key !== row.key);
                    try {
                      if (remaining.length)
                        localStorage.setItem(
                          storageKey,
                          JSON.stringify(remaining),
                        );
                      else localStorage.removeItem(storageKey);
                      set(remaining);
                    } catch {
                      warn("Storage unavailable. Transcript was not deleted.");
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </section>
        </article>
      </div>
    </>
  );
}
type Recorder = {
  stream: MediaStream;
  ctx: AudioContext;
  node: AudioWorkletNode;
  data: Int16Array;
  size: number;
  pending?: Promise<void>;
  stopped: boolean;
  deadline?: number;
};
function release(r: Recorder) {
  r.stopped = true;
  window.clearTimeout(r.deadline);
  r.node.port.onmessage = null;
  r.node.disconnect();
  r.stream.getTracks().forEach((t) => t.stop());
  void r.ctx.close();
}
function encode(r: Recorder) {
  const bytes = new Uint8Array(r.data.buffer, 0, r.size * 2);
  let text = "";
  for (let i = 0; i < bytes.length; i += 16384)
    text += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(text);
}
export function Oral({ id }: { id: string }) {
  const [task, setTask] = useState<Task>(),
    [count, length] = useState(3),
    [speak, enable] = useState(true),
    [persist, consent] = useState(false);
  const [phase, change] = useState("setup"),
    [prompt, show] = useState<Prompt>(),
    [answer, write] = useState(""),
    [turns, update] = useState<Turn[]>([]),
    [marked, mark] = useState<Evaluation>();
  const [status, report] = useState(""),
    [error, warn] = useState(""),
    [elapsed, tick] = useState(0),
    [saved, saveStatus] = useState("");
  const [session, setSession] = useState<Pick<RecordItem, "key" | "created">>(
    () => ({
      key: crypto.randomUUID(),
      created: Date.now(),
    }),
  );
  // Same history entry only. No submission IDs or new transcript copies.
  const interrupted =
    phase === "setup" &&
    task &&
    load().find(
      (row) =>
        row.key === history.state?.savedInterview &&
        row.exercise === (id.startsWith("accepted-") ? "C++ submission" : id) &&
        row.name === task.name &&
        row.turns.length > 0 &&
        row.turns.length < row.count,
    );
  function resume(row: RecordItem) {
    const last = row.turns.at(-1)!;
    mode(false);
    hush();
    enable(false);
    consent(true);
    setSession({ key: row.key, created: row.created });
    length(row.count);
    update(row.turns);
    write(last.answer);
    show(last);
    mark(last.grade);
    change("feedback");
    saveStatus("Resumed from saved answers · Microphone off");
  }
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef(false);
  const [handsFree, setHandsFree] = useState(false);
  const [heard, detect] = useState(false);
  const repeat = useRef(false);
  const [autoSubmit, queue] = useState(false);
  function mode(value: boolean) {
    live.current = value;
    setHandsFree(value);
    queue(false);
  }
  function meter(source: AudioNode) {
    const analyser = source.context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    let active = true;
    const buffer = new Float32Array(analyser.fftSize),
      version = epoch.current;
    let sample = 0;
    function frame(t: number) {
      if (
        !active ||
        epoch.current !== version ||
        source.context.state === "closed" ||
        !stage.current
      )
        return;
      if (t - sample > 32) {
        analyser.getFloatTimeDomainData(buffer);
        stage.current.style.setProperty(
          "--power",
          String(
            Math.min(
              1,
              Math.sqrt(buffer.reduce((n, v) => n + v * v, 0) / buffer.length) *
                9,
            ),
          ),
        );
        sample = t;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return () => {
      active = false;
      analyser.disconnect();
      if (epoch.current === version)
        stage.current?.style.setProperty("--power", "0");
    };
  }
  const ref = useRef<Recorder | null>(null),
    player = useRef<AudioContext | null>(null),
    epoch = useRef(0),
    abort = useRef(new AbortController());
  const back = /^accepted-[0-9a-f-]{36}$/.test(id)
    ? "/attempts/" + id.slice(9)
    : /^nc\d+$/.test(id)
      ? practiceURL(id)
      : /^[A-Z]\d\d$/.test(id)
        ? practiceURL(id)
        : "#learn/" + id.replace("-", "/");
  function hush() {
    epoch.current++;
    stage.current?.style.setProperty("--power", "0");
    if (player.current) {
      void player.current.close();
      player.current = null;
    }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    report("");
  }
  function exit() {
    live.current = false;
    abort.current.abort();
    hush();
    if (ref.current) {
      release(ref.current);
      ref.current.data.fill(0);
      ref.current = null;
    }
  }
  useEffect(() => {
    call({ op: "context", id }, abort.current.signal)
      .then(setTask)
      .catch(() =>
        warn(
          "This task is unavailable here. Open a problem or return to its accepted submission.",
        ),
      );
    function hide() {
      if (document.hidden) {
        mode(false);
        hush();
        if (ref.current) {
          release(ref.current);
          ref.current.data.fill(0);
          ref.current = null;
          change("answer");
          warn(
            "Recording stopped when the tab was hidden. Review any partial text.",
          );
        }
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener("pageshow", restore);
    window.addEventListener("pagehide", exit);
    document.addEventListener("visibilitychange", hide);
    return () => {
      exit();
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("pagehide", exit);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function unlock() {
    if (!player.current) player.current = new AudioContext();
    void player.current.resume().catch(() => {});
  }
  async function read(text: string, automatic = false) {
    if (!automatic) hush();
    const version = epoch.current;
    report("Preparing voice…");
    try {
      unlock();
      const result = await call(
        { op: "speak", text },
        abort.current.signal,
      ).catch(async (err) => {
        // A previous capture or a restarting worker can temporarily own the voice lane.
        if (
          epoch.current !== version ||
          abort.current.signal.aborted ||
          document.hidden
        )
          throw err;
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (
          epoch.current !== version ||
          abort.current.signal.aborted ||
          document.hidden
        )
          throw err;
        return call(
          { op: "speak", text },
          AbortSignal.any([abort.current.signal, AbortSignal.timeout(6000)]),
        );
      });
      if (epoch.current !== version || !player.current) return;
      const ctx = player.current,
        src = ctx.createBufferSource();
      src.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(result.result), (c) => c.charCodeAt(0)).buffer,
      );
      if (epoch.current !== version) return;
      if (ctx.state !== "running") throw Error();
      const endMeter = meter(src);
      src.connect(ctx.destination);
      report("Speaking · Kokoro");
      src.onended = () => {
        endMeter();
        if (epoch.current === version) report("");
      };
      src.start();
    } catch {
      if (version !== epoch.current) return;
      const voice = window.speechSynthesis
        ?.getVoices()
        .find(
          (v) =>
            v.localService &&
            v.lang.startsWith("en") &&
            /Aman|Samantha|Daniel/.test(v.name),
        );
      if (!voice) {
        report("");
        warn("Audio unavailable. Read the question below.");
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.voice = voice;
      utter.onend = utter.onerror = () => {
        if (epoch.current === version) report("");
      };
      report("Speaking · macOS");
      speechSynthesis.speak(utter);
    }
  }
  const prepared = useRef<{
    turn: number;
    request: Promise<Prompt | null>;
  } | null>(null);
  function generate(rows: Turn[]): Promise<Prompt> {
    return call(
      {
        op: "ask",
        id,
        count,
        turn: rows.length,
        previous: rows.map(({ question, answer }) => ({
          question,
          answer:
            answer.length <= 650
              ? answer
              : answer.slice(0, 300) + " … " + answer.slice(-345),
        })),
      },
      abort.current.signal,
    );
  }
  async function ask() {
    hush();
    if (speak && window.AudioContext)
      try {
        unlock();
      } catch {}
    warn("");
    mark(undefined);
    change("asking");
    write("");
    show(undefined);
    const token = epoch.current;
    try {
      const prior = prepared.current;
      prepared.current = null;
      const q =
        (prior?.turn === turns.length && (await prior.request)) ||
        (await generate(turns));
      if (abort.current.signal.aborted) return;
      show(q);
      change("answer");
      if (
        speak &&
        !abort.current.signal.aborted &&
        epoch.current === token &&
        !document.hidden
      )
        void read(q.question, true);
      if (live.current && !document.hidden && epoch.current === token)
        void listen(true, q.question);
    } catch {
      change("paused");
      warn("Question unavailable. Retry after the local service finishes.");
    }
  }
  async function listen(automatic = false, current = prompt?.question || "") {
    if (!automatic) hush();
    detect(false);
    warn("");
    change("permission");
    const token = epoch.current,
      base = automatic ? "" : answer.trim();
    let stream: MediaStream | undefined, ctx: AudioContext | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: false,
      });
      if (token !== epoch.current || document.hidden) throw Error();
      ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.audioWorklet.addModule("/lab/pcm.js");
      await ctx.resume();
      if (token !== epoch.current || document.hidden) throw Error();
      const node = new AudioWorkletNode(ctx, "pcm");
      const r: Recorder = {
        stream,
        ctx,
        node,
        size: 0,
        data: new Int16Array(960000),
        stopped: false,
      };
      ref.current = r;
      ctx.createMediaStreamSource(stream).connect(node);
      node.connect(ctx.destination);
      tick(0);
      change("recording");
      stream.getAudioTracks()[0].onended = () => {
        if (!r.stopped) void finish();
      };
      // 40 ms PCM frames. Keep a short look-back, so interrupting a
      // question preserves the first syllable without transcribing pre-roll silence.
      let voiced = 0,
        quiet = 0,
        started = !automatic,
        floor = 0.003;
      let prior: Int16Array[] = [];
      node.port.onmessage = ({ data }: { data: Int16Array }) => {
        if (r.stopped) return;
        const rms =
          Math.sqrt(data.reduce((n, v) => n + v * v, 0) / data.length) / 32768;
        const audible = rms > Math.max(0.011, floor * 3.4);
        if (!audible) floor = 0.94 * floor + 0.06 * rms;
        if (!started) {
          voiced = audible ? voiced + 1 : 0;
          if (voiced < 3) {
            prior.push(data);
            if (prior.length > 9) prior.shift()?.fill(0);
            return;
          }
          started = true;
          detect(true);
          hush();
          for (const frame of prior) {
            r.data.set(frame, r.size);
            r.size += frame.length;
            frame.fill(0);
          }
          prior = [];
        }
        if (automatic) quiet = audible ? 0 : quiet + 1;
        stage.current?.style.setProperty(
          "--power",
          String(Math.min(1, rms * 12)),
        );
        r.data.set(data, r.size);
        r.size += data.length;
        if (r.size % 16000 === 0) tick(r.size / 16000);
        if (r.size >= 960000 || quiet >= 55) {
          void finish(quiet >= 55);
          return;
        }
        if (!r.pending && (r.size === 32000 || r.size % 64000 === 0)) {
          r.pending = call(
            { op: "listen", audio: encode(r) },
            abort.current.signal,
          )
            .then((d) => {
              if (!r.stopped && d.result)
                write((base + " " + d.result).trim().slice(0, 2200));
            })
            .catch(() => {})
            .finally(() => {
              r.pending = undefined;
            });
        }
      };
      async function finish(natural = false) {
        if (r.stopped) return;
        if (!natural) mode(false);
        stage.current?.style.setProperty("--power", "0");
        prior.forEach((f) => f.fill(0));
        release(r);
        ref.current = null;
        stop.current = () => {};
        if (!started) {
          hush();
          warn("Live mode paused. Type or press Speak to continue.");
          change("answer");
          return;
        }
        let restart = false;
        change("final");
        try {
          await r.pending;
          if (abort.current.signal.aborted) return;
          const out = await call(
            { op: "listen", audio: encode(r) },
            abort.current.signal,
          );
          if (out.result) {
            const text = (base + " " + out.result).trim();
            if (
              live.current &&
              natural &&
              /^(?:(?:can|could|would) you |please )?(?:repeat|say (?:it|that) again|repeat (?:the |your )?(?:question|that|it))(?: please)?[.!? ]*$/i.test(
                text,
              ) &&
              !repeat.current
            ) {
              repeat.current = true;
              restart = true;
              write("");
              return;
            }
            if (
              live.current &&
              natural &&
              /^(?:pause|stop|pause interview|give me a moment|wait)[.!? ]*$/i.test(
                text,
              )
            ) {
              mode(false);
              write("");
              warn("Paused. You can replay the question or type.");
              return;
            }
            repeat.current = false;
            write(text.slice(0, 2200));
            if (
              natural &&
              live.current &&
              !document.hidden &&
              text.length <= 2200 &&
              out.result.trim()
            ) {
              queue(true);
            } else mode(false);
            if (text.length > 2200)
              warn(
                "Draft limited to 2,200 characters. Review the ending before submitting.",
              );
          } else {
            mode(false);
            warn(
              "No clear speech detected. Check the draft or type your answer.",
            );
          }
        } catch {
          mode(false);
          warn(
            "Could not finish transcription. Review the draft or type your answer.",
          );
        } finally {
          r.data.fill(0);
          change("answer");
          if (
            restart &&
            live.current &&
            !document.hidden &&
            !abort.current.signal.aborted
          ) {
            if (speak) void read(current);
            void listen(true, current);
          }
        }
      }
      r.deadline = window.setTimeout(() => void finish(), 60000);
      stop.current = finish;
    } catch {
      mode(false);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      change("answer");
      warn("Microphone unavailable or cancelled. You can type instead.");
    }
  }
  const stop = useRef<() => void>(() => {});
  async function grade() {
    if (!prompt || !answer.trim()) return;
    queue(false);
    hush();
    warn("");
    change("grading");
    try {
      const g = await call(
        {
          op: "grade",
          id,
          count,
          turn: marked ? turns.length - 1 : turns.length,
          question: prompt.question,
          answer: answer.trim(),
        },
        abort.current.signal,
      );
      const item = { ...prompt, grade: g, answer: answer.trim() };
      if (abort.current.signal.aborted) return;
      const rows = marked ? [...turns.slice(0, -1), item] : [...turns, item];
      update(rows);
      mark(g);
      if (g.source === "Unscored") mode(false);
      change("feedback");
      // Generate during review. Only live mode can advance hands-free.
      if (rows.length < count && g.source !== "Unscored" && !document.hidden) {
        prepared.current = {
          turn: rows.length,
          request: generate(rows).catch(() => null),
        };
      }
      if (persist) {
        try {
          const old = load().filter((r) => r.key !== session.key);
          if (old.length >= 20) throw Error();
          localStorage.setItem(
            storageKey,
            JSON.stringify([
              {
                ...session,
                name: task?.name,
                count,
                turns: rows,
                exercise: id.startsWith("accepted-") ? "C++ submission" : id,
              },
              ...old,
            ]),
          );
          try {
            history.replaceState(
              { ...history.state, savedInterview: session.key },
              "",
            );
          } catch {}
          saveStatus("Transcript saved on this browser");
        } catch {
          saveStatus(
            "Could not save. Check browser storage or remove an old interview.",
          );
        }
      }
    } catch {
      mode(false);
      warn("Could not evaluate. Your draft is intact.");
      change(marked ? "feedback" : "answer");
    }
  }
  // Never submit a draft after tab hiding, a manual edit or a stop request.
  useEffect(() => {
    if (!handsFree) return;
    const ready = phase === "answer" && autoSubmit;
    if (!ready && phase !== "feedback") return;
    const timer = window.setTimeout(
      () => {
        if (!live.current || document.hidden || abort.current.signal.aborted)
          return;
        if (ready) void grade();
        else if (turns.length === count) {
          mode(false);
          change("summary");
        } else void ask();
      },
      ready ? 1500 : 2000,
    );
    return () => clearTimeout(timer);
  }, [phase, handsFree, autoSubmit]);
  function leaveLive() {
    mode(false);
    hush();
    if (ref.current) stop.current();
    if (phase === "permission") change("answer");
  }
  const recording = phase === "recording",
    busy = phase === "asking" || phase === "grading" || phase === "final";
  const index = marked ? turns.length : turns.length + 1;
  return (
    <div className="oral" ref={stage}>
      <div className="intro">
        <a href={back}>
          <ArrowLeft />
          Return to exercise
        </a>
        <h1>{task?.name || "Interview"}</h1>
        <p>Private interview · On this Mac</p>
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {task && phase === "setup" && (
        <article className="setup">
          <section>
            <h2>
              <AudioLines />
              Explain your solution
            </h2>
            {interrupted && (
              <div className="liveTip">
                <b>Continue your saved interview</b>
                <p>
                  {interrupted.turns.length} of {interrupted.count} answers
                  saved. Resuming keeps saving enabled. Voice starts off.
                </p>
                <button className="ghost" onClick={() => resume(interrupted)}>
                  Resume interview <ArrowRight />
                </button>
              </div>
            )}
            <p className="promptText">{task.text}</p>
            <p>
              Qwen3 4B asks follow-up questions about your solution. Speak or
              type in English. Review each answer manually or choose live
              conversation for automatic follow-ups. Scores are practice
              estimates.
            </p>
            <div className="steps" role="group" aria-label="Interview length">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === count}
                  onClick={() => length(n)}
                >
                  {n} questions
                </button>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                checked={speak}
                onChange={(e) => enable(e.target.checked)}
              />
              Read questions aloud
            </label>
            <label>
              <input
                type="checkbox"
                checked={handsFree}
                onChange={(e) => mode(e.target.checked)}
              />
              Live conversation
            </label>
            {handsFree && (
              <p className="liveTip">
                Begin requests microphone access for each question. Speak over
                Tide to interrupt. After 2.2 seconds of silence your answer is
                transcribed and sent for local scoring automatically. Use
                headphones to prevent echo. Say “repeat the question” to hear it
                again, or “pause” to switch to typing.
              </p>
            )}
            <label>
              <input
                type="checkbox"
                checked={persist}
                onChange={(e) => consent(e.target.checked)}
              />
              Save submitted answers and feedback to this browser
            </label>
            <small>
              Record up to 60 seconds at a time. No audio is saved. Anyone using
              this profile can read saved transcripts. Delete them in Interview
              history.{" "}
              {!handsFree && "The microphone stays off until you press Speak."}
            </small>
            <button className="submit" onClick={ask}>
              Begin interview <ArrowRight />
            </button>
          </section>
          <aside className="guide">
            <Spirit
              name="Tide"
              mood={
                status.startsWith("Speaking")
                  ? "speaking"
                  : status
                    ? "thinking"
                    : "idle"
              }
            />
            <h2>Your interview</h2>
            <ol>
              {[
                "Approach",
                ...(count >= 3 ? ["Trace an example"] : []),
                ...(count === 5 ? ["Correctness"] : []),
                ...(count >= 4 ? ["Efficiency"] : []),
                "Trade-offs",
              ].map((name, i) => (
                <li key={name}>
                  <b>0{i + 1}</b>
                  {name}
                </li>
              ))}
            </ol>
            <button
              className="ghost"
              onClick={() =>
                status
                  ? hush()
                  : void read(
                      "How would you explain your solution in a few sentences?",
                    )
              }
            >
              {status ? <Square /> : <Volume2 />}
              {status ? "Stop preview" : "Preview voice"}
            </button>
            <span role="status">{status}</span>
          </aside>
        </article>
      )}
      {phase !== "setup" && phase !== "summary" && (
        <div className="layout">
          <article className="exchange">
            <section>
              <div className="turns">
                <b>
                  Question {index} of {count}
                </b>
                <small>{prompt?.stage}</small>
              </div>
              <div className="presence">
                <Spirit
                  name="Tide"
                  mood={
                    status.startsWith("Speaking")
                      ? "speaking"
                      : busy || status.startsWith("Preparing")
                        ? "thinking"
                        : recording
                          ? "listening"
                          : marked?.understanding === 2 &&
                              marked.reasoning === 2
                            ? "celebrate"
                            : marked?.understanding !== undefined
                              ? "encourage"
                              : "idle"
                  }
                />
                {handsFree && (
                  <button className="ghost" onClick={leaveLive}>
                    Pause live
                  </button>
                )}
                <div className="identity">
                  <b>Tide</b>
                  <small role="status">
                    {handsFree && autoSubmit
                      ? "Sending answer… Pause live to edit"
                      : recording
                        ? handsFree && !heard
                          ? status
                            ? status + " · Interrupt anytime"
                            : "Listening · Start speaking"
                          : "Listening · " + elapsed + " / 60 s"
                        : phase === "asking"
                          ? "Preparing your question…"
                          : phase === "grading"
                            ? "Evaluating your answer…"
                            : phase === "final"
                              ? "Finishing transcript…"
                              : phase === "permission"
                                ? "Waiting for permission…"
                                : status ||
                                  (phase === "feedback"
                                    ? "Answer reviewed"
                                    : "Your turn")}
                  </small>
                </div>
              </div>
              {prompt && (
                <>
                  <h2 aria-live="polite">{prompt.question}</h2>
                  <small>{prompt.source}</small>
                </>
              )}
              {phase === "paused" && (
                <button onClick={ask}>Retry question</button>
              )}
              {prompt && ["answer", "feedback"].includes(phase) && (
                <div className="steps">
                  <button
                    onClick={() => (status ? hush() : read(prompt.question))}
                  >
                    {status ? <Square /> : <Volume2 />}
                    {status ? "Stop audio" : "Replay"}
                  </button>
                  <button
                    aria-pressed={!speak}
                    onClick={() => {
                      hush();
                      enable(!speak);
                    }}
                  >
                    {speak ? <VolumeX /> : <Volume2 />}
                    {speak ? "Mute" : "Enable voice"}
                  </button>
                </div>
              )}
              {prompt && !marked && (
                <>
                  <label htmlFor="reply">
                    Your transcript
                    {(recording || phase === "final") && (
                      <small> · Live draft, words may change</small>
                    )}
                  </label>
                  <textarea
                    autoComplete="off"
                    spellCheck={false}
                    id="reply"
                    value={answer}
                    disabled={phase !== "answer"}
                    rows={5}
                    maxLength={2200}
                    placeholder={
                      recording
                        ? "Your words will appear here as you speak."
                        : "Type or press Speak. Review your words before submitting."
                    }
                    onChange={(e) => {
                      mode(false);
                      write(e.target.value);
                    }}
                  />
                  <div className="steps">
                    <button
                      disabled={
                        busy || (!recording && status === "Preparing voice…")
                      }
                      onClick={() =>
                        recording
                          ? stop.current()
                          : phase === "permission"
                            ? (mode(false), hush(), change("answer"))
                            : (mode(false), listen())
                      }
                    >
                      {recording ? <Square /> : <Mic />}
                      {recording
                        ? "Stop & review"
                        : phase === "permission"
                          ? "Cancel"
                          : "Speak"}
                    </button>
                    {!handsFree && phase === "answer" && !answer.trim() && (
                      <button
                        title="Microphone on during questions. Sends after a pause."
                        onClick={() => {
                          if (
                            confirm(
                              "Enable the microphone during every question and automatically score your answer after a pause? Use headphones. Press Pause live to switch back.",
                            )
                          ) {
                            mode(true);
                            void listen(true);
                          }
                        }}
                      >
                        Go live · Auto-send
                      </button>
                    )}
                    <button
                      className="submit"
                      disabled={
                        phase !== "answer" ||
                        !answer.trim() ||
                        status === "Preparing voice…"
                      }
                      onClick={() => {
                        mode(false);
                        void grade();
                      }}
                    >
                      Submit answer <ArrowRight />
                    </button>
                  </div>
                </>
              )}
              {marked && (
                <>
                  <p className="myanswer">{answer}</p>
                  {feedback(marked)}
                  {marked.source === "Unscored" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        mode(false);
                        void grade();
                      }}
                    >
                      Retry scoring
                    </button>
                  )}
                  <button
                    disabled={busy}
                    className="submit"
                    onClick={() => {
                      hush();
                      if (turns.length === count) change("summary");
                      else void ask();
                    }}
                  >
                    {turns.length === count ? "See summary" : "Next question"}
                    <ArrowRight />
                  </button>
                </>
              )}
            </section>
          </article>
          <aside>
            <section>
              <h2>
                <MessageSquare />
                Session transcript
              </h2>
              {!turns.length && (
                <p>Review each question, answer and score here as you go.</p>
              )}
              {turns.map((t, i) => (
                <details key={i}>
                  <summary>
                    {i + 1} · {t.stage}
                  </summary>
                  <h3>{t.question}</h3>
                  <p className="myanswer">{t.answer}</p>
                  {feedback(t.grade)}
                </details>
              ))}
              <small>
                {saved ||
                  (persist ? "Saving enabled" : "This session is not saved")}
              </small>
              <details>
                <summary>Scoring guide</summary>
                <p>
                  Understanding and reasoning each receive 0 for missing or
                  incorrect, 1 for partial, or 2 for specific and supported.
                  Unscored turns are excluded. This is not a grade.
                </p>
              </details>
            </section>
          </aside>
        </div>
      )}
      {phase === "summary" && (
        <article className="setup">
          <section>
            <h2>Interview complete</h2>
            <Report turns={turns} />
            <p>{saved || "This transcript will disappear when you leave."}</p>
            <div className="steps">
              <button onClick={() => location.reload()}>
                <RotateCcw />
                Try again
              </button>
              <a href={back}>Review task</a>
              <a href="#history">History</a>
            </div>
          </section>
          <aside className="guide recap">
            <Spirit name="Tide" mood="complete" />
            <h2>Score by question</h2>
            <ol>
              {turns.map(({ stage, grade }, i) => {
                const points =
                  grade.understanding === undefined
                    ? null
                    : grade.understanding + grade.reasoning!;
                return (
                  <li key={i}>
                    {stage}
                    <span
                      className="gradeDots"
                      aria-label={
                        points === null ? "Unscored" : points + " out of 4"
                      }
                    >
                      {points === null
                        ? "Unscored"
                        : [0, 1, 2, 3].map((n) => (
                            <i key={n} className={n < points ? "filled" : ""} />
                          ))}
                    </span>
                  </li>
                );
              })}
            </ol>
            <a href="#problems" className="ghost">
              More problems <ArrowRight />
            </a>
          </aside>
        </article>
      )}
    </div>
  );
}
