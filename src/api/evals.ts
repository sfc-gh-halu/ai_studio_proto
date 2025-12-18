import { mockDb } from './mock-db'
import { delay, generateId } from '@/lib/utils'
import type {
  Eval,
  CreateEvalRequest,
  EvalResults,
  EvalRowResult,
  EvalGraderMetrics,
} from '@/types'

const DELAY = 100

export async function getEvals(): Promise<Eval[]> {
  await delay(DELAY)
  return [...mockDb.evals.values()].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
}

export async function getEval(id: string): Promise<Eval | null> {
  await delay(DELAY)
  return mockDb.evals.get(id) || null
}

export async function createEval(data: CreateEvalRequest): Promise<Eval> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `eval_${generateId().slice(0, 8)}`

  const evalJob: Eval = {
    id,
    name: data.name,
    description: data.description,
    dataset_id: data.dataset_id,
    prompt_id: data.prompt_id,
    prompt_version_id: data.prompt_version_id,
    model_id: data.model_id,
    grader_configs: data.grader_configs,
    input_mapping: data.input_mapping,
    status: 'queued',
    progress: 0,
    created_at: now,
    updated_at: now,
  }

  mockDb.evals.set(id, evalJob)
  return evalJob
}

export async function executeEval(evalId: string): Promise<void> {
  const evalJob = mockDb.evals.get(evalId)
  if (!evalJob) throw new Error('Eval not found')

  const startTime = Date.now()

  // Update to running
  evalJob.status = 'running'
  evalJob.updated_at = new Date().toISOString()
  mockDb.evals.set(evalId, evalJob)

  // Get dataset rows
  const rows = [...mockDb.rows.values()].filter(
    (r) => r.dataset_id === evalJob.dataset_id
  )
  const totalRows = rows.length

  if (totalRows === 0) {
    evalJob.status = 'failed'
    evalJob.error_message = 'Dataset has no rows'
    evalJob.updated_at = new Date().toISOString()
    mockDb.evals.set(evalId, evalJob)
    return
  }

  // Get prompt version for generation
  const promptVersion = mockDb.promptVersions.get(evalJob.prompt_version_id)
  if (!promptVersion) {
    evalJob.status = 'failed'
    evalJob.error_message = 'Prompt version not found'
    evalJob.updated_at = new Date().toISOString()
    mockDb.evals.set(evalId, evalJob)
    return
  }

  // Prepare grader versions
  const graderVersions = evalJob.grader_configs.map((gc) => ({
    config: gc,
    version: mockDb.graderVersions.get(gc.grader_version_id),
    grader: mockDb.graders.get(gc.grader_id),
  }))

  const rowResults: EvalRowResult[] = []
  const graderScoresAccumulator: Record<string, (number | boolean)[]> = {}

  // Initialize accumulators for each grader
  for (const gc of evalJob.grader_configs) {
    graderScoresAccumulator[gc.grader_id] = []
  }

  // Process each row
  for (let i = 0; i < totalRows; i++) {
    const row = rows[i]

    // Phase 1: Generate model output (mock)
    const template = promptVersion.user_message || promptVersion.template || ''
    let renderedPrompt = template
    for (const [placeholder, columnId] of Object.entries(evalJob.input_mapping)) {
      const value = row.values[columnId]
      renderedPrompt = renderedPrompt.replace(
        new RegExp(`\\{\\{${placeholder}\\}\\}`, 'g'),
        String(value ?? '')
      )
    }

    // Mock LLM output
    const modelOutput = `Generated response for: ${renderedPrompt.slice(0, 50)}...`

    // Phase 2: Run graders on the output
    const graderScores: Record<string, number | boolean> = {}

    for (const { config, version, grader } of graderVersions) {
      if (!version || !grader) continue

      let score: number | boolean
      if (version.output_type === 'float') {
        const min = version.output_range?.min ?? 0
        const max = version.output_range?.max ?? 1
        score = Math.random() * (max - min) + min
        score = Math.round(score * 100) / 100
      } else {
        score = Math.random() > 0.4 // 60% pass rate
      }

      graderScores[config.grader_id] = score
      graderScoresAccumulator[config.grader_id].push(score)
    }

    rowResults.push({
      row_id: row.id,
      model_output: modelOutput,
      grader_scores: graderScores,
    })

    // Update progress
    evalJob.progress = (i + 1) / totalRows
    evalJob.updated_at = new Date().toISOString()
    mockDb.evals.set(evalId, evalJob)

    // Simulate processing time
    await delay(50)
  }

  // Compute aggregate metrics for each grader
  const graderMetrics: Record<string, EvalGraderMetrics> = {}

  for (const { config, version, grader } of graderVersions) {
    if (!version || !grader) continue

    const scores = graderScoresAccumulator[config.grader_id]
    const metrics: EvalGraderMetrics = {
      grader_id: config.grader_id,
      grader_name: grader.name,
      output_type: version.output_type,
    }

    if (version.output_type === 'float') {
      const numScores = scores as number[]
      const sum = numScores.reduce((a, b) => a + b, 0)
      metrics.mean = sum / numScores.length
      
      // Sort for median
      const sorted = [...numScores].sort((a, b) => a - b)
      const mid = Math.floor(sorted.length / 2)
      metrics.median = sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid]
      
      metrics.min = Math.min(...numScores)
      metrics.max = Math.max(...numScores)
      
      // Standard deviation
      const variance = numScores.reduce((acc, val) => acc + Math.pow(val - metrics.mean!, 2), 0) / numScores.length
      metrics.std_dev = Math.sqrt(variance)
    } else {
      const boolScores = scores as boolean[]
      metrics.pass_count = boolScores.filter((s) => s === true).length
      metrics.fail_count = boolScores.filter((s) => s === false).length
      metrics.accuracy = metrics.pass_count / boolScores.length
    }

    graderMetrics[config.grader_id] = metrics
  }

  const endTime = Date.now()

  // Store results
  const results: EvalResults = {
    total_rows: totalRows,
    duration_ms: endTime - startTime,
    grader_metrics: graderMetrics,
    row_results: rowResults,
  }

  // Complete the eval
  evalJob.status = 'completed'
  evalJob.progress = 1
  evalJob.results = results
  evalJob.completed_at = new Date().toISOString()
  evalJob.updated_at = new Date().toISOString()
  mockDb.evals.set(evalId, evalJob)
}

export async function deleteEval(id: string): Promise<void> {
  await delay(DELAY)
  mockDb.evals.delete(id)
}

