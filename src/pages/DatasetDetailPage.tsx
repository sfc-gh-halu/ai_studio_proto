import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Upload,
  Plus,
  PlusCircle,
  GitFork,
  Scissors,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DatasetGrid } from '@/components/dataset/DatasetGrid'
import { ColumnInspector } from '@/components/dataset/ColumnInspector'
import { CSVImporter } from '@/components/dataset/CSVImporter'
import { AddColumnDialog } from '@/components/dataset/AddColumnDialog'
import { useDatasetStore } from '@/stores/dataset'
import { useUIStore } from '@/stores/ui'
import {
  getDataset,
  getColumns,
  getRows,
  updateDataset,
  createColumn,
  createRow,
  updateRow,
  deleteRow,
  importCSV,
  forkDataset,
  splitDataset,
  createRun,
  executeGenerationRun,
  executeGradingRun,
} from '@/api'
import { useRunStore } from '@/stores/run'
import { toast } from '@/stores/toast'
import type { DatasetColumn } from '@/types'

export function DatasetDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const {
    currentDataset,
    columns,
    rows,
    selectedRowIds,
    setCurrentDataset,
    setColumns,
    setRows,
    addRow,
    updateRow: updateRowStore,
    deleteRow: deleteRowStore,
    addColumn,
  } = useDatasetStore()
  
  const { inspectorOpen } = useUIStore()
  
  const [loading, setLoading] = useState(true)
  const [csvImportOpen, setCsvImportOpen] = useState(false)
  const [addColumnOpen, setAddColumnOpen] = useState(false)
  const [forkOpen, setForkOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [forkName, setForkName] = useState('')
  const [splitMode, setSplitMode] = useState<'selection' | 'random'>('selection')
  const [splitNameA, setSplitNameA] = useState('')
  const [splitNameB, setSplitNameB] = useState('')
  const [splitRatio, setSplitRatio] = useState(0.8)

  useEffect(() => {
    if (id) loadData()
    return () => {
      setCurrentDataset(null)
      setColumns([])
      setRows([])
    }
  }, [id])

  async function loadData() {
    setLoading(true)
    const [dataset, columnsData, rowsData] = await Promise.all([
      getDataset(id!),
      getColumns(id!),
      getRows(id!),
    ])
    
    if (!dataset) {
      navigate('/datasets')
      return
    }
    
    setCurrentDataset(dataset)
    setColumns(columnsData)
    setRows(rowsData.rows)
    setLoading(false)
  }

  async function handleUpdateName(name: string) {
    if (!currentDataset) return
    await updateDataset(currentDataset.id, { name })
    setCurrentDataset({ ...currentDataset, name })
  }

  async function handleCSVImport(data: {
    columns: Array<{
      name: string
      display_name: string
      type: DatasetColumn['type']
      role: DatasetColumn['role']
    }>
    rows: Array<Record<string, unknown>>
  }) {
    if (!currentDataset) return
    
    await importCSV(currentDataset.id, data)
    toast({ title: `Imported ${data.rows.length} rows`, variant: 'success' })
    loadData()
  }

  async function handleAddColumn(columnData: Parameters<typeof createColumn>[1]) {
    if (!currentDataset) return
    
    const column = await createColumn(currentDataset.id, columnData)
    addColumn(column)
    
    // If it's a model output or grader column, trigger a run
    if (columnData.role === 'model_output' && columnData.linked_prompt_id) {
      const run = await createRun({
        type: 'generation',
        dataset_id: currentDataset.id,
        prompt_version_id: columnData.linked_prompt_id, // Will use current version
        input_column_ids: columnData.input_mapping
          ? Object.values(columnData.input_mapping).filter((v): v is string => typeof v === 'string')
          : [],
        output_column_id: column.id,
        model_id: columnData.linked_model_id || 'model_gpt4',
        row_selection: { type: 'all' },
      })
      
      useRunStore.getState().addRun(run)
      toast({ title: 'Generation started' })
      
      executeGenerationRun(run.id).then(() => {
        toast({ title: 'Generation completed', variant: 'success' })
        loadData()
      })
    } else if (columnData.role === 'grader_score' && columnData.linked_grader_id) {
      const run = await createRun({
        type: 'grading',
        dataset_id: currentDataset.id,
        grader_version_id: columnData.linked_grader_id, // Will use current version
        output_column_id: column.id,
        model_id: columnData.linked_model_id || 'model_gpt4',
        row_selection: { type: 'all' },
      })
      
      useRunStore.getState().addRun(run)
      toast({ title: 'Grading started' })
      
      executeGradingRun(run.id).then(() => {
        toast({ title: 'Grading completed', variant: 'success' })
        loadData()
      })
    }
    
    toast({ title: 'Column added', variant: 'success' })
  }

  async function handleAddRow() {
    if (!currentDataset) return
    
    const values: Record<string, unknown> = {}
    columns.forEach((col) => {
      values[col.id] = null
    })
    
    const row = await createRow(currentDataset.id, { values })
    addRow(row)
    toast({ title: 'Row added' })
  }

  async function handleDeleteRow(rowId: string) {
    if (!currentDataset) return
    await deleteRow(currentDataset.id, rowId)
    deleteRowStore(rowId)
    toast({ title: 'Row deleted' })
  }

  async function handleCellEdit(rowId: string, columnId: string, value: unknown) {
    if (!currentDataset) return
    await updateRow(currentDataset.id, rowId, { [columnId]: value })
    updateRowStore(rowId, { [columnId]: value })
  }

  async function handleFork() {
    if (!currentDataset) return
    
    const newDataset = await forkDataset(currentDataset.id, {
      name: forkName || `${currentDataset.name} (fork)`,
    })
    
    toast({ title: 'Dataset forked', variant: 'success' })
    setForkOpen(false)
    navigate(`/datasets/${newDataset.id}`)
  }

  async function handleSplit() {
    if (!currentDataset) return
    
    let result
    if (splitMode === 'selection' && selectedRowIds.size > 0) {
      result = await splitDataset(currentDataset.id, {
        new_dataset_a_name: splitNameA || `${currentDataset.name} A`,
        new_dataset_b_name: splitNameB || `${currentDataset.name} B`,
        split_mode: 'row_ids',
        dataset_a_row_ids: [...selectedRowIds],
      })
    } else {
      result = await splitDataset(currentDataset.id, {
        new_dataset_a_name: splitNameA || `${currentDataset.name} A`,
        new_dataset_b_name: splitNameB || `${currentDataset.name} B`,
        split_mode: 'random',
        ratio_a: splitRatio,
      })
    }
    
    toast({ title: 'Dataset split into two', variant: 'success' })
    setSplitOpen(false)
    navigate(`/datasets/${result.datasetA.id}`)
  }

  const visibleRows = rows.filter((r) => !r.deleted_at)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!currentDataset) return null

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/datasets')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <Input
              value={currentDataset.name}
              onChange={(e) => handleUpdateName(e.target.value)}
              className="text-xl font-bold bg-transparent border-none p-0 h-auto focus-visible:ring-0"
            />
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary">{visibleRows.length} rows</Badge>
              <Badge variant="outline">{columns.length} columns</Badge>
              {currentDataset.parent_dataset_id && (
                <Badge variant="outline">
                  <GitFork className="mr-1 h-3 w-3" />
                  Fork
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setCsvImportOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button variant="outline" onClick={() => setAddColumnOpen(true)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add Column
            </Button>
            <Button variant="outline" onClick={handleAddRow}>
              <Plus className="mr-2 h-4 w-4" />
              Add Row
            </Button>
            <Button variant="outline" onClick={() => {
              setForkName(`${currentDataset.name} (fork)`)
              setForkOpen(true)
            }}>
              <GitFork className="mr-2 h-4 w-4" />
              Fork
            </Button>
            <Button variant="outline" onClick={() => {
              setSplitNameA(`${currentDataset.name} A`)
              setSplitNameB(`${currentDataset.name} B`)
              setSplitOpen(true)
            }}>
              <Scissors className="mr-2 h-4 w-4" />
              Split
            </Button>
            <Button onClick={() => navigate(`/finetunes?dataset=${currentDataset.id}`)}>
              <Sparkles className="mr-2 h-4 w-4" />
              Fine-tune
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden flex">
        <div className="flex-1 p-6 overflow-auto">
          <DatasetGrid
            columns={columns}
            rows={visibleRows}
            onDeleteRow={handleDeleteRow}
            onCellEdit={handleCellEdit}
          />
        </div>
        
        {inspectorOpen && <ColumnInspector />}
      </div>

      {/* CSV Import Dialog */}
      <CSVImporter
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        onImport={handleCSVImport}
      />

      {/* Add Column Dialog */}
      <AddColumnDialog
        open={addColumnOpen}
        onClose={() => setAddColumnOpen(false)}
        onAdd={handleAddColumn}
        existingColumns={columns}
      />

      {/* Fork Dialog */}
      <Dialog open={forkOpen} onOpenChange={setForkOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fork Dataset</DialogTitle>
            <DialogDescription>
              Create a copy of this dataset with all columns and rows
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>New Dataset Name</Label>
              <Input
                value={forkName}
                onChange={(e) => setForkName(e.target.value)}
                placeholder="e.g., My Dataset (fork)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setForkOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleFork}>
              <GitFork className="mr-2 h-4 w-4" />
              Fork Dataset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Split Dialog */}
      <Dialog open={splitOpen} onOpenChange={setSplitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Split Dataset</DialogTitle>
            <DialogDescription>
              Split this dataset into two separate datasets
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Split Mode</Label>
              <Select value={splitMode} onValueChange={(v) => setSplitMode(v as 'selection' | 'random')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="selection" disabled={selectedRowIds.size === 0}>
                    Selected vs Remaining ({selectedRowIds.size} selected)
                  </SelectItem>
                  <SelectItem value="random">Random Split</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {splitMode === 'random' && (
              <div className="space-y-2">
                <Label>Split Ratio (Dataset A)</Label>
                <Input
                  type="number"
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(parseFloat(e.target.value))}
                  min={0.1}
                  max={0.9}
                  step={0.1}
                />
                <p className="text-xs text-muted-foreground">
                  Dataset A: {Math.round(splitRatio * 100)}% | Dataset B: {Math.round((1 - splitRatio) * 100)}%
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Dataset A Name</Label>
                <Input
                  value={splitNameA}
                  onChange={(e) => setSplitNameA(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Dataset B Name</Label>
                <Input
                  value={splitNameB}
                  onChange={(e) => setSplitNameB(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSplitOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSplit}>
              <Scissors className="mr-2 h-4 w-4" />
              Split Dataset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

