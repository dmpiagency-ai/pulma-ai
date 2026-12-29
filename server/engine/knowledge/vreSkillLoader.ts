import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VreMode } from '../../../src/schemas/visualReverseEngineeringSchema';

/**
 * Selective Runtime Skill Loader for `.agents/skills/engenharia-reversa-visual/`.
 *
 * Ensures the deployed Node runtime (NOT just the coding agent) actually reads
 * and injects only the relevant methodology, workflow, template, and example
 * files into Gemini / runtime prompt compilation — with in-memory caching.
 */

const FILE_CACHE = new Map<string, string>();
let RESOLVED_SKILL_ROOT: string | null = null;

export interface VreExampleIndexEntry {
  fileName: string;
  category: string;
  keywords: RegExp;
  domainTags: string[];
}

export const VRE_EXAMPLE_INDEX: VreExampleIndexEntry[] = [
  {
    fileName: '01_HEINZ_NO_MEAL.md',
    category: 'food_advertising',
    keywords:
      /\b(heinz|ketchup|molho|batata|fries|pizza|hamb[uú]rguer|burger|comida|food|restaurante|sunburst|pouring|jacto|squeeze|alimento)\b/i,
    domainTags: ['food', 'pouring_action', 'foreground_perspective', 'pop_art', 'human_subject'],
  },
  {
    fileName: '02_FOODNEST_SUPERMARKET.md',
    category: 'supermarket_retail',
    keywords:
      /\b(foodnest|supermercado|supermarket|mercearia|peixe|fish|seafood|marisco|shrimp|beef|carne|uniforme|uniform|luvas|gloves|funcion[aá]ria|employee|what we sell|shell yeah|retail|tabela|footer)\b/i,
    domainTags: ['supermarket', 'retail', 'skin_tone_lock', 'uniform_lock', 'dense_info_card', 'footer'],
  },
  {
    fileName: '03_JUNIORA_FASHION.md',
    category: 'fashion_editorial',
    keywords:
      /\b(juniora|fashion|moda|unbound|vestido|dress|burgundy|vinho|portal|moldura|frame|breaking[- ]the[- ]frame|collage|colagem|tran[çc]as|braids|clutch|torn[- ]paper|papel rasgado|hot sale)\b/i,
    domainTags: ['fashion', '3d_frame', 'breaking_the_frame', 'editorial_collage', 'typography_overlap'],
  },
  {
    fileName: '04_SUSPENDED_SNEAKER.md',
    category: 'footwear_suspended',
    keywords:
      /\b(sneaker|t[eé]nis|sapatilha|sapato|shoe|cal[çc]ado|footwear|suspens[oa]|suspended|corda|rope|n[oó]|knot|suede|camur[çc]a|first step|elevated)\b/i,
    domainTags: ['footwear', 'suspended_product', 'rope_tension', 'minimal_callouts'],
  },
  {
    fileName: '05_VELOURA_BODY_MIST.md',
    category: 'cosmetics_social_commerce',
    keywords:
      /\b(veloura|body mist|bruma|saffron|cedar|cosm[eé]tic|beleza|beauty|instagram|social[- ]commerce|30%\s*off|before|after|desconto|frasco [âa]mbar)\b/i,
    domainTags: ['cosmetics', 'social_ui', 'breaking_the_frame', 'price_comparison'],
  },
  {
    fileName: '06_AMAZING_AROMA.md',
    category: 'luxury_perfume',
    keywords:
      /\b(amazing aroma|perfume|fragrance|fragr[âa]ncia|veludo|velvet|luva|fumo|smoke|teal|dourado|gold|made for you|cristal|crystal|ripple)\b/i,
    domainTags: ['perfume', 'luxury', 'multi_material', 'smoke', 'teal_gold'],
  },
  {
    fileName: '07_LEOPARD_BAG.md',
    category: 'luxury_bag_leopard',
    keywords: /\b(leopardo|leopard|nubuck|bolsa|handbag|mala|carteira|couro|leather|rosette|7x15x20)\b/i,
    domainTags: ['accessories', 'animal_metaphor', 'leather', 'editorial_crop'],
  },
  {
    fileName: '08_BLACK_PANTHER_SOCIAL_BAG.md',
    category: 'social_bag_panther',
    keywords: /\b(pantera|panther|sibail|bolsa|handbag|pata|paw|eco[- ]?leather|ecokozha|3 кармана|social post)\b/i,
    domainTags: ['accessories', 'animal_metaphor', 'social_ui', 'feature_card'],
  },
  {
    fileName: '09_VILUC_IPHONE_TURTLE.md',
    category: 'tech_metaphor',
    keywords:
      /\b(viluc|iphone|telem[oó]vel|smartphone|celular|lento|slow|tartaruga|turtle|titanium|tit[âa]nio|tecnologia|tech|electr[oó]nic)\b/i,
    domainTags: ['technology', 'animal_metaphor', 'oversized_type', 'hardware_product'],
  },
  {
    fileName: 'EXAMPLE_GATHER_BYTES_COOKIE_CAMPAIGN.md',
    category: 'food_macro_crunch',
    keywords:
      /\b(cookie|bolacha|biscoito|crunch|migalhas|crumbs|gather\s+bytes|macro\s+food|bite|mordida|chocolate[- ]chunk)\b/i,
    domainTags: ['food', 'macro_crop', 'sensory_crunch', 'red_graphic_poster', 'contact_footer'],
  },
];

export function resolveVreSkillRoot(): string | null {
  if (RESOLVED_SKILL_ROOT && fs.existsSync(RESOLVED_SKILL_ROOT)) {
    return RESOLVED_SKILL_ROOT;
  }

  const candidates = [
    path.resolve(process.cwd(), '.agents', 'skills', 'engenharia-reversa-visual'),
  ];
  try {
    const thisDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(
      path.resolve(thisDir, '..', '..', '..', '.agents', 'skills', 'engenharia-reversa-visual'),
    );
  } catch {
    // ignore if import.meta.url unavailable
  }

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'SKILL.md')) && fs.existsSync(path.join(dir, 'config', 'skill.json'))) {
      RESOLVED_SKILL_ROOT = dir;
      return dir;
    }
  }
  return null;
}

function readSkillFile(relativePath: string): string | null {
  const root = resolveVreSkillRoot();
  if (!root) return null;
  const fullPath = path.join(root, relativePath);
  const cached = FILE_CACHE.get(fullPath);
  if (cached !== undefined) return cached;
  try {
    if (!fs.existsSync(fullPath)) return null;
    const content = fs.readFileSync(fullPath, 'utf8');
    FILE_CACHE.set(fullPath, content);
    return content;
  } catch {
    return null;
  }
}

export interface VreSkillRuntimeStatus {
  available: boolean;
  version: string;
  skillPath: string;
  totalFilesVerified: number;
  manifestModes: string[];
  examplesIndexed: number;
}

export function getVreSkillRuntimeStatus(): VreSkillRuntimeStatus {
  const root = resolveVreSkillRoot();
  if (!root) {
    return {
      available: false,
      version: 'unavailable',
      skillPath: '',
      totalFilesVerified: 0,
      manifestModes: [],
      examplesIndexed: 0,
    };
  }

  const manifestRaw = readSkillFile('config/skill.json');
  let version = 'unknown';
  let manifestModes: string[] = [];
  if (manifestRaw) {
    try {
      const parsed = JSON.parse(manifestRaw) as { version?: string; modes?: string[] };
      version = parsed.version || '2.0.0';
      manifestModes = Array.isArray(parsed.modes) ? parsed.modes : [];
    } catch {
      version = '2.0.0';
    }
  }

  const coreFiles = [
    'SKILL.md',
    'AGENT_SPEC.md',
    'AGENT_SYSTEM_PROMPT.md',
    'config/skill.json',
    'schemas/analysis-output.schema.json',
    'schemas/prompt-output.schema.json',
    'workflows/RECREATE.md',
    'workflows/ADAPT.md',
    'workflows/ANALYZE.md',
    'workflows/GENERATOR_ADAPTERS.md',
    'templates/PROMPT_TEMPLATE.md',
    'templates/COMPOSITION_MAP.md',
    'templates/TEXT_LOCK.md',
    'templates/PROMPT_QA.md',
    'evaluation/BENCHMARK.md',
    'evaluation/SCORING_RUBRIC.md',
    ...VRE_EXAMPLE_INDEX.map((e) => `examples/${e.fileName}`),
  ];

  const verifiedCount = coreFiles.filter((f) => fs.existsSync(path.join(root, f))).length;
  const examplesAvailable = VRE_EXAMPLE_INDEX.filter((e) =>
    fs.existsSync(path.join(root, 'examples', e.fileName)),
  ).length;

  return {
    available: true,
    version,
    skillPath: '.agents/skills/engenharia-reversa-visual',
    totalFilesVerified: verifiedCount,
    manifestModes,
    examplesIndexed: examplesAvailable,
  };
}

/**
 * Selects only the 1–2 most relevant installed examples based on the request
 * and observed reference cues — never dumping all 9 examples into one call.
 */
export function selectRelevantVreExamples(params: {
  instruction: string;
  categoryHint?: string;
  mode: VreMode;
  maxExamples?: number;
}): string[] {
  const limit = params.maxExamples ?? (params.mode === 'ANALYZE' || params.mode === 'PROMPT_ONLY' ? 1 : 2);
  const haystack = `${params.instruction} ${params.categoryHint || ''}`;

  const scored = VRE_EXAMPLE_INDEX.map((entry) => {
    const matches = haystack.match(new RegExp(entry.keywords.source, 'gi'));
    return {
      fileName: entry.fileName,
      score: matches ? matches.length : 0,
    };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return [];
  }
  return scored.slice(0, limit).map((s) => s.fileName);
}

/**
 * Extracts only the core operational sections from `SKILL.md` (Autonomy,
 * Evidence, 14-Phase Pipeline, Fidelity Locks, Negatives, Text Limits) so we
 * don't inject redundant prose on every API call.
 */
function extractCoreSkillSections(skillMd: string): string {
  const sectionsToKeep = [
    '## 2. REGRA FUNDAMENTAL: PROMPT AUTÓNOMO',
    '## 4. OBSERVAÇÃO E EVIDÊNCIA',
    '## 5. PIPELINE OBRIGATÓRIO',
    '## 7. FIDELITY LOCKS',
    '## 8. RESTRIÇÕES NEGATIVAS',
    '## 9. LIMITES DE TEXTO E LOGÓTIPOS',
  ];

  const blocks: string[] = [];
  const parts = skillMd.split(/\n(?=## \d+\.)/);
  for (const part of parts) {
    if (sectionsToKeep.some((prefix) => part.trimStart().startsWith(prefix))) {
      blocks.push(part.trim());
    }
  }
  return blocks.length > 0 ? blocks.join('\n\n') : skillMd.slice(0, 9000);
}

export interface SelectiveVreSkillPack {
  available: boolean;
  skillVersion: string;
  systemInstruction: string;
  filesInjected: string[];
  selectedExamples: string[];
  totalPromptCharsLoaded: number;
  workflowMarkdown: string;
  rubricSummary: string;
}

export function loadSelectiveVreSkillPack(params: {
  mode: VreMode;
  instruction: string;
  categoryHint?: string;
  hasTextOrLayout?: boolean;
  targetAdapterId?: string;
}): SelectiveVreSkillPack {
  const status = getVreSkillRuntimeStatus();
  const filesInjected: string[] = [];
  const chunks: string[] = [];

  const sysPrompt = readSkillFile('AGENT_SYSTEM_PROMPT.md');
  if (sysPrompt) {
    filesInjected.push('AGENT_SYSTEM_PROMPT.md');
    chunks.push(sysPrompt.trim());
  }

  const skillMd = readSkillFile('SKILL.md');
  if (skillMd) {
    filesInjected.push('SKILL.md#core-14-phases');
    chunks.push(`=== CORE METHODOLOGY (SKILL.md) ===\n${extractCoreSkillSections(skillMd)}`);
  }

  // Load ONLY the active mode workflow
  let workflowMarkdown = '';
  if (params.mode === 'RECREATE' || params.mode === 'PROMPT_ONLY') {
    const wf = readSkillFile('workflows/RECREATE.md');
    if (wf) {
      workflowMarkdown = wf.trim();
      filesInjected.push('workflows/RECREATE.md');
      chunks.push(`=== WORKFLOW (${params.mode}) ===\n${workflowMarkdown}`);
    }
  } else if (params.mode === 'ADAPT') {
    const wf = readSkillFile('workflows/ADAPT.md');
    if (wf) {
      workflowMarkdown = wf.trim();
      filesInjected.push('workflows/ADAPT.md');
      chunks.push(`=== WORKFLOW (ADAPT) ===\n${workflowMarkdown}`);
    }
  } else if (params.mode === 'ANALYZE') {
    const wf = readSkillFile('workflows/ANALYZE.md');
    if (wf) {
      workflowMarkdown = wf.trim();
      filesInjected.push('workflows/ANALYZE.md');
      chunks.push(`=== WORKFLOW (ANALYZE) ===\n${workflowMarkdown}`);
    }
  }

  // Prompt compilation templates loaded only when prompt output is required
  if (params.mode !== 'ANALYZE') {
    const promptTpl = readSkillFile('templates/PROMPT_TEMPLATE.md');
    if (promptTpl) {
      filesInjected.push('templates/PROMPT_TEMPLATE.md');
      chunks.push(`=== PROMPT TEMPLATE ===\n${promptTpl.trim()}`);
    }
    const genAdapters = readSkillFile('workflows/GENERATOR_ADAPTERS.md');
    if (genAdapters) {
      filesInjected.push('workflows/GENERATOR_ADAPTERS.md');
      chunks.push(`=== GENERATOR ADAPTER RULES ===\n${genAdapters.trim()}`);
    }
    if (params.hasTextOrLayout !== false) {
      const textLock = readSkillFile('templates/TEXT_LOCK.md');
      if (textLock) {
        filesInjected.push('templates/TEXT_LOCK.md');
        chunks.push(`=== EXACT TEXT LOCK TEMPLATE ===\n${textLock.trim()}`);
      }
      const compMap = readSkillFile('templates/COMPOSITION_MAP.md');
      if (compMap) {
        filesInjected.push('templates/COMPOSITION_MAP.md');
        chunks.push(`=== COMPOSITION MAP TEMPLATE ===\n${compMap.trim()}`);
      }
    }
    const qaTpl = readSkillFile('templates/PROMPT_QA.md');
    if (qaTpl) {
      filesInjected.push('templates/PROMPT_QA.md');
      chunks.push(`=== QA CHECKLIST ===\n${qaTpl.trim()}`);
    }
  }

  // Load ONLY the 1–2 matched reference examples (never all 9)
  const selectedExamples = selectRelevantVreExamples({
    instruction: params.instruction,
    categoryHint: params.categoryHint,
    mode: params.mode,
  });

  for (const exFile of selectedExamples) {
    const content = readSkillFile(`examples/${exFile}`);
    if (content) {
      filesInjected.push(`examples/${exFile}`);
      chunks.push(
        `=== STRUCTURAL REFERENCE EXAMPLE (${exFile}) ===\n[REGRA: Usa apenas como padrão de profundidade espacial e especificidade; nunca copies personagens, marcas, cores ou textos deste exemplo para outra imagem.]\n${content.trim()}`,
      );
    }
  }

  const rubric = readSkillFile('evaluation/SCORING_RUBRIC.md') || '';
  if (filesInjected.length === 0) {
    filesInjected.push('fallback:missing-skill-dir');
    chunks.push(
      'Motor de Engenharia Reversa Visual: aplica análise em 14 fases e gera prompt autónomo sem dependências da imagem original.',
    );
  }

  const systemInstruction = chunks.join('\n\n---\n\n');
  return {
    available: status.available,
    skillVersion: status.version,
    systemInstruction,
    filesInjected,
    selectedExamples,
    totalPromptCharsLoaded: systemInstruction.length,
    workflowMarkdown,
    rubricSummary: rubric.slice(0, 1200),
  };
}

export function loadVreExampleRaw(fileName: string): string | null {
  return readSkillFile(`examples/${fileName}`);
}
