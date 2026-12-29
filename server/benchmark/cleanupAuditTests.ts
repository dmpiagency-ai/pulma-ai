import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createPulmaApiApp } from '../apiMiddleware';
import { runPulmaExecutionPipeline } from '../engine/executionPipeline';
import { getGeminiRuntimeStatus } from '../engine/geminiRuntime';
import { getAllInstalledSkillsStatus } from '../engine/knowledge/skillRegistryLoader';
import { ALL_SHORTCUTS, resolveShortcutCommand } from '../../src/data/shortcutPacks/presetsAndIndex';

/**
 * Phase 10 Verification Suite — All 10 Real-User Cleanup & Integration Scenarios.
 */
async function main() {
  let passed = 0;
  const total = 10;

  async function runScenario(num: number, title: string, fn: () => Promise<string>) {
    try {
      const detail = await fn();
      passed++;
      console.log(`PASS [AUDIT-${String(num).padStart(2, '0')}] ${title}\n  -> ${detail}`);
    } catch (err) {
      console.error(
        `FAIL [AUDIT-${String(num).padStart(2, '0')}] ${title}\n  -> ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // 1. Text-only prompt request
  await runScenario(1, 'Prompt a partir de pedido apenas em texto', async () => {
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-01',
      projectName: 'Sumo de Manga',
      specialistId: 'image-prompt',
      objective: 'Campanha comercial',
      idea: 'Campanha comercial para sumo natural de manga em garrafa de vidro, preço 150 MT, WhatsApp 84 123 4567.',
      format: '4:5',
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    assert.equal(res.projectPatch?.routedCapability, 'commercial-ad-design');
    assert.equal(res.projectPatch?.executionMode, 'deterministic_specialist_compiler');
    assert.ok(res.deliverable!.compiledPrompt.promptText.length > 200);
    assert.ok(res.deliverable!.layoutBlueprint.exactCopy.priceDisplay.includes('150 MT'));
    assert.ok(res.projectPatch?.loadedSkillFiles?.some((f) => f.includes('pulma-commercial-ad-design')));
    return `Roteado para ${res.projectPatch?.routedCapability} | Skills carregadas=${res.projectPatch?.loadedSkillFiles?.length} | 150 MT preservado`;
  });

  // 2. Product photo upload (binary without OCR hint)
  await runScenario(2, 'Upload de foto de produto com honestidade sobre pixéis não lidos', async () => {
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-02',
      projectName: 'Frasco Perfume',
      specialistId: 'image-prompt',
      objective: 'Campanha de produto',
      idea: 'Nova campanha de lançamento',
      references: [
        {
          id: 'r-prod',
          name: 'frasco-perfume.png',
          dataUrl: 'data:image/png;base64,AAAA',
          role: 'product_reference',
          usageMode: 'source_material',
          mediaKind: 'image',
          description: '',
          extractedColors: ['#D9A441'],
          contrastLabel: 'Alto',
          aspectLabel: '4:5',
        },
      ],
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    assert.ok(res.deliverable!.assetProfile.uninspectedAssetNames?.includes('frasco-perfume.png'));
    assert.equal(res.deliverable!.creativeDirection.styleSource, 'pulma_internal_knowledge');
    assert.match(res.projectPatch?.honestExecutionNoticePtMz || '', /GEMINI_API_KEY|pixéis/i);
    return 'Foto classificada como source_material | Aviso honesto emitido sobre pixéis não inspeccionados';
  });

  // 3. Product photo + brand logo
  await runScenario(3, 'Upload de foto de produto + logótipo original', async () => {
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-03',
      projectName: 'Restaurante Baía',
      specialistId: 'image-prompt',
      objective: 'Promoção',
      idea: 'Promoção de frango assado com batatas, 350 MT',
      references: [
        {
          id: 'r-food',
          name: 'frango-assado.jpg',
          dataUrl: 'data:image/jpeg;base64,BBBB',
          role: 'product_reference',
          usageMode: 'source_material',
          mediaKind: 'image',
          description: 'Prato de frango assado com batatas fritas',
          extractedColors: ['#7A2E1D'],
          contrastLabel: 'Quente',
          aspectLabel: '4:5',
        },
        {
          id: 'r-logo',
          name: 'logo-baia.png',
          dataUrl: 'data:image/png;base64,CCCC',
          role: 'brand_logo',
          usageMode: 'source_material',
          mediaKind: 'image',
          description: 'Restaurante Baía',
          extractedColors: ['#F2B134'],
          contrastLabel: 'Médio',
          aspectLabel: '1:1',
        },
      ],
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    assert.equal(res.deliverable!.assetProfile.confirmedFacts.hasOriginalLogo, true);
    assert.ok(res.deliverable!.qualityReport.productAndBrandPreserved);
    return 'Produto e logótipo preservados em camada editável';
  });

  // 4. Existing advertisement uploaded as source_material
  await runScenario(4, 'Anúncio existente como source_material não herda estilo nem activa RECREATE', async () => {
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-04',
      projectName: 'Renovar Cartaz',
      specialistId: 'image-prompt',
      objective: 'Nova campanha',
      idea: 'Criar nova campanha com estes dados',
      references: [
        {
          id: 'r-old',
          name: 'cartaz-antigo.png',
          dataUrl: 'data:image/png;base64,DDDD',
          role: 'product_reference',
          usageMode: 'source_material',
          mediaKind: 'image',
          ocrTextHint: 'Combo Pizza Família | 650 MT | WhatsApp 84 999 0000',
          description: 'Cartaz antigo verde neon',
          extractedColors: ['#00FF44', '#FF00AA'],
          contrastLabel: 'Neon',
          aspectLabel: '4:5',
        },
      ],
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    assert.notEqual(res.projectPatch?.routedCapability, 'visual-reverse-engineering');
    assert.equal(res.deliverable!.creativeDirection.styleSource, 'pulma_internal_knowledge');
    assert.equal(res.deliverable!.qualityReport.zeroUnauthorizedStyleLeakage, true);
    assert.ok(res.deliverable!.layoutBlueprint.exactCopy.contactLine.includes('84 999 0000'));
    return 'Zero fuga de estilo neon | Factos extraídos sem activar RECREATE';
  });

  // 5. Shortcut selected from Explore
  await runScenario(5, 'Atalho do Explorar (56 distintos, thumbnails reais e aliases)', async () => {
    assert.equal(ALL_SHORTCUTS.length, 56);
    for (const sc of ALL_SHORTCUTS) {
      const thumbPath = path.resolve(process.cwd(), 'public', sc.previewThumbnail.replace(/^\//, ''));
      assert.equal(fs.existsSync(thumbPath), true, `Missing preview thumbnail ${thumbPath}`);
    }
    assert.equal(resolveShortcutCommand('/breakingframe')?.command, '/portalbreak');
    assert.equal(resolveShortcutCommand('/materialmorph')?.command, '/metamorphosis');
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-05',
      projectName: 'Portal Moda',
      specialistId: 'image-prompt',
      objective: 'Editorial',
      idea: 'Editorial de moda urbana',
      shortcutCommands: ['/portalbreak'],
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    assert.equal(res.projectPatch?.routedCapability, 'creative-shortcuts');
    return '56/56 atalhos com thumbnails reais | Roteamento creative-shortcuts confirmado';
  });

  // 6. Complete autonomous prompt quality (zero vague spam adjectives)
  await runScenario(6, 'Qualidade de prompt completo sem adjectivos genéricos vagos', async () => {
    const res = await runPulmaExecutionPipeline({
      projectId: 'audit-06',
      projectName: 'Prompt Qualidade',
      specialistId: 'image-prompt',
      objective: 'Anúncio',
      idea: 'Anúncio de café moçambicano torrado, embalagem mate preta 250g, 280 MT.',
      useLiveApi: false,
    });
    assert.equal(res.valid, true);
    const text = res.deliverable!.compiledPrompt.promptText;
    assert.equal(/\bultra[- ]?realistic\b|\bstunning\b/i.test(text), false);
    assert.ok(text.length > 250);
    return `Prompt compilado com ${text.length} caracteres e zero termos spam`;
  });

  // 7. Model destination adaptation & ANIMATE.md v2.0 routing for video
  await runScenario(7, 'Adaptação por modelo externo e encaminhamento ANIMATE.md v2.0 para vídeo', async () => {
    const imgMj = await runPulmaExecutionPipeline({
      projectId: 'audit-07a',
      projectName: 'MJ Test',
      specialistId: 'image-prompt',
      objective: 'Anúncio',
      idea: 'Frasco de perfume artesanal em vidro âmbar',
      platformId: 'midjourney-v7',
      format: '4:5',
      useLiveApi: false,
    });
    assert.match(imgMj.deliverable!.compiledPrompt.promptText, /--ar\s+4:5/);

    const vidFlow = await runPulmaExecutionPipeline({
      projectId: 'audit-07b',
      projectName: 'Vídeo Stop Motion',
      specialistId: 'video-direction',
      objective: 'Anúncio stop-motion',
      idea: 'Quero um vídeo stop-motion de 8s com sumo de manga em papel e argila.',
      platformId: 'google-flow-veo',
      format: '9:16',
      useLiveApi: false,
    });
    assert.equal(vidFlow.projectPatch?.routedCapability, 'animation-engineering');
    assert.ok(vidFlow.projectPatch?.animationDeliverable);
    assert.equal(vidFlow.projectPatch!.animationDeliverable!.medium, 'stop_motion');
    assert.ok(vidFlow.projectPatch!.animationDeliverable!.timecodedBeats.length >= 3);
    assert.ok(
      vidFlow.projectPatch!.animationDeliverable!.skillFilesLoaded.some((f) => f.includes('ANIMATE.md')),
    );
    return `Midjourney --ar ok | Vídeo roteado para ANIMATE.md v2.0 (${vidFlow.projectPatch!.animationDeliverable!.timecodedBeats.length} beats)`;
  });

  // 8 & 9. Real projects & real history endpoints (zero fabricated demo records)
  const app = createPulmaApiApp();
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await runScenario(8, 'Projectos iniciam limpos sem DEMO_PROJECTS e guardam registos reais', async () => {
      const r1 = await fetch(`${baseUrl}/api/projects`);
      const d1 = (await r1.json()) as { projects: Array<{ isDemo?: boolean }> };
      assert.equal(d1.projects.filter((p) => p.isDemo).length, 0, 'Found fabricated isDemo projects!');

      // Persist & clean up a temporary real project
      const tempId = `proj-audit-${Date.now()}`;
      await fetch(`${baseUrl}/api/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: tempId, name: 'Audit Real Project', isDemo: false }),
      });
      const r2 = await fetch(`${baseUrl}/api/projects`);
      const d2 = (await r2.json()) as { projects: Array<{ id: string }> };
      assert.ok(d2.projects.some((p) => p.id === tempId));
      await fetch(`${baseUrl}/api/projects/${tempId}`, { method: 'DELETE' });
      return 'Zero registos fictícios isDemo | CRUD de projectos reais verificado';
    });

    await runScenario(9, 'Histórico regista apenas operações reais', async () => {
      const h1 = await fetch(`${baseUrl}/api/history`);
      const d1 = (await h1.json()) as { history: unknown[] };
      assert.ok(Array.isArray(d1.history));
      await fetch(`${baseUrl}/api/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'prompt_copied',
          title: 'Audit Copy Event',
          capabilityUsed: 'commercial-ad-design',
          targetAdapterName: 'Nano Banana',
          executionMode: 'deterministic_specialist_compiler',
        }),
      });
      const h2 = await fetch(`${baseUrl}/api/history`);
      const d2 = (await h2.json()) as { history: Array<{ title: string }> };
      assert.ok(d2.history.some((e) => e.title === 'Audit Copy Event'));
      await fetch(`${baseUrl}/api/history`, { method: 'DELETE' });
      return 'Histórico persistido e limpo com sucesso';
    });

    // 10. Honest missing GEMINI_API_KEY status
    await runScenario(10, 'Estado honesto quando GEMINI_API_KEY não está configurada', async () => {
      const g = getGeminiRuntimeStatus();
      const resp = await fetch(`${baseUrl}/api/health`);
      const health = (await resp.json()) as {
        geminiConfigured: boolean;
        gemini: { status: string };
        skills: Array<{ status: string }>;
        capabilityMatrix: Array<{ status: string }>;
      };
      assert.equal(health.geminiConfigured, g.configured);
      if (!g.configured) {
        assert.equal(health.gemini.status, 'NOT_CONFIGURED');
      }
      const skills = getAllInstalledSkillsStatus();
      assert.equal(skills.length, 4);
      assert.ok(skills.every((s) => s.status === 'OPERATIONAL'));
      assert.ok(health.capabilityMatrix.some((c) => c.status === 'OPERATIONAL'));
      assert.ok(health.capabilityMatrix.some((c) => c.status === 'NOT_IMPLEMENTED'));
      return `Gemini=${health.gemini.status} | ${skills.length}/4 skills operacionais no runtime`;
    });
  } finally {
    server.close();
  }

  console.log(`\n=== RESUMO CLEANUP AUDIT TESTS (PHASE 10): ${passed}/${total} ===`);
  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
