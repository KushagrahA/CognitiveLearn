import { useEffect, useState, useRef } from "react";
import { request } from "./Classroom";
import "./studio.css";
import { Lesson, type Guide } from "./Lesson";
type Document = {
  title: string;
  description: string;
  starter: string;
  hints: string[];
  reason: string;
  extra: string[];
};
type Revision = {
  number: number;
  author: string;
  reviewer?: string;
  status: string;
  note?: string;
  reason: string;
  at: number;
  mine: boolean;
};
type RecordData = {
  lesson?: Guide;
  tasks: { slug: string; title: string; purpose: string; awaiting?: boolean }[];
  published: Document;
  document: Document;
  active: number;
  pending_review: boolean;
  generation: number;
  draft?: Revision;
  locked: boolean;
  frozen: boolean;
  history: Revision[];
  samples: { input: string; expected: string }[];
  private: string[];
};
export function Studio({
  csrf,
  role,
  expired,
}: {
  csrf: string;
  role: string;
  expired: () => void;
}) {
  const [slug, select] = useState(() => {
      const task = new URLSearchParams(location.search).get("task") ?? "";
      return /^(?:[abdgklqrst]0[1-8]|two-sum|pair-budget|pair-difference)$/.test(
        task,
      )
        ? task
        : "two-sum";
    }),
    [record, set] = useState<RecordData>(),
    [doc, edit] = useState<Document>(),
    [note, comment] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [past, inspect] = useState<number>();
  const seq = useRef(0);
  const endpoint = "problems/" + slug;
  async function refresh(action?: string) {
    const id = ++seq.current;
    say("");
    wait(true);
    try {
      if (action && record)
        await request(
          endpoint,
          "POST",
          {
            generation: record.generation,
            revision: record.draft?.number,
            action,
            document: action === "save" ? doc : undefined,
            note,
          },
          csrf,
        );
      const data: RecordData = await request(endpoint);
      if (seq.current !== id) return;
      set(data);
      edit(data.document);
      inspect(undefined);
      comment("");
      if (action)
        say(
          (
            {
              save: "Draft saved.",
              test: "Reference and rejection checks passed.",
              submit: "Sent for independent review.",
              reject: "Changes requested. Start a new revision.",
              approve: "Approved. Publication is a separate step.",
              publish:
                "Published to this class. Prior submissions remain available.",
              freeze: "New submissions paused.",
              discard: "Draft archived.",
            } as Record<string, string>
          )[action],
        );
    } catch (e) {
      if (seq.current === id) {
        if ([401, 403].includes((e as { status: number }).status)) {
          set(undefined);
          edit(undefined);
          expired();
        }
        say(String(e));
      }
    } finally {
      if (seq.current === id) wait(false);
    }
  }
  useEffect(() => {
    set(undefined);
    edit(undefined);
    void refresh();
    return () => {
      seq.current++;
    };
  }, [slug]);
  const draft = record?.draft;
  const dirty = JSON.stringify(doc) !== JSON.stringify(record?.document);
  const editable =
    !record?.locked &&
    (!draft || (draft.mine && ["draft", "tested"].includes(draft.status)));
  const reviewer = role === "reviewer" && !draft?.mine;
  const confirmLoss = () => !dirty || confirm("Discard the unsaved changes?");
  function button(action: string, text: string, disabled = false) {
    return (
      <button
        type="button"
        disabled={busy || disabled}
        className={
          action === "freeze" || action === "reject" ? "caution" : "advance"
        }
        onClick={() => {
          if (
            ["publish", "freeze", "discard"].includes(action) &&
            !confirm(text + " for this class?")
          )
            return;
          void refresh(action);
        }}
      >
        {text}
      </button>
    );
  }
  async function view(n: number) {
    if (!confirmLoss()) return;
    const id = ++seq.current;
    wait(true);
    try {
      const data = await request(endpoint + "/versions/" + n);
      if (seq.current === id) {
        edit(data);
        inspect(n);
        say(
          "Viewing revision " +
            n +
            ". Save as a new draft to restore its content.",
        );
      }
    } catch (e) {
      if ([401, 403].includes((e as { status: number }).status)) expired();
      say(String(e));
    } finally {
      if (seq.current === id) wait(false);
    }
  }
  return (
    <section className="studio">
      <div className="studioTools">
        <a href="/staff">← Staff dashboard</a>
        <button
          disabled={busy}
          onClick={() => {
            if (confirmLoss()) void refresh();
          }}
        >
          Refresh
        </button>
      </div>
      {role === "instructor" && (
        <p>
          <a href="/staff/quality">← Curriculum quality</a>
        </p>
      )}
      <h1>Problem studio</h1>
      {message && (
        <p className="studioNotice" role="status">
          {message}
        </p>
      )}
      {record && doc && (
        <>
          <div className="studioTools">
            <select
              aria-label="Choose problem"
              disabled={busy}
              value={slug}
              onChange={(e) => {
                if (confirmLoss()) select(e.target.value);
              }}
            >
              {[...record.tasks]
                .sort((a, b) => Number(!!b.awaiting) - Number(!!a.awaiting))
                .map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.awaiting ? "In review · " : ""}
                    {t.title}
                    {t.purpose !== "direct" ? " · Reserved" : ""}
                  </option>
                ))}
            </select>
            <b>
              {record.frozen
                ? "Paused"
                : record.pending_review
                  ? "Staff review"
                  : "Live"}{" "}
              · v{record.active}
            </b>
          </div>
          {record.locked && (
            <p>Study content is locked. This class is read-only.</p>
          )}
          <div className="studioGrid">
            <div className="card">
              <small>
                {past
                  ? "Inspecting v" + past
                  : draft
                    ? "v" +
                      draft.number +
                      " · " +
                      draft.status +
                      " · " +
                      draft.author
                    : "New revision"}
                {dirty ? " · Unsaved" : ""}
              </small>
              <fieldset disabled={!editable || busy}>
                <label>
                  Problem title
                  <input
                    maxLength={100}
                    value={doc.title}
                    onChange={(e) => edit({ ...doc, title: e.target.value })}
                  />
                </label>
                <label>
                  Statement
                  <textarea
                    rows={5}
                    value={doc.description}
                    onChange={(e) =>
                      edit({ ...doc, description: e.target.value })
                    }
                  />
                </label>
                <label>
                  C++17 starter
                  <textarea
                    className="studioCode"
                    spellCheck={false}
                    rows={9}
                    value={doc.starter}
                    onChange={(e) => edit({ ...doc, starter: e.target.value })}
                  />
                </label>
                {doc.hints.map((h, i) => (
                  <label key={i}>
                    Hint {i + 1}
                    <textarea
                      rows={2}
                      value={h}
                      onChange={(e) =>
                        edit({
                          ...doc,
                          hints: doc.hints.map((v, j) =>
                            j === i ? e.target.value : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Correction explained to learners
                  <textarea
                    value={doc.reason}
                    placeholder="What changed and why? Keep private cases out of this note."
                    onChange={(e) => edit({ ...doc, reason: e.target.value })}
                  />
                </label>
                <details>
                  <summary>
                    Private tests · {record.private.length + doc.extra.length}{" "}
                    cases
                  </summary>
                  <p>
                    Only staff can see these inputs. The built-in checker
                    calculates answers. Keep the existing input contract.
                  </p>
                  {record.private.map((v, i) => (
                    <pre key={i}>{v}</pre>
                  ))}
                  {doc.extra.map((v, i) => (
                    <div key={i}>
                      <label>
                        Additional input {i + 1}
                        <textarea
                          value={v}
                          onChange={(e) =>
                            edit({
                              ...doc,
                              extra: doc.extra.map((a, j) =>
                                i === j ? e.target.value : a,
                              ),
                            })
                          }
                        />
                      </label>
                      <button
                        onClick={() =>
                          edit({
                            ...doc,
                            extra: doc.extra.filter((_, j) => i !== j),
                          })
                        }
                      >
                        Remove input
                      </button>
                    </div>
                  ))}
                  {doc.extra.length <
                    Math.min(
                      4,
                      12 - record.private.length - record.samples.length,
                    ) && (
                    <button
                      onClick={() =>
                        edit({ ...doc, extra: [...doc.extra, ""] })
                      }
                    >
                      Add private test
                    </button>
                  )}
                </details>
              </fieldset>
              <div className="studioActions">
                {editable &&
                  button(
                    "save",
                    "Save draft",
                    !dirty || doc.reason.trim().length < 8,
                  )}
                {draft?.mine &&
                  draft.status === "draft" &&
                  button("test", "Test revision", dirty || !!past)}
                {draft?.mine &&
                  draft.status === "tested" &&
                  button("submit", "Submit for review", dirty || !!past)}
                {draft?.mine &&
                  ["draft", "tested", "review"].includes(draft.status) &&
                  button("discard", "Discard draft", !!past)}
              </div>
              {reviewer &&
                !record.locked &&
                draft &&
                ["review", "approved"].includes(draft.status) &&
                !past && (
                  <>
                    <p>
                      Check the wording, starter, constraints, hints and private
                      tests before approval. Confirm the existing skill and
                      checker still apply.
                    </p>
                    <label>
                      Independent review
                      <textarea
                        value={note}
                        onChange={(e) => comment(e.target.value)}
                      />
                    </label>
                    <div className="studioActions">
                      {draft.status === "review"
                        ? button(
                            "approve",
                            "Approve revision",
                            note.trim().length < 8,
                          )
                        : button("publish", "Publish revision")}
                      {button(
                        "reject",
                        "Request changes",
                        note.trim().length < 8,
                      )}
                    </div>
                  </>
                )}
            </div>
            <div>
              <div className="card">
                <small>Student preview</small>
                <h2>{doc.title}</h2>
                <p style={{ whiteSpace: "pre-wrap" }}>{doc.description}</p>
                {slug.includes("-") ||
                slug === "balance" ||
                slug === "relay" ? (
                  <p>
                    Read n and target, then n values. Return two distinct
                    zero-based indices or NONE.
                  </p>
                ) : null}
                {record.samples.map((r, i) => (
                  <pre key={i}>
                    {r.input}→ {r.expected}
                  </pre>
                ))}
                <details>
                  <summary>Starter and hints</summary>
                  <pre>{doc.starter}</pre>
                  {doc.hints.map((v, i) => (
                    <p key={i}>
                      {i + 1}. {v}
                    </p>
                  ))}
                </details>
                {record.lesson && (
                  <details>
                    <summary>Preview guided practice</summary>
                    <Lesson key={slug} data={record.lesson} hints={doc.hints} />
                  </details>
                )}
              </div>
              <div className="card">
                <h2>Version history</h2>
                {record.history.map((r) => (
                  <div className="versionRow" key={r.number}>
                    <button disabled={busy} onClick={() => view(r.number)}>
                      v{r.number} · {r.status}
                    </button>
                    <small>
                      {r.author} · {new Date(r.at * 1000).toLocaleString()}
                    </small>
                    <p>{r.reason}</p>
                    {r.note && (
                      <p>
                        {r.reviewer} · {r.note}
                      </p>
                    )}
                  </div>
                ))}
                <button disabled={busy} onClick={() => view(1)}>
                  v1 · Original
                </button>
                {role === "reviewer" && !record.frozen && !record.locked && (
                  <div className="versionRow">
                    <p>
                      Pause this problem while a correction is reviewed.
                      Existing results stay visible.
                    </p>
                    {button("freeze", "Pause problem", dirty || !!past)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
