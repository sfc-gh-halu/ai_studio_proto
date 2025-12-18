import { create } from 'zustand'
import type { Run } from '@/types'

interface RunStore {
  activeRuns: Map<string, Run>
  completedRuns: Run[]
  
  addRun: (run: Run) => void
  updateRun: (runId: string, updates: Partial<Run>) => void
  completeRun: (runId: string) => void
  failRun: (runId: string, error: string) => void
  getRunsForColumn: (columnId: string) => Run[]
}

export const useRunStore = create<RunStore>((set, get) => ({
  activeRuns: new Map(),
  completedRuns: [],
  
  addRun: (run) =>
    set((state) => {
      const newMap = new Map(state.activeRuns)
      newMap.set(run.id, run)
      return { activeRuns: newMap }
    }),
  
  updateRun: (runId, updates) =>
    set((state) => {
      const newMap = new Map(state.activeRuns)
      const existing = newMap.get(runId)
      if (existing) {
        newMap.set(runId, { ...existing, ...updates, updated_at: new Date().toISOString() })
      }
      return { activeRuns: newMap }
    }),
  
  completeRun: (runId) =>
    set((state) => {
      const newMap = new Map(state.activeRuns)
      const run = newMap.get(runId)
      if (run) {
        newMap.delete(runId)
        const completedRun = { ...run, status: 'completed' as const, progress: 1, updated_at: new Date().toISOString() }
        return {
          activeRuns: newMap,
          completedRuns: [...state.completedRuns, completedRun],
        }
      }
      return state
    }),
  
  failRun: (runId, error) =>
    set((state) => {
      const newMap = new Map(state.activeRuns)
      const run = newMap.get(runId)
      if (run) {
        newMap.delete(runId)
        const failedRun = { ...run, status: 'failed' as const, error_message: error, updated_at: new Date().toISOString() }
        return {
          activeRuns: newMap,
          completedRuns: [...state.completedRuns, failedRun],
        }
      }
      return state
    }),
  
  getRunsForColumn: (columnId) => {
    const state = get()
    const activeForColumn = [...state.activeRuns.values()].filter(
      (r) => r.output_column_id === columnId
    )
    const completedForColumn = state.completedRuns.filter(
      (r) => r.output_column_id === columnId
    )
    return [...activeForColumn, ...completedForColumn]
  },
}))

