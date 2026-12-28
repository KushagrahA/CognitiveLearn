import { practiceURL } from "./practice";
import React, { useRef, useState, useEffect } from "react";
import {
  Search,
  X,
  ArrowUpRight,
  Monitor,
  ChevronRight,
  CodeXml,
  CircleCheck,
  CircleAlert,
  RefreshCw,
} from "lucide-react";
import examples from "./examples.json";
import library from "./library.json";
import drills from "./neetcode.json";

export function drillProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("nc-v1") || "[]");
    if (Array.isArray(saved))
      return drills.map((_, i) => i).filter((i) => saved.includes(i));
  } catch {}
  return [];
}

const directory = [
  { name: "C++ editor", dest: "/solve/two-sum", group: "Practice" },
  { name: "Two Sum voice interview", dest: "#oral/A04", group: "Interview" },
  { name: "Interview history", dest: "#history", group: "Transcripts" },
  ...examples.map((e) => ({
    name: e.name,
    dest: "#learn/" + e.kind,
    group: "Lesson",
  })),
  ...library.map((t) => ({
    name: t.name,
    dest: practiceURL(t.id),
    group: t.id + " · " + t.topic,
  })),
  ...drills.map((t, i) => ({
    name: t.name,
    dest: practiceURL("nc" + i),
    group: "NeetCode · " + t.topic,
  })),
];
export function Navigator() {
  const box = useRef<HTMLDialogElement>(null),
    field = useRef<HTMLInputElement>(null);
  const [term, type] = useState(""),
    [index, select] = useState(0);
  const query = term.toLowerCase().trim();
  const hits = directory
    .filter((row) => (row.name + " " + row.group).toLowerCase().includes(query))
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase() === query) -
        Number(a.name.toLowerCase() === query),
    );
  function open() {
    if (document.querySelector("dialog[open]")) return;
    type("");
    select(0);
    box.current?.showModal();
    field.current?.focus();
    box.current?.querySelector(".hits")?.scrollTo(0, 0);
  }
  useEffect(() => {
    function trigger(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", trigger);
    return () => window.removeEventListener("keydown", trigger);
  }, []);
  useEffect(() => {
    if (box.current?.open)
      document
        .getElementById("hit" + index)
        ?.scrollIntoView({ block: "nearest" });
  }, [index, term]);
  return (
    <>
      <button
        aria-label="Search lessons and problems"
        title="Quick search"
        onClick={open}
      >
        <Search />
        <kbd>⌘ K</kbd>
      </button>
      <dialog
        className="jumpBox"
        aria-label="Quick search"
        ref={box}
        onClick={(e) => {
          if (e.currentTarget === e.target) box.current?.close();
        }}
      >
        <div>
          <label>
            <Search />
            <input
              aria-label="Find a topic or exercise"
              ref={field}
              placeholder="Find a topic or exercise…"
              value={term}
              onChange={(e) => {
                type(e.target.value);
                select(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hits[index]) {
                  e.preventDefault();
                  document.getElementById("hit" + index)?.click();
                }
                if (
                  hits.length &&
                  (e.key === "ArrowDown" || e.key === "ArrowUp")
                ) {
                  e.preventDefault();
                  select(
                    (index + (e.key === "ArrowDown" ? 1 : -1) + hits.length) %
                      hits.length,
                  );
                }
              }}
            />
            <button
              aria-label="Close search"
              onClick={() => box.current?.close()}
            >
              <X />
            </button>
          </label>
          <div className="hits">
            {hits.map((item, i) => (
              <a
                key={item.dest}
                id={"hit" + i}
                className={index === i ? "picked" : ""}
                onClick={() => box.current?.close()}
                href={item.dest}
              >
                <div>
                  {item.name}
                  <small>{item.group}</small>
                </div>
                <ArrowUpRight />
              </a>
            ))}
            {!hits.length && (
              <p>
                Nothing found. Try a topic like arrays or a problem ID like A04.
              </p>
            )}
          </div>
          <small aria-live="polite">
            {hits.length} results · ↑ ↓ to move · Enter to open · Esc to close
          </small>
        </div>
      </dialog>
    </>
  );
}

type Health = {
  runner: boolean;
  interviewer: boolean;
  hints: boolean;
  speech: boolean;
  history: boolean;
  recent: number;
};
const checks = [
  ["runner", "C++ sandbox"],
  ["interviewer", "Qwen3 interview model"],
  ["hints", "Qwen2.5 hint model"],
  ["speech", "Voice and transcription files"],
] as const;
export function Services() {
  const [data, set] = useState<Health | null>(),
    [refresh, update] = useState(0);
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const control = new AbortController();
    async function load() {
      try {
        const r = await fetch("/lab/status", {
          method: "POST",
          body: "{}",
          headers: { "Content-Type": "application/json", "X-CL-Demo": "1" },
          signal: control.signal,
        });
        if (!r.ok) throw Error();
        const summary = await r.json();
        if (!control.signal.aborted) set(summary);
      } catch {
        if (!control.signal.aborted) set(null);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => {
      control.abort();
      window.removeEventListener("focus", load);
    };
  }, [refresh]);
  const ready = checks.every(([k]) => data?.[k]);
  return (
    <>
      <a className="summaryRow" href="/solve/two-sum">
        <CodeXml />
        Recent C++ solves<strong>{data?.history ? data.recent : "–"}</strong>
        <ChevronRight />
      </a>
      <button className="health" onClick={() => panel.current?.showModal()}>
        <i className={ready ? "good" : ""} />
        {data === undefined
          ? "Checking this Mac…"
          : ready
            ? "Local tools ready"
            : "Check local tools"}
        <ChevronRight />
      </button>
      <dialog className="toolsBox" aria-label="Local tools" ref={panel}>
        <div className="bar">
          <h2>
            <Monitor />
            On this Mac
          </h2>
          <button
            aria-label="Close status"
            onClick={() => panel.current?.close()}
          >
            <X />
          </button>
        </div>
        {checks.map(([k, name]) => (
          <div key={k} className="toolLine">
            {data?.[k] ? <CircleCheck /> : <CircleAlert />}
            {name}
            <b>
              {data === undefined
                ? "…"
                : data?.[k]
                  ? "Available"
                  : "Check setup"}
            </b>
          </div>
        ))}
        <p>
          Checks the runner, model list and installed speech files. Try Preview
          voice before presenting. If a tool is missing, run Start
          CognitiveLearn.command.
        </p>
        <p>
          Recent C++ solves count distinct accepted problems in this browser’s
          last 50 attempts. Sample checks and NeetCode marks are tracked
          separately.
        </p>
        <button
          className="ghost"
          onClick={() => {
            set(undefined);
            update((n) => n + 1);
          }}
        >
          <RefreshCw />
          Check again
        </button>
      </dialog>
    </>
  );
}

// A tiny field of independently drifting points over the static landscape.
export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = -100,
      visible = false,
      tx = 0,
      ty = 0,
      x = 0,
      y = 0;
    const stars = Array.from({ length: 88 }, (_, i) => ({
      u: (i * 0.618034) % 1,
      v: ((i * i * 1.713) % 1) * 0.82,
      r: 0.45 + (i % 7) / 8,
    }));
    function paint(time: number) {
      if (time - last >= 40) {
        last = time;
        x += (tx - x) * 0.08;
        y += (ty - y) * 0.08;
        const t = time / 1000;
        ctx!.clearRect(0, 0, canvas.width, canvas.height);
        ctx!.fillStyle = "#fff9eb";
        for (const [i, s] of stars.entries()) {
          ctx!.globalAlpha = 0.37 + 0.32 * Math.sin(t * 1.3 + i * 31);
          ctx!.beginPath();
          ctx!.arc(
            s.u * canvas.width + (x + 5 * Math.cos(t * 0.34 + i)) * s.r,
            s.v * canvas.height + (y + 6 * Math.sin(t * 0.38 + i)) * s.r,
            s.r,
            0,
            Math.PI * 2,
          );
          ctx!.fill();
        }
      }
      if (visible && !document.hidden && !reduced.matches)
        frame = requestAnimationFrame(paint);
    }
    function pointer(e: PointerEvent) {
      tx = 24 * (e.clientX / innerWidth - 0.5);
      ty = 14 * (e.clientY / innerHeight - 0.5);
    }
    function restart() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) paint(performance.now());
    }
    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      restart();
    });
    obs.observe(canvas);
    reduced.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    window.addEventListener("pointermove", pointer);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", pointer);
      reduced.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);
  return (
    <div className="scenery" aria-hidden="true">
      <i className="sun" />
      <i className="orbit" />
      <i className="bead" />
      <canvas ref={ref} width="1500" height="460" />
    </div>
  );
}
