import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getVreSkillRuntimeStatus } from './vreSkillLoader';
import {
  ALL_SHORTCUTS,
  SHORTCUT_PACK_CATEGORIES,
} from '../../../src/data/shortcutPacks/presetsAndIndex';

const SKILL_FILE_CACHE = new Map<string, string>();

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
