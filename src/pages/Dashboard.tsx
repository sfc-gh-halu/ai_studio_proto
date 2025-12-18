import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Database, FileText, Scale, Cpu, Sparkles, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { getDatasets, getPrompts, getGraders, getModels, getFinetuneJobs } from '@/api'

export function Dashboard() {
  const [stats, setStats] = useState({
    datasets: 0,
    prompts: 0,
    graders: 0,
    models: 0,
    finetunes: 0,
  })

  useEffect(() => {
    async function loadStats() {
      const [datasets, prompts, graders, models, finetunes] = await Promise.all([
        getDatasets(),
        getPrompts(),
        getGraders(),
        getModels(),
        getFinetuneJobs(),
      ])
      setStats({
        datasets: datasets.length,
        prompts: prompts.length,
        graders: graders.length,
        models: models.length,
        finetunes: finetunes.length,
      })
    }
    loadStats()
  }, [])

  const cards = [
    {
      title: 'Datasets',
      description: 'Manage your data',
      icon: Database,
      count: stats.datasets,
      href: '/datasets',
      color: 'text-blue-400',
    },
    {
      title: 'Prompts',
      description: 'Create and version prompts',
      icon: FileText,
      count: stats.prompts,
      href: '/prompts',
      color: 'text-green-400',
    },
    {
      title: 'Graders',
      description: 'LLM-as-judge evaluators',
      icon: Scale,
      count: stats.graders,
      href: '/graders',
      color: 'text-yellow-400',
    },
    {
      title: 'Models',
      description: 'Base and fine-tuned models',
      icon: Cpu,
      count: stats.models,
      href: '/models',
      color: 'text-purple-400',
    },
    {
      title: 'Fine-tunes',
      description: 'Training jobs',
      icon: Sparkles,
      count: stats.finetunes,
      href: '/finetunes',
      color: 'text-pink-400',
    },
  ]

  return (
    <div className="p-8">
      <PageHeader
        title="Welcome to LLM Work Studio"
        description="Manage prompts, datasets, and evaluate model outputs"
      />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.href} to={card.href}>
            <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
                <card.icon className={`h-5 w-5 ${card.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{card.count}</div>
                <CardDescription className="mt-1">{card.description}</CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-12">
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-4">
          <Link to="/datasets">
            <Button>
              <Database className="mr-2 h-4 w-4" />
              New Dataset
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/prompts">
            <Button variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              New Prompt
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link to="/graders">
            <Button variant="outline">
              <Scale className="mr-2 h-4 w-4" />
              New Grader
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-12 p-6 rounded-lg bg-gradient-to-br from-primary/10 to-accent/10 border border-border">
        <h2 className="text-lg font-semibold mb-2">Getting Started</h2>
        <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
          <li>Create a <Link to="/datasets" className="text-primary hover:underline">Dataset</Link> by uploading a CSV file</li>
          <li>Define <Link to="/prompts" className="text-primary hover:underline">Prompts</Link> with template placeholders</li>
          <li>Add model output columns to generate responses</li>
          <li>Create <Link to="/graders" className="text-primary hover:underline">Graders</Link> to evaluate quality</li>
          <li>Iterate on prompts and compare results</li>
        </ol>
      </div>
    </div>
  )
}

