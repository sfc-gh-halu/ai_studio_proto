1. Product Overview

Name (placeholder): LLM Work Studio

A web app to:

Manage prompts and LLM-as-judge graders (float or boolean).

Work with datasets in a spreadsheet-like UI (CSV upload, add/remove rows).

Generate model outputs over selected rows using versioned prompts.

Attach grader columns to model output columns (per-model) to evaluate quality.

Re-run output columns using the latest version of their bound prompts.

Control cost by selecting subsets of rows to run generation and grading on.

Fork and split datasets.

Trigger fine-tune jobs from a dataset and then use fine-tuned models as new generators.

Auth: Explicitly out of scope for this spec.

2. Core Concepts & Data Model
2.1 Prompt

Logical prompt definition (e.g., “Email summarization prompt”).

Fields

id: string

name: string

description?: string

type: "generation" | "grader"
(graders are prompts with extra config; see Grader below)

current_version_id: string (the active PromptVersion)

created_at: ISO8601

updated_at: ISO8601

2.2 PromptVersion

Immutable snapshot of a prompt and its generation config.

Fields

id: string

prompt_id: string

version_number: number (1,2,3… per prompt)

template: string

E.g., "Write a reply to: {{input_text}}"

Placeholders map to dataset columns.

model_id: string (default model; may be overridden in some flows if you want)

params: { temperature?: number; max_tokens?: number; top_p?: number; [k: string]: any }

metadata?: any

created_by_user_id?: string (optional if you track users later)

created_at: ISO8601

2.3 Grader

LLM-as-judge definition (logical entity).

Fields

id: string

name: string

description?: string

current_version_id: string

created_at: ISO8601

updated_at: ISO8601

2.4 GraderVersion

Defines a specific grader behavior + output type/schema.

Fields

id: string

grader_id: string

version_number: number

template: string

E.g.:
"You are a strict evaluator. Given input: {{input}} and model output: {{model_output}} and reference: {{reference_output}}, return a score between 0 and 1."

model_id: string

params: { temperature?: number; max_tokens?: number; [k: string]: any }

output_type: "float" | "boolean"

output_range?: { min?: number; max?: number } (for float)

parse_instructions?: string

E.g., "Return only a number between 0 and 1." or "Return YES or NO."

created_by_user_id?: string

created_at: ISO8601

2.5 Dataset

Represents one spreadsheet-like dataset.

Fields

id: string

name: string

description?: string

schema: DatasetColumn[] (denormalized or retrievable via separate table)

row_count: number

parent_dataset_id?: string

For forks/splits, points to original.

created_at: ISO8601

updated_at: ISO8601

2.6 DatasetColumn

One column in the dataset.

Fields

id: string

dataset_id: string

name: string // internal name (unique per dataset)

display_name: string // human label

type: "string" | "number" | "boolean" | "json" | "date"

role: "input" | "reference_output" | "model_output" | "grader_score" | "meta" | "finetune_input" | "finetune_output"

source: "uploaded" | "generated" | "graded" | "computed"

For model output columns (role = "model_output"):

linked_prompt_id: string

last_run_prompt_version_id?: string

linked_model_id: string

supports_rerun: boolean (always true for model_output columns)

For grader columns (role = "grader_score"):

linked_grader_id: string

last_run_grader_version_id?: string

linked_model_id: string // LLM used as judge

target_output_column_id: string// The one model output column this grader evaluates

created_at: ISO8601

2.7 DatasetRow

Fields

id: string

dataset_id: string

values: { [column_id: string]: any }

created_at: ISO8601

updated_at: ISO8601

deleted_at?: ISO8601 (for soft delete; front-end can just hide deleted rows)

2.8 Run

Represents a batch operation over rows and columns (generation or grading).

Fields

id: string

dataset_id: string

type: "generation" | "grading" | "finetune_prep"

prompt_version_id?: string (for generation)

grader_version_id?: string (for grading)

input_column_ids?: string[] (for generation)

output_column_id: string // target column for results

model_id: string

row_selection: { type: "all" | "row_ids" | "filter"; row_ids?: string[]; filter?: any; // optional future rule-based filtering }

status: "queued" | "running" | "completed" | "failed"

progress: number // 0–1

summary_metrics?: any

e.g., { mean_score: 0.84, count: 100 }

error_message?: string

created_at: ISO8601

updated_at: ISO8601

2.9 Model

Represents either a base or fine-tuned model.

Fields

id: string

name: string // visible name

provider: string // e.g., "openai", "mock", "internal"

type: "base" | "fine_tuned"

base_model_id?: string // for fine-tuned models

metadata?: any

created_at: ISO8601

2.10 FinetuneJob

Represents a fine-tuning job started from a dataset.

Fields

id: string

dataset_id: string

input_column_ids: string[]

output_column_ids: string[]

base_model_id: string

status: "queued" | "running" | "completed" | "failed"

result_model_id?: string // created Model on success

hyperparams?: { epochs?: number; learning_rate?: number; [k: string]: any }

created_at: ISO8601

updated_at: ISO8601

3. User Flows
3.1 Grader Management

Goal: Let users define graders (LLM-as-judge) with float or boolean outputs.

Navigate to Grader Management.

Click “New Grader”:

Enter name, description.

Create GraderVersion:

Define template (with placeholders like {{input}}, {{model_output}}, {{reference_output}}).

Choose model_id.

Set params.

Choose output_type (float or boolean) and configure output_range or parse hints.

Save: creates Grader and initial GraderVersion, sets current_version_id.

Grader detail:

View versions.

Test with sample data (render template, call LLM/judge).

Create new versions (prompt changes always create new GraderVersion).

3.2 Dataset Management: CSV, Add/Remove Rows, Fork, Split
3.2.1 Create Dataset & Upload CSV

Go to Datasets list.

Click “New Dataset” → upload CSV.

Import wizard:

Preview rows.

Map columns to name, role, type.

Finish: creates Dataset, DatasetColumns, and DatasetRows.

3.2.2 Add / Remove Rows

On Dataset Detail page:

Add row

“Add Row” button above/below grid.

Creates DatasetRow with empty values map.

Grid shows new row ready for editing.

Delete row

Each row has a menu or delete icon.

Confirm → mark deleted_at or hard delete.

UI hides deleted rows.

(Undo is optional; soft-delete makes it easier later.)

3.2.3 Fork Dataset

On Dataset header, click “Fork Dataset”.

Dialog:

New name (default <name> (fork)).

System:

New Dataset with:

same schema (columns).

same rows (copy data).

parent_dataset_id = original.id.

Fork appears in dataset list.

3.2.4 Split Dataset

Manual split (selection-based):

User selects rows via grid checkboxes.

Click “Split Dataset” and choose:

Split mode: “Selected vs remaining”.

Provide names for Dataset A and Dataset B.

System:

Creates two new datasets:

Both share column schema.

Dataset A rows = selected rows.

Dataset B rows = unselected rows.

Both have parent_dataset_id = original.id.

Original dataset remains unchanged.

Random split (optional):

Click “Split Dataset” → choose “Random split”.

Provide:

ratio_a (e.g. 0.8).

random_seed.

System randomly partitions rows and creates Dataset A/B similar to above.

3.3 Output Columns: Prompt Binding, Version Iteration, Re-run

Requirement highlights:

Output column header selection should show the bound prompt.

Customers can iterate the prompt (new versions) from there.

Each output column supports re-run using the latest prompt version.

Runs can be limited to selected rows.

Flow: Add a model output column

In dataset view, user clicks “Add Column” → choose “Model Output Column”.

Dialog:

Choose existing Prompt (or create new).

Choose PromptVersion (initial).

Choose Model (or use prompt’s default).

Select input columns that map to template placeholders.

Name the column (e.g., model_output_v1).

System:

Creates DatasetColumn:

role = "model_output",

linked_prompt_id,

last_run_prompt_version_id = chosen version,

linked_model_id.

Creates Run (type generation) to fill that column (either all rows or selected rows depending on choice).

UI:

Shows new column; cells populate as the run completes.

Flow: Edit prompt & re-run using latest version

User clicks on the header of a model output column.

Right-side Column Inspector opens:

Shows:

Column metadata.

Bound Prompt (name).

Current PromptVersion used for last run.

Model.

Embedded Prompt Editor view:

Show template for current version (to view).

“Edit prompt”:

Opens an editor that creates a new PromptVersion on save.

Upon save: Prompt.current_version_id is updated to new version.

Rerun:

Button: “Re-run on Selected Rows using Latest Prompt”

If there are selected rows → default option: selected or “all rows”.

Uses:

prompt_version_id = Prompt.current_version_id

output_column_id = this column

model_id = column.linked_model_id

row_selection based on user choice.

Backend:

Creates a new Run.

Updates last_run_prompt_version_id after completion.

Result: each output column is conceptually bound to a logical prompt, and rerun always uses the prompt’s latest version unless user explicitly selects a past version via a more advanced UI.

3.4 Grader Columns: One-to-One with Output Columns (and Model)

Requirement:
Each grader column maps to exactly one model output column and a specific model.

Flow: Add grader column

User selects a model output column in the dataset grid.

Click “Add Grader Column”.

Dialog:

Choose Grader → choose GraderVersion.

Choose judge model (can default from GraderVersion.model_id).

Map placeholders:

input → one or more input columns.

model_output → pre-filled and locked to the selected output column.

reference_output → optional reference output column.

Name grader column (e.g., accuracy_gpt4, pass_fail_v1).

System:

Creates DatasetColumn:

role = "grader_score"

linked_grader_id = grader.id

last_run_grader_version_id = chosen version

linked_model_id = chosen judge model

target_output_column_id = selected output column id

Creates Run of type "grading" to fill that column (all or selected rows).

UI:

New column with scores (float) or booleans.

Column inspector shows the bound grader, model, and the target output column.

Re-running graders

Similar to output columns:

Select grader column header → column inspector.

“Re-run grader on Selected Rows using latest GraderVersion”.

Uses:

grader_version_id = Grader.current_version_id

output_column_id = this grader column

row_selection from selection or “all rows”.

3.5 Row Selection for Cost Control

Goal: All generation and grading runs can be limited to a subset of rows.

Flow

User selects rows in grid (checkboxes or shift-click).

When triggering:

“Generate” (for a model output column) or

“Run Grader” (for a grader column),
the dialog shows:

Run on:

All rows

Selected rows only (N rows) (if there’s a selection)

On confirmation:

row_selection in Run reflects the choice:

{"type": "all"}

or {"type": "row_ids", "row_ids": [...]}

Backend only processes those row IDs.

3.6 Fine-tuning from Dataset

Goal: Fine-tune a model on dataset columns, then use it for new outputs and grading.

Flow: Trigger fine-tune

On Dataset page, click “Fine-tune Model”.

Wizard:

Select input columns (e.g., input_text).

Select output columns (e.g., reference_output).

Choose base model.

Optional hyperparams (epochs, learning rate, etc.).

Confirm:

Creates FinetuneJob with relevant fields.

Backend (or mock):

Moves job through queued → running → completed.

On completion:

Creates a new Model with type = "fine_tuned", base_model_id = base and populates result_model_id.

Use fine-tuned model

When adding a model output column or re-running one:

Users can select any available Model, including fine-tuned ones.

Then they can attach grader columns and compare scores against base model outputs.

4. API Design (Mockable Backend)

No auth headers in this spec.

4.1 Prompts
GET    /prompts
POST   /prompts
GET    /prompts/{id}
PATCH  /prompts/{id}

GET    /prompts/{id}/versions
POST   /prompts/{id}/versions
GET    /prompt-versions/{version_id}


Example: create prompt

POST /prompts
{
  "name": "Email summarizer",
  "description": "Summarize emails into short bullet points",
  "type": "generation"
}

4.2 Graders
GET    /graders
POST   /graders
GET    /graders/{id}
PATCH  /graders/{id}

GET    /graders/{id}/versions
POST   /graders/{id}/versions
GET    /grader-versions/{version_id}

4.3 Datasets, Columns, Rows
GET    /datasets
POST   /datasets
GET    /datasets/{id}
PATCH  /datasets/{id}

POST   /datasets/{id}/import-csv
  // multipart/form-data; returns dataset + inferred schema

GET    /datasets/{id}/columns
POST   /datasets/{id}/columns
PATCH  /datasets/{id}/columns/{column_id}

GET    /datasets/{id}/rows?offset=&limit=
POST   /datasets/{id}/rows
PATCH  /datasets/{id}/rows/{row_id}
DELETE /datasets/{id}/rows/{row_id}


Fork and split

POST /datasets/{id}/fork
POST /datasets/{id}/split


Example /fork payload

{
  "name": "My Dataset (fork)"
}


Example /split payload (manual selection)

{
  "new_dataset_a_name": "Dataset A",
  "new_dataset_b_name": "Dataset B",
  "split_mode": "row_ids",
  "dataset_a_row_ids": ["row_1", "row_5", "row_42"]
}

4.4 Runs (Generation & Grading)
GET  /runs
POST /runs
GET  /runs/{id}


Generation run example

POST /runs
{
  "type": "generation",
  "dataset_id": "ds_123",
  "prompt_version_id": "pv_456",
  "input_column_ids": ["col_input"],
  "output_column_id": "col_model_output_v1",
  "model_id": "model_gpt4",
  "row_selection": {
    "type": "row_ids",
    "row_ids": ["row_1", "row_5"]
  }
}


Grading run example

POST /runs
{
  "type": "grading",
  "dataset_id": "ds_123",
  "grader_version_id": "gv_789",
  "input_mapping": {
    "input": ["col_input"],
    "model_output": "col_model_output_v1",
    "reference_output": "col_reference_output"
  },
  "output_column_id": "col_accuracy_v1",
  "model_id": "model_gpt4_judge",
  "row_selection": {
    "type": "all"
  }
}


input_mapping isn’t stored in the Run model above explicitly; you can either:

embed it in Run as input_mapping?: any, or

rely on DatasetColumn metadata (preferred for persistence).
For API payload clarity, it’s fine to include it here and store as JSON.

4.5 Models & Finetunes
GET  /models
GET  /models/{id}

POST /finetunes
GET  /finetunes
GET  /finetunes/{id}


Example: create finetune job

POST /finetunes
{
  "dataset_id": "ds_123",
  "input_column_ids": ["col_input"],
  "output_column_ids": ["col_reference_output"],
  "base_model_id": "model_gpt4_1_mini",
  "hyperparams": {
    "epochs": 3,
    "learning_rate": 0.0001
  }
}

4.6 Mockable LLM Endpoints

To decouple frontend from real LLM providers:

POST /llm/complete
POST /llm/judge


/llm/complete payload

{
  "model_id": "model_gpt4",
  "prompt": "Rendered prompt with row values",
  "params": {
    "temperature": 0.2,
    "max_tokens": 512
  }
}


/llm/judge payload

{
  "model_id": "model_gpt4_judge",
  "prompt": "Rendered grader prompt",
  "output_type": "float",
  "parse_instructions": "Return a single number between 0 and 1."
}


Mock behavior (for dev):

/llm/complete: return deterministic or simple stub text (e.g., "Generated text for: <hash>").

/llm/judge:

For float: return a random or fixed float (e.g., 0.8).

For boolean: return "YES" or "NO" randomly or based on simple heuristics.

5. Frontend UI & State Overview (High Level)
5.1 Main Screens

Datasets

List of datasets.

Dataset detail with grid + fork/split/fine-tune.

Prompts

List.

Detail with versions and test playground.

Graders

List.

Detail with versions and test playground.

Models / Finetunes

Base and fine-tuned models.

Finetune jobs list.

5.2 Dataset Detail Page

Header

Dataset name, description, row count.

Buttons:

Upload CSV

Add Column

Add Row

Fine-tune Model

Fork Dataset

Split Dataset

Grid

Rows with checkboxes for selection.

Row actions: delete.

Column headers:

Click on model output column → column inspector for prompt + rerun.

Click on grader column → inspector for grader + rerun.

Right Sidebar / Column Inspector

Shows:

Column meta (role, type, source).

If model output:

Prompt info, inline view/editor, rerun controls.

If grader:

Grader info, target output column, rerun controls.

Summary stats (especially for grader columns).

6. Non-Functional & Phasing

Dataset size (MVP): ~50k rows, with pagination.

Runs:

Process in batches, update progress field.

Poll /runs/{id} from frontend.

Versioning:

Prompts & graders: immutable versions, with explicit current_version_id.

Error handling:

Parsing/LLM errors log per-row and set cell to null with an error marker.