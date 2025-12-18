import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Dashboard } from '@/pages/Dashboard'
import { DatasetsPage } from '@/pages/DatasetsPage'
import { DatasetDetailPage } from '@/pages/DatasetDetailPage'
import { PromptsPage } from '@/pages/PromptsPage'
import { PromptDetailPage } from '@/pages/PromptDetailPage'
import { GradersPage } from '@/pages/GradersPage'
import { GraderDetailPage } from '@/pages/GraderDetailPage'
import { ModelsPage } from '@/pages/ModelsPage'
import { FinetunesPage } from '@/pages/FinetunesPage'
import { EvalsPage } from '@/pages/EvalsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/datasets" element={<DatasetsPage />} />
            <Route path="/datasets/:id" element={<DatasetDetailPage />} />
            <Route path="/prompts" element={<PromptsPage />} />
            <Route path="/prompts/:id" element={<PromptDetailPage />} />
            <Route path="/graders" element={<GradersPage />} />
            <Route path="/graders/:id" element={<GraderDetailPage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/finetunes" element={<FinetunesPage />} />
            <Route path="/evals" element={<EvalsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
