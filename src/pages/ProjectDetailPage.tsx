import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { UnifiedResultPanel } from '../components/workspace/UnifiedResultPanel';
import type { PulmaProject } from '../types/pulma';

export function ProjectDetailPage() {
  const { id } = useParams();
  const { getProjectById, upsertProject, notify } = usePulma();
  const [recompiling, setRecompiling] = useState(false);

  const project = id ? getProjectById(id) : undefined;

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h2 className="text-lg font-extrabold text-[#F6F6F4]">Projecto não encontrado</h2>
        <p className="mt-1.5 text-xs text-[#A4A7AD]">
          Este projecto pode ter sido eliminado ou não existe nesta instância.
        </p>
        <Link
          to="/projectos"
          className="mt-5 inline-block rounded-full bg-[#FF681C] px-5 py-2.5 text-xs font-bold text-[#F6F6F4]"
        >
          Ver projectos
        </Link>
      </div>
    );
  }

  const handleRecompileWithOverrides = async (overrides: {
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }) => {
    setRecompiling(true);
    try {
      const resp = await fetch('/api/pipeline/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          projectName: project.name,
          specialistId: project.specialistId,
          objective: project.objective,
          idea: project.intention,
          references: project.references,
          platformId: project.platformId,
          format: project.format,
          confirmedOverrides: overrides,
          ...(project.activeShortcuts?.length
            ? { shortcutCommands: project.activeShortcuts, creativeIntensity: project.creativeIntensity }
            : {}),
        }),
      });
      if (!resp.ok) throw new Error('Falha ao recompilar');
      const data = await resp.json();
      const updated: PulmaProject = {
        ...project,
        ...data.projectPatch,
        updatedAt: new Date().toISOString(),
      };
      await upsertProject(updated);
      notify('Prompt actualizado', 'Novos dados factuais aplicados.', 'success');
    } catch {
      notify('Erro ao actualizar', 'Verifica o servidor e tenta novamente.', 'warning');
    } finally {
      setRecompiling(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <Link
        to="/projectos"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#A4A7AD] hover:text-[#F6F6F4]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Voltar aos Projectos</span>
      </Link>

      <UnifiedResultPanel
        project={project}
        onRecompileWithOverrides={handleRecompileWithOverrides}
        recompiling={recompiling}
      />
    </div>
  );
}
