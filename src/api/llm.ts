import { delay, hashString } from '@/lib/utils'
import type { LLMCompleteRequest, LLMJudgeRequest } from '@/types'

const DELAY = 200

export interface LLMCompleteResponse {
  text: string
  model_id: string
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export interface LLMJudgeResponse {
  result: number | boolean
  raw_output: string
  model_id: string
}

export async function llmComplete(request: LLMCompleteRequest): Promise<LLMCompleteResponse> {
  await delay(DELAY)
  
  const promptHash = hashString(request.prompt)
  const mockText = `Generated output for prompt hash: ${promptHash}

Based on the provided input, here is a thoughtful response:

1. First key insight derived from the context
2. Second important observation
3. Actionable recommendation

This response was generated with temperature ${request.params.temperature ?? 0.7}.`

  return {
    text: mockText,
    model_id: request.model_id,
    usage: {
      prompt_tokens: request.prompt.length / 4,
      completion_tokens: mockText.length / 4,
      total_tokens: (request.prompt.length + mockText.length) / 4,
    },
  }
}

export async function llmJudge(request: LLMJudgeRequest): Promise<LLMJudgeResponse> {
  await delay(DELAY)

  let result: number | boolean
  let rawOutput: string

  if (request.output_type === 'float') {
    // Generate a score between 0 and 1
    result = Math.round(Math.random() * 100) / 100
    rawOutput = result.toString()
  } else {
    // Generate boolean
    result = Math.random() > 0.5
    rawOutput = result ? 'YES' : 'NO'
  }

  return {
    result,
    raw_output: rawOutput,
    model_id: request.model_id,
  }
}

// Test prompt rendering
export async function testPrompt(
  template: string,
  context: Record<string, unknown>,
  modelId: string,
  params: Record<string, unknown>
): Promise<LLMCompleteResponse> {
  // Render template
  const renderedPrompt = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return context[key] !== undefined ? String(context[key]) : `{{${key}}}`
  })

  return llmComplete({
    model_id: modelId,
    prompt: renderedPrompt,
    params: {
      temperature: (params.temperature as number) ?? 0.7,
      max_tokens: (params.max_tokens as number) ?? 512,
    },
  })
}

// Test grader
export async function testGrader(
  template: string,
  context: Record<string, unknown>,
  modelId: string,
  outputType: 'float' | 'boolean'
): Promise<LLMJudgeResponse> {
  // Render template
  const renderedPrompt = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return context[key] !== undefined ? String(context[key]) : `{{${key}}}`
  })

  return llmJudge({
    model_id: modelId,
    prompt: renderedPrompt,
    output_type: outputType,
  })
}

