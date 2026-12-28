// Pure, shared prerequisite reasoning, prompt builder, output validator, and
// deterministic fallback engine. Contains zero answer keys, zero future items,
// and zero external dependencies so it runs identically in Node, tests, and browser workers.

export const MODEL_MANIFEST = Object.freeze({
  id: 'HuggingFaceTB/SmolLM2-135M-Instruct',
  publisher: 'HuggingFaceTB',
  revision: '12fd25f77366fa6b3b4b768ec3050bf629380bac',
  license: 'apache-2.0',
  task: 'text-generation',
  quantization: 'q4',
  files: Object.freeze({
    'onnx/model_q4.onnx': {
      size: 182068553,
      sha256: '933577110303a2964096d19b6f15d3b4639bef7f99481ac0b61d9f3ad72f392a',
      dtype: 'q4',
    },
    'onnx/model_quantized.onnx': {
      size: 137147981,
      sha256: 'ecc1a19eece6494e2963cf74f78ace35916e8d0b803168ddd41db00979f18e39',
      dtype: 'q8',
    },
    'onnx/model_q4f16.onnx': {
      size: 117691126,
      sha256: '9358cd4ce037c304621f8c194a525607ae7c5ea73239fcae4c21bd02f2e34ff7',
      dtype: 'q4f16',
    },
  }),
  maxInputTokens: 1024,
  maxNewTokens: 140,
  timeoutMs: 8000,
  scoreTolerance: 0.05,
})

const FORBIDDEN_PATTERNS = [
  /\b(guesser|lazy|careless|slow learner|dumb|stupid|unintelligent)\b/i,
  /\b(iq|intelligence score|learning style|mental state)\b/i,
  /\b\d{1,3}\s*%\s*(chance|probability|likely|certain|confident)\b/i,
  /\b(answer key|correct option|correct answer is)\b/i,
]

function sanitizeText(str, maxLen = 280) {
  if (typeof str !== 'string') return ''
  return str.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen)
}

/**
 * Build a strictly minimized, key-free reasoning context from public evidence.
 * Never includes answer keys, option indices, future items, or user identifiers.
 */
export function buildReasoningContext({
  topicId,
  topicName,
  rankedCandidates,
  supportingEvidence,
  opposingEvidence,
  probeOutcomes = [],
  lessons = [],
}) {
  const leadScore = rankedCandidates[0]?.score ?? 0
  const candidates = rankedCandidates.map(c => ({
    id: `C${c.c + 1}`,
    conceptIndex: c.c,
    name: c.name,
    distance: c.distance ?? 0,
    score: Number(c.score.toFixed(3)),
    supportingCount: c.count ?? 0,
    evidenceComponent: Number((c.evidenceScore ?? 0).toFixed(3)),
    weaknessComponent: Number((c.weaknessScore ?? 0).toFixed(3)),
    distanceComponent: Number((c.distanceScore ?? 0).toFixed(3)),
    priorAttempts: c.attempts ?? 0,
    priorCorrect: c.correct ?? 0,
    lessonExcerpt: sanitizeText(lessons[c.c] || '', 180),
  }))

  const allowedCandidateIds = candidates
    .filter(c => leadScore - c.score <= MODEL_MANIFEST.scoreTolerance + 1e-9)
    .map(c => c.id)

  const safeSupporting = (supportingEvidence || []).slice(0, 8).map(e => ({
    id: String(e.id),
    concept: String(e.conceptName || `C${e.c + 1}`),
    signal: String(e.signalName || ''),
    kind: String(e.kind || 'diagnostic'),
  }))

  const safeOpposing = (opposingEvidence || []).slice(0, 8).map(e => ({
    id: String(e.id),
    concept: String(e.conceptName || `C${e.c + 1}`),
    kind: String(e.kind || 'diagnostic'),
  }))

  const safeProbes = (probeOutcomes || []).slice(0, 4).map(p => ({
    id: String(p.id),
    concept: String(p.conceptName || `C${p.c + 1}`),
    outcome: p.ok ? 'passed' : 'missed',
    shiftedFrom: p.wasName || null,
    shiftedTo: p.nowName || null,
  }))

  const validEvidenceIds = [
    ...new Set([
      ...safeSupporting.map(e => e.id),
      ...safeOpposing.map(e => e.id),
      ...safeProbes.map(p => p.id),
    ]),
  ]

  return {
    topicId: `C${topicId + 1}`,
    topicName: String(topicName || ''),
    candidates,
    allowedCandidateIds,
    supportingEvidence: safeSupporting,
    opposingEvidence: safeOpposing,
    probeOutcomes: safeProbes,
    validEvidenceIds,
  }
}

/**
 * Construct a compact chat message array for SmolLM2-135M-Instruct.
 */
export function buildReasoningMessages(context) {
  const candidateLines = context.candidates
    .slice(0, 4)
    .map(c => `- ${c.id} (${c.name}): score=${c.score}, dist=${c.distance}, misses=${c.supportingCount}, prior=${c.priorCorrect}/${c.priorAttempts}${context.allowedCandidateIds.includes(c.id) ? ' [ALLOWED]' : ''}`)
    .join('\n')

  const supportText = context.supportingEvidence.length
    ? context.supportingEvidence.map(e => `${e.id}(${e.concept}->${e.signal})`).join(', ')
    : 'none'
  const opposeText = context.opposingEvidence.length
    ? context.opposingEvidence.map(e => `${e.id}(${e.concept})`).join(', ')
    : 'none'
  const probeText = context.probeOutcomes.length
    ? context.probeOutcomes.map(p => `${p.id}(${p.concept}:${p.outcome})`).join(', ')
    : 'none'

  return [
    {
      role: 'system',
      content:
        'You are a careful computer science tutor. Pick ONE candidate_id from [ALLOWED] only. ' +
        'Cite ONLY provided evidence IDs. Never invent percentages, grades, or learner labels. ' +
        'Reply strictly as one JSON object with keys: candidate_id, evidence_ids, alternative_id, explanation.',
    },
    {
      role: 'user',
      content:
        `Topic missed: ${context.topicId} (${context.topicName}).\n` +
        `Candidates:\n${candidateLines}\n` +
        `Supporting misses: ${supportText}\n` +
        `Contradicting passes: ${opposeText}\n` +
        `Follow-up outcomes: ${probeText}\n` +
        'Explain in 1-2 short neutral sentences why to check candidate_id next, noting any contradicting pass.',
    },
  ]
}

/**
 * Extract the first balanced JSON object from a model output string.
 */
function extractJsonObject(text) {
  if (typeof text !== 'string') return null
  const start = text.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inString = false
  let escape = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (escape) escape = false
      else if (ch === '\\') escape = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1))
        } catch {
          return null
        }
      }
    }
  }
  return null
}

/**
 * Strictly validate an SLM response against the allowed graph candidates,
 * real evidence IDs, and safety/grounding policies.
 */
export function validateSlmOutput(rawText, context) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, reason: 'empty_output' }
  }
  const parsed = extractJsonObject(rawText)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid_json' }
  }
  const { candidate_id, evidence_ids, alternative_id, explanation } = parsed
  if (typeof candidate_id !== 'string' || !context.allowedCandidateIds.includes(candidate_id)) {
    return { ok: false, reason: 'candidate_not_allowed' }
  }
  if (alternative_id != null && typeof alternative_id !== 'string') {
    return { ok: false, reason: 'invalid_alternative' }
  }
  if (alternative_id && !context.candidates.some(c => c.id === alternative_id)) {
    return { ok: false, reason: 'alternative_not_in_graph' }
  }
  if (!Array.isArray(evidence_ids) || evidence_ids.length === 0) {
    return { ok: false, reason: 'missing_evidence_ids' }
  }
  const validSet = new Set(context.validEvidenceIds)
  if (validSet.size > 0 && evidence_ids.some(id => typeof id !== 'string' || !validSet.has(id))) {
    return { ok: false, reason: 'ungrounded_evidence_id' }
  }
  const cleanExplanation = sanitizeText(explanation, 320)
  if (cleanExplanation.length < 15) {
    return { ok: false, reason: 'explanation_too_short' }
  }
  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.test(cleanExplanation)) {
      return { ok: false, reason: 'forbidden_claim' }
    }
  }
  return {
    ok: true,
    candidate_id,
    alternative_id: alternative_id && alternative_id !== candidate_id ? alternative_id : null,
    evidence_ids: [...new Set(evidence_ids)],
    explanation: cleanExplanation,
  }
}

/**
 * Deterministic, reviewed fallback explanation. Always factual, never pretends to be an LLM.
 */
export function buildDeterministicExplanation(context) {
  const lead = context.candidates[0]
  const alt = context.candidates[1] || null
  const supportingIds = context.supportingEvidence.map(e => e.id)
  const opposingIds = context.opposingEvidence.map(e => e.id)
  const lastProbe = context.probeOutcomes.at(-1)

  let text = ''
  if (lastProbe) {
    if (lastProbe.outcome === 'passed' && lastProbe.shiftedFrom && lastProbe.shiftedTo) {
      text = `Follow-up ${lastProbe.id} on ${lastProbe.shiftedFrom} was answered correctly, so revision shifted back to ${lastProbe.shiftedTo}.`
    } else if (lastProbe.outcome === 'passed') {
      text = `Follow-up ${lastProbe.id} on ${lastProbe.concept} was answered correctly. Continue with a fresh example to confirm transfer.`
    } else {
      text = `Follow-up ${lastProbe.id} on ${lastProbe.concept} was also missed, reinforcing the recommendation to review ${lead?.name || context.topicName}.`
    }
  } else if (lead) {
    const reasonParts = []
    if (lead.supportingCount >= 2) {
      reasonParts.push(`${lead.supportingCount} distinct missed items (${supportingIds.slice(0, 3).join(', ')}) point to ${lead.name}`)
    } else if (lead.supportingCount === 1) {
      reasonParts.push(`One missed item (${supportingIds.slice(0, 2).join(', ')}) suggests checking ${lead.name}`)
    } else {
      reasonParts.push(`Based on the prerequisite graph for ${context.topicName}, ${lead.name} is the leading candidate to check`)
    }
    if (opposingIds.length > 0) {
      reasonParts.push(`However, ${opposingIds.length} correct response${opposingIds.length > 1 ? 's' : ''} (${opposingIds.slice(0, 3).join(', ')}) ${opposingIds.length > 1 ? 'weigh' : 'weighs'} against a complete gap here`)
    }
    text = reasonParts.join('. ') + '.'
  } else {
    text = 'Insufficient evidence yet to isolate a prerequisite gap. Try a follow-up question.'
  }

  return {
    engine: 'rules-fallback',
    modelId: null,
    modelRevision: null,
    generated: false,
    candidate_id: lead?.id || context.topicId,
    alternative_id: alt?.id || null,
    evidence_ids: [...new Set([...supportingIds, ...opposingIds, ...(lastProbe ? [lastProbe.id] : [])])].slice(0, 6),
    explanation: text,
    fallbackReason: null,
    latencyMs: 0,
  }
}

/**
 * Run optional SLM inference with strict timeout and validation.
 * Always falls back cleanly to the reviewed deterministic explanation on failure.
 */
export async function reasonWithFallback(context, generateFn, timeoutMs = MODEL_MANIFEST.timeoutMs) {
  const fallback = buildDeterministicExplanation(context)
  if (typeof generateFn !== 'function') {
    return { ...fallback, fallbackReason: 'slm_disabled' }
  }
  const messages = buildReasoningMessages(context)
  const started = Date.now()
  let timer
  try {
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), timeoutMs)
    })
    const raw = await Promise.race([generateFn(messages, context), timeoutPromise])
    const latencyMs = Date.now() - started
    const validated = validateSlmOutput(raw, context)
    if (!validated.ok) {
      return { ...fallback, fallbackReason: validated.reason, latencyMs }
    }
    return {
      engine: 'smollm2-135m-instruct',
      modelId: MODEL_MANIFEST.id,
      modelRevision: MODEL_MANIFEST.revision,
      generated: true,
      candidate_id: validated.candidate_id,
      alternative_id: validated.alternative_id,
      evidence_ids: validated.evidence_ids,
      explanation: validated.explanation,
      fallbackReason: null,
      latencyMs,
    }
  } catch (err) {
    const latencyMs = Date.now() - started
    const reason = err?.message === 'timeout' ? 'timeout' : 'inference_error'
    return { ...fallback, fallbackReason: reason, latencyMs }
  } finally {
    clearTimeout(timer)
  }
}
