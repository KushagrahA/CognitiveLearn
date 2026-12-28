// Offline verification harness for the pinned SLM (SmolLM2-135M-Instruct ONNX).
// Downloads to private/models (excluded from git & Vercel), verifies SHA-256,
// runs real prerequisite reasoning inference, and tests fallback behavior.
// Usage: node research/verify-slm.mjs

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pipeline, env } from '@huggingface/transformers'
import {
  MODEL_MANIFEST,
  buildReasoningContext,
  reasonWithFallback,
} from '../lib/slm-reasoner.mjs'
import { names, lessons } from '../lib/bank.mjs'

const CACHE_DIR = path.resolve('private/models')
mkdirSync(CACHE_DIR, { recursive: true })
env.cacheDir = CACHE_DIR
env.allowRemoteModels = true
env.allowLocalModels = true

const MEM_START = process.memoryUsage().rss
const tLoad0 = Date.now()
console.log(`Loading ${MODEL_MANIFEST.id} @ ${MODEL_MANIFEST.revision} (dtype=q8)...`)

let generator
let loadMs = 0
let realResult = null
let invalidResult = null
let offlineResult = null
let contradictionResult = null
let shaCheck = null

try {
  generator = await pipeline('text-generation', MODEL_MANIFEST.id, {
    revision: MODEL_MANIFEST.revision,
    dtype: 'q8',
  })
  loadMs = Date.now() - tLoad0
  const memAfterLoad = process.memoryUsage().rss
  console.log(`Loaded in ${loadMs} ms | RSS delta: ${((memAfterLoad - MEM_START) / 1e6).toFixed(1)} MB`)

  // Verify downloaded ONNX file integrity if present in cache
  const modelFile = path.join(
    CACHE_DIR,
    ...MODEL_MANIFEST.id.split('/'),
    'onnx',
    'model_quantized.onnx'
  )
  if (existsSync(modelFile)) {
    const size = statSync(modelFile).size
    const hash = createHash('sha256').update(readFileSync(modelFile)).digest('hex')
    const expected = MODEL_MANIFEST.files['onnx/model_quantized.onnx']
    shaCheck = {
      file: 'onnx/model_quantized.onnx',
      size,
      expectedSize: expected.size,
      sha256: hash,
      expectedSha256: expected.sha256,
      match: size === expected.size && hash === expected.sha256,
    }
    console.log('Integrity check:', JSON.stringify(shaCheck))
  }

  const runModel = async (messages) => {
    const out = await generator(messages, {
      max_new_tokens: MODEL_MANIFEST.maxNewTokens,
      do_sample: false,
      return_full_text: false,
    })
    const generated = out?.[0]?.generated_text
    if (Array.isArray(generated)) {
      return generated.at(-1)?.content || ''
    }
    return String(generated || '')
  }

  // Case 1: Normal supporting evidence
  const ctx1 = buildReasoningContext({
    topicId: 5,
    topicName: names[5],
    rankedCandidates: [
      { c: 2, name: names[2], distance: 1, score: 0.617, count: 2, evidenceScore: 0.667, weaknessScore: 0.571, distanceScore: 0.05, attempts: 3, correct: 1 },
      { c: 5, name: names[5], distance: 0, score: 0.35, count: 0, evidenceScore: 0, weaknessScore: 0.714, distanceScore: 0.1, attempts: 2, correct: 0 },
    ],
    supportingEvidence: [
      { id: '5-0', c: 5, conceptName: names[5], signalName: names[2], kind: 'diagnostic' },
      { id: '5-1', c: 5, conceptName: names[5], signalName: names[2], kind: 'diagnostic' },
    ],
    opposingEvidence: [
      { id: '2-0', c: 2, conceptName: names[2], kind: 'diagnostic' },
    ],
    lessons,
  })
  const t1 = Date.now()
  let raw1 = ''
  realResult = await reasonWithFallback(ctx1, async (messages) => {
    raw1 = await runModel(messages)
    return raw1
  })
  console.log(`\n[Case 1: Real inference] latency=${Date.now() - t1}ms engine=${realResult.engine} generated=${realResult.generated} fallbackReason=${realResult.fallbackReason}`)
  console.log('Raw output (truncated):', JSON.stringify(raw1.slice(0, 320)))
  console.log('Final result:', JSON.stringify(realResult))

  // Case 2: Invalid / malformed output
  invalidResult = await reasonWithFallback(ctx1, async () => 'You are definitely a guesser with 99% probability.')
  console.log(`\n[Case 2: Invalid/forbidden output] engine=${invalidResult.engine} fallbackReason=${invalidResult.fallbackReason}`)

  // Case 3: Offline / disabled SLM
  offlineResult = await reasonWithFallback(ctx1, null)
  console.log(`\n[Case 3: Offline/disabled] engine=${offlineResult.engine} fallbackReason=${offlineResult.fallbackReason}`)

  // Case 4: Contradictory follow-up probe passed
  const ctx4 = buildReasoningContext({
    topicId: 5,
    topicName: names[5],
    rankedCandidates: [
      { c: 5, name: names[5], distance: 0, score: 0.517, count: 1, evidenceScore: 0.333, weaknessScore: 0.667, distanceScore: 0.1, attempts: 2, correct: 0 },
      { c: 2, name: names[2], distance: 1, score: 0.25, count: 0, evidenceScore: 0, weaknessScore: 0.5, distanceScore: 0.05, attempts: 2, correct: 1 },
    ],
    supportingEvidence: [
      { id: '5-0', c: 5, conceptName: names[5], signalName: names[2], kind: 'diagnostic' },
    ],
    opposingEvidence: [
      { id: '2-4', c: 2, conceptName: names[2], kind: 'probe' },
    ],
    probeOutcomes: [
      { id: '2-4', c: 2, conceptName: names[2], ok: true, wasName: names[2], nowName: names[5] },
    ],
    lessons,
  })
  contradictionResult = await reasonWithFallback(ctx4, async () => {
    throw new Error('simulated_offline')
  })
  console.log(`\n[Case 4: Contradictory probe + offline fallback] engine=${contradictionResult.engine} explanation=${contradictionResult.explanation}`)

  const memPeak = process.memoryUsage().rss
  const report = {
    modelId: MODEL_MANIFEST.id,
    revision: MODEL_MANIFEST.revision,
    license: MODEL_MANIFEST.license,
    dtype: 'q8',
    loadMs,
    rssStartMb: Number((MEM_START / 1e6).toFixed(1)),
    rssEndMb: Number((memPeak / 1e6).toFixed(1)),
    rssDeltaMb: Number(((memPeak - MEM_START) / 1e6).toFixed(1)),
    integrity: shaCheck,
    cases: {
      realInference: {
        engine: realResult.engine,
        generated: realResult.generated,
        fallbackReason: realResult.fallbackReason,
        latencyMs: realResult.latencyMs,
        rawSnippet: raw1.slice(0, 320),
      },
      invalidOutput: {
        engine: invalidResult.engine,
        fallbackReason: invalidResult.fallbackReason,
      },
      offlineDisabled: {
        engine: offlineResult.engine,
        fallbackReason: offlineResult.fallbackReason,
      },
      contradictoryProbe: {
        engine: contradictionResult.engine,
        explanation: contradictionResult.explanation,
      },
    },
    measuredAt: new Date().toISOString(),
  }
  mkdirSync(path.resolve('private/slm-eval'), { recursive: true })
  writeFileSync(path.resolve('private/slm-eval/report.json'), JSON.stringify(report, null, 2))
  console.log('\nSaved report to private/slm-eval/report.json')
} finally {
  await generator?.dispose?.()
}
