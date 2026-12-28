import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, apply, view, computeProfile, buildEqualScoreDemo } from '../lib/engine.mjs'
import { get, bank } from '../lib/bank.mjs'

function answer(s, miss = false) {
  const q = get(s.queue[0])
  const n = miss ? q.trap : q.correct
  const body = { action: 'answer', id: q.id, answer: n, events: [{ kind: 'select', t: 250, n }] }
  assert(apply(s, body))
  assert.equal(apply(s, body), false)
}

test('bank and answer visibility', () => {
  assert.equal(new Set(bank.map(q => q.id)).size, 120)
  for (const q of bank) {
    assert.equal(new Set(q.options).size, 4)
    assert.notEqual(q.correct, q.trap)
  }
  const s = blank()
  apply(s, { action: 'start' })
  assert(!('correct' in view(s).question))
})

test('independent probe redirects revision, offers second probe, then schedules delayed checks', () => {
  const s = blank()
  apply(s, { action: 'start' })
  for (let i = 0; i < 10; i++) answer(s, i === 5)
  assert.equal(s.focus, 2)
  const diagView = view(s)
  assert.ok(diagView.reasoningContext)
  assert.equal(JSON.stringify(diagView.reasoningContext).includes('"correct":'), false)
  assert.equal(diagView.reasoning.engine, 'rules-fallback')
  assert.equal(diagView.reasoning.generated, false)
  assert.ok(diagView.reasoningContext.supportingEvidence.some(e => e.id === '5-0'))
  assert.ok(diagView.reasoningContext.opposingEvidence.some(e => e.id === '2-0'))

  // First probe passes on prerequisite C2 -> focus shifts back to C5 and second probe is offered
  apply(s, { action: 'continue' })
  assert.equal(s.rounds.at(-1).type, 'probe')
  answer(s, false)
  assert.equal(s.focus, 5)
  assert.equal(s.next, 'probe')

  // Second probe confirms C5 -> proceeds to practice -> transfer -> delayed checks
  apply(s, { action: 'continue' })
  assert.equal(s.rounds.at(-1).type, 'probe')
  answer(s, true)
  assert.equal(s.next, 'practice')

  apply(s, { action: 'continue' })
  assert.equal(s.rounds.at(-1).type, 'practice')
  answer(s, false)
  assert.equal(s.next, 'transfer')

  apply(s, { action: 'continue' })
  assert.equal(s.rounds.at(-1).type, 'transfer')
  answer(s, false)
  assert.equal(s.reviews.length, 2)
  assert.equal(apply(s, { action: 'review' }), false)
  assert(apply(s, { action: 'review' }, s.reviews[0].due))
  answer(s, false)
  assert.equal(s.reviews.length, 1)
})

test('computeProfile returns all seven dimensions with honest minimums', () => {
  const empty = computeProfile(blank())
  assert.equal(empty.length, 7)
  assert.equal(empty.filter(d => !d.sufficient).length, 7)
  assert.equal(empty[0].value, 'More evidence needed')

  const s = blank()
  apply(s, { action: 'start' })
  for (let i = 0; i < 10; i++) answer(s, i === 2 || i === 5)
  const prof = computeProfile(s)
  assert.equal(prof.length, 7)
  assert.equal(prof.find(d => d.id === 'concept').sufficient, true)
  assert.equal(prof.find(d => d.id === 'pace').sufficient, true)
  assert.equal(prof.find(d => d.id === 'retention').sufficient, false)
  assert.equal(prof.find(d => d.id === 'progression').sufficient, false)
})

test('equal-score demo replays through real engine with different paths', () => {
  const demo = buildEqualScoreDemo()
  assert.equal(demo.length, 2)
  assert.equal(demo[0].score, '8 / 10')
  assert.equal(demo[1].score, '8 / 10')
  assert.equal(demo[0].simulated, true)
  assert.equal(demo[1].simulated, true)
  assert.notEqual(demo[0].initialTopic, demo[1].initialTopic)
  assert.ok(demo[0].initialEvidence.supportingEvidence.length > 0)
})

test('malformed events and mismatched answers are rejected', () => {
  const s = blank()
  apply(s, { action: 'start' })
  const q = get(s.queue[0])
  assert.equal(apply(s, { action: 'answer', id: q.id, answer: 0, events: [] }), false)
  assert.equal(apply(s, { action: 'answer', id: q.id, answer: 1, events: [{ kind: 'select', t: 100, n: 0 }] }), false)
  assert.equal(apply(s, { action: 'answer', id: q.id, answer: 0, events: [{ kind: 'select', t: 200, n: 0 }, { kind: 'select', t: 100, n: 0 }] }), false)
  assert.equal(apply(s, { action: 'answer', id: 'wrong-id', answer: 0, events: [{ kind: 'select', t: 100, n: 0 }] }), false)
})
