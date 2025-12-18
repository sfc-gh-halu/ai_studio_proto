import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Save, Play, History, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getPrompt,
  getPromptVersions,
  createPromptVersion,
  updatePrompt,
  getModels,
  testPrompt,
} from '@/api'
import { toast } from '@/stores/toast'
import { formatDate, extractPlaceholders } from '@/lib/utils'
import type { Prompt, PromptVersion, Model } from '@/types'

export function PromptDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [versions, setVersions] = useState<PromptVersion[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)
  
  // Editor state
  const [systemPrompt, setSystemPrompt] = useState('')
  const [userMessage, setUserMessage] = useState('')
  const [modelId, setModelId] = useState('')
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(512)
  const [hasChanges, setHasChanges] = useState(false)
  
  // Test playground
  const [testContext, setTestContext] = useState<Record<string, string>>({})
  const [testResult, setTestResult] = useState('')
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (id) loadData()
  }, [id])

  async function loadData() {
    setLoading(true)
    const [promptData, versionsData, modelsData] = await Promise.all([
      getPrompt(id!),
      getPromptVersions(id!),
      getModels(),
    ])
    
    if (!promptData) {
      navigate('/prompts')
      return
    }
    
    setPrompt(promptData)
    setVersions(versionsData)
    setModels(modelsData)
    
    // Load current version data
    const currentVersion = versionsData.find((v) => v.id === promptData.current_version_id)
    if (currentVersion) {
      setSystemPrompt(currentVersion.system_prompt || '')
      setUserMessage(currentVersion.user_message || currentVersion.template || '')
      setModelId(currentVersion.model_id)
      setTemperature(currentVersion.params.temperature ?? 0.7)
      setMaxTokens(currentVersion.params.max_tokens ?? 512)
    }
    
    setLoading(false)
  }

  async function handleSave() {
    if (!prompt) return
    
    // Combine system and user message for template (backwards compatibility)
    const combinedTemplate = systemPrompt 
      ? `[System]\n${systemPrompt}\n\n[User]\n${userMessage}`
      : userMessage
    
    await createPromptVersion(prompt.id, {
      template: combinedTemplate,
      system_prompt: systemPrompt,
      user_message: userMessage,
      model_id: modelId,
      params: { temperature, max_tokens: maxTokens },
    })
    
    toast({ title: 'New version saved', variant: 'success' })
    setHasChanges(false)
    loadData()
  }

  async function handleTest() {
    setTesting(true)
    try {
      // Combine for testing
      const combinedTemplate = systemPrompt 
        ? `[System]\n${systemPrompt}\n\n[User]\n${userMessage}`
        : userMessage
      const result = await testPrompt(combinedTemplate, testContext, modelId, {
        temperature,
        max_tokens: maxTokens,
      })
      setTestResult(result.text)
    } catch (error) {
      toast({ title: 'Test failed', variant: 'destructive' })
    }
    setTesting(false)
  }

  async function handleUpdateName(name: string) {
    if (!prompt) return
    await updatePrompt(prompt.id, { name })
    setPrompt({ ...prompt, name })
  }

  const placeholders = extractPlaceholders(userMessage)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!prompt) return null

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/prompts')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <Input
              value={prompt.name}
              onChange={(e) => handleUpdateName(e.target.value)}
              className="text-xl font-bold bg-transparent border-none p-0 h-auto focus-visible:ring-0"
            />
            <p className="text-sm text-muted-foreground mt-1">
              {prompt.description || 'No description'}
            </p>
          </div>
          <Badge variant="secondary">{prompt.type}</Badge>
          <Button onClick={handleSave} disabled={!hasChanges}>
            <Save className="mr-2 h-4 w-4" />
            Save Version
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Main Editor */}
        <div className="flex-1 p-6 overflow-auto">
          <Tabs defaultValue="editor">
            <TabsList>
              <TabsTrigger value="editor">
                <Settings className="mr-2 h-4 w-4" />
                Editor
              </TabsTrigger>
              <TabsTrigger value="test">
                <Play className="mr-2 h-4 w-4" />
                Test
              </TabsTrigger>
              <TabsTrigger value="versions">
                <History className="mr-2 h-4 w-4" />
                Versions ({versions.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="editor" className="mt-6 space-y-6">
              <div className="space-y-2">
                <Label>System Prompt</Label>
                <Textarea
                  value={systemPrompt}
                  onChange={(e) => {
                    setSystemPrompt(e.target.value)
                    setHasChanges(true)
                  }}
                  placeholder="Optional: Define the AI's role and behavior (e.g., 'You are a helpful assistant that summarizes emails.')"
                  className="min-h-[80px] font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label>User Message</Label>
                <Textarea
                  value={userMessage}
                  onChange={(e) => {
                    setUserMessage(e.target.value)
                    setHasChanges(true)
                  }}
                  placeholder="Enter your prompt template. Use {{placeholder}} for variables."
                  className="min-h-[200px] font-mono text-sm"
                />
                {placeholders.length > 0 && (
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sm text-muted-foreground">Placeholders:</span>
                    {placeholders.map((p) => (
                      <Badge key={p} variant="outline">
                        {`{{${p}}}`}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <Separator />

              <div className="grid gap-6 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Model</Label>
                  <Select
                    value={modelId}
                    onValueChange={(v) => {
                      setModelId(v)
                      setHasChanges(true)
                    }}
                  >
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
                  <Label>Temperature: {temperature}</Label>
                  <Slider
                    value={temperature}
                    onChange={(e) => {
                      setTemperature(parseFloat(e.target.value))
                      setHasChanges(true)
                    }}
                    min={0}
                    max={2}
                    step={0.1}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Max Tokens</Label>
                  <Input
                    type="number"
                    value={maxTokens}
                    onChange={(e) => {
                      setMaxTokens(parseInt(e.target.value))
                      setHasChanges(true)
                    }}
                    min={1}
                    max={4096}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="test" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Test Playground</CardTitle>
                  <CardDescription>
                    Fill in placeholder values and test the prompt
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {placeholders.length > 0 ? (
                    placeholders.map((p) => (
                      <div key={p} className="space-y-2">
                        <Label>{p}</Label>
                        <Textarea
                          value={testContext[p] || ''}
                          onChange={(e) =>
                            setTestContext({ ...testContext, [p]: e.target.value })
                          }
                          placeholder={`Enter value for ${p}`}
                          rows={2}
                        />
                      </div>
                    ))
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      No placeholders found in template
                    </p>
                  )}
                  <Button onClick={handleTest} disabled={testing}>
                    <Play className="mr-2 h-4 w-4" />
                    {testing ? 'Running...' : 'Run Test'}
                  </Button>
                </CardContent>
              </Card>

              {testResult && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Result</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="whitespace-pre-wrap text-sm bg-muted p-4 rounded-md">
                      {testResult}
                    </pre>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="versions" className="mt-6">
              <div className="space-y-4">
                {versions.map((v) => (
                  <Card
                    key={v.id}
                    className={v.id === prompt.current_version_id ? 'border-primary' : ''}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">
                          Version {v.version_number}
                          {v.id === prompt.current_version_id && (
                            <Badge className="ml-2" variant="default">
                              Current
                            </Badge>
                          )}
                        </CardTitle>
                        <span className="text-sm text-muted-foreground">
                          {formatDate(v.created_at)}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <pre className="whitespace-pre-wrap text-sm bg-muted p-3 rounded-md line-clamp-3">
                        {v.template}
                      </pre>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span>Model: {models.find((m) => m.id === v.model_id)?.name}</span>
                        <span>Temp: {v.params.temperature}</span>
                        <span>Max tokens: {v.params.max_tokens}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}

