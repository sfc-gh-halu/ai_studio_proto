// Core Data Types for LLM Work Studio

// ============= Prompt Types =============
export interface Prompt {
  id: string
  name: string
  description?: string
  type: 'generation' | 'grader'
  current_version_id: string
  created_at: string
  updated_at: string
}

export interface PromptVersion {
  id: string
  prompt_id: string
  version_number: number
  template: string // Legacy - combined template
  system_prompt?: string // System message
  user_message?: string // User message template with placeholders
  model_id: string
  params: GenerationParams
  metadata?: Record<string, unknown>
  created_by_user_id?: string
  created_at: string
}

export interface GenerationParams {
  temperature?: number
  max_tokens?: number
  top_p?: number
  [key: string]: unknown
}

// ============= Grader Types =============
export interface Grader {
  id: string
  name: string
  description?: string
  current_version_id: string
  created_at: string
  updated_at: string
}

export interface GraderVersion {
  id: string
  grader_id: string
  version_number: number
  template: string
  model_id: string
  params: GenerationParams
  output_type: 'float' | 'boolean'
  output_range?: { min?: number; max?: number }
  parse_instructions?: string
  created_by_user_id?: string
  created_at: string
}

// ============= Dataset Types =============
export type ColumnType = 'string' | 'number' | 'boolean' | 'json' | 'date'
export type ColumnRole = 
  | 'input' 
  | 'reference_output' 
  | 'model_output' 
  | 'grader_score' 
  | 'meta' 
  | 'finetune_input' 
  | 'finetune_output'
export type ColumnSource = 'uploaded' | 'generated' | 'graded' | 'computed'

export interface Dataset {
  id: string
  name: string
  description?: string
  schema: DatasetColumn[]
  row_count: number
  parent_dataset_id?: string
  created_at: string
  updated_at: string
}

export interface DatasetColumn {
  id: string
  dataset_id: string
  name: string
  display_name: string
  type: ColumnType
  role: ColumnRole
  source: ColumnSource
  // For model_output columns
  linked_prompt_id?: string
  last_run_prompt_version_id?: string
  linked_model_id?: string
  supports_rerun?: boolean
  // For grader_score columns
  linked_grader_id?: string
  last_run_grader_version_id?: string
  target_output_column_id?: string
  // Mapping for placeholders
  input_mapping?: Record<string, string | string[]>
  created_at: string
}

export interface DatasetRow {
  id: string
  dataset_id: string
  values: Record<string, unknown>
  created_at: string
  updated_at: string
  deleted_at?: string
}

// ============= Run Types =============
export type RunType = 'generation' | 'grading' | 'finetune_prep'
export type RunStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface RowSelection {
  type: 'all' | 'row_ids' | 'filter'
  row_ids?: string[]
  filter?: unknown
}

export interface Run {
  id: string
  dataset_id: string
  type: RunType
  prompt_version_id?: string
  grader_version_id?: string
  input_column_ids?: string[]
  output_column_id: string
  model_id: string
  row_selection: RowSelection
  status: RunStatus
  progress: number
  summary_metrics?: {
    mean_score?: number
    count?: number
    [key: string]: unknown
  }
  error_message?: string
  created_at: string
  updated_at: string
}

// ============= Model Types =============
export type ModelType = 'base' | 'fine_tuned'

export interface Model {
  id: string
  name: string
  provider: string
  type: ModelType
  base_model_id?: string
  metadata?: Record<string, unknown>
  created_at: string
}

// ============= Finetune Types =============
export type FinetuneStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface FinetuneJob {
  id: string
  dataset_id: string
  input_column_ids: string[]
  output_column_ids: string[]
  base_model_id: string
  status: FinetuneStatus
  result_model_id?: string
  hyperparams?: {
    epochs?: number
    learning_rate?: number
    train_val_split?: number // e.g., 0.8 means 80% train, 20% val
    [key: string]: unknown
  }
  metrics?: {
    val_accuracy?: number
    val_loss?: number
    train_loss?: number
  }
  progress: number
  created_at: string
  updated_at: string
}

// ============= Eval Types =============
export type EvalStatus = 'draft' | 'queued' | 'running' | 'completed' | 'failed'

export interface EvalGraderConfig {
  grader_id: string
  grader_version_id: string
  input_mapping: Record<string, string> // placeholder -> column_id or 'model_output'
}

export interface EvalGraderMetrics {
  grader_id: string
  grader_name: string
  output_type: 'float' | 'boolean'
  // For float graders
  mean?: number
  median?: number
  std_dev?: number
  min?: number
  max?: number
  // For boolean graders
  pass_count?: number
  fail_count?: number
  accuracy?: number
}

export interface EvalResults {
  total_rows: number
  duration_ms: number
  grader_metrics: Record<string, EvalGraderMetrics>
  // Store individual row results
  row_results: EvalRowResult[]
}

export interface EvalRowResult {
  row_id: string
  model_output: string
  grader_scores: Record<string, number | boolean> // grader_id -> score
}

export interface Eval {
  id: string
  name: string
  description?: string
  // Configuration
  dataset_id: string
  prompt_id: string
  prompt_version_id: string
  model_id: string
  grader_configs: EvalGraderConfig[]
  // Input/output mapping
  input_mapping: Record<string, string> // placeholder -> column_id
  // Execution state
  status: EvalStatus
  progress: number
  error_message?: string
  // Results (populated after completion)
  results?: EvalResults
  created_at: string
  updated_at: string
  completed_at?: string
}

export interface CreateEvalRequest {
  name: string
  description?: string
  dataset_id: string
  prompt_id: string
  prompt_version_id: string
  model_id: string
  grader_configs: EvalGraderConfig[]
  input_mapping: Record<string, string>
}

// ============= API Request/Response Types =============
export interface CreatePromptRequest {
  name: string
  description?: string
  type: 'generation' | 'grader'
}

export interface CreatePromptVersionRequest {
  template: string
  system_prompt?: string
  user_message?: string
  model_id: string
  params: GenerationParams
  metadata?: Record<string, unknown>
}

export interface CreateGraderRequest {
  name: string
  description?: string
}

export interface CreateGraderVersionRequest {
  template: string
  model_id: string
  params: GenerationParams
  output_type: 'float' | 'boolean'
  output_range?: { min?: number; max?: number }
  parse_instructions?: string
}

export interface CreateDatasetRequest {
  name: string
  description?: string
}

export interface CreateColumnRequest {
  name: string
  display_name: string
  type: ColumnType
  role: ColumnRole
  source: ColumnSource
  linked_prompt_id?: string
  linked_model_id?: string
  linked_grader_id?: string
  target_output_column_id?: string
  input_mapping?: Record<string, string | string[]>
}

export interface CreateRowRequest {
  values: Record<string, unknown>
}

export interface CreateRunRequest {
  type: RunType
  dataset_id: string
  prompt_version_id?: string
  grader_version_id?: string
  input_column_ids?: string[]
  output_column_id: string
  model_id: string
  row_selection: RowSelection
  input_mapping?: Record<string, string | string[]>
}

export interface ForkDatasetRequest {
  name: string
}

export interface SplitDatasetRequest {
  new_dataset_a_name: string
  new_dataset_b_name: string
  split_mode: 'row_ids' | 'random'
  dataset_a_row_ids?: string[]
  ratio_a?: number
  random_seed?: number
}

export interface CreateFinetuneRequest {
  dataset_id: string
  input_column_ids: string[]
  output_column_ids: string[]
  base_model_id: string
  hyperparams?: {
    epochs?: number
    learning_rate?: number
    [key: string]: unknown
  }
}

export interface LLMCompleteRequest {
  model_id: string
  prompt: string
  params: GenerationParams
}

export interface LLMJudgeRequest {
  model_id: string
  prompt: string
  output_type: 'float' | 'boolean'
  parse_instructions?: string
}

