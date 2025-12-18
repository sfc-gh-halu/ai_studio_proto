import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getPrompts, getPromptVersions, getGraders, getGraderVersions, getModels } from '@/api'
import type { Prompt, PromptVersion, Grader, GraderVersion, Model, DatasetColumn, ColumnRole } from '@/types'

interface AddColumnDialogProps {
  open: boolean
  onClose: () => void
  onAdd: (column: {
    name: string
    display_name: string
    type: DatasetColumn['type']
    role: ColumnRole
    source: DatasetColumn['source']
    linked_prompt_id?: string
    linked_model_id?: string
    linked_grader_id?: string
    target_output_column_id?: string
    input_mapping?: Record<string, string>
  }) => Promise<void>
  existingColumns: DatasetColumn[]
}

export function AddColumnDialog({ open, onClose, onAdd, existingColumns }: AddColumnDialogProps) {
  const [tab, setTab] = useState<'basic' | 'model_output' | 'grader'>('basic')
  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [type, setType] = useState<DatasetColumn['type']>('string')
  const [role, setRole] = useState<ColumnRole>('input')
  
  // Model output state
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [promptVersions, setPromptVersions] = useState<PromptVersion[]>([])
  const [selectedPromptId, setSelectedPromptId] = useState('')
  const [selectedVersionId, setSelectedVersionId] = useState('')
  const [models, setModels] = useState<Model[]>([])
  const [selectedModelId, setSelectedModelId] = useState('')
  const [inputMapping, setInputMapping] = useState<Record<string, string>>({})
  
  // Grader state
  const [graders, setGraders] = useState<Grader[]>([])
  const [graderVersions, setGraderVersions] = useState<GraderVersion[]>([])
  const [selectedGraderId, setSelectedGraderId] = useState('')
  const [selectedGraderVersionId, setSelectedGraderVersionId] = useState('')
  const [targetColumnId, setTargetColumnId] = useState('')
  
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    if (open) {
      loadData()
    }
  }, [open])

  useEffect(() => {
    if (selectedPromptId) {
      loadPromptVersions(selectedPromptId)
    }
  }, [selectedPromptId])

  useEffect(() => {
    if (selectedGraderId) {
      loadGraderVersions(selectedGraderId)
    }
  }, [selectedGraderId])

  async function loadData() {
    const [promptsData, gradersData, modelsData] = await Promise.all([
      getPrompts(),
      getGraders(),
      getModels(),
    ])
    setPrompts(promptsData)
    setGraders(gradersData)
    setModels(modelsData)
    
    if (modelsData.length > 0) {
      setSelectedModelId(modelsData[0].id)
    }
  }

  async function loadPromptVersions(promptId: string) {
    const versions = await getPromptVersions(promptId)
    setPromptVersions(versions)
    
    const prompt = prompts.find((p) => p.id === promptId)
    if (prompt && versions.length > 0) {
      const current = versions.find((v) => v.id === prompt.current_version_id)
      if (current) {
        setSelectedVersionId(current.id)
        
        // Extract placeholders and set up input mapping
        const placeholders = current.template.match(/\{\{(\w+)\}\}/g) || []
        const mapping: Record<string, string> = {}
        placeholders.forEach((p) => {
          const key = p.slice(2, -2)
          mapping[key] = ''
        })
        setInputMapping(mapping)
      }
    }
  }

  async function loadGraderVersions(graderId: string) {
    const versions = await getGraderVersions(graderId)
    setGraderVersions(versions)
    
    const grader = graders.find((g) => g.id === graderId)
    if (grader && versions.length > 0) {
      const current = versions.find((v) => v.id === grader.current_version_id)
      if (current) {
        setSelectedGraderVersionId(current.id)
      }
    }
  }

  async function handleAdd() {
    setAdding(true)
    
    try {
      if (tab === 'basic') {
        await onAdd({
          name: name.toLowerCase().replace(/\s+/g, '_'),
          display_name: displayName || name,
          type,
          role,
          source: 'uploaded',
        })
      } else if (tab === 'model_output') {
        const prompt = prompts.find((p) => p.id === selectedPromptId)
        await onAdd({
          name: name.toLowerCase().replace(/\s+/g, '_') || `output_${Date.now()}`,
          display_name: displayName || `${prompt?.name || 'Output'}`,
          type: 'string',
          role: 'model_output',
          source: 'generated',
          linked_prompt_id: selectedPromptId,
          linked_model_id: selectedModelId,
          input_mapping: inputMapping,
        })
      } else if (tab === 'grader') {
        const grader = graders.find((g) => g.id === selectedGraderId)
        const version = graderVersions.find((v) => v.id === selectedGraderVersionId)
        await onAdd({
          name: name.toLowerCase().replace(/\s+/g, '_') || `score_${Date.now()}`,
          display_name: displayName || `${grader?.name || 'Score'}`,
          type: version?.output_type === 'boolean' ? 'boolean' : 'number',
          role: 'grader_score',
          source: 'graded',
          linked_grader_id: selectedGraderId,
          linked_model_id: selectedModelId,
          target_output_column_id: targetColumnId,
          input_mapping: { model_output: targetColumnId },
        })
      }
      
      handleClose()
    } catch (error) {
      console.error('Add column error:', error)
    }
    
    setAdding(false)
  }

  function handleClose() {
    setTab('basic')
    setName('')
    setDisplayName('')
    setType('string')
    setRole('input')
    setSelectedPromptId('')
    setSelectedVersionId('')
    setSelectedGraderId('')
    setSelectedGraderVersionId('')
    setTargetColumnId('')
    setInputMapping({})
    onClose()
  }

  const inputColumns = existingColumns.filter((c) => c.role === 'input' || c.role === 'reference_output')
  const outputColumns = existingColumns.filter((c) => c.role === 'model_output')
  const selectedVersion = promptVersions.find((v) => v.id === selectedVersionId)

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Column</DialogTitle>
          <DialogDescription>
            Add a new column to your dataset
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="basic">Basic</TabsTrigger>
            <TabsTrigger value="model_output">Model Output</TabsTrigger>
            <TabsTrigger value="grader">Grader</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Column Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., category"
              />
            </div>
            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Category"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={type} onValueChange={(v) => setType(v as DatasetColumn['type'])}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="string">String</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="boolean">Boolean</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as ColumnRole)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="input">Input</SelectItem>
                    <SelectItem value="reference_output">Reference Output</SelectItem>
                    <SelectItem value="meta">Meta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="model_output" className="space-y-4 mt-4">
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

            {selectedVersion && Object.keys(inputMapping).length > 0 && (
              <div className="space-y-2">
                <Label>Map Placeholders to Columns</Label>
                <div className="space-y-2 bg-muted p-3 rounded-lg">
                  {Object.keys(inputMapping).map((placeholder) => (
                    <div key={placeholder} className="flex items-center gap-2">
                      <span className="text-sm font-mono text-muted-foreground w-24">
                        {`{{${placeholder}}}`}
                      </span>
                      <Select
                        value={inputMapping[placeholder]}
                        onValueChange={(v) =>
                          setInputMapping({ ...inputMapping, [placeholder]: v })
                        }
                      >
                        <SelectTrigger className="flex-1">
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
              <Label>Column Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., gpt4_output"
              />
            </div>
          </TabsContent>

          <TabsContent value="grader" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Target Output Column</Label>
              <Select value={targetColumnId} onValueChange={setTargetColumnId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select output column to evaluate" />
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

            <div className="space-y-2">
              <Label>Grader</Label>
              <Select value={selectedGraderId} onValueChange={setSelectedGraderId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a grader" />
                </SelectTrigger>
                <SelectContent>
                  {graders.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Judge Model</Label>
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
              <Label>Column Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., quality_score"
              />
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleAdd} disabled={adding}>
            {adding ? 'Adding...' : 'Add Column'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

