import { mockDb } from './mock-db'
import { delay, generateId } from '@/lib/utils'
import type { Model, FinetuneJob, CreateFinetuneRequest } from '@/types'

const DELAY = 100

export async function getModels(): Promise<Model[]> {
  await delay(DELAY)
  return [...mockDb.models.values()]
}

export async function getModel(id: string): Promise<Model | null> {
  await delay(DELAY)
  return mockDb.models.get(id) || null
}

export async function getFinetuneJobs(): Promise<FinetuneJob[]> {
  await delay(DELAY)
  return [...mockDb.finetuneJobs.values()]
}

export async function getFinetuneJob(id: string): Promise<FinetuneJob | null> {
  await delay(DELAY)
  return mockDb.finetuneJobs.get(id) || null
}

export async function createFinetuneJob(data: CreateFinetuneRequest): Promise<FinetuneJob> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `ft_${generateId().slice(0, 8)}`

  const job: FinetuneJob = {
    id,
    dataset_id: data.dataset_id,
    input_column_ids: data.input_column_ids,
    output_column_ids: data.output_column_ids,
    base_model_id: data.base_model_id,
    status: 'queued',
    hyperparams: data.hyperparams,
    progress: 0,
    created_at: now,
    updated_at: now,
  }

  mockDb.finetuneJobs.set(id, job)
  return job
}

export async function executeFinetuneJob(jobId: string): Promise<void> {
  const job = mockDb.finetuneJobs.get(jobId)
  if (!job) throw new Error('Finetune job not found')

  // Update to running
  job.status = 'running'
  job.updated_at = new Date().toISOString()
  mockDb.finetuneJobs.set(jobId, job)

  // Simulate training progress
  for (let i = 0; i <= 10; i++) {
    await delay(500)
    job.progress = i / 10
    job.updated_at = new Date().toISOString()
    mockDb.finetuneJobs.set(jobId, job)
  }

  // Create the fine-tuned model
  const baseModel = mockDb.models.get(job.base_model_id)
  const now = new Date().toISOString()
  const modelId = `model_ft_${generateId().slice(0, 8)}`

  const newModel: Model = {
    id: modelId,
    name: `${baseModel?.name || 'Model'} (fine-tuned)`,
    provider: baseModel?.provider || 'custom',
    type: 'fine_tuned',
    base_model_id: job.base_model_id,
    metadata: {
      finetune_job_id: jobId,
      hyperparams: job.hyperparams,
    },
    created_at: now,
  }

  mockDb.models.set(modelId, newModel)

  // Generate mock metrics based on training
  const valAccuracy = 0.75 + Math.random() * 0.2 // 75-95% accuracy
  const valLoss = 0.1 + Math.random() * 0.3 // 0.1-0.4 loss
  const trainLoss = valLoss * (0.7 + Math.random() * 0.2) // slightly lower than val

  // Complete the job
  job.status = 'completed'
  job.result_model_id = modelId
  job.progress = 1
  job.metrics = {
    val_accuracy: Math.round(valAccuracy * 1000) / 1000,
    val_loss: Math.round(valLoss * 10000) / 10000,
    train_loss: Math.round(trainLoss * 10000) / 10000,
  }
  job.updated_at = now
  mockDb.finetuneJobs.set(jobId, job)
}

