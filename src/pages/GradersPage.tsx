import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Scale, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { getGraders, createGrader, deleteGrader, getGraderVersions } from '@/api'
import { toast } from '@/stores/toast'
import { formatDate } from '@/lib/utils'
import type { Grader, GraderVersion } from '@/types'

export function GradersPage() {
  const navigate = useNavigate()
  const [graders, setGraders] = useState<Grader[]>([])
  const [graderVersions, setGraderVersions] = useState<Record<string, GraderVersion>>({})
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [newGrader, setNewGrader] = useState({ name: '', description: '' })

  useEffect(() => {
    loadGraders()
  }, [])

  async function loadGraders() {
    setLoading(true)
    const data = await getGraders()
    setGraders(data)
    
    // Load current versions for each grader
    const versionsMap: Record<string, GraderVersion> = {}
    for (const grader of data) {
      const versions = await getGraderVersions(grader.id)
      const current = versions.find((v) => v.id === grader.current_version_id)
      if (current) {
        versionsMap[grader.id] = current
      }
    }
    setGraderVersions(versionsMap)
    setLoading(false)
  }

  async function handleCreate() {
    if (!newGrader.name.trim()) {
      toast({ title: 'Name is required', variant: 'destructive' })
      return
    }

    const grader = await createGrader({
      name: newGrader.name,
      description: newGrader.description,
    })

    toast({ title: 'Grader created', variant: 'success' })
    setCreateOpen(false)
    setNewGrader({ name: '', description: '' })
    navigate(`/graders/${grader.id}`)
  }

  async function handleDelete(id: string) {
    await deleteGrader(id)
    toast({ title: 'Grader deleted' })
    loadGraders()
  }

  return (
    <div className="p-8">
      <PageHeader
        title="Graders"
        description="LLM-as-judge evaluators for rating model outputs"
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Grader
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      ) : graders.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Scale className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No graders yet</h3>
            <p className="text-muted-foreground mb-4">Create your first grader to evaluate outputs</p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Grader
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {graders.map((grader) => {
            const version = graderVersions[grader.id]
            return (
              <Card key={grader.id} className="hover:border-primary/50 transition-colors">
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <div className="space-y-1">
                    <Link to={`/graders/${grader.id}`}>
                      <CardTitle className="text-base hover:text-primary cursor-pointer">
                        {grader.name}
                      </CardTitle>
                    </Link>
                    <CardDescription className="line-clamp-2">
                      {grader.description || 'No description'}
                    </CardDescription>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => navigate(`/graders/${grader.id}`)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => handleDelete(grader.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {version && (
                      <Badge variant={version.output_type === 'float' ? 'secondary' : 'outline'}>
                        {version.output_type}
                      </Badge>
                    )}
                    <span>Updated {formatDate(grader.updated_at)}</span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Grader</DialogTitle>
            <DialogDescription>
              Create an LLM-as-judge grader to evaluate model outputs
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="e.g., Quality Scorer"
                value={newGrader.name}
                onChange={(e) => setNewGrader({ ...newGrader, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this grader evaluate?"
                value={newGrader.description}
                onChange={(e) => setNewGrader({ ...newGrader, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate}>Create Grader</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

