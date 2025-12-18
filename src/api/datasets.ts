import { mockDb } from './mock-db'
import { delay, generateId } from '@/lib/utils'
import type {
  Dataset,
  DatasetColumn,
  DatasetRow,
  CreateDatasetRequest,
  CreateColumnRequest,
  CreateRowRequest,
  ForkDatasetRequest,
  SplitDatasetRequest,
} from '@/types'

const DELAY = 100

// Dataset CRUD
export async function getDatasets(): Promise<Dataset[]> {
  await delay(DELAY)
  return [...mockDb.datasets.values()]
}

export async function getDataset(id: string): Promise<Dataset | null> {
  await delay(DELAY)
  const dataset = mockDb.datasets.get(id)
  if (!dataset) return null
  
  // Attach current schema
  dataset.schema = mockDb.getColumnsByDataset(id)
  dataset.row_count = mockDb.getRowsByDataset(id).length
  return dataset
}

export async function createDataset(data: CreateDatasetRequest): Promise<Dataset> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `ds_${generateId().slice(0, 8)}`

  const dataset: Dataset = {
    id,
    name: data.name,
    description: data.description,
    schema: [],
    row_count: 0,
    created_at: now,
    updated_at: now,
  }

  mockDb.datasets.set(id, dataset)
  return dataset
}

export async function updateDataset(
  id: string,
  data: Partial<Pick<Dataset, 'name' | 'description'>>
): Promise<Dataset | null> {
  await delay(DELAY)
  const dataset = mockDb.datasets.get(id)
  if (!dataset) return null

  const updated: Dataset = {
    ...dataset,
    ...data,
    updated_at: new Date().toISOString(),
  }
  mockDb.datasets.set(id, updated)
  return updated
}

export async function deleteDataset(id: string): Promise<boolean> {
  await delay(DELAY)
  // Delete associated columns and rows
  const columns = mockDb.getColumnsByDataset(id)
  columns.forEach((c) => mockDb.columns.delete(c.id))
  
  const rows = mockDb.getRowsByDataset(id)
  rows.forEach((r) => mockDb.rows.delete(r.id))
  
  return mockDb.datasets.delete(id)
}

// Columns
export async function getColumns(datasetId: string): Promise<DatasetColumn[]> {
  await delay(DELAY)
  return mockDb.getColumnsByDataset(datasetId)
}

export async function createColumn(
  datasetId: string,
  data: CreateColumnRequest
): Promise<DatasetColumn> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `col_${generateId().slice(0, 8)}`

  const column: DatasetColumn = {
    id,
    dataset_id: datasetId,
    name: data.name,
    display_name: data.display_name,
    type: data.type,
    role: data.role,
    source: data.source,
    linked_prompt_id: data.linked_prompt_id,
    linked_model_id: data.linked_model_id,
    linked_grader_id: data.linked_grader_id,
    target_output_column_id: data.target_output_column_id,
    input_mapping: data.input_mapping,
    supports_rerun: data.role === 'model_output' || data.role === 'grader_score',
    created_at: now,
  }

  mockDb.columns.set(id, column)
  
  // Initialize column values in existing rows
  const rows = mockDb.getRowsByDataset(datasetId)
  rows.forEach((row) => {
    row.values[id] = null
    mockDb.rows.set(row.id, row)
  })

  return column
}

export async function updateColumn(
  datasetId: string,
  columnId: string,
  data: Partial<DatasetColumn>
): Promise<DatasetColumn | null> {
  await delay(DELAY)
  const column = mockDb.columns.get(columnId)
  if (!column || column.dataset_id !== datasetId) return null

  const updated: DatasetColumn = {
    ...column,
    ...data,
  }
  mockDb.columns.set(columnId, updated)
  return updated
}

export async function deleteColumn(datasetId: string, columnId: string): Promise<boolean> {
  await delay(DELAY)
  const column = mockDb.columns.get(columnId)
  if (!column || column.dataset_id !== datasetId) return false
  return mockDb.columns.delete(columnId)
}

// Rows
export async function getRows(
  datasetId: string,
  options?: { offset?: number; limit?: number }
): Promise<{ rows: DatasetRow[]; total: number }> {
  await delay(DELAY)
  const allRows = mockDb.getRowsByDataset(datasetId)
  const total = allRows.length
  
  const offset = options?.offset ?? 0
  const limit = options?.limit ?? 100
  
  const rows = allRows.slice(offset, offset + limit)
  return { rows, total }
}

export async function createRow(
  datasetId: string,
  data: CreateRowRequest
): Promise<DatasetRow> {
  await delay(DELAY)
  const now = new Date().toISOString()
  const id = `row_${generateId().slice(0, 8)}`

  const row: DatasetRow = {
    id,
    dataset_id: datasetId,
    values: data.values,
    created_at: now,
    updated_at: now,
  }

  mockDb.rows.set(id, row)
  return row
}

export async function updateRow(
  datasetId: string,
  rowId: string,
  values: Record<string, unknown>
): Promise<DatasetRow | null> {
  await delay(DELAY)
  const row = mockDb.rows.get(rowId)
  if (!row || row.dataset_id !== datasetId) return null

  const updated: DatasetRow = {
    ...row,
    values: { ...row.values, ...values },
    updated_at: new Date().toISOString(),
  }
  mockDb.rows.set(rowId, updated)
  return updated
}

export async function deleteRow(datasetId: string, rowId: string): Promise<boolean> {
  await delay(DELAY)
  const row = mockDb.rows.get(rowId)
  if (!row || row.dataset_id !== datasetId) return false

  // Soft delete
  const updated: DatasetRow = {
    ...row,
    deleted_at: new Date().toISOString(),
  }
  mockDb.rows.set(rowId, updated)
  return true
}

// CSV Import
export async function importCSV(
  datasetId: string,
  data: {
    columns: Array<{
      name: string
      display_name: string
      type: DatasetColumn['type']
      role: DatasetColumn['role']
    }>
    rows: Array<Record<string, unknown>>
  }
): Promise<{ columns: DatasetColumn[]; rowCount: number }> {
  await delay(DELAY * 2)
  const now = new Date().toISOString()

  // Create columns
  const createdColumns: DatasetColumn[] = []
  for (const colData of data.columns) {
    const id = `col_${generateId().slice(0, 8)}`
    const column: DatasetColumn = {
      id,
      dataset_id: datasetId,
      name: colData.name,
      display_name: colData.display_name,
      type: colData.type,
      role: colData.role,
      source: 'uploaded',
      created_at: now,
    }
    mockDb.columns.set(id, column)
    createdColumns.push(column)
  }

  // Create column name to ID mapping
  const nameToId: Record<string, string> = {}
  createdColumns.forEach((col) => {
    nameToId[col.name] = col.id
  })

  // Create rows
  for (const rowData of data.rows) {
    const id = `row_${generateId().slice(0, 8)}`
    const values: Record<string, unknown> = {}
    
    for (const [name, value] of Object.entries(rowData)) {
      if (nameToId[name]) {
        values[nameToId[name]] = value
      }
    }

    const row: DatasetRow = {
      id,
      dataset_id: datasetId,
      values,
      created_at: now,
      updated_at: now,
    }
    mockDb.rows.set(id, row)
  }

  return { columns: createdColumns, rowCount: data.rows.length }
}

// Fork
export async function forkDataset(
  datasetId: string,
  data: ForkDatasetRequest
): Promise<Dataset> {
  await delay(DELAY * 2)
  const now = new Date().toISOString()
  const original = mockDb.datasets.get(datasetId)
  if (!original) throw new Error('Dataset not found')

  const newId = `ds_${generateId().slice(0, 8)}`
  
  // Create new dataset
  const newDataset: Dataset = {
    id: newId,
    name: data.name,
    description: original.description,
    schema: [],
    row_count: 0,
    parent_dataset_id: datasetId,
    created_at: now,
    updated_at: now,
  }

  // Copy columns
  const originalColumns = mockDb.getColumnsByDataset(datasetId)
  const columnIdMap: Record<string, string> = {}
  
  for (const col of originalColumns) {
    const newColId = `col_${generateId().slice(0, 8)}`
    columnIdMap[col.id] = newColId
    
    const newCol: DatasetColumn = {
      ...col,
      id: newColId,
      dataset_id: newId,
      created_at: now,
    }
    mockDb.columns.set(newColId, newCol)
    newDataset.schema.push(newCol)
  }

  // Copy rows
  const originalRows = mockDb.getRowsByDataset(datasetId)
  for (const row of originalRows) {
    const newRowId = `row_${generateId().slice(0, 8)}`
    
    // Remap values to new column IDs
    const newValues: Record<string, unknown> = {}
    for (const [oldColId, value] of Object.entries(row.values)) {
      const newColId = columnIdMap[oldColId]
      if (newColId) {
        newValues[newColId] = value
      }
    }

    const newRow: DatasetRow = {
      id: newRowId,
      dataset_id: newId,
      values: newValues,
      created_at: now,
      updated_at: now,
    }
    mockDb.rows.set(newRowId, newRow)
  }

  newDataset.row_count = originalRows.length
  mockDb.datasets.set(newId, newDataset)
  
  return newDataset
}

// Split
export async function splitDataset(
  datasetId: string,
  data: SplitDatasetRequest
): Promise<{ datasetA: Dataset; datasetB: Dataset }> {
  await delay(DELAY * 2)
  const now = new Date().toISOString()
  const original = mockDb.datasets.get(datasetId)
  if (!original) throw new Error('Dataset not found')

  const originalColumns = mockDb.getColumnsByDataset(datasetId)
  const originalRows = mockDb.getRowsByDataset(datasetId)

  let rowsA: DatasetRow[]
  let rowsB: DatasetRow[]

  if (data.split_mode === 'row_ids' && data.dataset_a_row_ids) {
    const rowIdSet = new Set(data.dataset_a_row_ids)
    rowsA = originalRows.filter((r) => rowIdSet.has(r.id))
    rowsB = originalRows.filter((r) => !rowIdSet.has(r.id))
  } else {
    // Random split
    const ratio = data.ratio_a ?? 0.8
    const shuffled = [...originalRows].sort(() => Math.random() - 0.5)
    const splitIdx = Math.floor(shuffled.length * ratio)
    rowsA = shuffled.slice(0, splitIdx)
    rowsB = shuffled.slice(splitIdx)
  }

  // Helper to create a new dataset with rows
  const createSplitDataset = (
    name: string,
    rows: DatasetRow[]
  ): Dataset => {
    const newId = `ds_${generateId().slice(0, 8)}`
    const columnIdMap: Record<string, string> = {}
    const newSchema: DatasetColumn[] = []

    // Copy columns
    for (const col of originalColumns) {
      const newColId = `col_${generateId().slice(0, 8)}`
      columnIdMap[col.id] = newColId
      
      const newCol: DatasetColumn = {
        ...col,
        id: newColId,
        dataset_id: newId,
        created_at: now,
      }
      mockDb.columns.set(newColId, newCol)
      newSchema.push(newCol)
    }

    // Copy rows
    for (const row of rows) {
      const newRowId = `row_${generateId().slice(0, 8)}`
      const newValues: Record<string, unknown> = {}
      
      for (const [oldColId, value] of Object.entries(row.values)) {
        const newColId = columnIdMap[oldColId]
        if (newColId) {
          newValues[newColId] = value
        }
      }

      const newRow: DatasetRow = {
        id: newRowId,
        dataset_id: newId,
        values: newValues,
        created_at: now,
        updated_at: now,
      }
      mockDb.rows.set(newRowId, newRow)
    }

    const dataset: Dataset = {
      id: newId,
      name,
      description: original.description,
      schema: newSchema,
      row_count: rows.length,
      parent_dataset_id: datasetId,
      created_at: now,
      updated_at: now,
    }
    mockDb.datasets.set(newId, dataset)
    return dataset
  }

  const datasetA = createSplitDataset(data.new_dataset_a_name, rowsA)
  const datasetB = createSplitDataset(data.new_dataset_b_name, rowsB)

  return { datasetA, datasetB }
}

