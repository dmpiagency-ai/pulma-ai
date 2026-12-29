import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getVreSkillRuntimeStatus,
  loadVreExampleRaw,
  selectRelevantVreExamples,
} from './vreSkillLoader';
import {
  ALL_SHORTCUTS,
  SHORTCUT_PACK_CATEGORIES,
} from '../../../src/data/shortcutPacks/presetsAndIndex';

import type { GeminiMediaPart } from '../geminiRuntime';

const SKILL_FILE_CACHE = new Map<string, string>();
const SKILL_IMAGE_CACHE = new Map<string, GeminiMediaPart>();

const ARCHETYPE_REFERENCE_IMAGE_MAP: Record<string, string> = {
  'price-led-food-promo': 'ref-01-food-promo-print-flyer.webp',
  'product-in-action-lifestyle': 'ref-02-food-lifestyle-campaign.webp',
  'bold-brand-packshot-campaign': 'ref-03-bold-beverage-campaign.webp',
  'editorial-cutout-collage': 'ref-04-fashion-editorial-collage.webp',
  'oversized-type-foreground-hero': 'ref-05-footwear-editorial-ad.webp',
  'minimal-product-feature-callouts': 'ref-06-minimal-product-feature-ad.webp',
  'retail-service-trust-catalog': 'ref-07-supermarket-service-ad.webp',
};

function resolveSkillDir(skillFolder: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), '.agents', 'skills', skillFolder),
  ];
  try {
    const thisDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(path.resolve(thisDir, '..', '..', '..', '.agents', 'skills', skillFolder));
  } catch {
    // ignore
  }
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return null;
}

function readCached(root: string | null, relativePath: string): string | null {
  if (!root) return null;
  const full = path.join(root, relativePath);
  const hit = SKILL_FILE_CACHE.get(full);
  if (hit !== undefined) return hit;
  try {
    if (!fs.existsSync(full)) return null;
    const content = fs.readFileSync(full, 'utf8');
    SKILL_FILE_CACHE.set(full, content);
    return content;
  } catch {
    return null;
  }
}

export interface LoadedCommercialAdSkillPack {
  available: boolean;
  systemInstruction: string;
  filesLoaded: string[];
  totalCharsLoaded: number;
}

export function loadCommercialAdSkillPack(): LoadedCommercialAdSkillPack {
  const root = resolveSkillDir('pulma-commercial-ad-design');
  const filesLoaded: string[] = [];
  const chunks: string[] = [];

  const relFiles = [
    'SKILL.md',
    'references/visual-pattern-library.md',
    'references/qa-checklist.md',
    'references/output-template.md',
  ];

  for (const rel of relFiles) {
    const content = readCached(root, rel);
    if (content) {
      filesLoaded.push(`pulma-commercial-ad-design/${rel}`);
      chunks.push(`=== ${rel.toUpperCase()} ===\n${content.trim()}`);
    }
  }

  const systemInstruction = chunks.join('\n\n---\n\n');
  return {
    available: filesLoaded.length > 0,
    systemInstruction,
    filesLoaded,
    totalCharsLoaded: systemInstruction.length,
  };
}

/**
 * Loads the real `.webp` visual layout reference image bundled inside
 * `.agents/skills/pulma-commercial-ad-design/references/images/` for a matched archetype.
 * Used strictly as a structural/typographic layout benchmark (never copying its brand or product).
 */
export function loadCommercialArchetypeReferenceImage(archetypeId: string): {
  fileName: string;
  relativeSkillPath: string;
  mediaPart: GeminiMediaPart;
} | null {
  const fileName = ARCHETYPE_REFERENCE_IMAGE_MAP[archetypeId];
  if (!fileName) return null;
  const root = resolveSkillDir('pulma-commercial-ad-design');
  if (!root) return null;
  const fullPath = path.join(root, 'references', 'images', fileName);
  const cached = SKILL_IMAGE_CACHE.get(fullPath);
  if (cached) {
    return {
      fileName,
      relativeSkillPath: `pulma-commercial-ad-design/references/images/${fileName}`,
      mediaPart: cached,
    };
  }
  try {
    if (!fs.existsSync(fullPath)) return null;
    const rawBuf = fs.readFileSync(fullPath);
    const mediaPart: GeminiMediaPart = {
      mediaKind: 'image',
      mimeType: 'image/webp',
      base64Data: rawBuf.toString('base64'),
      sizeBytes: rawBuf.byteLength,
      fileName,
      label: `PULMA Skill Layout Benchmark (${fileName})`,
    };
    SKILL_IMAGE_CACHE.set(fullPath, mediaPart);
    return {
      fileName,
      relativeSkillPath: `pulma-commercial-ad-design/references/images/${fileName}`,
      mediaPart,
    };
  } catch {
    return null;
  }
}

function extractAutonomousPromptFromExample(rawMd: string): string {
  // Prefer the final autonomous prompt section from VRE benchmark examples
  const markerMatch = rawMd.match(
    /##\s*(?:2\.|3\.|Prompt\s+Aut[oó]nomo|Final\s+Prompt|Autonomous\s+Prompt)[^\n]*\n([\s\S]+)/i,
  );
  const segment = markerMatch ? markerMatch[1] : rawMd;
  const fenced = segment.match(/```(?:text|markdown)?\n([\s\S]*?)```/i);
  const extracted = (fenced ? fenced[1] : segment).trim();
  return extracted.length > 1800 ? `${extracted.slice(0, 1800)}\n...` : extracted;
}

export interface PostReadyVrePromptBlueprint {
  available: boolean;
  templateText: string;
  exampleBlocks: Array<{ fileName: string; excerpt: string }>;
  filesLoaded: string[];
  combinedGuideText: string;
}

/**
 * Loads the Engenharia Reversa Visual (`engenharia-reversa-visual`) post-ready
 * `PROMPT_TEMPLATE.md` and the closest benchmark poster prompt example
 * (`01_HEINZ_NO_MEAL.md`, `02_FOODNEST_SUPERMARKET.md`, `03_JUNIORA_FASHION.md`, etc.)
 * so both Commercial Ad and Creative Shortcuts generate complete, post-ready visual prompts.
 */
export function loadPostReadyVrePromptBlueprint(params: {
  queryText: string;
  categoryHint?: string;
  maxExamples?: number;
}): PostReadyVrePromptBlueprint {
  const root = resolveSkillDir('engenharia-reversa-visual');
  const filesLoaded: string[] = [];
  const templateText = readCached(root, 'templates/PROMPT_TEMPLATE.md')?.trim() || '';
  if (templateText) {
    filesLoaded.push('engenharia-reversa-visual/templates/PROMPT_TEMPLATE.md');
  }

  const limit = params.maxExamples ?? 1;
  let matchedFiles = selectRelevantVreExamples({
    instruction: params.queryText,
    categoryHint: params.categoryHint,
    mode: 'PROMPT_ONLY',
    maxExamples: limit,
  });

  if (matchedFiles.length === 0) {
    const lower = `${params.queryText} ${params.categoryHint || ''}`.toLowerCase();
    if (/(comida|menu|restaurante|prato|pizza|hamb|frango|food|lanche|almo|jantar|promo)/i.test(lower)) {
      matchedFiles = ['01_HEINZ_NO_MEAL.md'];
    } else if (/(moda|vestido|roupa|retrato|editorial|fashion|beleza|perfume|cosm)/i.test(lower)) {
      matchedFiles = ['03_JUNIORA_FASHION.md'];
    } else if (/(t[eé]nis|sapato|sneaker|cal[çc]ado|desporto)/i.test(lower)) {
      matchedFiles = ['04_SUSPENDED_SNEAKER.md'];
    } else {
      matchedFiles = ['01_HEINZ_NO_MEAL.md'];
    }
  }

  const exampleBlocks: Array<{ fileName: string; excerpt: string }> = [];
  for (const fileName of matchedFiles.slice(0, limit)) {
    const raw = loadVreExampleRaw(fileName);
    if (!raw) continue;
    filesLoaded.push(`engenharia-reversa-visual/examples/${fileName}`);
    exampleBlocks.push({
      fileName,
      excerpt: extractAutonomousPromptFromExample(raw),
    });
  }

  const guideParts: string[] = [];
  if (templateText) {
    guideParts.push(`=== ENGENHARIA REVERSA VISUAL — PROMPT TEMPLATE ===\n${templateText}`);
  }
  for (const ex of exampleBlocks) {
    guideParts.push(
      `=== BENCHMARK STRUCTURE MODEL (${ex.fileName} — STUDY STRUCTURE, TYPOGRAPHY & CRAFT ONLY; NEVER COPY ITS BRAND OR PRODUCT) ===\n${ex.excerpt}`,
    );
  }

  return {
    available: filesLoaded.length > 0,
    templateText,
    exampleBlocks,
    filesLoaded,
    combinedGuideText: guideParts.join('\n\n---\n\n'),
  };
}

export interface LoadedAnimationSkillPack {
  available: boolean;
  mode: string;
  systemInstruction: string;
  filesLoaded: string[];
  totalCharsLoaded: number;
}

/**
 * Selectively loads the ANIMATE.md v2.0 workflow instructions for animation,
 * video direction, image-to-video, and video prompt reverse engineering.
 */
export function loadAnimationSkillPack(mode: string): LoadedAnimationSkillPack {
  const root = resolveSkillDir('engenharia-reversa-visual');
  const filesLoaded: string[] = [];
  const chunks: string[] = [];

  const animateMd = readCached(root, 'workflows/ANIMATE.md');
  if (animateMd) {
    filesLoaded.push('engenharia-reversa-visual/workflows/ANIMATE.md');
    chunks.push(animateMd.trim());
  }

  const altMd = readCached(root, 'workflows/VIDEO_ANIMATION_REVERSE_ENGINEERING_SKILL.md');
  if (!animateMd && altMd) {
    filesLoaded.push('engenharia-reversa-visual/workflows/VIDEO_ANIMATION_REVERSE_ENGINEERING_SKILL.md');
    chunks.push(altMd.trim());
  }

  const systemInstruction = [
    `ACTIVE_ANIMATION_MODE: ${mode}`,
    ...chunks,
  ].join('\n\n---\n\n');

  return {
    available: filesLoaded.length > 0,
    mode,
    systemInstruction,
    filesLoaded,
    totalCharsLoaded: systemInstruction.length,
  };
}

export interface InstalledSkillStatusItem {
  id: 'visual-reverse-engineering' | 'commercial-ad-design' | 'animation-engineering' | 'creative-shortcuts';
  namePtMz: string;
  sourcePath: string;
  version: string;
  status: 'OPERATIONAL' | 'MISSING';
  filesVerified: number;
  summaryPtMz: string;
}

export function getAllInstalledSkillsStatus(): InstalledSkillStatusItem[] {
  const vre = getVreSkillRuntimeStatus();
  const commRoot = resolveSkillDir('pulma-commercial-ad-design');
  const commFiles = [
    'SKILL.md',
    'references/visual-pattern-library.md',
    'references/qa-checklist.md',
    'references/output-template.md',
  ].filter((rel) => Boolean(commRoot && fs.existsSync(path.join(commRoot, rel))));

  const animRoot = resolveSkillDir('engenharia-reversa-visual');
  const animFiles = [
    'workflows/ANIMATE.md',
    'workflows/VIDEO_ANIMATION_REVERSE_ENGINEERING_SKILL.md',
  ].filter((rel) => Boolean(animRoot && fs.existsSync(path.join(animRoot, rel))));

  return [
    {
      id: 'visual-reverse-engineering',
      namePtMz: 'Engenharia Reversa Visual',
      sourcePath: '.agents/skills/engenharia-reversa-visual',
      version: vre.version,
      status: vre.available ? 'OPERATIONAL' : 'MISSING',
      filesVerified: vre.totalFilesVerified,
      summaryPtMz: `Metodologia 14 fases, modos ANALYZE / RECREATE / ADAPT / PROMPT_ONLY e ${vre.examplesIndexed} exemplos indexados.`,
    },
    {
      id: 'commercial-ad-design',
      namePtMz: 'Direcção Publicitária Comercial',
      sourcePath: '.agents/skills/pulma-commercial-ad-design',
      version: '1.0.0',
      status: commFiles.length > 0 ? 'OPERATIONAL' : 'MISSING',
      filesVerified: commFiles.length,
      summaryPtMz: 'Biblioteca de padrões comerciais, checklist QA e modo híbrido text-safe para Moçambique.',
    },
    {
      id: 'animation-engineering',
      namePtMz: 'Engenharia de Animação & Vídeo',
      sourcePath: '.agents/skills/engenharia-reversa-visual/workflows/ANIMATE.md',
      version: '2.0.0',
      status: animFiles.length > 0 ? 'OPERATIONAL' : 'MISSING',
      filesVerified: animFiles.length,
      summaryPtMz: 'Storyboard timecoded, invariantes/variáveis, mecânica de transformação em 8 fases, locks e cue sheet de áudio.',
    },
    {
      id: 'creative-shortcuts',
      namePtMz: 'Biblioteca de Atalhos Criativos',
      sourcePath: 'src/data/shortcutPacks/',
      version: '2.0.0',
      status: ALL_SHORTCUTS.length > 0 ? 'OPERATIONAL' : 'MISSING',
      filesVerified: SHORTCUT_PACK_CATEGORIES.length,
      summaryPtMz: `${ALL_SHORTCUTS.length} atalhos distintos em ${SHORTCUT_PACK_CATEGORIES.length} colecções com templates copiáveis e compatibilidade de aliases.`,
    },
  ];
}
