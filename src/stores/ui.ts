import { create } from 'zustand'

interface UIStore {
  // Column inspector
  inspectorOpen: boolean
  inspectorColumnId: string | null
  openInspector: (columnId: string) => void
  closeInspector: () => void
  
  // Dialogs
  activeDialog: string | null
  dialogData: Record<string, unknown>
  openDialog: (dialogId: string, data?: Record<string, unknown>) => void
  closeDialog: () => void
}

export const useUIStore = create<UIStore>((set) => ({
  // Column inspector
  inspectorOpen: false,
  inspectorColumnId: null,
  openInspector: (columnId) =>
    set({ inspectorOpen: true, inspectorColumnId: columnId }),
  closeInspector: () =>
    set({ inspectorOpen: false, inspectorColumnId: null }),
  
  // Dialogs
  activeDialog: null,
  dialogData: {},
  openDialog: (dialogId, data = {}) =>
    set({ activeDialog: dialogId, dialogData: data }),
  closeDialog: () =>
    set({ activeDialog: null, dialogData: {} }),
}))

