import { create } from 'zustand'
import type { Dataset, DatasetColumn, DatasetRow } from '@/types'

interface DatasetStore {
  // Current dataset context
  currentDataset: Dataset | null
  columns: DatasetColumn[]
  rows: DatasetRow[]
  
  // Row selection
  selectedRowIds: Set<string>
  
  // Actions
  setCurrentDataset: (dataset: Dataset | null) => void
  setColumns: (columns: DatasetColumn[]) => void
  setRows: (rows: DatasetRow[]) => void
  addRow: (row: DatasetRow) => void
  updateRow: (rowId: string, values: Record<string, unknown>) => void
  deleteRow: (rowId: string) => void
  addColumn: (column: DatasetColumn) => void
  updateColumn: (columnId: string, updates: Partial<DatasetColumn>) => void
  
  // Selection
  selectRow: (rowId: string) => void
  deselectRow: (rowId: string) => void
  toggleRowSelection: (rowId: string) => void
  selectAllRows: () => void
  deselectAllRows: () => void
  selectRowRange: (startId: string, endId: string) => void
}

export const useDatasetStore = create<DatasetStore>((set) => ({
  currentDataset: null,
  columns: [],
  rows: [],
  selectedRowIds: new Set(),
  
  setCurrentDataset: (dataset) => set({ currentDataset: dataset }),
  setColumns: (columns) => set({ columns }),
  setRows: (rows) => set({ rows }),
  
  addRow: (row) =>
    set((state) => ({
      rows: [...state.rows, row],
    })),
  
  updateRow: (rowId, values) =>
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId
          ? { ...row, values: { ...row.values, ...values }, updated_at: new Date().toISOString() }
          : row
      ),
    })),
  
  deleteRow: (rowId) =>
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId
          ? { ...row, deleted_at: new Date().toISOString() }
          : row
      ),
      selectedRowIds: new Set([...state.selectedRowIds].filter((id) => id !== rowId)),
    })),
  
  addColumn: (column) =>
    set((state) => ({
      columns: [...state.columns, column],
    })),
  
  updateColumn: (columnId, updates) =>
    set((state) => ({
      columns: state.columns.map((col) =>
        col.id === columnId ? { ...col, ...updates } : col
      ),
    })),
  
  selectRow: (rowId) =>
    set((state) => {
      const newSet = new Set(state.selectedRowIds)
      newSet.add(rowId)
      return { selectedRowIds: newSet }
    }),
  
  deselectRow: (rowId) =>
    set((state) => {
      const newSet = new Set(state.selectedRowIds)
      newSet.delete(rowId)
      return { selectedRowIds: newSet }
    }),
  
  toggleRowSelection: (rowId) =>
    set((state) => {
      const newSet = new Set(state.selectedRowIds)
      if (newSet.has(rowId)) {
        newSet.delete(rowId)
      } else {
        newSet.add(rowId)
      }
      return { selectedRowIds: newSet }
    }),
  
  selectAllRows: () =>
    set((state) => ({
      selectedRowIds: new Set(
        state.rows.filter((r) => !r.deleted_at).map((r) => r.id)
      ),
    })),
  
  deselectAllRows: () => set({ selectedRowIds: new Set() }),
  
  selectRowRange: (startId, endId) =>
    set((state) => {
      const visibleRows = state.rows.filter((r) => !r.deleted_at)
      const startIdx = visibleRows.findIndex((r) => r.id === startId)
      const endIdx = visibleRows.findIndex((r) => r.id === endId)
      
      if (startIdx === -1 || endIdx === -1) return state
      
      const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx]
      const newSet = new Set(state.selectedRowIds)
      
      for (let i = from; i <= to; i++) {
        newSet.add(visibleRows[i].id)
      }
      
      return { selectedRowIds: newSet }
    }),
}))

