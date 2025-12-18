import { mockDb } from './mock-db'
import { delay, generateId } from '@/lib/utils'
import type {
  Grader,
  GraderVersion,
  CreateGraderRequest,
  CreateGraderVersionRequest,
} from '@/types'

const DELAY = 100

export async function getGraders(): Promise<Grader[]> {
  await delay(DELAY)
  return [...mockDb.graders.values()]
}

export async function getGrader(id: string): Promise<Grader | null> {
  await delay(DELAY)
  return mockDb.graders.get(id) || null
}

export async function createGrader(data: CreateGraderRequest): Promise<Grader> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `grader_${generateId().slice(0, 8)}`
  const versionId = `gv_${generateId().slice(0, 8)}`

  const grader: Grader = {
    id,
    name: data.name,
    description: data.description,
    current_version_id: versionId,
    created_at: now,
    updated_at: now,
  }

  // Create initial empty version
  const version: GraderVersion = {
    id: versionId,
    grader_id: id,
    version_number: 1,
    template: 'Rate the quality of the model output:\n\nInput: {{input}}\nOutput: {{model_output}}\n\nReturn a score from 0 to 1.',
    model_id: 'model_gpt4',
    params: { temperature: 0, max_tokens: 10 },
    output_type: 'float',
    output_range: { min: 0, max: 1 },
    parse_instructions: 'Return only a number between 0 and 1.',
    created_at: now,
  }

  mockDb.graders.set(id, grader)
  mockDb.graderVersions.set(versionId, version)

  return grader
}

export async function updateGrader(
  id: string,
  data: Partial<Pick<Grader, 'name' | 'description'>>
): Promise<Grader | null> {
  await delay(DELAY)
  const grader = mockDb.graders.get(id)
  if (!grader) return null

  const updated: Grader = {
    ...grader,
    ...data,
    updated_at: new Date().toISOString(),
  }
  mockDb.graders.set(id, updated)
  return updated
}

export async function deleteGrader(id: string): Promise<boolean> {
  await delay(DELAY)
  return mockDb.graders.delete(id)
}

export async function getGraderVersions(graderId: string): Promise<GraderVersion[]> {
  await delay(DELAY)
  return mockDb.getVersionsByGrader(graderId)
}

export async function getGraderVersion(versionId: string): Promise<GraderVersion | null> {
  await delay(DELAY)
  return mockDb.graderVersions.get(versionId) || null
}

export async function createGraderVersion(
  graderId: string,
  data: CreateGraderVersionRequest
): Promise<GraderVersion> {
  await delay(DELAY)
  const grader = mockDb.graders.get(graderId)
  if (!grader) throw new Error('Grader not found')

  const existingVersions = mockDb.getVersionsByGrader(graderId)
  const nextVersion = existingVersions.length > 0
    ? Math.max(...existingVersions.map((v) => v.version_number)) + 1
    : 1

  const now = new Date().toISOString()
  const id = `gv_${generateId().slice(0, 8)}`

  const version: GraderVersion = {
    id,
    grader_id: graderId,
    version_number: nextVersion,
    template: data.template,
    model_id: data.model_id,
    params: data.params,
    output_type: data.output_type,
    output_range: data.output_range,
    parse_instructions: data.parse_instructions,
    created_at: now,
  }

  mockDb.graderVersions.set(id, version)

  // Update grader's current version
  const updatedGrader: Grader = {
    ...grader,
    current_version_id: id,
    updated_at: now,
  }
  mockDb.graders.set(graderId, updatedGrader)

  return version
}

