import { get, visible, lessons, names, parents } from './bank.mjs'
import { buildReasoningContext, buildDeterministicExplanation } from './slm-reasoner.mjs'

const DAY = 86400000

export function blank() {
  return { version: 0, history: [], queue: [], reviews: [], rounds: [], phase: 'home', note: null, probeLog: [] }
}

const hit = (h, c) => h.filter(r => r.c === c)
const rate = h => (1 + h.filter(r => r.ok).length) / (2 + h.length)

/**
 * Rank prerequisite candidates up to 2 hops from topic.
 * Heuristic: 0.55 * E + 0.35 * W + 0.10 / (1 + D)
 * Never displayed as a probability.
 */
export function rank(h, topic) {
  const missed = h.filter(r => !r.ok && r.c === topic).slice(-6)
  const distance = new Map([[topic, 0]])
  for (const [c, d] of distance) {
    if (d < 2) {
      for (const k of parents[c]) {
        if (!distance.has(k)) distance.set(k, d + 1)
      }
    }
  }
  return [...distance].map(([c, d]) => {
    const ch = hit(h, c)
    const evidence = missed.filter(r => r.signal === c)
    const evidenceScore = Math.min(1, evidence.length / 3)
    const weaknessScore = 1 - rate(ch)
    const distanceScore = 0.1 / (d + 1)
    const score = 0.55 * evidenceScore + 0.35 * weaknessScore + distanceScore
    return {
      c,
      name: names[c],
      distance: d,
      score,
      count: evidence.length,
      evidenceScore,
      weaknessScore,
      distanceScore,
      attempts: ch.length,
      correct: ch.filter(r => r.ok).length,
      evidenceIds: evidence.map(r => r.id),
    }
  }).sort((a, b) => b.score - a.score || a.c - b.c)
}

/**
 * Build evidence-linked reasoning context & reviewed fallback explanation
 * for the current state. Contains zero answer keys or future items.
 */
export function buildEvidenceSummary(s) {
  if (s.topic == null || s.focus == null) return null
  const rankedCandidates = rank(s.history, s.topic)
  const missedOnTopic = s.history.filter(r => !r.ok && r.c === s.topic).slice(-6)
  const supportingEvidence = missedOnTopic.map(r => ({
    id: r.id,
    c: r.c,
    conceptName: names[r.c],
    signalName: names[r.signal] || names[r.c],
    kind: r.kind,
  }))
  const candidateIds = new Set(rankedCandidates.slice(0, 3).map(c => c.c))
  const opposingEvidence = s.history
    .filter(r => r.ok && candidateIds.has(r.c))
    .slice(-6)
    .map(r => ({
      id: r.id,
      c: r.c,
      conceptName: names[r.c],
      kind: r.kind,
    }))
  const probeOutcomes = (s.probeLog || []).slice(-4)
  const context = buildReasoningContext({
    topicId: s.topic,
    topicName: names[s.topic],
    rankedCandidates,
    supportingEvidence,
    opposingEvidence,
    probeOutcomes,
    lessons,
  })
  const reasoning = buildDeterministicExplanation(context)
  return { context, reasoning }
}

/**
 * Compute all seven profile dimensions with honest denominators and minimums.
 * Never combines them into an intelligence score.
 */
export function computeProfile(s) {
  const h = s.history
  const median = arr => {
    if (!arr.length) return null
    const sorted = [...arr].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
  }
  const diag = h.filter(r => r.kind === 'diagnostic')
  const delayed = h.filter(r => r.kind === 'review')
  const transfer = h.filter(r => r.kind === 'transfer')
  const transferFamilies = new Set(transfer.map(r => r.c)).size
  const diagRounds = s.rounds.filter(r => r.end != null && r.type === 'diagnostic')
  const completedRounds = s.rounds.filter(r => r.end != null).length
  const totalChanges = h.reduce((n, r) => n + (r.changes || 0), 0)
  const medMs = median(h.map(r => r.ms))
  const mistakes = names
    .map((t, i) => ({ c: i, name: t, count: new Set(h.filter(r => r.c === i && !r.ok).map(r => r.id)).size }))
    .sort((a, b) => b.count - a.count || a.c - b.c)
  const topGap = mistakes[0]?.count >= 2 ? mistakes[0] : null
  const progressionDelta = diagRounds.length >= 2
    ? (diagRounds.at(-1).correct - diagRounds.at(-2).correct) * 10
    : null
  const totalRevisits = h.reduce((n, r) => n + (r.events?.filter(e => e.kind === 'resume').length || 0), 0)

  return [
    {
      id: 'concept',
      title: 'Concept understanding',
      value: diag.length >= 3 ? `${diag.filter(r => r.ok).length} / ${diag.length}` : diag.length ? `${diag.filter(r => r.ok).length} / ${diag.length}*` : 'More evidence needed',
      detail: diag.length >= 3
        ? `Smoothed: ${Math.round(rate(diag) * 100)}% · unassisted diagnostic items`
        : `${diag.length} of 3 minimum diagnostic items recorded`,
      eligible: diag.length,
      minimum: 3,
      sufficient: diag.length >= 3,
    },
    {
      id: 'retention',
      title: 'Memory & retention',
      value: delayed.length >= 3 ? `${delayed.filter(r => r.ok).length} / ${delayed.length}` : delayed.length ? `${delayed.filter(r => r.ok).length} / ${delayed.length}*` : 'More evidence needed',
      detail: delayed.length >= 3
        ? 'Correct on fresh delayed checks (2–7 days)'
        : `${delayed.length} of 3 matched delayed checks completed`,
      eligible: delayed.length,
      minimum: 3,
      sufficient: delayed.length >= 3,
    },
    {
      id: 'application',
      title: 'Application ability',
      value: transferFamilies >= 3 ? `${transfer.filter(r => r.ok).length} / ${transfer.length}` : transfer.length ? `${transfer.filter(r => r.ok).length} / ${transfer.length}*` : 'More evidence needed',
      detail: transferFamilies >= 3
        ? `Across ${transferFamilies} distinct concept families`
        : `${transferFamilies} of 3 distinct concept families tested`,
      eligible: transferFamilies,
      minimum: 3,
      sufficient: transferFamilies >= 3,
    },
    {
      id: 'pace',
      title: 'Response & decision',
      value: h.length >= 5 && medMs != null ? `${(medMs / 1000).toFixed(1)} s` : h.length ? `${(medMs / 1000).toFixed(1)} s*` : 'More evidence needed',
      detail: `${totalChanges} answer change${totalChanges === 1 ? '' : 's'} · ${totalRevisits} tab resume${totalRevisits === 1 ? '' : 's'} · no speed penalty`,
      eligible: h.length,
      minimum: 5,
      sufficient: h.length >= 5,
    },
    {
      id: 'error',
      title: 'Error & misconception',
      value: topGap ? topGap.name : 'No repeated gap',
      detail: topGap
        ? `${topGap.count} distinct missed items trigger a prerequisite check`
        : 'Two distinct missed items required to flag a pattern',
      eligible: h.filter(r => !r.ok).length,
      minimum: 2,
      sufficient: !!topGap,
    },
    {
      id: 'progression',
      title: 'Learning progression',
      value: progressionDelta != null ? `${progressionDelta >= 0 ? '+' : ''}${progressionDelta} pp` : 'More evidence needed',
      detail: progressionDelta != null
        ? `Latest vs previous diagnostic (${diagRounds.at(-2).correct}/10 → ${diagRounds.at(-1).correct}/10)`
        : `${diagRounds.length} of 2 completed diagnostic rounds`,
      eligible: diagRounds.length,
      minimum: 2,
      sufficient: progressionDelta != null,
    },
    {
      id: 'consistency',
      title: 'Consistency & engagement',
      value: s.rounds.length >= 3 ? `${completedRounds} / ${s.rounds.length}` : s.rounds.length ? `${completedRounds} / ${s.rounds.length}*` : 'More evidence needed',
      detail: s.rounds.length >= 3
        ? 'Completed rounds out of started rounds'
        : `${s.rounds.length} of 3 started rounds for consistency trend`,
      eligible: s.rounds.length,
      minimum: 3,
      sufficient: s.rounds.length >= 3,
    },
  ]
}

function pick(s, c, vs) {
  const used = hit(s.history, c)
  return c + '-' + (vs.find(v => !used.some(r => r.id === c + '-' + v)) ?? vs[used.length % vs.length])
}

function diagnostic(s) {
  const n = s.rounds.filter(r => r.type === 'diagnostic').length
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => c + '-' + (n % 4))
}

function prepare(s, type, ids) {
  s.queue = ids
  s.phase = 'quiz'
  s.rounds.push({ type, begin: s.history.length, total: ids.length })
}

function finish(s, now) {
  const round = s.rounds.at(-1)
  const rows = s.history.slice(round.begin)
  round.end = now
  round.correct = rows.filter(r => r.ok).length
  s.phase = 'result'

  if (round.type === 'diagnostic') {
    const misses = rows.filter(r => !r.ok)
    if (!misses.length) {
      s.topic = 8
      s.focus = 8
      s.next = 'practice'
      s.note = 'All ten correct. Try applying search to repeated values.'
      return
    }
    const r = misses.sort((a, b) => rate(hit(s.history, a.c)) - rate(hit(s.history, b.c)) || b.c - a.c)[0]
    s.topic = r.c
    const candidates = rank(s.history, r.c)
    s.focus = candidates[0].c
    s.next = 'probe'
    s.note = (candidates[0].count >= 2 ? 'A repeated pattern' : 'One missed item') +
      ' in ' + names[r.c].toLowerCase() +
      ' suggests checking ' + names[s.focus].toLowerCase() +
      '. A follow-up can change this recommendation.'
  } else if (round.type === 'probe') {
    const was = s.focus
    const probesSoFar = s.rounds.filter(r => r.type === 'probe').length
    const ok = rows[0].ok
    if (ok) s.focus = s.topic
    s.probeLog = s.probeLog || []
    s.probeLog.push({
      id: rows[0].id,
      c: rows[0].c,
      conceptName: names[rows[0].c],
      ok,
      wasName: ok && was !== s.topic ? names[was] : null,
      nowName: ok && was !== s.topic ? names[s.topic] : null,
    })
    // Allow a second independent probe when the first probe passed on a prerequisite
    // and we still have uncertainty on the target topic.
    if (ok && was !== s.topic && probesSoFar < 2) {
      s.note = 'That check passed. Return to ' + names[s.topic].toLowerCase() + ' instead of revising ' + names[was].toLowerCase() + '. One more independent check is available.'
      s.next = 'probe'
    } else if (ok) {
      s.note = was !== s.topic
        ? 'That check passed. Return to ' + names[s.topic].toLowerCase() + ' instead of revising ' + names[was].toLowerCase() + '.'
        : 'That check passed. Try this idea in a fresh example.'
      s.next = 'practice'
    } else {
      s.note = 'The check also pointed to ' + names[s.focus].toLowerCase() + '. Review the example before trying again.'
      s.next = 'practice'
    }
  } else if (round.type === 'practice') {
    s.next = 'transfer'
    s.note = 'Now try a new example without the guide.'
  } else if (round.type === 'transfer') {
    s.next = null
    if (rows[0].ok) {
      s.reviews = s.reviews.filter(r => r.c !== s.focus)
      s.reviews.push(...[2, 7].map((d, i) => ({ due: now + DAY * d, id: s.focus + '-' + (10 + i), c: s.focus })))
      s.note = 'You solved the transfer task. Two follow-ups are scheduled for day 2 and day 7.'
    } else {
      s.note = 'This transfer task is still tricky. Review the worked example or try a new assessment.'
    }
  } else {
    s.next = null
    s.note = 'Delayed check saved. Your profile now includes this review.'
  }
}

export function apply(s, body, now = Date.now()) {
  const { action } = body
  if (action === 'start' && s.phase !== 'quiz') {
    s.note = null
    s.next = null
    s.focus = null
    s.topic = null
    s.probeLog = []
    prepare(s, 'diagnostic', diagnostic(s))
  } else if (action === 'continue' && s.phase === 'result' && s.next) {
    const vs = { probe: [4, 5], practice: [6, 7], transfer: [8, 9] }[s.next]
    prepare(s, s.next, [pick(s, s.focus, vs)])
    s.next = null
  } else if (action === 'review' && s.phase !== 'quiz') {
    const i = s.reviews.findIndex(r => r.due <= now)
    if (i < 0) return false
    const [d] = s.reviews.splice(i, 1)
    s.focus = d.c
    s.topic = d.c
    prepare(s, 'review', [d.id])
  } else if (action === 'answer' && s.phase === 'quiz') {
    const q = get(s.queue[0])
    if (!q || q.id !== body.id || !Number.isInteger(body.answer) || body.answer < 0 || body.answer >= q.options.length) return false
    const events = body.events
    if (
      !Array.isArray(events) ||
      events.length > 96 ||
      !events.length ||
      events.some(
        (e, i) =>
          !e ||
          !['select', 'hide', 'show', 'resume'].includes(e.kind) ||
          !Number.isInteger(e.t) ||
          e.t < 0 ||
          e.t > 86400000 ||
          e.t < (events[i - 1]?.t || 0) ||
          (e.kind === 'select' && (!Number.isInteger(e.n) || e.n < 0 || e.n > 3))
      )
    ) return false
    const choices = events.filter(e => e.kind === 'select')
    if (choices.at(-1)?.n !== body.answer) return false
    const changes = choices.slice(1).filter((e, i) => e.n !== choices[i].n).length
    s.history.push({
      id: q.id,
      c: q.c,
      ok: body.answer === q.correct,
      signal: body.answer === q.trap ? q.weak : q.c,
      choice: body.answer,
      kind: s.rounds.at(-1).type,
      at: now,
      ms: events.at(-1).t,
      changes,
      events: events.map(({ kind, t, n }) => ({ kind, t, n: kind === 'select' ? n : undefined })),
    })
    s.queue.shift()
    if (!s.queue.length) finish(s, now)
  } else return false
  s.version++
  return true
}

export function view(s) {
  const round = s.rounds.at(-1)
  const done = s.phase === 'result'
  const clean = r => ({
    id: r.id,
    c: r.c,
    ok: r.ok,
    kind: r.kind,
    at: r.at,
    ms: r.ms,
    changes: r.changes,
    returns: r.events.filter(e => e.kind === 'resume').length,
  })
  const evidence = done ? buildEvidenceSummary(s) : null
  return {
    version: s.version,
    phase: s.phase,
    question: s.queue.length ? visible(get(s.queue[0])) : null,
    round,
    position: round ? round.total - s.queue.length + 1 : 0,
    history: s.history.map(clean),
    reviews: s.reviews,
    rounds: s.rounds,
    note: done ? s.note : null,
    focus: s.focus,
    topic: s.topic,
    next: s.next,
    lesson: done && s.focus != null && s.next !== 'probe' ? lessons[s.focus] : null,
    reasoningContext: evidence?.context || null,
    reasoning: evidence?.reasoning || null,
    profile: computeProfile(s),
    results: done
      ? s.history.slice(round.begin).map(r => {
          const q = get(r.id)
          return {
            ...clean(r),
            prompt: q.prompt,
            choice: q.options[r.choice],
            answer: q.options[q.correct],
            why: q.why,
            signalName: !r.ok ? names[r.signal] : null,
          }
        })
      : [],
  }
}

/**
 * Replay two fictional equal-score (8/10) learners through the REAL engine
 * to prove that identical scores can produce different prerequisite paths.
 */
export function buildEqualScoreDemo() {
  const run = (label, missConcepts, probePass) => {
    const s = blank()
    apply(s, { action: 'start' }, 1700000000000)
    for (let i = 0; i < 10; i++) {
      const q = get(s.queue[0])
      const ans = missConcepts.includes(q.c) ? q.trap : q.correct
      apply(s, { action: 'answer', id: q.id, answer: ans, events: [{ kind: 'select', t: 3200 + i * 250, n: ans }] }, 1700000000000 + i * 4000)
    }
    const initial = view(s)
    apply(s, { action: 'continue' }, 1700000050000)
    const pq = get(s.queue[0])
    const pans = probePass ? pq.correct : pq.trap
    apply(s, { action: 'answer', id: pq.id, answer: pans, events: [{ kind: 'select', t: 2800, n: pans }] }, 1700000055000)
    const afterProbe = view(s)
    return {
      label,
      simulated: true,
      score: `${initial.round.correct} / ${initial.round.total}`,
      missedConcepts: missConcepts.map(c => names[c]),
      missedFlags: missConcepts,
      initialTopic: names[initial.topic],
      initialFocus: names[initial.focus],
      initialNote: initial.note,
      initialEvidence: initial.reasoningContext,
      probePrompt: pq.prompt,
      probeOutcome: probePass ? 'Passed' : 'Missed',
      afterProbeFocus: names[afterProbe.focus],
      afterProbeNote: afterProbe.note,
    }
  }
  return [
    run('Mira (simulated)', [2, 5], true),
    run('Arun (simulated)', [8, 9], false),
  ]
}
