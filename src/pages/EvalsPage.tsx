import { useEffect, useState } from 'react'
import { Plus, FlaskConical, RefreshCw, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import {
  getDatasets,
  getColumns,
  getModels,
  getPrompts,
  getPromptVersions,
  getGraders,
  getEvals,
  createEval,
  executeEval,
  deleteEval,
} from '@/api'
import { toast } from '@/stores/toast'
import { formatDate } from '@/lib/utils'
import type {
  Dataset,
  DatasetColumn,
  Model,
  Prompt,
  Grader,
  Eval,
  EvalGraderConfig,
} from '@/types'

export function EvalsPage() {
  const [evals, setEvals] = useState<Eval[]>([])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [graders, setGraders] = useState<Grader[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [expandedEvalId, setExpandedEvalId] = useState<string | null>(null)

  // Create form state
  const [evalName, setEvalName] = useState('')
  const [selectedDatasetId, setSelectedDatasetId] = useState('')
  const [datasetColumns, setDatasetColumns] = useState<DatasetColumn[]>([])
  const [selectedPromptId, setSelectedPromptId] = useState('')
  const [selectedPromptVersionId, setSelectedPromptVersionId] = useState('')
  const [selectedModelId, setSelectedModelId] = useState('')
  const [inputMapping, setInputMapping] = useState<Record<string, string>>({})
  const [selectedGraderIds, setSelectedGraderIds] = useState<string[]>([])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedDatasetId) {
      loadDatasetColumns(selectedDatasetId)
    }
  }, [selectedDatasetId])

  useEffect(() => {
    if (selectedPromptId) {
      loadPromptVersions(selectedPromptId)
    }
  }, [selectedPromptId])

  // Grader versions are loaded on-demand but we use current_version_id from grader
  // so we don't need to store them

  async function loadData() {
    setLoading(true)
    const [evalsData, datasetsData, modelsData, promptsData, gradersData] = await Promise.all([
      getEvals(),
      getDatasets(),
      getModels(),
      getPrompts(),
      getGraders(),
    ])
    setEvals(evalsData)
    setDatasets(datasetsData)
    setModels(modelsData)
    setPrompts(promptsData)
    setGraders(gradersData)

    if (modelsData.length > 0) {
      setSelectedModelId(modelsData[0].id)
    }

    setLoading(false)
  }

  async function loadDatasetColumns(datasetId: string) {
    const columns = await getColumns(datasetId)
    setDatasetColumns(columns)
  }

  async function loadPromptVersions(promptId: string) {
    const versions = await getPromptVersions(promptId)

    const prompt = prompts.find((p) => p.id === promptId)
    if (prompt) {
      const current = versions.find((v) => v.id === prompt.current_version_id)
      if (current) {
        setSelectedPromptVersionId(current.id)
        // Extract placeholders
        const template = current.user_message || current.template || ''
        const placeholders = template.match(/\{\{(\w+)\}\}/g) || []
        const mapping: Record<string, string> = {}
        placeholders.forEach((p) => {
          const key = p.slice(2, -2)
          mapping[key] = ''
        })
        setInputMapping(mapping)
      }
    }
  }

  async function handleCreate() {
    if (!evalName || !selectedDatasetId || !selectedPromptVersionId || selectedGraderIds.length === 0) {
      toast({ title: 'Please fill all required fields', variant: 'destructive' })
      return
    }

    setCreating(true)

    try {
      // Build grader configs
      const graderConfigs: EvalGraderConfig[] = selectedGraderIds.map((graderId) => {
        const grader = graders.find((g) => g.id === graderId)
        return {
          grader_id: graderId,
          grader_version_id: grader?.current_version_id || '',
          input_mapping: { model_output: 'model_output' },
        }
      })

      const evalJob = await createEval({
        name: evalName,
        dataset_id: selectedDatasetId,
        prompt_id: selectedPromptId,
        prompt_version_id: selectedPromptVersionId,
        model_id: selectedModelId,
        grader_configs: graderConfigs,
        input_mapping: inputMapping,
      })

      toast({ title: 'Eval started' })
      setCreateOpen(false)
      resetForm()

      // Execute in background
      executeEval(evalJob.id).then(() => {
        toast({ title: 'Eval completed!', variant: 'success' })
        loadData()
      })

      loadData()
    } catch (error) {
      toast({ title: 'Failed to create eval', variant: 'destructive' })
    }

    setCreating(false)
  }

  function resetForm() {
    setEvalName('')
    setSelectedDatasetId('')
    setSelectedPromptId('')
    setSelectedPromptVersionId('')
    setInputMapping({})
    setSelectedGraderIds([])
  }

  async function handleDelete(id: string) {
    await deleteEval(id)
    toast({ title: 'Eval deleted' })
    loadData()
  }

  const inputColumns = datasetColumns.filter(
    (c) => c.role === 'input' || c.role === 'reference_output'
  )

  return (
    <div className="p-8">
      <PageHeader
        title="Evals"
        description="Run bulk evaluations on datasets with prompts and graders"
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Eval
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      ) : evals.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FlaskConical className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No evals yet</h3>
            <p className="text-muted-foreground mb-4 text-center max-w-md">
              Create an eval to test your prompts and models against a dataset using graders
            </p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Eval
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {evals.map((evalJob) => {
            const dataset = datasets.find((d) => d.id === evalJob.dataset_id)
            const prompt = prompts.find((p) => p.id === evalJob.prompt_id)
            const model = models.find((m) => m.id === evalJob.model_id)
            const isExpanded = expandedEvalId === evalJob.id

            return (
              <Card key={evalJob.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{evalJob.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={evalJob.status} />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(evalJob.id)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                  <CardDescription>
                    {dataset?.name} • {prompt?.name} • {model?.name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {evalJob.status === 'running' && (
                    <Progress value={evalJob.progress * 100} />
                  )}

                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Created {formatDate(evalJob.created_at)}</span>
                    {evalJob.results && (
                      <>
                        <span>{evalJob.results.total_rows} rows</span>
                        <span>{(evalJob.results.duration_ms / 1000).toFixed(1)}s</span>
                      </>
                    )}
                  </div>

                  {/* Results Summary */}
                  {evalJob.status === 'completed' && evalJob.results && (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {Object.values(evalJob.results.grader_metrics).map((metric) => (
                          <Badge
                            key={metric.grader_id}
                            variant="outline"
                            className="font-mono"
                          >
                            {metric.grader_name}:{' '}
                            {metric.output_type === 'float'
                              ? `μ ${metric.mean?.toFixed(2)}`
                              : `${((metric.accuracy || 0) * 100).toFixed(0)}%`}
                          </Badge>
                        ))}
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setExpandedEvalId(isExpanded ? null : evalJob.id)
                        }
                        className="w-full"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="mr-2 h-4 w-4" />
                            Hide Details
                          </>
                        ) : (
                          <>
                            <ChevronDown className="mr-2 h-4 w-4" />
                            Show Details
                          </>
                        )}
                      </Button>

                      {isExpanded && (
                        <div className="mt-4 space-y-4">
                          {Object.values(evalJob.results.grader_metrics).map((metric) => (
                            <div
                              key={metric.grader_id}
                              className="bg-muted p-4 rounded-lg"
                            >
                              <h4 className="font-medium mb-2">{metric.grader_name}</h4>
                              {metric.output_type === 'float' ? (
                                <div className="grid grid-cols-5 gap-4 text-sm">
                                  <div>
                                    <span className="text-muted-foreground">Mean</span>
                                    <p className="font-mono">{metric.mean?.toFixed(3)}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Median</span>
                                    <p className="font-mono">{metric.median?.toFixed(3)}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Std Dev</span>
                                    <p className="font-mono">{metric.std_dev?.toFixed(3)}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Min</span>
                                    <p className="font-mono">{metric.min?.toFixed(3)}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Max</span>
                                    <p className="font-mono">{metric.max?.toFixed(3)}</p>
                                  </div>
                                </div>
                              ) : (
                                <div className="grid grid-cols-3 gap-4 text-sm">
                                  <div>
                                    <span className="text-muted-foreground">Pass</span>
                                    <p className="font-mono text-green-500">{metric.pass_count}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Fail</span>
                                    <p className="font-mono text-red-500">{metric.fail_count}</p>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Accuracy</span>
                                    <p className="font-mono">{((metric.accuracy || 0) * 100).toFixed(1)}%</p>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Eval</DialogTitle>
            <DialogDescription>
              Run a bulk evaluation on a dataset
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Eval Name</Label>
              <Input
                value={evalName}
                onChange={(e) => setEvalName(e.target.value)}
                placeholder="e.g., GPT-4 on Support Dataset"
              />
            </div>

            <div className="space-y-2">
              <Label>Dataset</Label>
              <Select value={selectedDatasetId} onValueChange={setSelectedDatasetId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a dataset" />
                </SelectTrigger>
                <SelectContent>
                  {datasets.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name} ({d.row_count} rows)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Prompt</Label>
              <Select value={selectedPromptId} onValueChange={setSelectedPromptId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a prompt" />
                </SelectTrigger>
                <SelectContent>
                  {prompts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {Object.keys(inputMapping).length > 0 && (
              <div className="space-y-2">
                <Label>Map Placeholders to Columns</Label>
                <div className="space-y-2 bg-muted p-3 rounded-lg">
                  {Object.keys(inputMapping).map((placeholder) => (
                    <div key={placeholder} className="grid grid-cols-[100px_1fr] items-center gap-2">
                      <code className="text-xs">{`{{${placeholder}}}`}</code>
                      <Select
                        value={inputMapping[placeholder]}
                        onValueChange={(v) =>
                          setInputMapping({ ...inputMapping, [placeholder]: v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select column" />
                        </SelectTrigger>
                        <SelectContent>
                          {inputColumns.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.display_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Model</Label>
              <Select value={selectedModelId} onValueChange={setSelectedModelId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {models.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Graders</Label>
              <div className="space-y-2 bg-muted p-3 rounded-lg max-h-40 overflow-y-auto">
                {graders.map((grader) => (
                  <div key={grader.id} className="flex items-center gap-2">
                    <Checkbox
                      id={grader.id}
                      checked={selectedGraderIds.includes(grader.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedGraderIds([...selectedGraderIds, grader.id])
                        } else {
                          setSelectedGraderIds(
                            selectedGraderIds.filter((id) => id !== grader.id)
                          )
                        }
                      }}
                    />
                    <label htmlFor={grader.id} className="text-sm cursor-pointer">
                      {grader.name}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <FlaskConical className="mr-2 h-4 w-4" />
                  Run Eval
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatusBadge({ status }: { status: Eval['status'] }) {
  const variants: Record<
    string,
    { variant: 'default' | 'secondary' | 'destructive' | 'success'; label: string }
  > = {
    draft: { variant: 'secondary', label: 'Draft' },
    queued: { variant: 'secondary', label: 'Queued' },
    running: { variant: 'default', label: 'Running' },
    completed: { variant: 'success', label: 'Completed' },
    failed: { variant: 'destructive', label: 'Failed' },
  }

  const v = variants[status] || { variant: 'secondary', label: status }

  return <Badge variant={v.variant}>{v.label}</Badge>
}

