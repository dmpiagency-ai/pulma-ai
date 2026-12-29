import { z } from 'zod';
import { parseShortcutCommands } from '../src/data/shortcutPacks/presetsAndIndex';
import { runCreativeShortcutEngine } from './engine/creativeShortcutEngine';
import {
  getGeminiRuntimeStatus,
  invokeGeminiStructured,
  throwIfLiveGeminiFailed,
} from './engine/geminiRuntime';
import type { CreativeIntensity } from '../src/schemas/shortcutPackSchema';
import type { PulmaProject } from '../src/types/pulma';

/**
 * Legacy generic generators (`analyzeReferencesServer`, `generateDirectionServer`,
 * `getSeedDemoProjects`) were deliberately removed during the architectural cleanup
 * so every request flows strictly through the unified specialist orchestrator
 * (`server/engine/executionPipeline.ts` + installed `.agents/skills/`).
 */

const AssistantRefinementSchema = z.object({
  reply: z.string().min(1),
  appliedChanges: z.array(z.string().min(1)).min(1),
  updatedCreativeBrief: z.string().optional(),
  updatedArtDirectionSummary: z.string().optional(),
  addedProductionNotes: z.array(z.string().min(1)).optional(),
});

export async function refineProjectWithAssistant(input: {
  project: PulmaProject;
  instruction: string;
  useLiveApi?: boolean;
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
    appliedChanges.push('Destino adaptado para Google Flow — Veo.');
  } else if (/chatgpt|gpt[- ]?image/i.test(lower)) {
    patch.platformId = 'gpt-image';
    appliedChanges.push('Destino adaptado para ChatGPT Images.');
  } else if (/nano banana|gemini/i.test(lower)) {
    patch.platformId = 'nano-banana';
    appliedChanges.push('Destino adaptado para Gemini — Nano Banana.');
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
      targetAdapterId: patch.platformId || project.platformId,
      format: project.format,
      assetProfile: project.assetProfile,
      references: project.references,
      useLiveApi: input.useLiveApi,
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

  const runtime = getGeminiRuntimeStatus();
  if (appliedChanges.length === 0 && runtime.configured && input.useLiveApi !== false) {
    const liveRes = await invokeGeminiStructured({
      systemInstruction: [
        'És o assistente de direcção criativa da PULMA AI (em Português de Moçambique, pt-MZ).',
        'Refina o projecto existente respeitando estritamente os factos confirmados (nunca inventes preços, contactos, moradas ou nomes de marca) e mantendo o isolamento entre material de origem e direcção criativa.',
        'Devolve EXCLUSIVAMENTE JSON válido correspondendo ao esquema { reply, appliedChanges, updatedCreativeBrief?, updatedArtDirectionSummary?, addedProductionNotes? }.',
      ].join('\n'),
      userPrompt: [
        `Projecto: ${project.name} (formato=${project.format}, destino=${project.platformId}, competência=${project.routedCapability || 'commercial-ad-design'})`,
        `Briefing actual: ${project.creativeBrief || '—'}`,
        `Resumo direcção de arte actual: ${project.artDirectionSummary || '—'}`,
        `Instrução de refinamento do utilizador: ${instruction}`,
      ].join('\n\n'),
      schema: AssistantRefinementSchema,
    });

    if (!liveRes.ok) {
      throwIfLiveGeminiFailed(liveRes);
    }

    appliedChanges.push(...liveRes.data.appliedChanges);
    if (liveRes.data.updatedCreativeBrief?.trim()) {
      patch.creativeBrief = liveRes.data.updatedCreativeBrief.trim();
    }
    if (liveRes.data.updatedArtDirectionSummary?.trim()) {
      patch.artDirectionSummary = liveRes.data.updatedArtDirectionSummary.trim();
    }
    if (liveRes.data.addedProductionNotes?.length) {
      patch.productionNotes = [...project.productionNotes, ...liveRes.data.addedProductionNotes];
    }

    patch.executionMode = 'gemini_live_multimodal';
    patch.assistantHistory = [
      ...(project.assistantHistory || []),
      { id: `usr-${Date.now()}`, role: 'user', text: instruction, timestamp: nowIso },
      {
        id: `ast-${Date.now() + 1}`,
        role: 'assistant',
        text: liveRes.data.reply,
        appliedChanges,
        timestamp: nowIso,
      },
    ];
    patch.updatedAt = nowIso;

    return { reply: liveRes.data.reply, appliedChanges, patch };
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
