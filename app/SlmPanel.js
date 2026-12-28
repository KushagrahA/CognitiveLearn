'use client'
import { useState, useRef, useEffect } from 'react'
import { Sparkles, ShieldCheck, AlertCircle, LoaderCircle } from 'lucide-react'
import {
  MODEL_MANIFEST,
  buildReasoningMessages,
  validateSlmOutput,
} from '../lib/slm-reasoner.mjs'

/**
 * Optional, opt-in local SLM explanation panel.
 * - Shows the reviewed deterministic fallback immediately.
 * - Never downloads model weights until the learner explicitly opts in.
 * - Runs inference off the main thread in a Web Worker.
 * - Validates every generated claim against allowed graph candidates & evidence IDs.
 * - Never pretends generated text ran when the fallback is active.
 */
export default function SlmPanel({ context, fallback }) {
  const [status, setStatus] = useState('idle') // idle | loading | ready | error
  const [result, setResult] = useState(null)
  const [progress, setProgress] = useState('')
  const [detail, setDetail] = useState('')
  const workerRef = useRef(null)

  useEffect(() => {
    setResult(null)
    setStatus('idle')
    setDetail('')
    return () => {
      workerRef.current?.terminate()
      workerRef.current = null
    }
  }, [context?.topicId, fallback?.explanation])

  if (!context || !fallback) return null

  const active = result || fallback

  function runLocalSlm() {
    if (status === 'loading') return
    setStatus('loading')
    setProgress('Starting local worker…')
    setDetail('')

    // Inline module worker keeps the app free of server-side model weights
    // and avoids bloating the Next.js serverless bundle.
    const workerCode = `
      let pipePromise = null;
      self.onmessage = async (e) => {
        const { type, messages, modelId, revision } = e.data || {};
        if (type !== 'run') return;
        const started = performance.now();
        try {
          if (!pipePromise) {
            self.postMessage({ type: 'progress', text: 'Loading transformers runtime…' });
            const mod = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
            mod.env.allowLocalModels = false;
            pipePromise = mod.pipeline('text-generation', modelId, {
              revision,
              dtype: 'q8',
              progress_callback: (p) => {
                if (p && typeof p.progress === 'number') {
                  self.postMessage({ type: 'progress', text: 'Downloading model… ' + Math.round(p.progress) + '%' });
                }
              },
            });
          }
          const generator = await pipePromise;
          self.postMessage({ type: 'progress', text: 'Generating explanation…' });
          const out = await generator(messages, {
            max_new_tokens: 140,
            do_sample: false,
            return_full_text: false,
          });
          const gen = out && out[0] && out[0].generated_text;
          const text = Array.isArray(gen) ? (gen[gen.length - 1]?.content || '') : String(gen || '');
          self.postMessage({ type: 'done', text, latencyMs: Math.round(performance.now() - started) });
        } catch (err) {
          self.postMessage({ type: 'error', error: String(err && err.message ? err.message : err) });
        }
      };
    `
    const blob = new Blob([workerCode], { type: 'application/javascript' })
    const url = URL.createObjectURL(blob)
    const worker = new Worker(url, { type: 'module' })
    workerRef.current = worker

    const timer = setTimeout(() => {
      worker.terminate()
      URL.revokeObjectURL(url)
      workerRef.current = null
      setStatus('error')
      setDetail('Timed out before finishing. Showing reviewed explanation.')
    }, 60000)

    worker.onmessage = (ev) => {
      const msg = ev.data || {}
      if (msg.type === 'progress') {
        setProgress(msg.text || 'Working…')
      } else if (msg.type === 'done') {
        clearTimeout(timer)
        URL.revokeObjectURL(url)
        worker.terminate()
        workerRef.current = null
        const checked = validateSlmOutput(msg.text, context)
        if (!checked.ok) {
          setStatus('error')
          setDetail(`Model output rejected (${checked.reason}). Showing reviewed explanation.`)
          return
        }
        setResult({
          engine: 'smollm2-135m-instruct',
          generated: true,
          candidate_id: checked.candidate_id,
          alternative_id: checked.alternative_id,
          evidence_ids: checked.evidence_ids,
          explanation: checked.explanation,
          latencyMs: msg.latencyMs || 0,
        })
        setStatus('ready')
      } else if (msg.type === 'error') {
        clearTimeout(timer)
        URL.revokeObjectURL(url)
        worker.terminate()
        workerRef.current = null
        setStatus('error')
        setDetail('Local SLM unavailable offline or blocked. Showing reviewed explanation.')
      }
    }

    worker.onerror = () => {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
      worker.terminate()
      workerRef.current = null
      setStatus('error')
      setDetail('Worker failed to start. Showing reviewed explanation.')
    }

    worker.postMessage({
      type: 'run',
      modelId: MODEL_MANIFEST.id,
      revision: MODEL_MANIFEST.revision,
      messages: buildReasoningMessages(context),
    })
  }

  return (
    <section className="evidence-box" aria-label="Recommendation evidence">
      <div className="line evidence-head">
        <span className="engine-badge">
          {active.generated ? <Sparkles /> : <ShieldCheck />}
          {active.generated ? 'SmolLM2-135M (verified)' : 'Reviewed rules engine'}
        </span>
        {active.generated && active.latencyMs > 0 && (
          <small>{(active.latencyMs / 1000).toFixed(1)} s in browser</small>
        )}
      </div>

      <p className="evidence-text">{active.explanation}</p>

      <div className="evidence-lists">
        <div>
          <small className="evidence-label">Supporting evidence</small>
          <p className="evidence-items">
            {context.supportingEvidence.length
              ? context.supportingEvidence.map(e => `${e.id} (${e.concept})`).join(', ')
              : 'None recorded yet'}
          </p>
        </div>
        <div>
          <small className="evidence-label">Contradicting passes</small>
          <p className="evidence-items">
            {context.opposingEvidence.length
              ? context.opposingEvidence.map(e => `${e.id} (${e.concept})`).join(', ')
              : 'No opposing passes yet'}
          </p>
        </div>
      </div>

      {context.candidates?.length > 0 && (
        <details className="evidence-details">
          <summary>Ranking details (heuristic, not probability)</summary>
          <div className="rank-list">
            {context.candidates.slice(0, 4).map(c => (
              <div className="line row" key={c.id}>
                <span>
                  {c.id} · {c.name} <small>dist {c.distance} · prior {c.priorCorrect}/{c.priorAttempts}</small>
                </span>
                <b>{c.score.toFixed(3)}</b>
              </div>
            ))}
          </div>
          <small>
            Score = 0.55×evidence + 0.35×weakness + 0.10/(1+distance). Only candidates within 0.05 of the lead are allowed for SLM selection.
          </small>
        </details>
      )}

      <div className="slm-controls">
        {status === 'idle' && (
          <button type="button" className="slm-btn" onClick={runLocalSlm}>
            <Sparkles /> Enhance explanation with local SLM (~137 MB opt-in)
          </button>
        )}
        {status === 'loading' && (
          <small className="slm-status"><LoaderCircle className="spin" /> {progress}</small>
        )}
        {status === 'error' && (
          <small className="slm-status warn"><AlertCircle /> {detail}</small>
        )}
      </div>
    </section>
  )
}
