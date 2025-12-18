import { mockDb } from './mock-db'
import { delay, generateId, renderTemplate, hashString } from '@/lib/utils'
import { useRunStore } from '@/stores/run'
import { useDatasetStore } from '@/stores/dataset'
import type { Run, CreateRunRequest, DatasetRow } from '@/types'

const DELAY = 100

export async function getRuns(datasetId?: string): Promise<Run[]> {
  await delay(DELAY)
  if (datasetId) {
    return mockDb.getRunsByDataset(datasetId)
  }
  return [...mockDb.runs.values()]
}

export async function getRun(id: string): Promise<Run | null> {
  await delay(DELAY)
  return mockDb.runs.get(id) || null
}

export async function createRun(data: CreateRunRequest): Promise<Run> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `run_${generateId().slice(0, 8)}`

  const run: Run = {
    id,
    dataset_id: data.dataset_id,
    type: data.type,
    prompt_version_id: data.prompt_version_id,
    grader_version_id: data.grader_version_id,
    input_column_ids: data.input_column_ids,
    output_column_id: data.output_column_id,
    model_id: data.model_id,
    row_selection: data.row_selection,
    status: 'queued',
    progress: 0,
    created_at: now,
    updated_at: now,
  }

  mockDb.runs.set(id, run)
  return run
}

// Execute a generation run
export async function executeGenerationRun(runId: string): Promise<void> {
  const run = mockDb.runs.get(runId)
  if (!run || run.type !== 'generation') {
    throw new Error('Invalid run')
  }

  const promptVersion = run.prompt_version_id
    ? mockDb.promptVersions.get(run.prompt_version_id)
    : null
  
  if (!promptVersion) {
    throw new Error('Prompt version not found')
  }

  const column = mockDb.columns.get(run.output_column_id)
  if (!column) {
    throw new Error('Output column not found')
  }

  // Get rows to process
  let rowsToProcess: DatasetRow[]
  const allRows = mockDb.getRowsByDataset(run.dataset_id)
  
  if (run.row_selection.type === 'all') {
    rowsToProcess = allRows
  } else if (run.row_selection.type === 'row_ids' && run.row_selection.row_ids) {
    const rowIdSet = new Set(run.row_selection.row_ids)
    rowsToProcess = allRows.filter((r) => rowIdSet.has(r.id))
  } else {
    rowsToProcess = allRows
  }

  // Update run status
  run.status = 'running'
  mockDb.runs.set(runId, run)
  useRunStore.getState().updateRun(runId, { status: 'running' })

  // Process each row
  const total = rowsToProcess.length
  for (let i = 0; i < total; i++) {
    const row = rowsToProcess[i]
    
    // Build template context from row values
    const context: Record<string, unknown> = {}
    const inputMapping = column.input_mapping || {}
    
    for (const [placeholder, colId] of Object.entries(inputMapping)) {
      if (typeof colId === 'string') {
        context[placeholder] = row.values[colId]
      }
    }
    
    // Fallback: use column names as placeholders
    const columns = mockDb.getColumnsByDataset(run.dataset_id)
    columns.forEach((col) => {
      if (!context[col.name]) {
        context[col.name] = row.values[col.id]
      }
    })

    // Render template and generate mock output
    const renderedPrompt = renderTemplate(promptVersion.template, context)
    const mockOutput = `Generated output for: ${hashString(renderedPrompt)}\n\nBased on input, here is a summary:\n- Key point 1\n- Key point 2\n- Key point 3`

    // Update row with generated output
    row.values[run.output_column_id] = mockOutput
    row.updated_at = new Date().toISOString()
    mockDb.rows.set(row.id, row)

    // Update progress
    const progress = (i + 1) / total
    run.progress = progress
    mockDb.runs.set(runId, run)
    useRunStore.getState().updateRun(runId, { progress })

    // Simulate API delay
    await delay(50)
  }

  // Update column with last run version
  column.last_run_prompt_version_id = run.prompt_version_id
  mockDb.columns.set(column.id, column)

  // Complete run
  run.status = 'completed'
  run.progress = 1
  run.updated_at = new Date().toISOString()
  mockDb.runs.set(runId, run)
  useRunStore.getState().completeRun(runId)

  // Refresh dataset store
  const datasetStore = useDatasetStore.getState()
  if (datasetStore.currentDataset?.id === run.dataset_id) {
    datasetStore.setRows(mockDb.getRowsByDataset(run.dataset_id))
    datasetStore.setColumns(mockDb.getColumnsByDataset(run.dataset_id))
  }
}

// Execute a grading run
export async function executeGradingRun(runId: string): Promise<void> {
  const run = mockDb.runs.get(runId)
  if (!run || run.type !== 'grading') {
    throw new Error('Invalid run')
  }

  const graderVersion = run.grader_version_id
    ? mockDb.graderVersions.get(run.grader_version_id)
    : null
  
  if (!graderVersion) {
    throw new Error('Grader version not found')
  }

  const column = mockDb.columns.get(run.output_column_id)
  if (!column) {
    throw new Error('Output column not found')
  }

  // Get rows to process
  let rowsToProcess: DatasetRow[]
  const allRows = mockDb.getRowsByDataset(run.dataset_id)
  
  if (run.row_selection.type === 'all') {
    rowsToProcess = allRows
  } else if (run.row_selection.type === 'row_ids' && run.row_selection.row_ids) {
    const rowIdSet = new Set(run.row_selection.row_ids)
    rowsToProcess = allRows.filter((r) => rowIdSet.has(r.id))
  } else {
    rowsToProcess = allRows
  }

  // Update run status
  run.status = 'running'
  mockDb.runs.set(runId, run)
  useRunStore.getState().updateRun(runId, { status: 'running' })

  // Process each row
  const total = rowsToProcess.length
  const scores: number[] = []
  
  for (let i = 0; i < total; i++) {
    const row = rowsToProcess[i]
    
    // Build template context
    const context: Record<string, unknown> = {}
    const inputMapping = column.input_mapping || {}
    
    for (const [placeholder, colId] of Object.entries(inputMapping)) {
      if (typeof colId === 'string') {
        context[placeholder] = row.values[colId]
      }
    }

    // Add model_output from target column
    if (column.target_output_column_id) {
      context['model_output'] = row.values[column.target_output_column_id]
    }

    // Generate mock score
    let score: number | boolean
    if (graderVersion.output_type === 'float') {
      const min = graderVersion.output_range?.min ?? 0
      const max = graderVersion.output_range?.max ?? 1
      score = Math.random() * (max - min) + min
      score = Math.round(score * 100) / 100
      scores.push(score)
    } else {
      score = Math.random() > 0.5
    }

    // Update row with score
    row.values[run.output_column_id] = score
    row.updated_at = new Date().toISOString()
    mockDb.rows.set(row.id, row)

    // Update progress
    const progress = (i + 1) / total
    run.progress = progress
    mockDb.runs.set(runId, run)
    useRunStore.getState().updateRun(runId, { progress })

    // Simulate API delay
    await delay(30)
  }

  // Calculate summary metrics
  if (graderVersion.output_type === 'float' && scores.length > 0) {
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length
    run.summary_metrics = {
      mean_score: Math.round(mean * 100) / 100,
      count: scores.length,
    }
  }

  // Update column with last run version
  column.last_run_grader_version_id = run.grader_version_id
  mockDb.columns.set(column.id, column)

  // Complete run
  run.status = 'completed'
  run.progress = 1
  run.updated_at = new Date().toISOString()
  mockDb.runs.set(runId, run)
  useRunStore.getState().completeRun(runId)

  // Refresh dataset store
  const datasetStore = useDatasetStore.getState()
  if (datasetStore.currentDataset?.id === run.dataset_id) {
    datasetStore.setRows(mockDb.getRowsByDataset(run.dataset_id))
    datasetStore.setColumns(mockDb.getColumnsByDataset(run.dataset_id))
  }
}

