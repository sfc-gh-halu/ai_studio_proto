import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Sparkles, RefreshCw } from 'lucide-react'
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
import {
  getDatasets,
  getColumns,
  getModels,
  getFinetuneJobs,
  createFinetuneJob,
  executeFinetuneJob,
} from '@/api'
import { toast } from '@/stores/toast'
import { formatDate } from '@/lib/utils'
import type { Dataset, DatasetColumn, Model, FinetuneJob } from '@/types'

export function FinetunesPage() {
  const [searchParams] = useSearchParams()
  const initialDatasetId = searchParams.get('dataset')
  
  const [jobs, setJobs] = useState<FinetuneJob[]>([])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  
  // Create form state
  const [selectedDatasetId, setSelectedDatasetId] = useState(initialDatasetId || '')
  const [datasetColumns, setDatasetColumns] = useState<DatasetColumn[]>([])
  const [inputColumnIds, setInputColumnIds] = useState<string[]>([])
  const [outputColumnIds, setOutputColumnIds] = useState<string[]>([])
  const [baseModelId, setBaseModelId] = useState('')
  const [epochs, setEpochs] = useState(3)
  const [learningRate, setLearningRate] = useState(0.0001)
  const [trainValSplit, setTrainValSplit] = useState(0.8)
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
    if (initialDatasetId) {
      setCreateOpen(true)
    }
  }, [initialDatasetId])

  async function loadData() {
    setLoading(true)
    const [jobsData, datasetsData, modelsData] = await Promise.all([
      getFinetuneJobs(),
      getDatasets(),
      getModels(),
    ])
    setJobs(jobsData)
    setDatasets(datasetsData)
    setModels(modelsData)
    
    const baseModels = modelsData.filter((m) => m.type === 'base')
    if (baseModels.length > 0) {
      setBaseModelId(baseModels[0].id)
    }
    
    setLoading(false)
  }

  async function loadDatasetColumns(datasetId: string) {
    const columns = await getColumns(datasetId)
    setDatasetColumns(columns)
    setInputColumnIds([])
    setOutputColumnIds([])
  }

  async function handleCreate() {
    if (!selectedDatasetId || inputColumnIds.length === 0 || outputColumnIds.length === 0) {
      toast({ title: 'Please select input and output columns', variant: 'destructive' })
      return
    }
    
    setCreating(true)
    
    try {
      const job = await createFinetuneJob({
        dataset_id: selectedDatasetId,
        input_column_ids: inputColumnIds,
        output_column_ids: outputColumnIds,
        base_model_id: baseModelId,
        hyperparams: {
          epochs,
          learning_rate: learningRate,
          train_val_split: trainValSplit,
        },
      })
      
      toast({ title: 'Fine-tune job started' })
      setCreateOpen(false)
      
      // Execute in background
      executeFinetuneJob(job.id).then(() => {
        toast({ title: 'Fine-tune completed!', variant: 'success' })
        loadData()
      })
      
      loadData()
    } catch (error) {
      toast({ title: 'Failed to create job', variant: 'destructive' })
    }
    
    setCreating(false)
  }

  const baseModels = models.filter((m) => m.type === 'base')
  const inputColumns = datasetColumns.filter((c) => 
    c.role === 'input' || c.role === 'finetune_input'
  )
  const outputColumns = datasetColumns.filter((c) =>
    c.role === 'reference_output' || c.role === 'finetune_output' || c.role === 'model_output'
  )

  return (
    <div className="p-8">
      <PageHeader
        title="Fine-tune Jobs"
        description="Train custom models from your datasets"
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Fine-tune
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      ) : jobs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No fine-tune jobs yet</h3>
            <p className="text-muted-foreground mb-4 text-center max-w-md">
              Train a custom model by selecting a dataset with input/output pairs
            </p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Start Fine-tuning
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const dataset = datasets.find((d) => d.id === job.dataset_id)
            const baseModel = models.find((m) => m.id === job.base_model_id)
            const resultModel = job.result_model_id
              ? models.find((m) => m.id === job.result_model_id)
              : null
            
            return (
              <Card key={job.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      Fine-tune on {dataset?.name || job.dataset_id}
                    </CardTitle>
                    <StatusBadge status={job.status} />
                  </div>
                  <CardDescription>
                    Base model: {baseModel?.name || job.base_model_id}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {job.status === 'running' && (
                    <Progress value={job.progress * 100} />
                  )}
                  
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Created {formatDate(job.created_at)}</span>
                    {job.hyperparams && (
                      <>
                        <span>Epochs: {job.hyperparams.epochs}</span>
                        <span>LR: {job.hyperparams.learning_rate}</span>
                        {job.hyperparams.train_val_split && (
                          <span>Split: {Math.round((job.hyperparams.train_val_split as number) * 100)}/{Math.round((1 - (job.hyperparams.train_val_split as number)) * 100)}</span>
                        )}
                      </>
                    )}
                  </div>
                  
                  {resultModel && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="success">
                        Result: {resultModel.name}
                      </Badge>
                      {job.metrics?.val_accuracy !== undefined && (
                        <Badge variant="outline" className="font-mono">
                          Val Accuracy: {(job.metrics.val_accuracy * 100).toFixed(1)}%
                        </Badge>
                      )}
                      {job.metrics?.val_loss !== undefined && (
                        <Badge variant="outline" className="font-mono">
                          Val Loss: {job.metrics.val_loss.toFixed(4)}
                        </Badge>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Fine-tune Job</DialogTitle>
            <DialogDescription>
              Train a custom model from your dataset
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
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

            {selectedDatasetId && (
              <>
                <div className="space-y-2">
                  <Label>Input Columns</Label>
                  <Select
                    value={inputColumnIds[0] || ''}
                    onValueChange={(v) => setInputColumnIds([v])}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select input column" />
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

                <div className="space-y-2">
                  <Label>Output Columns</Label>
                  <Select
                    value={outputColumnIds[0] || ''}
                    onValueChange={(v) => setOutputColumnIds([v])}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select output column" />
                    </SelectTrigger>
                    <SelectContent>
                      {outputColumns.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.display_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Base Model</Label>
              <Select value={baseModelId} onValueChange={setBaseModelId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {baseModels.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Epochs</Label>
                <Input
                  type="number"
                  value={epochs}
                  onChange={(e) => setEpochs(parseInt(e.target.value))}
                  min={1}
                  max={10}
                />
              </div>
              <div className="space-y-2">
                <Label>Learning Rate</Label>
                <Input
                  type="number"
                  value={learningRate}
                  onChange={(e) => setLearningRate(parseFloat(e.target.value))}
                  step={0.0001}
                />
              </div>
              <div className="space-y-2">
                <Label>Train/Val Split</Label>
                <Select value={String(trainValSplit)} onValueChange={(v) => setTrainValSplit(parseFloat(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.7">70/30</SelectItem>
                    <SelectItem value="0.8">80/20</SelectItem>
                    <SelectItem value="0.9">90/10</SelectItem>
                    <SelectItem value="0.95">95/5</SelectItem>
                  </SelectContent>
                </Select>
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
                  <Sparkles className="mr-2 h-4 w-4" />
                  Start Fine-tuning
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatusBadge({ status }: { status: FinetuneJob['status'] }) {
  const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'success'; label: string }> = {
    queued: { variant: 'secondary', label: 'Queued' },
    running: { variant: 'default', label: 'Running' },
    completed: { variant: 'success', label: 'Completed' },
    failed: { variant: 'destructive', label: 'Failed' },
  }
  
  const v = variants[status] || { variant: 'secondary', label: status }
  
  return <Badge variant={v.variant}>{v.label}</Badge>
}

