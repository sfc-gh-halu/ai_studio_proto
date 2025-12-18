import { mockDb } from './mock-db'
import { delay, generateId } from '@/lib/utils'
import type {
  Prompt,
  PromptVersion,
  CreatePromptRequest,
  CreatePromptVersionRequest,
} from '@/types'

const DELAY = 100

export async function getPrompts(): Promise<Prompt[]> {
  await delay(DELAY)
  return [...mockDb.prompts.values()]
}

export async function getPrompt(id: string): Promise<Prompt | null> {
  await delay(DELAY)
  return mockDb.prompts.get(id) || null
}

export async function createPrompt(data: CreatePromptRequest): Promise<Prompt> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `prompt_${generateId().slice(0, 8)}`
  const versionId = `pv_${generateId().slice(0, 8)}`

  const prompt: Prompt = {
    id,
    name: data.name,
    description: data.description,
    type: data.type,
    current_version_id: versionId,
    created_at: now,
    updated_at: now,
  }

  // Create initial empty version
  const version: PromptVersion = {
    id: versionId,
    prompt_id: id,
    version_number: 1,
    template: '',
    model_id: 'model_gpt4',
    params: { temperature: 0.7, max_tokens: 512 },
    created_at: now,
  }

  mockDb.prompts.set(id, prompt)
  mockDb.promptVersions.set(versionId, version)

  return prompt
}

export async function updatePrompt(
  id: string,
  data: Partial<Pick<Prompt, 'name' | 'description'>>
): Promise<Prompt | null> {
  await delay(DELAY)
  const prompt = mockDb.prompts.get(id)
  if (!prompt) return null

  const updated: Prompt = {
    ...prompt,
    ...data,
    updated_at: new Date().toISOString(),
  }
  mockDb.prompts.set(id, updated)
  return updated
}

export async function deletePrompt(id: string): Promise<boolean> {
  await delay(DELAY)
  return mockDb.prompts.delete(id)
}

export async function getPromptVersions(promptId: string): Promise<PromptVersion[]> {
  await delay(DELAY)
  return mockDb.getVersionsByPrompt(promptId)
}

export async function getPromptVersion(versionId: string): Promise<PromptVersion | null> {
  await delay(DELAY)
  return mockDb.promptVersions.get(versionId) || null
}

export async function createPromptVersion(
  promptId: string,
  data: CreatePromptVersionRequest
): Promise<PromptVersion> {
  await delay(DELAY)
  const prompt = mockDb.prompts.get(promptId)
  if (!prompt) throw new Error('Prompt not found')

  const existingVersions = mockDb.getVersionsByPrompt(promptId)
  const nextVersion = existingVersions.length > 0 
    ? Math.max(...existingVersions.map((v) => v.version_number)) + 1 
    : 1

  const now = new Date().toISOString()
  const id = `pv_${generateId().slice(0, 8)}`

  const version: PromptVersion = {
    id,
    prompt_id: promptId,
    version_number: nextVersion,
    template: data.template,
    system_prompt: data.system_prompt,
    user_message: data.user_message,
    model_id: data.model_id,
    params: data.params,
    metadata: data.metadata,
    created_at: now,
  }

  mockDb.promptVersions.set(id, version)

  // Update prompt's current version
  const updatedPrompt: Prompt = {
    ...prompt,
    current_version_id: id,
    updated_at: now,
  }
  mockDb.prompts.set(promptId, updatedPrompt)

  return version
}

