# LLM Work Studio

A web application for managing prompts, datasets, and evaluating LLM outputs with LLM-as-judge graders.

## Features

### Core Functionality
- **Prompt Management**: Create and version prompt templates with placeholder support
- **Grader Management**: Define LLM-as-judge evaluators (float or boolean output)
- **Dataset Management**: Spreadsheet-like UI with CSV import, inline editing
- **Model Output Columns**: Generate outputs using versioned prompts
- **Grader Columns**: Evaluate model outputs with grader scores
- **Row Selection**: Control costs by running on selected rows only
- **Fork & Split**: Create dataset variations for experimentation
- **Fine-tuning**: Train custom models from dataset examples

### Tech Stack
- React 18 + TypeScript + Vite
- Tailwind CSS + shadcn/ui components
- Zustand (state management)
- TanStack Query + TanStack Table
- In-memory mock API (no backend required)

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Usage Guide

### 1. Create a Dataset
- Navigate to **Datasets** → **New Dataset**
- Upload a CSV file or create an empty dataset
- Map columns to roles (input, reference_output, etc.)

### 2. Create a Prompt
- Navigate to **Prompts** → **New Prompt**
- Define a template using `{{placeholder}}` syntax
- Configure model and generation parameters
- Test the prompt with sample values

### 3. Add Model Output Column
- In a dataset, click **Add Column** → **Model Output**
- Select a prompt and map placeholders to input columns
- The column will be populated with generated outputs

### 4. Create a Grader
- Navigate to **Graders** → **New Grader**
- Define a grading template with `{{input}}`, `{{model_output}}`, `{{reference_output}}`
- Choose output type (float 0-1 or boolean)
- Test with sample data

### 5. Add Grader Column
- In a dataset, click **Add Column** → **Grader**
- Select a target model output column
- Choose a grader and judge model
- Scores will be generated for all rows

### 6. Re-run with Selection
- Select specific rows using checkboxes
- Click on a column header to open the inspector
- Use **Re-run** to regenerate only selected rows

### 7. Fork & Split Datasets
- **Fork**: Create a copy with all rows
- **Split**: Divide into two datasets (by selection or randomly)

### 8. Fine-tune Models
- Navigate to a dataset → **Fine-tune Model**
- Select input and output columns
- Configure hyperparameters
- The fine-tuned model appears in the model selector

## Project Structure

```
src/
├── api/          # Mock API layer
├── components/   # UI components
│   ├── ui/       # shadcn/ui primitives
│   ├── layout/   # App shell, sidebar
│   └── dataset/  # Grid, inspector, dialogs
├── pages/        # Route components
├── stores/       # Zustand stores
├── types/        # TypeScript interfaces
└── lib/          # Utilities
```

## Mock API

The app uses an in-memory mock API that simulates:
- CRUD operations for prompts, graders, datasets
- Generation and grading runs with progress
- LLM completions and judgments
- Fine-tune job execution

Data is seeded with sample examples on page load.

## Development

```bash
# Type check
npm run build

# Development
npm run dev
```

## License

MIT
