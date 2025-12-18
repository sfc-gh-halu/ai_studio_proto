import type {
  Prompt,
  PromptVersion,
  Grader,
  GraderVersion,
  Dataset,
  DatasetColumn,
  DatasetRow,
  Run,
  Model,
  FinetuneJob,
  Eval,
} from '@/types'

// In-memory database
class MockDatabase {
  prompts = new Map<string, Prompt>()
  promptVersions = new Map<string, PromptVersion>()
  graders = new Map<string, Grader>()
  graderVersions = new Map<string, GraderVersion>()
  datasets = new Map<string, Dataset>()
  columns = new Map<string, DatasetColumn>()
  rows = new Map<string, DatasetRow>()
  runs = new Map<string, Run>()
  models = new Map<string, Model>()
  finetuneJobs = new Map<string, FinetuneJob>()
  evals = new Map<string, Eval>()

  constructor() {
    this.seedData()
  }

  private seedData() {
    const now = new Date().toISOString()

    // Seed base models
    const models: Model[] = [
      {
        id: 'model_gpt4',
        name: 'GPT-4',
        provider: 'openai',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_gpt4_turbo',
        name: 'GPT-4 Turbo',
        provider: 'openai',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_gpt35',
        name: 'GPT-3.5 Turbo',
        provider: 'openai',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_claude3',
        name: 'Claude 3 Opus',
        provider: 'anthropic',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_claude3_sonnet',
        name: 'Claude 3 Sonnet',
        provider: 'anthropic',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_deepseek_v3',
        name: 'DeepSeek V3',
        provider: 'deepseek',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_deepseek_coder',
        name: 'DeepSeek Coder',
        provider: 'deepseek',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_qwen2_72b',
        name: 'Qwen2 72B',
        provider: 'alibaba',
        type: 'base',
        created_at: now,
      },
      {
        id: 'model_qwen2_7b',
        name: 'Qwen2 7B',
        provider: 'alibaba',
        type: 'base',
        created_at: now,
      },
    ]
    models.forEach((m) => this.models.set(m.id, m))

    // Seed a sample prompt
    const prompt: Prompt = {
      id: 'prompt_1',
      name: 'Email Summarizer',
      description: 'Summarizes emails into concise bullet points',
      type: 'generation',
      current_version_id: 'pv_1',
      created_at: now,
      updated_at: now,
    }
    this.prompts.set(prompt.id, prompt)

    const promptVersion: PromptVersion = {
      id: 'pv_1',
      prompt_id: 'prompt_1',
      version_number: 1,
      template: '[System]\nYou are a professional email summarizer.\n\n[User]\nSummarize the following email in 3 bullet points:\n\n{{input_text}}',
      system_prompt: 'You are a professional email summarizer.',
      user_message: 'Summarize the following email in 3 bullet points:\n\n{{input_text}}',
      model_id: 'model_gpt4',
      params: { temperature: 0.3, max_tokens: 256 },
      created_at: now,
    }
    this.promptVersions.set(promptVersion.id, promptVersion)

    // Seed a sample grader
    const grader: Grader = {
      id: 'grader_1',
      name: 'Quality Scorer',
      description: 'Rates output quality from 0 to 1',
      current_version_id: 'gv_1',
      created_at: now,
      updated_at: now,
    }
    this.graders.set(grader.id, grader)

    const graderVersion: GraderVersion = {
      id: 'gv_1',
      grader_id: 'grader_1',
      version_number: 1,
      template:
        'You are a strict evaluator. Given the input:\n{{input}}\n\nAnd the model output:\n{{model_output}}\n\nRate the quality of the output on a scale from 0 to 1. Return only a number.',
      model_id: 'model_gpt4',
      params: { temperature: 0, max_tokens: 10 },
      output_type: 'float',
      output_range: { min: 0, max: 1 },
      parse_instructions: 'Return only a number between 0 and 1.',
      created_at: now,
    }
    this.graderVersions.set(graderVersion.id, graderVersion)

    // Seed a reference comparison grader
    const grader2: Grader = {
      id: 'grader_2',
      name: 'Reference Similarity',
      description: 'Compares output against reference output',
      current_version_id: 'gv_2',
      created_at: now,
      updated_at: now,
    }
    this.graders.set(grader2.id, grader2)

    const graderVersion2: GraderVersion = {
      id: 'gv_2',
      grader_id: 'grader_2',
      version_number: 1,
      template:
        'Compare the model output to the reference output.\n\nReference Output:\n{{reference_output}}\n\nModel Output:\n{{model_output}}\n\nRate similarity from 0 (completely different) to 1 (semantically identical). Return only a number.',
      model_id: 'model_gpt4',
      params: { temperature: 0, max_tokens: 10 },
      output_type: 'float',
      output_range: { min: 0, max: 1 },
      parse_instructions: 'Return only a number between 0 and 1.',
      created_at: now,
    }
    this.graderVersions.set(graderVersion2.id, graderVersion2)

    // Seed a boolean pass/fail grader
    const grader3: Grader = {
      id: 'grader_3',
      name: 'Quality Pass/Fail',
      description: 'Checks if output quality is passing or not passing',
      current_version_id: 'gv_3',
      created_at: now,
      updated_at: now,
    }
    this.graders.set(grader3.id, grader3)

    const graderVersion3: GraderVersion = {
      id: 'gv_3',
      grader_id: 'grader_3',
      version_number: 1,
      template:
        'You are a quality evaluator. Given the input:\n{{input}}\n\nAnd the model output:\n{{model_output}}\n\nDetermine if the output quality is PASSING or NOT PASSING.\n\nCriteria for passing:\n- Output is relevant to the input\n- Output is coherent and well-structured\n- Output addresses the main points\n\nRespond with only YES if passing, or NO if not passing.',
      model_id: 'model_gpt4',
      params: { temperature: 0, max_tokens: 5 },
      output_type: 'boolean',
      parse_instructions: 'Return only YES or NO.',
      created_at: now,
    }
    this.graderVersions.set(graderVersion3.id, graderVersion3)

    // Seed a sample dataset
    const dataset: Dataset = {
      id: 'ds_1',
      name: 'Sample Email Dataset',
      description: 'A sample dataset with emails for testing',
      schema: [],
      row_count: 5,
      created_at: now,
      updated_at: now,
    }

    const columns: DatasetColumn[] = [
      {
        id: 'col_input',
        dataset_id: 'ds_1',
        name: 'input_text',
        display_name: 'Input Text',
        type: 'string',
        role: 'input',
        source: 'uploaded',
        created_at: now,
      },
      {
        id: 'col_ref',
        dataset_id: 'ds_1',
        name: 'reference_output',
        display_name: 'Reference Output',
        type: 'string',
        role: 'reference_output',
        source: 'uploaded',
        created_at: now,
      },
    ]

    columns.forEach((c) => this.columns.set(c.id, c))
    dataset.schema = columns

    const sampleEmails = [
      'Hi team, I wanted to follow up on the Q3 budget meeting. We need to finalize numbers by Friday. Please review the attached spreadsheet and send your department estimates. Thanks!',
      'Dear customer, your order #12345 has been shipped. Expected delivery: Monday. Track your package using the link below.',
      'Meeting reminder: Product sync at 3pm today. Agenda: 1) Sprint review, 2) Roadmap updates, 3) Q&A. Join via Zoom.',
      'Happy holidays! Our office will be closed Dec 24-Jan 1. For urgent matters, email support@company.com.',
      'Congratulations! You\'ve been selected for our beta program. Click here to activate your early access.',
    ]

    const sampleRefs = [
      '• Q3 budget meeting follow-up\n• Deadline: Friday\n• Action: Review spreadsheet and send estimates',
      '• Order #12345 shipped\n• Delivery: Monday\n• Tracking available',
      '• Product sync meeting at 3pm\n• Topics: Sprint review, roadmap, Q&A\n• Platform: Zoom',
      '• Holiday closure: Dec 24 - Jan 1\n• Urgent contact: support@company.com',
      '• Beta program selection\n• Action required: Activate early access',
    ]

    for (let i = 0; i < 5; i++) {
      const row: DatasetRow = {
        id: `row_${i + 1}`,
        dataset_id: 'ds_1',
        values: {
          col_input: sampleEmails[i],
          col_ref: sampleRefs[i],
        },
        created_at: now,
        updated_at: now,
      }
      this.rows.set(row.id, row)
    }

    this.datasets.set(dataset.id, dataset)
  }

  // Helper to get items by dataset
  getColumnsByDataset(datasetId: string): DatasetColumn[] {
    return [...this.columns.values()].filter((c) => c.dataset_id === datasetId)
  }

  getRowsByDataset(datasetId: string): DatasetRow[] {
    return [...this.rows.values()].filter(
      (r) => r.dataset_id === datasetId && !r.deleted_at
    )
  }

  getVersionsByPrompt(promptId: string): PromptVersion[] {
    return [...this.promptVersions.values()]
      .filter((v) => v.prompt_id === promptId)
      .sort((a, b) => b.version_number - a.version_number)
  }

  getVersionsByGrader(graderId: string): GraderVersion[] {
    return [...this.graderVersions.values()]
      .filter((v) => v.grader_id === graderId)
      .sort((a, b) => b.version_number - a.version_number)
  }

  getRunsByDataset(datasetId: string): Run[] {
    return [...this.runs.values()].filter((r) => r.dataset_id === datasetId)
  }
}

export const mockDb = new MockDatabase()

