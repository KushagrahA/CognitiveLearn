import { NextResponse } from 'next/server'
import { buildEqualScoreDemo } from '../../../lib/engine.mjs'

export const runtime = 'nodejs'

export async function GET() {
  const learners = buildEqualScoreDemo()
  return NextResponse.json(
    { simulated: true, learners },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}
