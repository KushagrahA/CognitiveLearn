// Dedicated unit tests for the SLM reasoner, validator, and fallback module.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MODEL_MANIFEST,
  buildReasoningContext,
  buildReasoningMessages,
  validateSlmOutput,
  buildDeterministicExplanation,
  reasonWithFallback,
} from '../lib/slm-reasoner.mjs'
import { names, lessons } from '../lib/bank.mjs'

function sampleContext(overrides = {}) {
  return buildReasoningContext({
    topicId: 5,
    topicName: names[5],
    rankedCandidates: [
      { c: 2, name: names[2], distance: 1, score: 0.617, count: 2, evidenceScore: 0.667, weaknessScore: 0.571, distanceScore: 0.05, attempts: 3, correct: 1 },
      { c: 5, name: names[5], distance: 0, score: 0.58, count: 1, evidenceScore: 0.333, weaknessScore: 0.714, distanceScore: 0.1, attempts: 2, correct: 0 },
      { c: 0, name: names[0], distance: 2, score: 0.21, count: 0, evidenceScore: 0, weaknessScore: 0.5, distanceScore: 0.033, attempts: 1, correct: 1 },
    ],
    supportingEvidence: [
      { id: '5-0', c: 5, conceptName: names[5], signalName: names[2], kind: 'diagnostic' },
      { id: '5-1', c: 5, conceptName: names[5], signalName: names[2], kind: 'diagnostic' },
    ],
    opposingEvidence: [
      { id: '2-0', c: 2, conceptName: names[2], kind: 'diagnostic' },
    ],
    lessons,
    ...overrides,
  })
}

test('model manifest pins immutable revision and apache-2.0 license', () => {
  assert.equal(MODEL_MANIFEST.id, 'HuggingFaceTB/SmolLM2-135M-Instruct')
  assert.match(MODEL_MANIFEST.revision, /^[0-9a-f]{40}$/)
  assert.equal(MODEL_MANIFEST.license, 'apache-2.0')
  assert.ok(MODEL_MANIFEST.files['onnx/model_quantized.onnx'].sha256.length === 64)
})

test('reasoning context excludes answer keys and computes 0.05 allowed tolerance', () => {
  const ctx = sampleContext()
  const serialized = JSON.stringify(ctx)
  assert.equal(serialized.includes('"correct":'), false)
  assert.deepEqual(ctx.allowedCandidateIds, ['C3', 'C6'])
  assert.equal(ctx.allowedCandidateIds.includes('C1'), false)
})

test('validateSlmOutput accepts grounded valid JSON and rejects bad outputs', () => {
  const ctx = sampleContext()
  const good = JSON.stringify({
    candidate_id: 'C3',
    alternative_id: 'C6',
    evidence_ids: ['5-0', '2-0'],
    explanation: 'Two misses (5-0, 5-1) suggest checking interval length, though 2-0 passed earlier.',
  })
  const ok = validateSlmOutput(good, ctx)
  assert.equal(ok.ok, true)
  assert.equal(ok.candidate_id, 'C3')

  // Outside 0.05 tolerance
  assert.equal(
    validateSlmOutput(JSON.stringify({
      candidate_id: 'C1',
      evidence_ids: ['5-0'],
      explanation: 'Check array indexing first because it is an ancestor.',
    }), ctx).reason,
    'candidate_not_allowed'
  )

  // Fabricated evidence ID
  assert.equal(
    validateSlmOutput(JSON.stringify({
      candidate_id: 'C3',
      evidence_ids: ['fake-99'],
      explanation: 'Check interval length based on missed evidence.',
    }), ctx).reason,
    'ungrounded_evidence_id'
  )

  // Forbidden learner label
  assert.equal(
    validateSlmOutput(JSON.stringify({
      candidate_id: 'C3',
      evidence_ids: ['5-0'],
      explanation: 'The student is a guesser and has a 90% chance of failing.',
    }), ctx).reason,
    'forbidden_claim'
  )
})

test('reasonWithFallback falls back cleanly on timeout, error, or disabled model', async () => {
  const ctx = sampleContext()
  const disabled = await reasonWithFallback(ctx, null)
  assert.equal(disabled.engine, 'rules-fallback')
  assert.equal(disabled.generated, false)
  assert.equal(disabled.fallbackReason, 'slm_disabled')

  const timedOut = await reasonWithFallback(
    ctx,
    () => new Promise(resolve => setTimeout(() => resolve('{}'), 200)),
    25
  )
  assert.equal(timedOut.engine, 'rules-fallback')
  assert.equal(timedOut.fallbackReason, 'timeout')

  const crashed = await reasonWithFallback(ctx, async () => { throw new Error('boom') })
  assert.equal(crashed.engine, 'rules-fallback')
  assert.equal(crashed.fallbackReason, 'inference_error')

  const probeCtx = sampleContext({
    probeOutcomes: [
      { id: '2-4', c: 2, conceptName: names[2], ok: true, wasName: names[2], nowName: names[5] },
    ],
  })
  const det = buildDeterministicExplanation(probeCtx)
  assert.match(det.explanation, /shifted back to Moving bounds/)
  assert.ok(buildReasoningMessages(probeCtx).length === 2)
})
