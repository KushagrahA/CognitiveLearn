import { request, practiceURL } from "./practice";
import { Oral, Invite, Archives } from "./Session";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Waypoints,
  ChartNoAxesColumnIncreasing,
  CircleHelp,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  ChevronDown,
  ArrowRight,
  ArrowUp,
  CodeXml,
  Lightbulb,
  Check,
  CircleCheck,
  ScanLine,
} from "lucide-react";
import examples from "./examples.json";
import "./style.css";
import "./studio.css";
import "./water.css";
import "./tide.css";
import { attachWater } from "./Water";
import { Spirit, Lens, Preferences, companion } from "./Tide";
attachWater();
import { Navigator, Services, Sky, drillProgress } from "./Studio";
import { AudioLines, Route, List } from "lucide-react";
import { checks } from "./checks";
import library from "./library.json";
import {
  Map,
  BookOpen,
  Layers,
  Braces,
  Link,
  Hash,
  Repeat,
  Network,
  ArrowDownWideNarrow,
  CaseSensitive,
  LockKeyhole,
  ArrowLeft,
  Compass,
  ChevronRight,
  ListChecks,
  Target,
} from "lucide-react";
const icons = [
  Braces,
  CaseSensitive,
  ArrowDownWideNarrow,
  Link,
  Hash,
  Search,
  Layers,
  Waypoints,
  Repeat,
  Network,
  ChartNoAxesColumnIncreasing,
];
const points = [
  [30, 81],
  [131, 27],
  [131, 135],
  [232, 81],
  [323, 81],
  [414, 81],
];
// Draw a perspective mesh from overlapping sine waves, in device pixels.
function Aurora() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return;
    const program = gl.createProgram()!;
    function compile(kind: number, src: string) {
      const s = gl!.createShader(kind)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      gl!.attachShader(program, s);
      gl!.deleteShader(s);
    }
    compile(
      gl.VERTEX_SHADER,
      "attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}",
    );
    compile(
      gl.FRAGMENT_SHADER,
      `precision highp float;
 varying vec2 uv;uniform float time;
 void main(){
 vec2 q=uv;float t=time*.25;
 float y=q.y-.48-.21*sin(6.2*q.x+t)-.1*cos(11.*q.x-t*.76);
 vec3 light=vec3(0.);
 for(int i=0;i<7;i++){
 float v=float(i)/6.;
 float d=abs(y+.21*sin(5.*q.x+v*3.+t)+.18*(v-.5));
 vec3 tint=mix(vec3(.95,.27,.07),vec3(.98,.67,.18),smoothstep(.36,.94,q.x+.05*v));
 light+=tint*(.076*exp(-5.*d)+.13*exp(-39.*d)+.15*exp(-170.*d));
 }
 float fade=smoothstep(.12,.55,q.x)*(1.-smoothstep(.83,1.,q.x))*smoothstep(0.,.23,q.y)*(1.-smoothstep(.73,1.,q.y));
 gl_FragColor=vec4(light*fade,min(1.,length(light)*fade));
 }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const pos = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const time = gl.getUniformLocation(program, "time"),
      reduced = matchMedia("(prefers-reduced-motion: reduce)");
    canvas.width = 1100;
    canvas.height = 320;
    gl.viewport(0, 0, 1100, 320);
    let last = -100,
      id = 0;
    function tick(now: number) {
      if (now - last > 48) {
        gl!.uniform1f(time, now / 1000);
        gl!.drawArrays(gl!.TRIANGLES, 0, 3);
        last = now;
      }
      if (!reduced.matches) id = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      if (entry.isIntersecting) tick(performance.now());
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);
  return <canvas aria-hidden="true" className="aurora" ref={ref} />;
}
function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      c = el.getContext("2d")!;
    function draw() {
      const w = el.clientWidth,
        h = el.clientHeight,
        r = Math.min(2, devicePixelRatio);
      el.width = w * r;
      el.height = h * r;
      c.setTransform((w * r) / 900, 0, 0, (h * r) / 260, 0, 0);
      const g = c.createLinearGradient(0, 0, 900, 0);
      for (const [x, color] of [
        [0, "#ffe9d100"],
        [0.24, "#ed7b37"],
        [0.48, "#b9420a"],
        [0.71, "#ff8538"],
        [0.9, "#df5423"],
        [1, "#ffe9d100"],
      ] as const)
        g.addColorStop(x, color);
      c.strokeStyle = g;
      function point(i: number, j: number) {
        const t = j / 50,
          x = i * 6,
          y =
            126 +
            56 * Math.sin(x * 0.0106 - 1.5 + t * 2.6) +
            26 * Math.sin(x * 0.016 + t * 4.3) +
            108 * (t - 0.5);
        return [x, y] as const;
      }
      for (let j = 0; j <= 50; j++) {
        c.beginPath();
        c.globalAlpha = 0.28 + 0.52 * (1 - j / 50);
        c.lineWidth = j % 5 === 0 ? 1.25 : 0.7;
        for (let i = 0; i <= 150; i++) c.lineTo(...point(i, j));
        c.stroke();
      }
      c.globalAlpha = 0.32;
      c.lineWidth = 0.6;
      for (let i = 0; i <= 150; i += 2) {
        c.beginPath();
        for (let j = 0; j <= 50; j++) c.lineTo(...point(i, j));
        c.stroke();
      }
    }
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
type Example = (typeof examples)[number]["cases"][number];
function Drawing({ e, step }: { e: Example; step: number }) {
  const cells = useRef<HTMLDivElement>(null);
  const lastMid = useRef<number | undefined>(undefined);
  React.useLayoutEffect(() => {
    const location = cells.current?.querySelector<HTMLElement>(".hot");
    const pointer = location?.querySelector("span");
    if (!location || !pointer) {
      lastMid.current = undefined;
      return;
    }
    const next = location.offsetLeft;
    if (
      lastMid.current != null &&
      next !== lastMid.current &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      pointer.animate(
        [{ translate: lastMid.current - next + "px 0" }, { translate: "0 0" }],
        { duration: 400, easing: "cubic-bezier(.22,.82,.2,1)" },
      );
    lastMid.current = next;
  }, [step, e]);
  if ("goal" in e) return <Trace e={e} step={step} />;
  if ("edges" in e) {
    const f = e.frames[step];
    return (
      <>
        <svg
          className="graph"
          viewBox="0 0 445 162"
          role="img"
          aria-label="Graph from node 0 to node 5"
        >
          {e.edges.map(([a, b]) => (
            <path
              key={a + "-" + b}
              d={
                a === 0 && b === 5
                  ? "M30 81 Q215 -62 414 81"
                  : a === 2 && b === 5
                    ? "M131 135 Q360 163 414 81"
                    : "M" + points[a] + "L" + points[b]
              }
              stroke={
                f.visited.includes(a) && f.visited.includes(b)
                  ? "#ff8538"
                  : "#baa08c"
              }
              strokeWidth="2"
              fill="none"
            />
          ))}
          {points.map(([x, y], i) => (
            <g
              className={i === f.node ? "pulse" : ""}
              key={i}
              transform={"translate(" + x + " " + y + ")"}
            >
              <circle
                r="21"
                fill={
                  i === f.node
                    ? "#ffae67"
                    : f.visited.includes(i)
                      ? "#a04518"
                      : "#482e23"
                }
                stroke={i === 5 ? "#ffae67" : "#c68c6b"}
              />
              <text
                y="6"
                textAnchor="middle"
                fill={i === f.node ? "#482e23" : "white"}
              >
                {i}
              </text>
            </g>
          ))}
        </svg>
        <div className="stats">
          Queue <b>{f.queue.join(" → ") || "empty"}</b> Visited{" "}
          <b>{f.visited.join(", ")}</b>
        </div>
      </>
    );
  }
  const f = e.frames[step];
  if ("best" in f)
    return (
      <>
        <div className="cells stairs">
          {[...e.values, 0].map((v, i) => (
            <div
              key={i}
              className={
                i === f.best.length - 1 ? "hot" : i < f.best.length ? "on" : ""
              }
            >
              <small>{i === e.values.length ? "Top" : "Fee " + v}</small>
              <strong>{f.best[i] ?? "?"}</strong>
            </div>
          ))}
        </div>
        <div className="stats">
          {step === 0 ? (
            "Minimum cost to reach each step"
          ) : (
            <>
              Compare{" "}
              <b>
                {f.best[step]} + {e.values[step]}
              </b>{" "}
              and{" "}
              <b>
                {f.best[step - 1]} + {e.values[step - 1]}
              </b>{" "}
              · Keep <b>{f.best[step + 1]}</b>
            </>
          )}
        </div>
      </>
    );
  return (
    <div ref={cells} className="cells moving">
      {e.values.map((v, i) => {
        const current = i === f.mid;
        return (
          <div
            key={i}
            className={current ? "hot" : i >= f.lo && i < f.hi ? "on" : ""}
          >
            <small>{i}</small>
            <strong>{v}</strong>
            <span>
              {current ? (
                <>
                  <ArrowUp />
                  {f.lo === f.hi ? "Found" : i === f.lo ? "Low/mid" : "Mid"}
                </>
              ) : f.lo !== f.hi && (i === f.lo || i === f.hi - 1) ? (
                <>
                  <ArrowUp />
                  {i === f.lo ? "Low" : "Last"}
                </>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
// Index into the displayed pseudocode for the operation represented by a frame.
function codeLine(kind: string, e: Example, step: number) {
  const f = e.frames[step];
  if ("mid" in f)
    return f.lo === f.hi
      ? f.mid === -1
        ? 6
        : 5
      : "target" in e && "values" in e && e.values[f.mid] < e.target
        ? 3
        : 4;
  if ("best" in f) return step === 0 ? 0 : 4;
  if ("visited" in f)
    return step === 0
      ? 0
      : f.node === null
        ? 6
        : f.note.includes("Discover")
          ? 5
          : 2;
  if ("tree" in f)
    return [2, 4, 6][["Preorder", "Inorder", "Postorder"].indexOf(e.name)];
  switch (kind) {
    case "strings":
      return f.note.includes("All pairs") ? 5 : 2;
    case "sorting":
      return step ? 5 : 0;
    case "links":
      return step === e.frames.length - 1 ? 3 : 2;
    case "queue":
      return [2, 3, 4][step];
    case "recursion":
      return f.note.startsWith("0!") ? 1 : 2;
    default:
      return 2;
  }
}
function Viewer({
  idx,
  replay,
  focus,
}: {
  idx: number;
  replay: number;
  focus: (line: number) => void;
}) {
  const d = examples[idx];
  useEffect(() => {
    if (replay) {
      move(0);
      play(true);
    }
  }, [replay]);
  const [n, choose] = useState(0),
    [step, move] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1);
  const e = d.cases[n],
    last = e.frames.length - 1;
  const line = codeLine(d.kind, e, step);
  React.useLayoutEffect(() => focus(line), [line, focus]);
  function go(i: number) {
    play(false);
    move(i);
  }
  useEffect(() => {
    if (!playing) return;
    if (step === last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => move(step + 1), 2100 / speed);
    return () => clearTimeout(timer);
  }, [step, playing, speed, last]);
  useEffect(() => {
    function advance(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          "input,textarea,select,button,a,summary,[contenteditable]",
        )
      )
        return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        go(
          Math.min(
            last,
            Math.max(0, step + (event.key === "ArrowRight" ? 1 : -1)),
          ),
        );
      }
    }
    window.addEventListener("keydown", advance);
    return () => window.removeEventListener("keydown", advance);
  }, [step, last]);
  return (
    <article>
      <div className="bar">
        <h2>
          <ScanLine />
          Visualizer
        </h2>
        <label>
          <select
            aria-label="Example"
            value={n}
            onChange={(ev) => {
              choose(+ev.target.value);
              go(0);
            }}
          >
            {d.cases.map((c, i) => (
              <option value={i} key={i}>
                {c.name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="board">
        <div className="goal">
          {"goal" in e ? (
            e.goal
          ) : d.kind === "search" ? (
            <>
              Find the first <b>{"target" in e && e.target}</b>
            </>
          ) : d.kind === "graph" ? (
            "Can you reach 5 from 0?"
          ) : (
            "Find the cheapest climb"
          )}
        </div>
        <Drawing key={n} e={e} step={step} />
      </div>
      <div className="explain" aria-live="polite">
        <b>Step {step + 1}</b>
        <span className="note" key={n + "-" + step}>
          {e.frames[step].note}
        </span>
      </div>
      <div className="timeline">
        {e.frames.map((_, i) => (
          <button
            key={i}
            aria-label={"Step " + (i + 1)}
            aria-current={step === i ? "step" : undefined}
            className={i <= step ? "lit" : ""}
            onClick={() => go(i)}
          />
        ))}
      </div>
      <div className="controls">
        <button aria-label="Restart" onClick={() => go(0)}>
          <RotateCcw />
        </button>
        <div>
          <button
            aria-label="Previous step"
            disabled={!step}
            onClick={() => go(step - 1)}
          >
            <SkipBack />
          </button>
          <button
            className="play"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => {
              if (step === last) move(0);
              play(!playing);
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Next step"
            disabled={step === last}
            onClick={() => go(step + 1)}
          >
            <SkipForward />
          </button>
        </div>
        <button
          aria-label="Change playback speed"
          onClick={() => rate(speed === 2 ? 0.5 : speed + 0.5)}
        >
          {speed}×
        </button>
      </div>
    </article>
  );
}
function Trace({
  e,
  step,
}: {
  e: Extract<Example, { goal: string }>;
  step: number;
}) {
  const f = e.frames[step];
  const ref = useRef<HTMLDivElement>(null),
    prev = useRef<Record<string, number>>({});
  React.useLayoutEffect(() => {
    if (!ref.current || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const positions: Record<string, number> = {};
    for (const box of ref.current.querySelectorAll<HTMLElement>("[data-box]")) {
      const id = box.dataset.box!,
        x = box.offsetLeft;
      positions[id] = x;
      const dx = prev.current[id] - x;
      if (dx)
        box.animate(
          [
            { transform: "translateX(" + dx + "px)" },
            {
              transform:
                "translate(" + dx / 2 + "px," + (dx > 0 ? -21 : 12) + "px)",
            },
            { transform: "translate(0)" },
          ],
          { duration: 520, easing: "ease-in-out" },
        );
    }
    prev.current = positions;
  }, [step, e]);
  if ("tree" in f) {
    const pts = [
      [205, 22],
      [105, 83],
      [305, 83],
      [55, 144],
      [155, 144],
      [255, 144],
      [355, 144],
    ];
    return (
      <>
        <svg
          className="graph tree"
          viewBox="0 0 410 167"
          aria-label="A has children B and C. B has D and E. C has F and G."
          role="img"
        >
          {pts.slice(1).map((v, i) => (
            <path
              key={i}
              d={"M" + pts[Math.floor(i / 2)] + "L" + v}
              stroke="#bd8a6b"
              strokeWidth={2}
            />
          ))}
          {pts.map(([x, y], i) => {
            const letter = "ABCDEFG"[i],
              active = letter === f.active;
            return (
              <g
                key={letter}
                className={active ? "pulse" : ""}
                transform={"translate(" + x + " " + y + ")"}
              >
                <circle
                  r={19}
                  fill={
                    active
                      ? "#ffae67"
                      : f.seen.includes(letter)
                        ? "#a04518"
                        : "#482e23"
                  }
                  stroke="#c66e35"
                />
                <text
                  y="6"
                  fill={active ? "#482e23" : "white"}
                  textAnchor="middle"
                >
                  {letter}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="stats">{f.seen.split("").join(" → ")}</div>
      </>
    );
  }
  if (e.goal.startsWith("Evaluate "))
    return (
      <div className="callStack" aria-label="Call stack">
        {f.items.map((v, i) => (
          <div
            key={i + "-" + v}
            className={i === f.items.length - 1 ? "topFrame" : ""}
          >
            <span>
              {i === f.items.length - 1
                ? typeof v === "number"
                  ? "Return"
                  : "Active"
                : "Waiting"}
            </span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
    );
  const active = [f.active].flat();
  const linked = e.goal.startsWith("Follow");
  return (
    <div ref={ref} className={"cells trace " + (linked ? "linked" : "")}>
      {f.items.map((v, i) => {
        const id = v + "-" + f.items.slice(0, i).filter((x) => x === v).length;
        return (
          <div
            data-box={id}
            key={id}
            className={active.includes(i) ? "hot" : "on"}
          >
            <small>{f.labels[i] || (f.labels[i] === 0 ? "0" : " ")}</small>
            <strong>{v}</strong>
            <span>{active.includes(i) && <ArrowUp />}</span>
          </div>
        );
      })}
    </div>
  );
}
const parents = [[], [0], [0], [0], [1], [2], [3], [4], [5], [6], [8]];
const topicKeys = ["A", "S", "B", "L", "S", "B", "K", "G", "R", "T", "D"];
const all = checks.flat().length;
const key = "cl.practice.v1";
type Progress = { answers: number[]; samples: string[]; last: number };
function read(): Progress {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "{}");
    if (
      s.answers.length === all &&
      s.answers.every((v: number) => [0, 1, -1].includes(v)) &&
      s.samples.every((id: string) =>
        library.some((x) => x.id === id && x.samples),
      ) &&
      Number.isInteger(s.last) &&
      examples[s.last]
    )
      return s;
  } catch {}
  return { answers: Array(all).fill(0), samples: [], last: 0 };
}
function counts(s: Progress, i: number) {
  return s.answers.slice(i * 3, i * 3 + 3).filter((v) => v === 1).length;
}
function recommend(s: Progress) {
  const retry = s.answers.indexOf(-1);
  if (retry >= 0) return Math.floor(retry / 3);
  const ready = (i: number) => parents[i].every((j) => counts(s, j) === 3);
  if (counts(s, s.last) < 3 && ready(s.last)) return s.last;
  return examples.findIndex((_, i) => counts(s, i) < 3 && ready(i));
}
const lesson = (i: number) => "#learn/" + examples[i].kind;
// Store only a checked public catalog address. No attempt IDs, transcripts or answers.
function resumeItem() {
  try {
    const path = localStorage.getItem("cl.lastPractice");
    const item =
      library.find((t) => path === "#task/" + t.id) ||
      external.find((_, i) => path === "#interview/" + i);
    if (item && path)
      return (
        <a
          className="resumeItem"
          href={practiceURL(
            path.replace("#interview/", "nc").replace("#task/", ""),
          )}
        >
          <BookOpen />
          Return to {item.name}
          <ArrowRight />
        </a>
      );
  } catch {}
  return null;
}
function useFilters(key: string, defaultGroup: string) {
  const [values, update] = useState(() => {
    try {
      const entry = history.state?.labFilters;
      if (
        entry?.key === key &&
        Array.isArray(entry.data) &&
        entry.data.length === 3 &&
        entry.data.every((x: unknown) => typeof x === "string")
      )
        return entry.data as string[];
    } catch {}
    return ["", "", defaultGroup];
  });
  function change(index: number, value: string) {
    const data = values.slice();
    data[index] = value;
    update(data);
    try {
      history.replaceState({ ...history.state, labFilters: { key, data } }, "");
    } catch {}
  }
  return [
    (topic = "") => {
      const data = ["", "", topic];
      update(data);
      try {
        history.replaceState(
          { ...history.state, labFilters: { key, data } },
          "",
        );
      } catch {}
    },
    values[0],
    (v: string) => change(0, v),
    values[1],
    (v: string) => change(1, v),
    values[2],
    (v: string) => change(2, v),
  ] as const;
}
function Road({ s }: { s: Progress }) {
  const done = s.answers.filter((x) => x === 1).length,
    miss = s.answers.filter((x) => x === -1).length;
  const next = recommend(s),
    i = next < 0 ? 0 : next;
  const completed = examples.filter((_, j) => counts(s, j) === 3).length;
  const [compact, toggle] = useState(false);
  const drills = drillProgress();
  return (
    <>
      <div className="summit">
        <Sky />
        <Preferences>
          <Lens />
        </Preferences>
        <div className="summitCopy">
          <div className="eyebrow">
            <i /> Data structures &amp; algorithms
          </div>
          <h1>
            DSA <em>roadmap</em>
          </h1>
          <p>
            {next < 0
              ? "All checks complete. Put your skills to work in the problem library."
              : miss
                ? "Review " +
                  examples[i].name +
                  " and try the question you missed again."
                : done
                  ? "Up next · " +
                    examples[i].name +
                    ". Pick up where you left off."
                  : "Explore 11 topics with interactive diagrams, C++ practice and live voice interviews."}
          </p>
          <div className="heroActions">
            <div className="recommend">
              <a className="submit" href={next < 0 ? "#problems" : lesson(i)}>
                {next < 0
                  ? "Browse problems"
                  : miss
                    ? "Review question"
                    : done
                      ? "Continue learning"
                      : "Start learning"}
                <ArrowRight />
              </a>
            </div>
            {next < 0 ? (
              <a className="ghost" href="#oral/A04">
                <AudioLines />
                Try an interview
              </a>
            ) : (
              <a className="ghost" href="#problems">
                <BookOpen />
                Browse problems
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="road">
        <article className="mapcard">
          <div className="bar">
            <h2>
              <Map />
              Learning path
            </h2>
            <div className="mapTools">
              <small>{completed} of 11 topics complete</small>
              <button
                aria-label={compact ? "Show topic map" : "Show topic list"}
                title={compact ? "Show topic map" : "Show topic list"}
                onClick={() => toggle(!compact)}
              >
                {compact ? <Route /> : <List />}
              </button>
            </div>
          </div>
          <div className={"mapgrid" + (compact ? " compact" : "")}>
            <svg
              aria-hidden="true"
              viewBox="0 0 300 500"
              preserveAspectRatio="none"
            >
              {[
                "M150 50 C150 115 50 85 50 150",
                "M150 50V150",
                "M150 50 C150 115 250 85 250 150",
                "M50 150V250",
                "M150 150V250",
                "M250 150V250",
                "M50 250V350",
                "M150 250V350",
                "M250 250V350",
                "M150 350V450",
              ].map((d, k) => (
                <path
                  key={k}
                  d={d}
                  className={
                    counts(s, parents[k + 1][0]) === 3
                      ? k + 1 === next
                        ? "lit toward"
                        : "lit"
                      : ""
                  }
                />
              ))}
            </svg>
            {examples.map((d, j) => {
              const Icon = icons[j],
                score = counts(s, j),
                wrong = s.answers.slice(j * 3, j * 3 + 3).includes(-1);
              return (
                <a
                  key={d.kind}
                  href={lesson(j)}
                  className={
                    "node " +
                    (wrong
                      ? "retry"
                      : score === 3
                        ? "complete"
                        : j === next
                          ? "current"
                          : "")
                  }
                  aria-label={
                    d.name +
                    " " +
                    score +
                    " of 3" +
                    (wrong ? " review" : j === next ? " recommended" : "")
                  }
                >
                  {score === 3 ? <CircleCheck /> : <Icon />}
                  <div>
                    {d.name}
                    <div className="segments">
                      {[0, 1, 2].map((n) => (
                        <i
                          key={n}
                          className={
                            ["todo", "yes", "no"][
                              s.answers[j * 3 + n] === -1
                                ? 2
                                : s.answers[j * 3 + n]
                            ]
                          }
                        />
                      ))}
                    </div>
                  </div>
                  {compact && (
                    <small>
                      {score} of 3 <ChevronRight />
                    </small>
                  )}
                </a>
              );
            })}
          </div>
        </article>
        <div className="side">
          <aside className="progress">
            {resumeItem()}
            <h2>
              <Target />
              Your progress
            </h2>
            <div className="metrics">
              <svg
                viewBox="0 0 110 110"
                aria-label={done + " correct out of " + all}
              >
                <circle cx="55" cy="55" r="46" />
                <circle
                  cx="55"
                  cy="55"
                  r="46"
                  pathLength="33"
                  strokeDasharray={done + " 33"}
                  transform="rotate(-90 55 55)"
                />
                <text x="55" y="57">
                  {Math.round((done / all) * 100)}%
                </text>
                <text x="55" y="75">
                  checks
                </text>
              </svg>
              <div>
                <p>
                  Correct <b>{done}</b>
                </p>
                <p>
                  Review <b>{miss}</b>
                </p>
                <p>
                  Untried <b>{all - done - miss}</b>
                </p>
              </div>
            </div>
            <a className="summaryRow" href="#problems">
              <BookOpen />
              Sample sets matched <strong>{s.samples.length} / 80</strong>
              <ChevronRight />
            </a>
            <a className="summaryRow" href="#problems">
              <ListChecks />
              Self-marked drills <strong>{drills.length} / 150</strong>
              <ChevronRight />
            </a>
            <Services />
          </aside>
          <aside className="feature">
            <Spirit name="Tide" />
            <small>
              <AudioLines /> Voice interview
            </small>
            <h2>
              Talk through
              <br />
              Two Sum
            </h2>
            <p>Explain your approach and get feedback after each answer.</p>
            <a href="#oral/A04">
              Try an interview <ArrowRight />
            </a>
          </aside>
        </div>
      </div>
    </>
  );
}
const local = location.hostname === "127.0.0.1" && location.port === "5186";
const topics = [...new Set(library.map((x) => x.topic))];
type Task = (typeof library)[number];
type Props = { s: Progress; save: (s: Progress) => void };
import external from "./neetcode.json";
function Coach({ id }: { id: string }) {
  const [text, set] = useState(""),
    [loading, wait] = useState(false);
  return (
    <details className="coach">
      <summary>Qwen2.5 · Local AI hint</summary>
      <p>
        Ollama uses only the lesson or exercise on this Mac. Check the hint
        against the example.
      </p>
      <button
        disabled={loading}
        onClick={async () => {
          wait(true);
          try {
            set(await request("hint", { id }));
          } catch (e) {
            set(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        {loading ? "Thinking…" : "Get a hint"}
      </button>
      <p role="status">{text}</p>
    </details>
  );
}
function Scratch({ id }: { id: string; input?: string }) {
  return (
    <a className="submit" href={practiceURL(id)}>
      Open C++ editor <CodeXml />
    </a>
  );
}
const groups = [...new Set(external.map((t) => t.topic))];
function Interview({ id }: { id: string }) {
  const [done, mark] = useState<number[]>(drillProgress);
  const i = Number(id),
    task = external[i];
  function change(j: number) {
    const a = done.includes(j) ? done.filter((x) => x !== j) : [...done, j];
    mark(a);
    try {
      localStorage.setItem("nc-v1", JSON.stringify(a));
    } catch {}
  }
  if (task)
    return (
      <>
        <div className="intro">
          <a href="#problems">
            <ArrowLeft />
            Problems
          </a>
          <h1>{task.name}</h1>
          <p>
            {task.topic} · {task.level}
          </p>
        </div>
        <div className="layout">
          <article>
            <section>
              <h2>Local exercise</h2>
              <p>{task.text}</p>
              <Scratch id={"nc" + i} />
            </section>
          </article>
          <aside>
            <section>
              <h2>Practice tools</h2>
              <Coach id={"nc" + i} />
              <Invite
                id={"nc" + i}
                label={done.includes(i) ? "Interview me" : "Practice interview"}
              />
              <button className="submit" onClick={() => change(i)}>
                {done.includes(i) ? "Completed · Undo" : "Mark complete"}
                <Check />
              </button>
              <a className="browse" href={practiceURL("nc" + ((i + 1) % 150))}>
                Next problem <ArrowRight />
              </a>
              <a
                href={"https://neetcode.io" + task.path}
                target="_blank"
                rel="noopener noreferrer"
              >
                Original problem on NeetCode ↗
              </a>
              <p>
                This offline exercise uses an original brief. The full
                specification, examples and official judge require internet
                access.
              </p>
            </section>
          </aside>
        </div>
      </>
    );
  return null;
}
function Learn({
  idx,
  s,
  save,
  selected,
}: Props & { idx: number; selected?: number }) {
  const d = examples[idx],
    answers = s.answers.slice(idx * 3, idx * 3 + 3);
  const [num, set] = useState(
    selected !== undefined && [0, 1, 2].includes(selected)
      ? selected
      : answers.includes(-1)
        ? answers.indexOf(-1)
        : Math.max(0, answers.indexOf(0)),
  );
  const [choice, pick] = useState(-1),
    [checked, check] = useState(false),
    [line, focus] = useState(0),
    [code, show] = useState(false),
    [replay, run] = useState(0);
  const question = checks[idx][num],
    correct = choice === question.correct;
  const next = [1, 2].map((x) => (x + num) % 3).find((i) => answers[i] !== 1);
  const recommended = recommend(s);
  function change(i: number) {
    pick(-1);
    check(false);
    set(i);
  }
  const practice = "#problems/" + topicKeys[idx];
  return (
    <>
      <div className="intro lessonIntro">
        <Spirit
          name={companion()}
          mood={checked ? (correct ? "celebrate" : "encourage") : "idle"}
        />
        <a href="#roadmap">
          <ArrowLeft />
          Roadmap
        </a>
        <h1>{d.name}</h1>
        <p>{d.intro}</p>
      </div>
      <div className="layout">
        <div>
          <Viewer idx={idx} replay={replay} focus={focus} />
          <a className="browse" href={practice}>
            <BookOpen /> Related problems <ArrowRight />
          </a>
        </div>
        <aside>
          <div className="switch">
            <button aria-pressed={!code} onClick={() => show(false)}>
              <Lightbulb />
              Quick check
            </button>
            <button aria-pressed={code} onClick={() => show(true)}>
              <CodeXml />
              Pseudocode
            </button>
          </div>
          {code ? (
            <section>
              <h2>{d.name}</h2>
              <p>{d.strategy}</p>
              <pre className="liveCode">
                {d.code.split("\n").map((text, i) => (
                  <span key={i} aria-current={line === i ? "step" : undefined}>
                    <b aria-hidden="true">{i + 1}</b>
                    {text}
                  </span>
                ))}
              </pre>
              <p>{d.cost}</p>
            </section>
          ) : (
            <section>
              <div className="steps">
                {answers.map((a, i) => (
                  <button
                    key={i}
                    onClick={() => change(i)}
                    aria-pressed={num === i}
                  >
                    {i + 1} {a === 1 ? "✓" : a === -1 ? "↻" : ""}
                  </button>
                ))}
              </div>
              <h2>{question.question}</h2>
              <div className="answers">
                {question.choices.map((v, i) => (
                  <button
                    key={v}
                    disabled={checked}
                    aria-pressed={choice === i}
                    onClick={() => pick(i)}
                  >
                    <b>{"ABC"[i]}</b>
                    {v}
                    {choice === i ? <CircleCheck /> : <i />}
                  </button>
                ))}
              </div>
              {checked && (
                <p role="status">
                  <b>{correct ? "Correct!" : "Try again."}</b>{" "}
                  {question.feedback[choice]}
                </p>
              )}
              {checked && !correct && (
                <button
                  className="review"
                  onClick={() => {
                    run((r) => r + 1);
                    document
                      .querySelector("article")
                      ?.scrollIntoView({ block: "center" });
                  }}
                >
                  <Play />
                  Replay example
                </button>
              )}
              <button
                className="submit"
                disabled={choice < 0}
                onClick={() => {
                  if (!checked) {
                    check(true);
                    const a = [...s.answers];
                    a[idx * 3 + num] = correct ? 1 : -1;
                    save({ ...s, answers: a, last: idx });
                  } else if (!correct) change(num);
                  else if (next !== undefined) change(next);
                  else
                    location.hash =
                      recommended < 0 ? practice : lesson(recommended);
                }}
              >
                {!checked
                  ? "Check answer"
                  : !correct
                    ? "Try again"
                    : next !== undefined
                      ? "Next question"
                      : recommended < 0
                        ? "Practice problems"
                        : "Next · " + examples[recommended].name}
                <ArrowRight />
              </button>
              <Coach key={num} id={d.kind} />
              <Invite
                id={d.kind + "-" + num}
                label={
                  correct && checked ? "Interview me" : "Practice interview"
                }
              />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
function Library({ s, filter }: { s: Progress; filter: string }) {
  const [clearFilters, search, set, level, difficulty, group, choose] =
    useFilters(
      "library:" + filter,
      library.find((t) => t.id[0] === filter)?.topic || "",
    );
  const done = drillProgress(),
    selectTopic = clearFilters;
  const rows = [
    ...library.map((t) => ({
      ...t,
      href: practiceURL(t.id),
      format: t.variant ? "Practice variant" : "C++ judge",
      completed: s.samples.includes(t.id),
    })),
    ...external.map((t, j) => ({
      ...t,
      id: "N" + String(j + 1).padStart(3, "0"),
      href: practiceURL("nc" + j),
      format: "NeetCode · Self-check",
      completed: done.includes(j),
    })),
  ]
    .filter(
      (t) =>
        (!level || level === t.level) &&
        (!group || group === t.topic) &&
        [t.id, t.name, t.topic, t.format]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "en", { numeric: true }) ||
        a.id.localeCompare(b.id),
    );
  return (
    <>
      <div className="hero maphero">
        <Aurora />
        <Wave />
        <div>
          <h1>
            Problem <span>library</span>
          </h1>
          <p>
            230 exercises · 60 judged in C++, 20 practice variants and 150
            self-checks.
          </p>
        </div>
      </div>
      <details className="tracks">
        <summary>Explore interview topics</summary>
        {[
          [0],
          [1, 5],
          [3, 2, 4],
          [6],
          [7, 9, 8],
          [10, 12],
          [11, 13, 14, 15, 16],
          [17],
        ].map((list, k) => (
          <div key={k}>
            {list.map((j) => (
              <button
                key={j}
                onClick={() => {
                  selectTopic(groups[j]);
                  document.querySelector(".filters")?.scrollIntoView();
                }}
              >
                {groups[j]}{" "}
                <small>
                  {done.filter((v) => external[v].topic === groups[j]).length}/
                  {external.filter((t) => t.topic === groups[j]).length}
                </small>
              </button>
            ))}
          </div>
        ))}
      </details>
      <div className="filters">
        <input
          type="search"
          aria-label="Search problems"
          placeholder="Search by title, topic or ID"
          value={search}
          onChange={(e) => set(e.target.value)}
        />
        <select
          value={group}
          aria-label="Topic"
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All topics</option>
          {[...new Set([...topics, ...groups])].sort().map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Difficulty"
          value={level}
          onChange={(e) => difficulty(e.target.value)}
        >
          <option value="">All levels</option>
          {["Easy", "Medium", "Hard"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <article className="catalog">
        <div className="bar">
          <h2>
            <ListChecks />
            {rows.length} of 230 problems
          </h2>
          <small>
            {s.samples.length} sample sets matched · {done.length} self-checks
            complete
          </small>
        </div>
        {rows.length === 0 && (
          <div className="noResults">
            <h2>No matching exercises</h2>
            <p>Try another topic, title or difficulty.</p>
            <button className="ghost" onClick={() => clearFilters()}>
              Reset filters
            </button>
          </div>
        )}
        {rows.map((t) => (
          <a href={t.href} key={t.id}>
            <small>{t.id}</small>
            <div>
              {t.name}
              <small>
                {t.topic}
                {" · "}
                {t.format}
              </small>
            </div>
            <span className={t.level}>{t.level}</span>
            {t.completed ? <CircleCheck /> : <ChevronRight />}
          </a>
        ))}
      </article>
    </>
  );
}
function matches(t: Task, n: number, v: string) {
  const [raw, expected] = t.samples[n],
    text = v.trim().split(/\s+/).join(" ");
  if (text === expected.trim().split(/\s+/).join(" ")) return true;
  if (!["A04", "A05"].includes(t.id) || !/^\d+ \d+$/.test(text)) return false;
  const [, target, ...a] = raw.split(/\s+/).map(Number),
    [i, j] = text.split(" ").map(Number);
  return (
    i !== j &&
    i < a.length &&
    j < a.length &&
    (t.id === "A04" ? a[i] + a[j] : Math.abs(a[i] - a[j])) === target
  );
}
function Problem({ t, s, save }: Props & { t: Task }) {
  const [values, set] = useState(t.samples.map(() => "")),
    [checked, check] = useState(false);
  const results = values.map((v, i) => matches(t, i, v)),
    ok = results.every(Boolean);
  const next =
    library.find(
      (a) => a.topic === t.topic && a.id !== t.id && !s.samples.includes(a.id),
    ) || library.find((a) => a.id !== t.id && !s.samples.includes(a.id));
  const slug =
    t.id === "A04"
      ? "two-sum"
      : t.id === "A05"
        ? "pair-difference"
        : t.id.toLowerCase();
  const related =
    t.id[0] === "Q"
      ? 6
      : t.id === "S04"
        ? 4
        : t.id === "B01"
          ? 0
          : t.id[0] === "B" && ["B02", "B04", "B07", "B08"].includes(t.id)
            ? 5
            : topicKeys.indexOf(t.id[0]);
  return (
    <>
      <div className="intro">
        <a href="#problems">
          <ArrowLeft />
          All problems
        </a>
        <h1>{t.name}</h1>
        <p>
          {t.id} · {t.level} · {t.topic}·{" "}
          {t.variant ? "Practice variant" : "C++ judge"}
        </p>
      </div>
      <div className="layout">
        <article>
          <section>
            <h2>Predict the output</h2>
            <p>{t.text}</p>
            {t.samples.map(([input, expected], i) => (
              <div key={i}>
                <small>Sample input {i + 1}</small>
                <pre>{input}</pre>
                <input
                  aria-label={"Output " + (i + 1)}
                  placeholder="Your output"
                  value={values[i]}
                  onChange={(e) => {
                    check(false);
                    set(values.map((v, j) => (i === j ? e.target.value : v)));
                  }}
                />
                {checked && (
                  <p>{results[i] ? "Matched ✓" : "Try again. " + t.hint}</p>
                )}
                <details>
                  <summary>Show sample output</summary>
                  <pre>{expected}</pre>
                </details>
              </div>
            ))}
            <button
              className="submit"
              disabled={values.some((v) => !v.trim())}
              onClick={() => {
                check(true);
                if (ok && !s.samples.includes(t.id))
                  save({ ...s, samples: [...s.samples, t.id] });
              }}
            >
              Check outputs
              <Check />
            </button>
            {checked && ok && (
              <a
                className="browse"
                href={next ? practiceURL(next.id) : "#roadmap"}
              >
                Samples matched · {next ? "Next — " + next.name : "Roadmap"}
                <ArrowRight />
              </a>
            )}
          </section>
        </article>
        <aside>
          <section>
            <h2>Practice tools</h2>
            <a className="browse" href={lesson(related)}>
              Review {examples[related].name}
              <ArrowRight />
            </a>
            <details>
              <summary>Show hint</summary>
              <p>{t.hint}</p>
            </details>
            <Coach id={t.id} />
            <Invite
              id={t.id}
              label={checked && ok ? "Interview me" : "Practice interview"}
            />
            {local && !t.variant ? (
              <a className="submit" href={"/solve/" + slug}>
                Open C++ editor <CodeXml />
              </a>
            ) : (
              <>
                <Scratch id={t.id} input={t.samples[0][0]} />
                <details>
                  <summary>C++17 starter</summary>
                  <pre>{t.starter}</pre>
                </details>
              </>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
function Lab() {
  const [route, set] = useState(location.hash),
    [s, update] = useState(read),
    [persistent, stored] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  function save(state: Progress) {
    update(state);
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      stored(false);
    }
  }
  useEffect(() => {
    function change() {
      set(location.hash);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [page, id] = route.split("/"),
    t = library.find((t) => t.id === id),
    idx = examples.findIndex((d) => d.kind === id);
  useEffect(() => {
    if (
      (page === "#task" && t) ||
      (page === "#interview" && /^\d+$/.test(id) && external[Number(id)])
    ) {
      try {
        localStorage.setItem("cl.lastPractice", page + "/" + id);
      } catch {}
    }
  }, [page, id, t]);
  const props = { s, save };
  return (
    <>
      <header>
        <div className="wrap">
          <a href="#roadmap">
            <div className="brand">
              <svg viewBox="0 0 36 36" width="36" aria-hidden="true">
                {[0, 8, 16].map((y, i) => (
                  <path
                    key={y}
                    transform={"translate(0 " + y + ")"}
                    fill={["#ff8538", "#df5423", "#85381c"][i]}
                    d="M1 10 L18 1 35 10 28 14 18 9 8 14Z"
                  />
                ))}
              </svg>
              CognitiveLearn
            </div>
          </a>
          <div className="links">
            <a
              href="#roadmap"
              aria-current={
                !page || page === "#learn" || page === "#roadmap"
                  ? "page"
                  : undefined
              }
            >
              <Map />
              Roadmap
            </a>
            <a
              href="#problems"
              aria-current={
                page === "#problems" ||
                page === "#interview" ||
                page === "#task"
                  ? "page"
                  : undefined
              }
            >
              <BookOpen />
              Problems <b>230</b>
            </a>
            <a
              href="#history"
              aria-current={
                page === "#history" || page === "#oral" ? "page" : undefined
              }
            >
              Interviews
            </a>
            {local && (
              <a href="/solve/two-sum">
                <CodeXml />
                C++
              </a>
            )}
          </div>
          <div className="utilities">
            <Navigator />
            <button
              title="How to use"
              aria-label="How to use"
              onClick={() => dialog.current?.showModal()}
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" key={route}>
        {page === "#oral" && id ? (
          <Oral id={id} />
        ) : page === "#history" ? (
          <Archives />
        ) : page === "#interview" ? (
          /^\d+$/.test(id) && external[Number(id)] ? (
            <Interview id={id} />
          ) : (
            <Library s={s} filter="" />
          )
        ) : page === "#task" && t ? (
          <Problem t={t} {...props} />
        ) : page === "#learn" && idx >= 0 ? (
          <Learn idx={idx} selected={Number(route.split("/")[2])} {...props} />
        ) : page === "#problems" ? (
          <Library s={s} filter={id} />
        ) : (
          <Road s={s} />
        )}
        <footer>
          {page === "#oral" || page === "#history"
            ? "Local interview · Practice feedback only"
            : persistent
              ? "Progress saved in this browser"
              : "Storage unavailable · Progress lasts for this session · Ungraded practice"}
        </footer>
      </main>
      <dialog ref={dialog}>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h2>How to use the lab</h2>
        <p>
          Follow the branches or choose any topic. Each segment represents one
          quick check. Mint means correct and amber means review.
        </p>
        <p>
          Press play or step through the example. Use the timeline to jump
          between states. Check your answer and use the feedback to try again.
        </p>
        <p>
          Problems lets you predict sample outputs. The last two exercises per
          topic are practice alternatives to private reassessments. Your sample
          progress is separate from classroom grades.
        </p>
        <p>
          Use Practice interview to explain a solution in English. Choose 2 to 5
          questions. Only submitted answers can be saved, and only when you
          enable saving. Find them under Interviews.
        </p>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Lab />);
