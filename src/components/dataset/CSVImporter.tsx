import { useState, useCallback } from 'react'
import Papa from 'papaparse'
import { Upload, FileText, Check, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { ColumnRole, ColumnType } from '@/types'

interface CSVImporterProps {
  open: boolean
  onClose: () => void
  onImport: (data: {
    columns: Array<{
      name: string
      display_name: string
      type: ColumnType
      role: ColumnRole
    }>
    rows: Array<Record<string, unknown>>
  }) => Promise<void>
}

interface ParsedColumn {
  name: string
  display_name: string
  type: ColumnType
  role: ColumnRole
  sample: unknown[]
}

export function CSVImporter({ open, onClose, onImport }: CSVImporterProps) {
  const [step, setStep] = useState<'upload' | 'map' | 'preview'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [columns, setColumns] = useState<ParsedColumn[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [importing, setImporting] = useState(false)

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return
    
    setFile(selectedFile)
    
    Papa.parse(selectedFile, {
      header: true,
      preview: 100, // Parse first 100 rows for preview
      complete: (results) => {
        const headers = results.meta.fields || []
        const data = results.data as Record<string, unknown>[]
        
        const parsedColumns: ParsedColumn[] = headers.map((header) => ({
          name: header.toLowerCase().replace(/\s+/g, '_'),
          display_name: header,
          type: inferType(data.slice(0, 10).map((r) => r[header])),
          role: inferRole(header),
          sample: data.slice(0, 3).map((r) => r[header]),
        }))
        
        setColumns(parsedColumns)
        setRows(data.filter((r) => Object.values(r).some((v) => v)))
        setStep('map')
      },
      error: (error) => {
        console.error('CSV parse error:', error)
      },
    })
  }, [])

  const handleColumnChange = (index: number, field: 'role' | 'type', value: string) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === index ? { ...col, [field]: value } : col
      )
    )
  }

  const handleImport = async () => {
    setImporting(true)
    try {
      await onImport({
        columns: columns.map((c) => ({
          name: c.name,
          display_name: c.display_name,
          type: c.type,
          role: c.role,
        })),
        rows: rows,
      })
      handleClose()
    } catch (error) {
      console.error('Import error:', error)
    }
    setImporting(false)
  }

  const handleClose = () => {
    setStep('upload')
    setFile(null)
    setColumns([])
    setRows([])
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV file and map columns to dataset fields
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="py-8">
            <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
              <Upload className="h-12 w-12 text-muted-foreground mb-4" />
              <span className="text-sm text-muted-foreground">
                Click to upload or drag and drop
              </span>
              <span className="text-xs text-muted-foreground mt-1">
                CSV files only
              </span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileSelect}
              />
            </label>
          </div>
        )}

        {step === 'map' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4" />
              <span className="font-medium">{file?.name}</span>
              <Badge variant="secondary">{rows.length} rows</Badge>
              <Badge variant="outline">{columns.length} columns</Badge>
            </div>

            <ScrollArea className="h-[300px] border rounded-lg">
              <div className="p-4 space-y-4">
                {columns.map((col, index) => (
                  <div
                    key={col.name}
                    className="grid grid-cols-4 gap-4 items-center border-b border-border pb-4 last:border-0"
                  >
                    <div>
                      <Label className="text-xs text-muted-foreground">Column</Label>
                      <div className="font-medium">{col.display_name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">
                        {col.sample[0] !== undefined ? String(col.sample[0]) : '(empty)'}
                      </div>
                    </div>
                    
                    <div className="space-y-1">
                      <Label className="text-xs">Role</Label>
                      <Select
                        value={col.role}
                        onValueChange={(v) => handleColumnChange(index, 'role', v)}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="input">Input</SelectItem>
                          <SelectItem value="reference_output">Reference Output</SelectItem>
                          <SelectItem value="meta">Meta</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Type</Label>
                      <Select
                        value={col.type}
                        onValueChange={(v) => handleColumnChange(index, 'type', v)}
                      >
                        <SelectTrigger className="h-8">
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

                    <div className="flex items-center">
                      <Check className="h-4 w-4 text-accent" />
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          {step === 'map' && (
            <Button onClick={handleImport} disabled={importing}>
              {importing ? 'Importing...' : 'Import'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function inferType(samples: unknown[]): ColumnType {
  const nonEmpty = samples.filter((s) => s !== null && s !== undefined && s !== '')
  if (nonEmpty.length === 0) return 'string'
  
  if (nonEmpty.every((s) => !isNaN(Number(s)))) return 'number'
  if (nonEmpty.every((s) => s === 'true' || s === 'false' || s === true || s === false)) {
    return 'boolean'
  }
  if (nonEmpty.every((s) => {
    try {
      JSON.parse(String(s))
      return String(s).startsWith('{') || String(s).startsWith('[')
    } catch {
      return false
    }
  })) {
    return 'json'
  }
  
  return 'string'
}

function inferRole(header: string): ColumnRole {
  const lower = header.toLowerCase()
  
  if (lower.includes('input') || lower.includes('question') || lower.includes('prompt')) {
    return 'input'
  }
  if (lower.includes('output') || lower.includes('answer') || lower.includes('response') || lower.includes('reference')) {
    return 'reference_output'
  }
  
  return 'input'
}

