import { parseShortcutCommands } from '../src/data/shortcutPacks/presetsAndIndex';
import { runCreativeShortcutEngine } from './engine/creativeShortcutEngine';
import type { CreativeIntensity } from '../src/schemas/shortcutPackSchema';
import type { PulmaProject } from '../src/types/pulma';

/**
 * Legacy generic generators (`analyzeReferencesServer`, `generateDirectionServer`,
 * `getSeedDemoProjects`) were deliberately removed during the architectural cleanup
 * so every request flows strictly through the unified specialist orchestrator
 * (`server/engine/executionPipeline.ts` + installed `.agents/skills/`).
 */

export async function refineProjectWithAssistant(input: {
  project: PulmaProject;
  instruction: string;
}): Promise<{
  reply: string;
  appliedChanges: string[];
  patch: Partial<PulmaProject>;
}> {
  const { project, instruction } = input;
  const lower = instruction.toLowerCase();
  const appliedChanges: string[] = [];
  const patch: Partial<PulmaProject> = {};
  const nowIso = new Date().toISOString();

  if (/google flow|veo/i.test(lower)) {
    patch.platformId = 'google-flow-veo';
    appliedChanges.push('Destino adaptado para Google Flow.');
  } else if (/kling/i.test(lower)) {
    patch.platformId = 'kling-ai';
    appliedChanges.push('Destino adaptado para Kling.');
  }

  const parsedShortcuts = parseShortcutCommands(instruction);
  if (parsedShortcuts.commands.length > 0) {
    const intensityMatch = instruction.match(/\b(subtil|subtle|forte|bold|surreal|cinem[aá]tico|cinematic)\b/i);
    const mappedIntensity: CreativeIntensity | undefined = intensityMatch
      ? /subtil|subtle/i.test(intensityMatch[1])
        ? 'subtle'
        : /forte|bold/i.test(intensityMatch[1])
          ? 'bold'
          : /surreal/i.test(intensityMatch[1])
            ? 'surreal'
            : 'cinematic'
      : project.creativeIntensity;

    const scRun = await runCreativeShortcutEngine({
      idea: `${project.intention} ${instruction}`,
      commands: parsedShortcuts.commands,
      creativeIntensity: mappedIntensity,
      targetAdapterId: project.platformId,
      format: project.format,
      assetProfile: project.assetProfile,
      references: project.references,
    });
    if (scRun.valid && scRun.deliverable) {
      patch.activeShortcuts = scRun.deliverable.activeCommands;
      patch.creativeIntensity = scRun.deliverable.creativeIntensity;
      patch.shortcutDeliverable = scRun.deliverable;
      patch.creativeBrief = scRun.deliverable.centralIdeaPtMz;
      patch.artDirectionSummary = `${scRun.deliverable.activeCommands.join(' ')} — ${scRun.deliverable.centralIdeaPtMz}`;
      appliedChanges.push(
        `Atalho(s) compilados via motor de 8 etapas: ${scRun.deliverable.activeCommands.join(' ')}.`,
      );
    }
  }

  if (appliedChanges.length === 0) {
    patch.productionNotes = [
      ...project.productionNotes,
      `Nota do utilizador (${new Date().toLocaleDateString('pt-MZ')}): ${instruction}`,
    ];
    appliedChanges.push('Nota registada no projecto (sem execução LLM live — GEMINI_API_KEY não configurada).');
  }

  const reply = `Actualização determinística concluída: ${appliedChanges.join(' ')}`;
  patch.assistantHistory = [
    ...(project.assistantHistory || []),
    { id: `usr-${Date.now()}`, role: 'user', text: instruction, timestamp: nowIso },
    { id: `ast-${Date.now() + 1}`, role: 'assistant', text: reply, appliedChanges, timestamp: nowIso },
  ];
  patch.updatedAt = nowIso;

  return { reply, appliedChanges, patch };
}
