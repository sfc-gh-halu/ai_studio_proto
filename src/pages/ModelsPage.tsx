import { useEffect, useState } from 'react'
import { Cpu, Sparkles } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/layout/PageHeader'
import { getModels } from '@/api'
import { formatDate } from '@/lib/utils'
import type { Model } from '@/types'

export function ModelsPage() {
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadModels()
  }, [])

  async function loadModels() {
    setLoading(true)
    const data = await getModels()
    setModels(data)
    setLoading(false)
  }

  const baseModels = models.filter((m) => m.type === 'base')
  const fineTunedModels = models.filter((m) => m.type === 'fine_tuned')

  return (
    <div className="p-8">
      <PageHeader
        title="Models"
        description="Available models for generation and evaluation"
      />

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Base Models */}
          <div>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Cpu className="h-5 w-5" />
              Base Models ({baseModels.length})
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {baseModels.map((model) => (
                <Card key={model.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{model.name}</CardTitle>
                    <CardDescription>{model.provider}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{model.type}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Fine-tuned Models */}
          <div>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              Fine-tuned Models ({fineTunedModels.length})
            </h2>
            {fineTunedModels.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No fine-tuned models yet</h3>
                  <p className="text-muted-foreground text-center max-w-md">
                    Fine-tune a model from a dataset to create custom models tailored to your use case
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {fineTunedModels.map((model) => {
                  const baseModel = models.find((m) => m.id === model.base_model_id)
                  return (
                    <Card key={model.id}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base">{model.name}</CardTitle>
                        <CardDescription>
                          Based on {baseModel?.name || model.base_model_id}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="default">fine-tuned</Badge>
                          <span>Created {formatDate(model.created_at)}</span>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

