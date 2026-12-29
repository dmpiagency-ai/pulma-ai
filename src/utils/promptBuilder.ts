import type {
  ExternalPlatformCapability,
  GraphicDesignBrief,
  ImagePromptSpec,
  PulmaProject,
  StoryboardScene,
  VisualDNAReport,
} from '../types/pulma';

export function compileImageModelVariant(
  spec: Omit<ImagePromptSpec, 'modelVariants'>,
  platform: ExternalPlatformCapability,
  format: string,
): string {
  if (platform.id === 'midjourney-v7') {
    const cleanNeg = spec.negativeConstraints
      .replace(/[^\w\s,.-]/g, '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8)
      .join(', ');
    return `${spec.requiredVisualChanges}. Preserving: ${spec.subjectPreservation}. ${spec.camera}. ${spec.composition}. ${spec.lighting}. ${spec.materials}. ${spec.quality} --ar ${format} --stylize 180${cleanNeg ? ` --no ${cleanNeg}` : ''}`;
  }

  if (platform.id === 'flux-pro') {
    return [
      `Detailed photographic composition in ${format} format.`,
      `Subject Integrity: ${spec.subjectPreservation}.`,
      `Environment & Visual Transformation: ${spec.requiredVisualChanges}.`,
      `Reference Allocation: ${spec.referenceImageRoles}.`,
      `Optics & Framing: ${spec.camera}. ${spec.composition}.`,
      `Lighting & Surface Physics: ${spec.lighting}. ${spec.materials}.`,
      `Finish: ${spec.quality}.`,
    ].join('\n\n');
  }

  // Default: Nano Banana / Structured multi-reference prompt architecture
  return [
    `[PLATAFORMA ALVO: ${platform.name.toUpperCase()} · FORMATO ${format}]`,
    '',
    '1. PRESERVAÇÃO DO SUJEITO',
    spec.subjectPreservation,
    '',
    '2. PAPEL DAS IMAGENS DE REFERÊNCIA',
    spec.referenceImageRoles,
    '',
    '3. ALTERAÇÕES VISUAIS OBRIGATÓRIAS',
    spec.requiredVisualChanges,
    '',
    '4. CÂMARA',
    spec.camera,
    '',
    '5. COMPOSIÇÃO',
    spec.composition,
    '',
    '6. ILUMINAÇÃO',
    spec.lighting,
    '',
    '7. MATERIAIS E SUPERFÍCIES',
    spec.materials,
    '',
    '8. QUALIDADE FINAL',
    spec.quality,
    '',
    '9. RESTRIÇÕES NEGATIVAS',
    spec.negativeConstraints,
  ].join('\n');
}

export function compileAllModelVariants(
  spec: Omit<ImagePromptSpec, 'modelVariants'>,
  platforms: ExternalPlatformCapability[],
  format: string,
): Record<string, string> {
  const imagePlatforms = platforms.filter((p) => p.category === 'image');
  const variants: Record<string, string> = {};
  for (const p of imagePlatforms) {
    variants[p.id] = compileImageModelVariant(spec, p, format);
  }
  return variants;
}

export function buildSceneFullCopyBlock(scene: StoryboardScene, platformName: string, format: string): string {
  return [
    `=== CENA ${String(scene.sceneNumber).padStart(2, '0')} — ${scene.title.toUpperCase()} (${scene.durationSec}s) ===`,
    `Plataforma Alvo: ${platformName} | Formato: ${format}`,
    `Propósito Narrativo: ${scene.narrativePurpose}`,
    `Enquadramento: ${scene.cameraFraming} | Movimento: ${scene.cameraMovement}`,
    `Transição: ${scene.transition}`,
    '',
    '--- 1. PROMPT DE IMAGEM KEYFRAME ---',
    scene.keyframeImagePrompt,
    '',
    '--- 2. PROMPT DE ANIMAÇÃO DE VÍDEO ---',
    scene.videoAnimationPrompt,
    '',
    '--- 3. RESTRIÇÕES NEGATIVAS ---',
    scene.negativeConstraints,
    '',
    '--- 4. INSTRUÇÕES DE CÂMARA ---',
    scene.cameraInstructions,
    '',
    '--- 5. INSTRUÇÕES DE ILUMINAÇÃO ---',
    scene.lightingInstructions,
    '',
    '--- 6. INSTRUÇÕES DE CONTINUIDADE ---',
    scene.continuityInstructions,
    '',
    '--- 7. DIRECÇÃO DE SOM E ATMOSFERA ---',
    scene.soundAtmosphereDirection,
  ].join('\n');
}

export function compileDesignBriefPrompt(brief: GraphicDesignBrief, platformName: string, format: string): string {
  const paletteLine = brief.colorPalette.map((c) => `${c.role}: ${c.hex} (${c.usage})`).join('; ');
  return [
    `[DIRECÇÃO DE DESIGN GRÁFICO · ${platformName.toUpperCase()} · FORMATO ${format}]`,
    '',
    `CONCEITO CRIATIVO: ${brief.creativeConcept}`,
    `DIRECÇÃO VISUAL: ${brief.visualDirection}`,
    `PALETA CROMÁTICA: ${paletteLine}`,
    `TIPOGRAFIA: Títulos em ${brief.typographyDirection.displayFont}; Corpo em ${brief.typographyDirection.bodyFont}. ${brief.typographyDirection.hierarchyRules}`,
    `GRELHA E LAYOUT: ${brief.layoutSpecification.gridSystem}. Margens: ${brief.layoutSpecification.margins}. Zonas focais: ${brief.layoutSpecification.focalZones}.`,
    `HIERARQUIA TEXTUAL: Título "${brief.textContent.headline}" | Apoio "${brief.textContent.subheadline}" | CTA "${brief.textContent.cta}"`,
    '',
    'PROMPT DE IMAGEM-BASE:',
    brief.imageGenerationPrompt,
    '',
    'RESTRIÇÕES DE DESIGN:',
    ...brief.designConstraints.map((r) => `- ${r}`),
  ].join('\n');
}

export function compileVisualDNAText(dna: VisualDNAReport): string {
  const dom = dna.cor.coresDominantes.map((c) => `${c.nome} (${c.hex})`).join(', ');
  const sec = dna.cor.coresSecundarias.map((c) => `${c.nome} (${c.hex})`).join(', ');
  return [
    'RELATÓRIO DE ADN VISUAL — PULMA AI',
    `Fonte da análise: ${dna.analysisSource === 'gemini_vision' ? 'Gemini Vision (Servidor)' : 'Motor Especialista Local + Extracção Cromática Real'}`,
    '',
    'A. COMPOSIÇÃO',
    `- Layout: ${dna.composicao.layout}`,
    `- Posicionamento do Sujeito: ${dna.composicao.posicionamentoSujeito}`,
    `- Hierarquia Visual: ${dna.composicao.hierarquiaVisual}`,
    `- Espaço Negativo: ${dna.composicao.espacoNegativo}`,
    `- Enquadramento: ${dna.composicao.enquadramento}`,
    '',
    'B. COR',
    `- Cores Dominantes: ${dom}`,
    `- Cores Secundárias: ${sec}`,
    `- Contraste: ${dna.cor.contraste}`,
    `- Relações Cromáticas: ${dna.cor.relacoesCromaticas}`,
    `- Tratamento de Fundo: ${dna.cor.tratamentoFundo}`,
    '',
    'C. TIPOGRAFIA',
    `- Características: ${dna.tipografia.caracteristicas}`,
    `- Hierarquia: ${dna.tipografia.hierarquia}`,
    `- Peso: ${dna.tipografia.peso}`,
    `- Alinhamento: ${dna.tipografia.alinhamento}`,
    `- Posicionamento do Texto: ${dna.tipografia.posicionamentoTexto}`,
    '',
    'D. FOTOGRAFIA',
    `- Iluminação: ${dna.fotografia.iluminacao}`,
    `- Lente: ${dna.fotografia.lente}`,
    `- Perspectiva: ${dna.fotografia.perspectiva}`,
    `- Profundidade de Campo: ${dna.fotografia.profundidadeCampo}`,
    `- Ângulo de Câmara: ${dna.fotografia.anguloCamara}`,
    `- Textura: ${dna.fotografia.textura}`,
    '',
    'E. DIRECÇÃO DE ARTE',
    `- Estilo Artístico: ${dna.direccaoArte.estiloArtistico}`,
    `- Materiais: ${dna.direccaoArte.materiais}`,
    `- Linguagem Visual: ${dna.direccaoArte.linguagemVisual}`,
    `- Atmosfera: ${dna.direccaoArte.atmosfera}`,
    `- Estética de Produção: ${dna.direccaoArte.esteticaProducao}`,
    '',
    'F. MOVIMENTO',
    `- Estilo de Animação: ${dna.movimento.estiloAnimacao}`,
    `- Composição de Quadro: ${dna.movimento.composicaoQuadro}`,
    `- Características de Movimento: ${dna.movimento.caracteristicasMovimento}`,
    `- Transições: ${dna.movimento.transicoes}`,
    '',
    'PRINCÍPIOS ORIENTADORES (SEM CÓPIA LITERAL):',
    ...dna.principiosOrientadores.map((p, i) => `${i + 1}. ${p}`),
  ].join('\n');
}

export function buildProjectExportString(
  project: PulmaProject,
  specialistName: string,
  platformName: string,
  mode: 'md' | 'txt',
): string {
  const h = (level: number, text: string) =>
    mode === 'md' ? `${'#'.repeat(level)} ${text}` : `${text.toUpperCase()}\n${'='.repeat(Math.min(48, text.length))}`;

  const sections: string[] = [
    h(1, `PULMA AI — ${project.name}`),
    `Especialista: ${specialistName}`,
    `Plataforma Externa Alvo: ${platformName}`,
    `Formato: ${project.format}`,
    `Objectivo: ${project.objective}`,
    `Intenção Criativa: ${project.intention}`,
    '',
    h(2, 'Briefing Criativo'),
    project.creativeBrief || 'Sem briefing gerado.',
    '',
    h(2, 'Direcção de Arte'),
    project.artDirectionSummary || 'Sem direcção de arte definida.',
    '',
  ];

  if (project.visualDNA) {
    sections.push(h(2, 'ADN Visual'));
    sections.push(compileVisualDNAText(project.visualDNA));
    sections.push('');
  }

  if (project.storyboard.length > 0) {
    sections.push(h(2, `Storyboard e Prompts (${project.storyboard.length} cenas)`));
    for (const scene of project.storyboard) {
      sections.push(buildSceneFullCopyBlock(scene, platformName, project.format));
      sections.push('');
    }
  }

  if (project.designBrief) {
    sections.push(h(2, 'Briefing de Design Gráfico'));
    sections.push(compileDesignBriefPrompt(project.designBrief, platformName, project.format));
    sections.push('');
  }

  if (project.imagePromptSpec) {
    sections.push(h(2, 'Engenharia de Prompts de Imagem'));
    sections.push(project.imagePromptSpec.modelVariants[project.platformId] ?? Object.values(project.imagePromptSpec.modelVariants)[0] ?? '');
    sections.push('');
  }

  if (project.pipelineDeliverable) {
    const bp = project.pipelineDeliverable.layoutBlueprint;
    sections.push(h(2, 'Mapa de Layout & Copy Exacta (Texto Seguro)'));
    sections.push(`Modo de produção textual: ${bp.textProductionMode}`);
    sections.push(`Regra do logótipo: ${bp.editableLogoPreservationRule}`);
    sections.push(`Margens seguras: ${bp.safeMargins}`);
    sections.push(`- Topo/Cabeçalho: ${bp.zones.topHeaderZone}`);
    sections.push(`- Título: ${bp.zones.headlineZone}`);
    sections.push(`- Produto/Herói: ${bp.zones.heroProductZone}`);
    sections.push(`- Preço/Oferta: ${bp.zones.priceAndOfferZone}`);
    sections.push(`- CTA/Contacto: ${bp.zones.ctaAndContactZone}`);
    sections.push(`- Rodapé: ${bp.zones.footerAndTermsZone}`);
    sections.push('');
    sections.push(`Copy Exacta — Título: ${bp.exactCopy.headline}`);
    if (bp.exactCopy.supportingLine) sections.push(`Copy Exacta — Apoio: ${bp.exactCopy.supportingLine}`);
    if (bp.exactCopy.priceDisplay) sections.push(`Copy Exacta — Preço: ${bp.exactCopy.priceDisplay}`);
    if (bp.exactCopy.promotionalBadge) sections.push(`Copy Exacta — Selo: ${bp.exactCopy.promotionalBadge}`);
    sections.push(`Copy Exacta — CTA: ${bp.exactCopy.ctaText}`);
    if (bp.exactCopy.contactLine) sections.push(`Copy Exacta — Contacto: ${bp.exactCopy.contactLine}`);
    if (bp.exactCopy.addressOrTerms) sections.push(`Copy Exacta — Morada/Condições: ${bp.exactCopy.addressOrTerms}`);
    sections.push('');
  }

  if (project.productionNotes.length > 0) {
    sections.push(h(2, 'Notas de Produção'));
    for (const note of project.productionNotes) {
      sections.push(`- ${note}`);
    }
    sections.push('');
  }

  if (project.shortcutDeliverable) {
    const sd = project.shortcutDeliverable;
    sections.push(h(2, `Direcção Criativa Avançada (${sd.activeCommands.join(' ')})`));
    sections.push(`Intensidade criativa: ${sd.creativeIntensity} | Validação: ${sd.validation.score}/100`);
    sections.push(`Ideia central: ${sd.centralIdeaPtMz}`);
    sections.push(`Metáfora visual: ${sd.visualMetaphorApplied}`);
    if (sd.compiledPrompt.emulationDisclaimerPtMz) {
      sections.push(`Aviso técnico: ${sd.compiledPrompt.emulationDisclaimerPtMz}`);
    }
    sections.push('');
    if (sd.forgedConcepts) {
      for (const [i, fc] of sd.forgedConcepts.entries()) {
        sections.push(h(3, `Conceito ${i + 1}: ${fc.conceptName}`));
        sections.push(fc.completeGenerationPrompt);
        sections.push('');
      }
    } else {
      sections.push(sd.compiledPrompt.promptText);
      sections.push('');
    }
  }

  if (project.vreDeliverable) {
    const vre = project.vreDeliverable;
    sections.push(h(2, `Engenharia Reversa Visual (${vre.mode} · QA ${vre.evaluation.totalScore}/60)`));
    sections.push(`Estratégia: ${vre.outputStrategy} | Submodo: ${vre.generationSubMode}`);
    sections.push(`Motor: ${vre.executionEngine} | Skill v${vre.skillRuntimeTrace.skillVersion}`);
    sections.push(`Ficheiros carregados: ${vre.skillRuntimeTrace.filesInjected.join(', ')}`);
    sections.push('');
    sections.push('MAPA DE COMPOSIÇÃO (0–100%):');
    for (const c of vre.analysis.composition_map) {
      sections.push(`- [${c.priority}] ${c.element}: ${c.position}${c.x_pct ? ` (X ${c.x_pct}, Y ${c.y_pct || '—'})` : ''}`);
    }
    sections.push('');
    if (vre.promptOutput) {
      sections.push('PROMPT AUTÓNOMO:');
      sections.push(vre.generatorAdaptation?.deliveredPrompt || vre.promptOutput.autonomous_prompt);
      sections.push('');
      sections.push('FIDELITY LOCKS:');
      for (const fl of vre.promptOutput.fidelity_locks) {
        sections.push(`- ${fl.lock}: ${fl.instruction}`);
      }
      sections.push('');
      sections.push('LIMITAÇÕES REAIS:');
      for (const lim of vre.promptOutput.limitations) {
        sections.push(`- ${lim}`);
      }
      sections.push('');
    }
  }

  sections.push('---');
  sections.push('Gerado com PULMA AI — Estúdio de Inteligência Criativa ("A inteligência nas tuas mãos.")');
  return sections.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'projecto-pulma'
  );
}
