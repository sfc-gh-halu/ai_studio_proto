import { useMemo, useCallback, useRef } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  ColumnDef,
} from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Trash2, MoreHorizontal } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDatasetStore } from '@/stores/dataset'
import { useUIStore } from '@/stores/ui'
import { cn } from '@/lib/utils'
import type { DatasetColumn, DatasetRow } from '@/types'

interface DatasetGridProps {
  columns: DatasetColumn[]
  rows: DatasetRow[]
  onDeleteRow: (rowId: string) => void
  onCellEdit: (rowId: string, columnId: string, value: unknown) => void
}

export function DatasetGrid({ columns, rows, onDeleteRow, onCellEdit }: DatasetGridProps) {
  const { selectedRowIds, toggleRowSelection, selectRowRange, selectAllRows, deselectAllRows } = useDatasetStore()
  const { openInspector } = useUIStore()
  const lastSelectedRef = useRef<string | null>(null)

  const handleRowSelect = useCallback((rowId: string, shiftKey: boolean) => {
    if (shiftKey && lastSelectedRef.current) {
      selectRowRange(lastSelectedRef.current, rowId)
    } else {
      toggleRowSelection(rowId)
    }
    lastSelectedRef.current = rowId
  }, [selectRowRange, toggleRowSelection])

  const allSelected = rows.length > 0 && rows.every((r) => selectedRowIds.has(r.id))
  const someSelected = rows.some((r) => selectedRowIds.has(r.id))

  const tableColumns = useMemo<ColumnDef<DatasetRow>[]>(() => {
    const cols: ColumnDef<DatasetRow>[] = [
      {
        id: 'select',
        header: () => (
          <Checkbox
            checked={allSelected}
            onCheckedChange={(checked) => {
              if (checked) {
                selectAllRows()
              } else {
                deselectAllRows()
              }
            }}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selectedRowIds.has(row.original.id)}
            onCheckedChange={() => {}}
            onClick={(e) => {
              e.stopPropagation()
              handleRowSelect(row.original.id, e.shiftKey)
            }}
          />
        ),
        size: 40,
      },
    ]

    for (const col of columns) {
      cols.push({
        id: col.id,
        header: () => (
          <button
            onClick={() => openInspector(col.id)}
            className="flex items-center gap-2 text-left hover:text-primary transition-colors w-full"
          >
            <span className="font-medium truncate">{col.display_name}</span>
            <RoleBadge role={col.role} />
          </button>
        ),
        cell: ({ row }) => {
          const value = row.original.values[col.id]
          return (
            <div
              className="truncate cursor-text min-h-[24px]"
              title={String(value ?? '')}
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) => {
                const newValue = e.currentTarget.textContent
                if (newValue !== String(value ?? '')) {
                  onCellEdit(row.original.id, col.id, newValue)
                }
              }}
            >
              {formatCellValue(value, col)}
            </div>
          )
        },
        size: col.role === 'grader_score' ? 100 : 200,
      })
    }

    cols.push({
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => onDeleteRow(row.original.id)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Row
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      size: 60,
    })

    return cols
  }, [columns, selectedRowIds, allSelected, selectAllRows, deselectAllRows, handleRowSelect, openInspector, onCellEdit, onDeleteRow])

  const table = useReactTable({
    data: rows,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="overflow-auto max-h-[calc(100vh-300px)]">
        <table className="w-full border-collapse">
          <thead className="bg-muted sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-3 py-2 text-left text-sm font-medium border-b border-border"
                    style={{ width: header.getSize() }}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={tableColumns.length}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  No rows yet. Add rows or import a CSV.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    'border-b border-border hover:bg-muted/50 transition-colors',
                    selectedRowIds.has(row.original.id) && 'bg-primary/10'
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-3 py-2 text-sm"
                      style={{ maxWidth: cell.column.getSize() }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      
      {someSelected && (
        <div className="bg-muted px-4 py-2 border-t border-border flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {selectedRowIds.size} row{selectedRowIds.size !== 1 ? 's' : ''} selected
          </span>
          <Button variant="ghost" size="sm" onClick={deselectAllRows}>
            Clear selection
          </Button>
        </div>
      )}
    </div>
  )
}

function RoleBadge({ role }: { role: DatasetColumn['role'] }) {
  const variants: Record<string, { label: string; className: string }> = {
    input: { label: 'IN', className: 'bg-blue-500/20 text-blue-400' },
    reference_output: { label: 'REF', className: 'bg-green-500/20 text-green-400' },
    model_output: { label: 'OUT', className: 'bg-purple-500/20 text-purple-400' },
    grader_score: { label: 'SCORE', className: 'bg-yellow-500/20 text-yellow-400' },
    meta: { label: 'META', className: 'bg-gray-500/20 text-gray-400' },
  }
  
  const v = variants[role] || { label: role.toUpperCase(), className: '' }
  
  return (
    <span className={cn('text-[10px] px-1.5 py-0.5 rounded font-medium', v.className)}>
      {v.label}
    </span>
  )
}

function formatCellValue(value: unknown, column: DatasetColumn): string {
  if (value === null || value === undefined) return ''
  
  if (column.role === 'grader_score') {
    if (typeof value === 'number') {
      return value.toFixed(2)
    }
    if (typeof value === 'boolean') {
      return value ? 'YES' : 'NO'
    }
  }
  
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  
  return String(value)
}

