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
import { Textarea } from '@/components/ui/textarea'
import { getPrompts, getPromptVersions, getGraders, getGraderVersions, getModels, createPrompt, createPromptVersion } from '@/api'
import type { Prompt, Grader, GraderVersion, Model, DatasetColumn, ColumnRole } from '@/types'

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
  const [selectedPromptId, setSelectedPromptId] = useState('')
  const [models, setModels] = useState<Model[]>([])
  const [selectedModelId, setSelectedModelId] = useState('')
  const [inputMapping, setInputMapping] = useState<Record<string, string>>({})
  
  // Inline prompt editing state
  const [promptMode, setPromptMode] = useState<'select' | 'create'>('select')
  const [promptName, setPromptName] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [userMessage, setUserMessage] = useState('')
  const [originalPromptContent, setOriginalPromptContent] = useState({ system: '', user: '' })
  
  // Grader state
  const [graders, setGraders] = useState<Grader[]>([])
  const [graderVersions, setGraderVersions] = useState<GraderVersion[]>([])
  const [selectedGraderId, setSelectedGraderId] = useState('')
  const [selectedGraderVersionId, setSelectedGraderVersionId] = useState('')
  const [targetColumnId, setTargetColumnId] = useState('')
  const [graderInputMapping, setGraderInputMapping] = useState<Record<string, string>>({})
  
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
    
    const prompt = prompts.find((p) => p.id === promptId)
    if (prompt && versions.length > 0) {
      const current = versions.find((v) => v.id === prompt.current_version_id)
      if (current) {
        // Load content into editable state
        const sys = current.system_prompt || ''
        const usr = current.user_message || current.template || ''
        setSystemPrompt(sys)
        setUserMessage(usr)
        setOriginalPromptContent({ system: sys, user: usr })
        
        // Extract placeholders from user_message
        updateInputMappingFromTemplate(usr)
      }
    }
  }
  
  function updateInputMappingFromTemplate(template: string) {
    const placeholders = template.match(/\{\{(\w+)\}\}/g) || []
    const mapping: Record<string, string> = {}
    placeholders.forEach((p) => {
      const key = p.slice(2, -2)
      mapping[key] = ''
    })
    setInputMapping(mapping)
  }

  async function loadGraderVersions(graderId: string) {
    const versions = await getGraderVersions(graderId)
    setGraderVersions(versions)
    
    const grader = graders.find((g) => g.id === graderId)
    if (grader && versions.length > 0) {
      const current = versions.find((v) => v.id === grader.current_version_id)
      if (current) {
        setSelectedGraderVersionId(current.id)
        
        // Extract placeholders and set up grader input mapping
        // model_output is auto-mapped to target column, so exclude it
        const placeholders = current.template.match(/\{\{(\w+)\}\}/g) || []
        const mapping: Record<string, string> = {}
        placeholders.forEach((p) => {
          const key = p.slice(2, -2)
          if (key !== 'model_output') {
            mapping[key] = ''
          }
        })
        setGraderInputMapping(mapping)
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
        let promptIdToUse = selectedPromptId
        let promptDisplayName = ''
        
        // Combine system and user message for template
        const combinedTemplate = systemPrompt 
          ? `[System]\n${systemPrompt}\n\n[User]\n${userMessage}`
          : userMessage
        
        if (promptMode === 'create') {
          // Create new prompt
          const newPrompt = await createPrompt({
            name: promptName || `Prompt ${Date.now()}`,
            type: 'generation',
          })
          promptIdToUse = newPrompt.id
          promptDisplayName = newPrompt.name
          
          // Create version with content
          await createPromptVersion(newPrompt.id, {
            template: combinedTemplate,
            system_prompt: systemPrompt,
            user_message: userMessage,
            model_id: selectedModelId,
            params: { temperature: 0.7, max_tokens: 512 },
          })
        } else {
          // Using existing prompt
          const prompt = prompts.find((p) => p.id === selectedPromptId)
          promptDisplayName = prompt?.name || 'Output'
          
          // Check if content was modified - save as new version
          const hasChanges = systemPrompt !== originalPromptContent.system || userMessage !== originalPromptContent.user
          if (hasChanges && selectedPromptId) {
            await createPromptVersion(selectedPromptId, {
              template: combinedTemplate,
              system_prompt: systemPrompt,
              user_message: userMessage,
              model_id: selectedModelId,
              params: { temperature: 0.7, max_tokens: 512 },
            })
          }
        }
        
        const colName = name.toLowerCase().replace(/\s+/g, '_') || `output_${Date.now()}`
        await onAdd({
          name: colName,
          display_name: displayName || name || promptDisplayName,
          type: 'string',
          role: 'model_output',
          source: 'generated',
          linked_prompt_id: promptIdToUse,
          linked_model_id: selectedModelId,
          input_mapping: inputMapping,
        })
      } else if (tab === 'grader') {
        const grader = graders.find((g) => g.id === selectedGraderId)
        const version = graderVersions.find((v) => v.id === selectedGraderVersionId)
        // Combine model_output mapping with other input mappings
        const fullMapping = {
          ...graderInputMapping,
          model_output: targetColumnId,
        }
        const colName = name.toLowerCase().replace(/\s+/g, '_') || `score_${Date.now()}`
        await onAdd({
          name: colName,
          display_name: displayName || name || `${grader?.name || 'Score'}`,
          type: version?.output_type === 'boolean' ? 'boolean' : 'number',
          role: 'grader_score',
          source: 'graded',
          linked_grader_id: selectedGraderId,
          linked_model_id: selectedModelId,
          target_output_column_id: targetColumnId,
          input_mapping: fullMapping,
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
    setSelectedGraderId('')
    setSelectedGraderVersionId('')
    setTargetColumnId('')
    setInputMapping({})
    setGraderInputMapping({})
    // Reset inline prompt editing state
    setPromptMode('select')
    setPromptName('')
    setSystemPrompt('')
    setUserMessage('')
    setOriginalPromptContent({ system: '', user: '' })
    onClose()
  }

  // Columns available for prompt input mapping
  const inputColumns = existingColumns.filter((c) => c.role === 'input' || c.role === 'reference_output')
  // Columns available for grader input mapping (includes all text-like columns)
  const graderMappableColumns = existingColumns.filter((c) => 
    c.role === 'input' || c.role === 'reference_output' || c.role === 'model_output'
  )
  const outputColumns = existingColumns.filter((c) => c.role === 'model_output')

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

          <TabsContent value="model_output" className="space-y-4 mt-4 max-h-[60vh] overflow-y-auto pr-1">
            {/* Mode toggle */}
            <div className="flex gap-2">
              <Button
                type="button"
                variant={promptMode === 'select' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setPromptMode('select')
                  setPromptName('')
                  setSystemPrompt('')
                  setUserMessage('')
                  setOriginalPromptContent({ system: '', user: '' })
                  setInputMapping({})
                }}
              >
                Use Existing
              </Button>
              <Button
                type="button"
                variant={promptMode === 'create' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setPromptMode('create')
                  setSelectedPromptId('')
                  setSystemPrompt('')
                  setUserMessage('')
                  setOriginalPromptContent({ system: '', user: '' })
                  setInputMapping({})
                }}
              >
                Create New
              </Button>
            </div>

            {/* Prompt selection (select mode) */}
            {promptMode === 'select' && (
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
            )}

            {/* Prompt name (create mode) */}
            {promptMode === 'create' && (
              <div className="space-y-2">
                <Label>Prompt Name</Label>
                <Input
                  value={promptName}
                  onChange={(e) => setPromptName(e.target.value)}
                  placeholder="e.g., Email Summarizer"
                />
              </div>
            )}

            {/* Inline prompt editor - show when creating OR when existing prompt selected */}
            {(promptMode === 'create' || selectedPromptId) && (
              <>
                <div className="space-y-2">
                  <Label>System Prompt <span className="text-muted-foreground text-xs">(optional)</span></Label>
                  <Textarea
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    placeholder="Define the AI's role and behavior..."
                    className="min-h-[60px] font-mono text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label>User Message</Label>
                  <Textarea
                    value={userMessage}
                    onChange={(e) => {
                      setUserMessage(e.target.value)
                      updateInputMappingFromTemplate(e.target.value)
                    }}
                    placeholder="Enter your prompt template. Use {{placeholder}} for variables."
                    className="min-h-[100px] font-mono text-sm"
                  />
                </div>

                {/* Show "edited" indicator */}
                {promptMode === 'select' && selectedPromptId && (systemPrompt !== originalPromptContent.system || userMessage !== originalPromptContent.user) && (
                  <p className="text-xs text-amber-500">
                    Modified - will save as new version
                  </p>
                )}
              </>
            )}

            {/* Placeholder mapping */}
            {Object.keys(inputMapping).length > 0 && (
              <div className="space-y-2">
                <Label>Map Placeholders to Columns</Label>
                <div className="space-y-3 bg-muted p-3 rounded-lg">
                  {Object.keys(inputMapping).map((placeholder) => (
                    <div key={placeholder} className="grid grid-cols-[120px_1fr] items-center gap-3">
                      <code className="text-xs bg-card px-2 py-1 rounded border border-border">
                        {`{{${placeholder}}}`}
                      </code>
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
              <Label>Model Output Column <span className="text-muted-foreground text-xs">(maps to {'{{model_output}}'})</span></Label>
              <Select value={targetColumnId} onValueChange={setTargetColumnId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select the model output to grade" />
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

            {Object.keys(graderInputMapping).length > 0 && (
              <div className="space-y-2">
                <Label>Map Other Placeholders</Label>
                <div className="space-y-3 bg-muted p-3 rounded-lg">
                  {Object.keys(graderInputMapping).map((placeholder) => (
                    <div key={placeholder} className="grid grid-cols-[140px_1fr] items-center gap-3">
                      <code className="text-xs bg-card px-2 py-1 rounded border border-border">
                        {`{{${placeholder}}}`}
                      </code>
                      <Select
                        value={graderInputMapping[placeholder]}
                        onValueChange={(v) =>
                          setGraderInputMapping({ ...graderInputMapping, [placeholder]: v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select column" />
                        </SelectTrigger>
                        <SelectContent>
                          {graderMappableColumns.map((c) => (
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

