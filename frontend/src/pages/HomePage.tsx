import { useState } from 'react'
import { Plus } from 'lucide-react'

import { CreateProjectDialog } from '../components/CreateProjectDialog'
import { Header } from '../components/Header'
import { ProjectCard } from '../components/ProjectCard'
import { t } from '../i18n'
import { useProjects } from '../hooks/useProjects'

export function HomePage() {
  const { data: projects, isLoading, isError, error } = useProjects()
  const [isDialogOpen, setDialogOpen] = useState(false)

  return (
    <>
      <Header
        breadcrumbs={[{ label: 'Projects' }]}
        rightAction={
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-sm text-white"
          >
            <Plus size={16} />
            {t.home.newProject}
          </button>
        }
      />

      <div className="mx-auto max-w-5xl p-6">
        {isLoading && <p className="text-gray-500">{t.common.loading}</p>}
        {isError && <p className="text-red-600">{error.message}</p>}

        {projects && projects.length === 0 && <p className="text-gray-500">{t.home.noProjects}</p>}

        {projects && projects.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}

        {isDialogOpen && <CreateProjectDialog onClose={() => setDialogOpen(false)} />}
      </div>
    </>
  )
}
