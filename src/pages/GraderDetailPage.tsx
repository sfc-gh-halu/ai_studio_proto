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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getGrader,
  getGraderVersions,
  createGraderVersion,
  updateGrader,
  getModels,
  testGrader,
} from '@/api'
import { toast } from '@/stores/toast'
import { formatDate, extractPlaceholders } from '@/lib/utils'
import type { Grader, GraderVersion, Model } from '@/types'

export function GraderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  
  const [grader, setGrader] = useState<Grader | null>(null)
  const [versions, setVersions] = useState<GraderVersion[]>([])
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)
  
  // Editor state
  const [template, setTemplate] = useState('')
  const [modelId, setModelId] = useState('')
  const [outputType, setOutputType] = useState<'float' | 'boolean'>('float')
  const [minScore, setMinScore] = useState(0)
  const [maxScore, setMaxScore] = useState(1)
  const [parseInstructions, setParseInstructions] = useState('')
  const [hasChanges, setHasChanges] = useState(false)
  
  // Test playground
  const [testContext, setTestContext] = useState<Record<string, string>>({})
  const [testResult, setTestResult] = useState<{ result: number | boolean; raw: string } | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (id) loadData()
  }, [id])

  async function loadData() {
    setLoading(true)
    const [graderData, versionsData, modelsData] = await Promise.all([
      getGrader(id!),
      getGraderVersions(id!),
      getModels(),
    ])
    
    if (!graderData) {
      navigate('/graders')
      return
    }
    
    setGrader(graderData)
    setVersions(versionsData)
    setModels(modelsData)
    
    // Load current version data
    const currentVersion = versionsData.find((v) => v.id === graderData.current_version_id)
    if (currentVersion) {
      setTemplate(currentVersion.template)
      setModelId(currentVersion.model_id)
      setOutputType(currentVersion.output_type)
      setMinScore(currentVersion.output_range?.min ?? 0)
      setMaxScore(currentVersion.output_range?.max ?? 1)
      setParseInstructions(currentVersion.parse_instructions || '')
    }
    
    setLoading(false)
  }

  async function handleSave() {
    if (!grader) return
    
    await createGraderVersion(grader.id, {
      template,
      model_id: modelId,
      params: { temperature: 0, max_tokens: 20 },
      output_type: outputType,
      output_range: outputType === 'float' ? { min: minScore, max: maxScore } : undefined,
      parse_instructions: parseInstructions,
    })
    
    toast({ title: 'New version saved', variant: 'success' })
    setHasChanges(false)
    loadData()
  }

  async function handleTest() {
    setTesting(true)
    try {
      const result = await testGrader(template, testContext, modelId, outputType)
      setTestResult({ result: result.result, raw: result.raw_output })
    } catch (error) {
      toast({ title: 'Test failed', variant: 'destructive' })
    }
    setTesting(false)
  }

  async function handleUpdateName(name: string) {
    if (!grader) return
    await updateGrader(grader.id, { name })
    setGrader({ ...grader, name })
  }

  const placeholders = extractPlaceholders(template)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!grader) return null

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/graders')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <Input
              value={grader.name}
              onChange={(e) => handleUpdateName(e.target.value)}
              className="text-xl font-bold bg-transparent border-none p-0 h-auto focus-visible:ring-0"
            />
            <p className="text-sm text-muted-foreground mt-1">
              {grader.description || 'No description'}
            </p>
          </div>
          <Badge variant={outputType === 'float' ? 'secondary' : 'outline'}>
            {outputType}
          </Badge>
          <Button onClick={handleSave} disabled={!hasChanges}>
            <Save className="mr-2 h-4 w-4" />
            Save Version
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden flex">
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
                <Label>Template</Label>
                <Textarea
                  value={template}
                  onChange={(e) => {
                    setTemplate(e.target.value)
                    setHasChanges(true)
                  }}
                  placeholder="Enter your grader template. Use {{input}}, {{model_output}}, {{reference_output}} placeholders."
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

              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label>Judge Model</Label>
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
                  <Label>Output Type</Label>
                  <Select
                    value={outputType}
                    onValueChange={(v: 'float' | 'boolean') => {
                      setOutputType(v)
                      setHasChanges(true)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="float">Float (0-1)</SelectItem>
                      <SelectItem value="boolean">Boolean (Yes/No)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {outputType === 'float' && (
                  <>
                    <div className="space-y-2">
                      <Label>Min Score</Label>
                      <Input
                        type="number"
                        value={minScore}
                        onChange={(e) => {
                          setMinScore(parseFloat(e.target.value))
                          setHasChanges(true)
                        }}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Max Score</Label>
                      <Input
                        type="number"
                        value={maxScore}
                        onChange={(e) => {
                          setMaxScore(parseFloat(e.target.value))
                          setHasChanges(true)
                        }}
                        step={0.1}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">
                  Parse Instructions <span className="text-xs">(optional - for real LLM integration)</span>
                </Label>
                <Textarea
                  value={parseInstructions}
                  onChange={(e) => {
                    setParseInstructions(e.target.value)
                    setHasChanges(true)
                  }}
                  placeholder="Optional: e.g., Return only a number between 0 and 1."
                  rows={2}
                />
              </div>
            </TabsContent>

            <TabsContent value="test" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Test Playground</CardTitle>
                  <CardDescription>
                    Fill in placeholder values and test the grader
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {placeholders.map((p) => (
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
                  ))}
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
                    <div className="flex items-center gap-4">
                      <div className="text-4xl font-bold text-primary">
                        {typeof testResult.result === 'boolean'
                          ? testResult.result ? 'YES' : 'NO'
                          : testResult.result.toFixed(2)}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Raw: {testResult.raw}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="versions" className="mt-6">
              <div className="space-y-4">
                {versions.map((v) => (
                  <Card
                    key={v.id}
                    className={v.id === grader.current_version_id ? 'border-primary' : ''}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">
                          Version {v.version_number}
                          {v.id === grader.current_version_id && (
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
                        <Badge variant="outline">{v.output_type}</Badge>
                        {v.output_type === 'float' && v.output_range && (
                          <span>Range: {v.output_range.min} - {v.output_range.max}</span>
                        )}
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

