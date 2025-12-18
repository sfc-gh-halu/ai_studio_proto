import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Database, MoreHorizontal, Pencil, Trash2, GitFork } from 'lucide-react'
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
import { getDatasets, createDataset, deleteDataset } from '@/api'
import { toast } from '@/stores/toast'
import { formatDate } from '@/lib/utils'
import type { Dataset } from '@/types'

export function DatasetsPage() {
  const navigate = useNavigate()
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [newDataset, setNewDataset] = useState({ name: '', description: '' })

  useEffect(() => {
    loadDatasets()
  }, [])

  async function loadDatasets() {
    setLoading(true)
    const data = await getDatasets()
    setDatasets(data)
    setLoading(false)
  }

  async function handleCreate() {
    if (!newDataset.name.trim()) {
      toast({ title: 'Name is required', variant: 'destructive' })
      return
    }

    const dataset = await createDataset({
      name: newDataset.name,
      description: newDataset.description,
    })

    toast({ title: 'Dataset created', variant: 'success' })
    setCreateOpen(false)
    setNewDataset({ name: '', description: '' })
    navigate(`/datasets/${dataset.id}`)
  }

  async function handleDelete(id: string) {
    await deleteDataset(id)
    toast({ title: 'Dataset deleted' })
    loadDatasets()
  }

  return (
    <div className="p-8">
      <PageHeader
        title="Datasets"
        description="Manage your data for prompt testing and evaluation"
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Dataset
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      ) : datasets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Database className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No datasets yet</h3>
            <p className="text-muted-foreground mb-4">Create a dataset or upload a CSV to get started</p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Dataset
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {datasets.map((dataset) => (
            <Card key={dataset.id} className="hover:border-primary/50 transition-colors">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div className="space-y-1">
                  <Link to={`/datasets/${dataset.id}`}>
                    <CardTitle className="text-base hover:text-primary cursor-pointer">
                      {dataset.name}
                    </CardTitle>
                  </Link>
                  <CardDescription className="line-clamp-2">
                    {dataset.description || 'No description'}
                  </CardDescription>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => navigate(`/datasets/${dataset.id}`)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => handleDelete(dataset.id)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary">{dataset.row_count} rows</Badge>
                  <Badge variant="outline">{dataset.schema?.length || 0} columns</Badge>
                  {dataset.parent_dataset_id && (
                    <Badge variant="outline">
                      <GitFork className="mr-1 h-3 w-3" />
                      Fork
                    </Badge>
                  )}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Updated {formatDate(dataset.updated_at)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Dataset</DialogTitle>
            <DialogDescription>
              Create an empty dataset or upload a CSV file
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="e.g., Customer Emails Q4"
                value={newDataset.name}
                onChange={(e) => setNewDataset({ ...newDataset, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What data does this dataset contain?"
                value={newDataset.description}
                onChange={(e) => setNewDataset({ ...newDataset, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate}>Create Dataset</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

