import { useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import "./lesson.css";

type Frame = {
  note: string;
  lo?: number;
  hi?: number;
  mid?: number;
  node?: number | null;
  visited?: number[];
  queue?: number[];
  best?: number[];
};
type Example = {
  name: string;
  values?: number[];
  target?: number | null;
  start?: number;
  edges?: [number, number][];
  frames: Frame[];
};
export type Guide = {
  title: string;
  intro: string;
  question: string;
  choices: string[];
  correct: number;
  explanation: string;
  strategy?: string;
  kind?: "search" | "graph" | "stairs";
  cases?: Example[];
  code?: string;
  cost?: string;
};
const points = [
  [28, 80],
  [100, 28],
  [100, 132],
  [177, 80],
  [246, 80],
  [314, 80],
];
function Picture({
  kind,
  example: e,
  frame: f,
}: {
  kind: Guide["kind"];
  example: Example;
  frame: Frame;
}) {
  if (kind === "graph") {
    const visited = f.visited ?? [],
      queue = f.queue ?? [];
    return (
      <>
        <b>
          Start {e.start} ·{" "}
          {e.target == null
            ? "Count reachable stations"
            : "Reach " + e.target + "?"}
        </b>
        <svg
          className="walkGraph"
          viewBox="0 0 342 160"
          role="img"
          aria-label={
            "Undirected edges " +
            e.edges?.map(([a, b]) => a + " to " + b).join(", ") +
            ". Current vertex " +
            (f.node ?? "none")
          }
        >
          {e.edges?.map(([a, b]) => (
            <line
              key={a + "-" + b}
              x1={points[a][0]}
              y1={points[a][1]}
              x2={points[b][0]}
              y2={points[b][1]}
              stroke={a === f.node || b === f.node ? "#957233" : "#acccc4"}
              strokeWidth="3"
            />
          ))}
          {points.map(([x, y], i) => (
            <g key={i}>
              {i === e.target && (
                <circle
                  cx={x}
                  cy={y}
                  r={24}
                  stroke="#45558d"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  fill="none"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={18}
                fill={
                  i === f.node
                    ? "#ffd576"
                    : visited.includes(i)
                      ? "#086958"
                      : "#fff"
                }
                stroke="#41766b"
                strokeWidth={i === f.node ? 3 : 1}
              />
              <text
                x={x}
                y={y + 6}
                textAnchor="middle"
                fontWeight="700"
                fill={i !== f.node && visited.includes(i) ? "white" : "#143d37"}
              >
                {i}
              </text>
            </g>
          ))}
        </svg>
        <div>Visited · {visited.join(", ")}</div>
        <div>Queue · {queue.join(" → ") || "Empty"}</div>
      </>
    );
  }
  const a = e.values ?? [];
  if (kind === "stairs") {
    const best = f.best ?? [];
    return (
      <>
        <b>Pay when leaving a stair</b>
        <div className="walkCells stairCells">
          {[...a, 0].map((v, i) => (
            <div
              key={i}
              className={
                best.length - 1 === i ? "focus" : i < best.length ? "known" : ""
              }
            >
              <span>{i === a.length ? "Top" : "#" + i}</span>
              <b>{i === a.length ? "—" : v}</b>
              <strong>{best[i] ?? "?"}</strong>
            </div>
          ))}
        </div>
        <div>Middle · fee to leave</div>
        <div>Bottom · lowest cost to arrive</div>
      </>
    );
  }
  return (
    <>
      <b>Find the first {e.target}</b>
      {a.length ? (
        <div className="walkCells">
          {a.map((v, i) => (
            <div
              key={i}
              className={
                i === f.mid ? "focus" : i >= f.lo! && i < f.hi! ? "known" : ""
              }
            >
              <span>{i}</span>
              <b>{v}</b>
              <span>
                {i === f.mid ? (f.lo === f.hi ? "first" : "mid") : ""}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p>Empty sequence</p>
      )}
      <div>
        Low {f.lo} · High {f.hi} (exclusive)
      </div>
      <div>
        Search interval [{f.lo}, {f.hi})
      </div>
    </>
  );
}
function Walk({ data }: { data: Guide }) {
  const [index, choose] = useState(0),
    [step, move] = useState(0);
  const example = data.cases![index],
    frame = example.frames[step];
  return (
    <div className="walk">
      <div className="walkCases" role="group" aria-label="Example">
        {data.cases!.map((ex, i) => (
          <button
            key={i}
            aria-pressed={index === i}
            onClick={() => {
              choose(i);
              move(0);
            }}
          >
            {ex.name}
          </button>
        ))}
      </div>
      <div className="walkCanvas">
        <Picture kind={data.kind} example={example} frame={frame} />
      </div>
      <div className="walkMoves">
        <button
          aria-label="Previous step"
          disabled={step === 0}
          onClick={() => move(step - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          Step {step + 1} of {example.frames.length}
        </span>
        <button
          aria-label="Next step"
          disabled={step === example.frames.length - 1}
          onClick={() => move(step + 1)}
        >
          <ChevronRight />
        </button>
        <button aria-label="Restart example" onClick={() => move(0)}>
          <RotateCcw />
        </button>
      </div>
      <p aria-live="polite" aria-atomic="true">
        {frame.note}
      </p>
    </div>
  );
}
export function Lesson({ data: d, hints }: { data: Guide; hints: string[] }) {
  const [choice, select] = useState<number>();
  return (
    <div className="guided">
      <div className="guideCard">
        <small>01 · Prerequisite</small>
        <h3>{d.title}</h3>
        <p>{d.intro}</p>
        <b>{d.question}</b>
        <div className="walkCases" role="group" aria-label="Warm-up choices">
          {d.choices.map((v, i) => (
            <button
              key={i}
              aria-pressed={choice === i}
              onClick={() => select(i)}
            >
              {v}
            </button>
          ))}
        </div>
        <div role="status">
          {choice !== undefined && (
            <p>
              <b>{choice === d.correct ? "Correct." : "Try again."}</b>{" "}
              {d.explanation}
            </p>
          )}
        </div>
        <div className="guideNote">{hints[0]}</div>
      </div>
      {d.cases && (
        <div className="guideCard">
          <small>02 · Strategy</small>
          <p>{d.strategy}</p>
          <Walk data={d} />
          <div className="guideNote">{hints[1]}</div>
        </div>
      )}
      {d.code && (
        <div className="guideCard">
          <small>03 · Pseudocode</small>
          <pre>{d.code}</pre>
          <p>{d.cost}</p>
          <div className="guideNote">{hints[2]}</div>
        </div>
      )}
    </div>
  );
}
