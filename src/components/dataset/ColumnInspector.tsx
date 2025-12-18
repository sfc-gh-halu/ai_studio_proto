import { useEffect, useState } from 'react'
import { X, Play, RefreshCw, FileText, Scale, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useUIStore } from '@/stores/ui'
import { useDatasetStore } from '@/stores/dataset'
import { useRunStore } from '@/stores/run'
import {
  getPrompt,
  getPromptVersion,
  getGrader,
  getGraderVersion,
  createRun,
  executeGenerationRun,
  executeGradingRun,
} from '@/api'
import { toast } from '@/stores/toast'
import { formatDate } from '@/lib/utils'
import type { DatasetColumn, Prompt, PromptVersion, Grader, GraderVersion } from '@/types'

export function ColumnInspector() {
  const { inspectorOpen, inspectorColumnId, closeInspector } = useUIStore()
  const { columns, currentDataset, selectedRowIds, rows } = useDatasetStore()
  const { activeRuns, getRunsForColumn } = useRunStore()
  
  const [column, setColumn] = useState<DatasetColumn | null>(null)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [promptVersion, setPromptVersion] = useState<PromptVersion | null>(null)
  const [grader, setGrader] = useState<Grader | null>(null)
  const [graderVersion, setGraderVersion] = useState<GraderVersion | null>(null)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (inspectorColumnId) {
      const col = columns.find((c) => c.id === inspectorColumnId)
      setColumn(col || null)
      
      if (col?.linked_prompt_id) {
        loadPromptData(col.linked_prompt_id, col.last_run_prompt_version_id)
      } else {
        setPrompt(null)
        setPromptVersion(null)
      }
      
      if (col?.linked_grader_id) {
        loadGraderData(col.linked_grader_id, col.last_run_grader_version_id)
      } else {
        setGrader(null)
        setGraderVersion(null)
      }
    }
  }, [inspectorColumnId, columns])

  async function loadPromptData(promptId: string, versionId?: string) {
    const p = await getPrompt(promptId)
    setPrompt(p)
    if (versionId) {
      const v = await getPromptVersion(versionId)
      setPromptVersion(v)
    } else if (p?.current_version_id) {
      const v = await getPromptVersion(p.current_version_id)
      setPromptVersion(v)
    }
  }

  async function loadGraderData(graderId: string, versionId?: string) {
    const g = await getGrader(graderId)
    setGrader(g)
    if (versionId) {
      const v = await getGraderVersion(versionId)
      setGraderVersion(v)
    } else if (g?.current_version_id) {
      const v = await getGraderVersion(g.current_version_id)
      setGraderVersion(v)
    }
  }

  async function handleRerun() {
    if (!column || !currentDataset) return
    
    setRunning(true)
    
    try {
      const rowSelection = selectedRowIds.size > 0
        ? { type: 'row_ids' as const, row_ids: [...selectedRowIds] }
        : { type: 'all' as const }
      
      if (column.role === 'model_output' && prompt) {
        const run = await createRun({
          type: 'generation',
          dataset_id: currentDataset.id,
          prompt_version_id: prompt.current_version_id,
          input_column_ids: column.input_mapping 
            ? Object.values(column.input_mapping).flat().filter((v): v is string => typeof v === 'string')
            : [],
          output_column_id: column.id,
          model_id: column.linked_model_id || 'model_gpt4',
          row_selection: rowSelection,
        })
        
        useRunStore.getState().addRun(run)
        toast({ title: 'Generation started' })
        
        // Execute in background
        executeGenerationRun(run.id).then(() => {
          toast({ title: 'Generation completed', variant: 'success' })
        }).catch((err) => {
          toast({ title: 'Generation failed', description: err.message, variant: 'destructive' })
        })
      } else if (column.role === 'grader_score' && grader) {
        const run = await createRun({
          type: 'grading',
          dataset_id: currentDataset.id,
          grader_version_id: grader.current_version_id,
          output_column_id: column.id,
          model_id: column.linked_model_id || 'model_gpt4',
          row_selection: rowSelection,
        })
        
        useRunStore.getState().addRun(run)
        toast({ title: 'Grading started' })
        
        // Execute in background
        executeGradingRun(run.id).then(() => {
          toast({ title: 'Grading completed', variant: 'success' })
        }).catch((err) => {
          toast({ title: 'Grading failed', description: err.message, variant: 'destructive' })
        })
      }
    } catch (error) {
      toast({ title: 'Run failed', variant: 'destructive' })
    }
    
    setRunning(false)
  }

  // Calculate metrics for grader columns
  const metrics = column?.role === 'grader_score' ? calculateMetrics(rows, column.id) : null

  if (!inspectorOpen || !column) return null

  const columnRuns = getRunsForColumn(column.id)
  const activeRun = [...activeRuns.values()].find((r) => r.output_column_id === column.id)

  return (
    <div className="w-80 border-l border-border bg-card h-full overflow-auto">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold">Column Inspector</h3>
        <Button variant="ghost" size="icon" onClick={closeInspector}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-4 space-y-6">
        {/* Column Info */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <Info className="h-4 w-4" />
            Column Details
          </h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Name</span>
              <span>{column.display_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Role</span>
              <Badge variant="outline">{column.role}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type</span>
              <span>{column.type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Source</span>
              <span>{column.source}</span>
            </div>
          </div>
        </div>

        <Separator />

        {/* Prompt Info for model_output columns */}
        {column.role === 'model_output' && prompt && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Linked Prompt
            </h4>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{prompt.name}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                {promptVersion && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Version</span>
                      <Badge variant="secondary">v{promptVersion.version_number}</Badge>
                    </div>
                    <div className="bg-muted p-2 rounded text-xs line-clamp-3 font-mono">
                      {promptVersion.template}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Grader Info for grader_score columns */}
        {column.role === 'grader_score' && grader && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Scale className="h-4 w-4" />
              Linked Grader
            </h4>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{grader.name}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                {graderVersion && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Version</span>
                      <Badge variant="secondary">v{graderVersion.version_number}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Output</span>
                      <Badge variant="outline">{graderVersion.output_type}</Badge>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Metrics for grader columns */}
        {metrics && (
          <>
            <Separator />
            <div className="space-y-3">
              <h4 className="text-sm font-medium">Metrics</h4>
              <div className="grid grid-cols-2 gap-2">
                <Card>
                  <CardContent className="p-3 text-center">
                    <div className="text-2xl font-bold">{metrics.mean.toFixed(2)}</div>
                    <div className="text-xs text-muted-foreground">Mean</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3 text-center">
                    <div className="text-2xl font-bold">{metrics.std.toFixed(2)}</div>
                    <div className="text-xs text-muted-foreground">Std Dev</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3 text-center">
                    <div className="text-2xl font-bold">{metrics.min.toFixed(2)}</div>
                    <div className="text-xs text-muted-foreground">Min</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3 text-center">
                    <div className="text-2xl font-bold">{metrics.max.toFixed(2)}</div>
                    <div className="text-xs text-muted-foreground">Max</div>
                  </CardContent>
                </Card>
              </div>
              <div className="text-xs text-muted-foreground text-center">
                Based on {metrics.count} scored rows
              </div>
            </div>
          </>
        )}

        {/* Active Run Progress */}
        {activeRun && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Active Run</h4>
              <Progress value={activeRun.progress * 100} />
              <div className="text-xs text-muted-foreground text-center">
                {Math.round(activeRun.progress * 100)}% complete
              </div>
            </div>
          </>
        )}

        {/* Rerun Button */}
        {(column.role === 'model_output' || column.role === 'grader_score') && (
          <>
            <Separator />
            <Button
              onClick={handleRerun}
              disabled={running || !!activeRun}
              className="w-full"
            >
              {running || activeRun ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  {selectedRowIds.size > 0
                    ? `Re-run on ${selectedRowIds.size} selected rows`
                    : 'Re-run on all rows'}
                </>
              )}
            </Button>
          </>
        )}

        {/* Recent Runs */}
        {columnRuns.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Recent Runs</h4>
              <div className="space-y-2">
                {columnRuns.slice(0, 5).map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between text-xs bg-muted p-2 rounded"
                  >
                    <Badge
                      variant={
                        run.status === 'completed'
                          ? 'success'
                          : run.status === 'failed'
                          ? 'destructive'
                          : 'secondary'
                      }
                    >
                      {run.status}
                    </Badge>
                    <span className="text-muted-foreground">
                      {formatDate(run.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function calculateMetrics(rows: { values: Record<string, unknown> }[], columnId: string) {
  const values = rows
    .map((r) => r.values[columnId])
    .filter((v): v is number => typeof v === 'number')
  
  if (values.length === 0) {
    return { mean: 0, std: 0, min: 0, max: 0, count: 0 }
  }
  
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
  const std = Math.sqrt(variance)
  const min = Math.min(...values)
  const max = Math.max(...values)
  
  return { mean, std, min, max, count: values.length }
}

