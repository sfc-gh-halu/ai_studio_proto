import { NavLink } from 'react-router-dom'
import { 
  Database, 
  FileText, 
  Scale, 
  Cpu, 
  Sparkles,
  LayoutDashboard,
  FlaskConical
} from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/datasets', icon: Database, label: 'Datasets' },
  { to: '/prompts', icon: FileText, label: 'Prompts' },
  { to: '/graders', icon: Scale, label: 'Graders' },
  { to: '/evals', icon: FlaskConical, label: 'Evals' },
  { to: '/models', icon: Cpu, label: 'Models' },
  { to: '/finetunes', icon: Sparkles, label: 'Fine-tunes' },
]

export function Sidebar() {
  return (
    <aside className="w-64 border-r border-border bg-card flex flex-col">
      <div className="p-6 border-b border-border">
        <h1 className="text-xl font-bold tracking-tight">
          <span className="text-primary">LLM</span> Work Studio
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Prompt engineering & evaluation
        </p>
      </div>
      
      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      
      <div className="p-4 border-t border-border">
        <div className="text-xs text-muted-foreground">
          <p>Mock API Mode</p>
          <p className="text-accent">In-memory storage</p>
        </div>
      </div>
    </aside>
  )
}

