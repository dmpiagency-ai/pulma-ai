import type {
  ShortcutCombinationPreset,
  ShortcutDefinition,
  ShortcutPackCategory,
  ShortcutPackCategoryId,
} from '../../schemas/shortcutPackSchema';
import { PACK_00_ESSENTIAL_STUDIO } from './pack00EssentialStudio';
import { PACK_01_ART_DIRECTOR } from './pack01ArtDirector';
import { PACK_02_SURREAL_WORLDS } from './pack02SurrealWorlds';
import { PACK_03_UNREAL_CGI } from './pack03UnrealCgi';
import { PACK_04_CINEMATIC_UNIVERSE } from './pack04CinematicUniverse';
import { PACK_05_ADVERTISING_VFX } from './pack05AdvertisingVfx';
import { PACK_06_EXPERIMENTAL_EDITORIAL } from './pack06ExperimentalEditorial';

export const SHORTCUT_PACK_CATEGORIES: ShortcutPackCategory[] = [
  {
    id: 'essential-studio',
    tier: 'essential',
    titlePtMz: 'Estúdio Essencial',
    shortLabelEn: 'Essential Studio',
    descriptionPtMz: 'Atalhos base para fotos limpas de produto, retratos naturais e promoções rápidas.',
    thumbnail: '/media/packs/pack-essential-studio.png',
    accentColor: '#A4A7AD',
  },
  {
    id: 'ai-art-director',
    tier: 'advanced_creative_direction',
    titlePtMz: 'Director Criativo IA',
    shortLabelEn: 'AI Art Director',
    descriptionPtMz: 'A inteligência escolhe conceito, metáfora, composição, luz e direcção artística por ti.',
    thumbnail: '/media/packs/pack-ai-art-director.png',
    accentColor: '#FF681C',
  },
  {
    id: 'surreal-worlds',
    tier: 'advanced_creative_direction',
    titlePtMz: 'Mundos Surreais',
    shortLabelEn: 'Surreal Worlds',
    descriptionPtMz: 'Arquitectura impossível, escala gigante, portais 3D e cenários de sonho com coerência.',
    thumbnail: '/media/packs/pack-surreal-worlds.png',
    accentColor: '#B56BFF',
  },
  {
    id: 'unreal-cgi',
    tier: 'advanced_creative_direction',
    titlePtMz: 'Unreal CGI',
    shortLabelEn: 'Unreal CGI',
    descriptionPtMz: 'Acabamento visual inspirado em 3D cinematográfico, luz indirecta e visualização de produto.',
    thumbnail: '/media/packs/pack-unreal-cgi.png',
    accentColor: '#38B2AC',
  },
  {
    id: 'cinematic-universe',
    tier: 'advanced_creative_direction',
    titlePtMz: 'Universo Cinematográfico',
    shortLabelEn: 'Cinematic Universe',
    descriptionPtMz: 'Linguagem de filme sem precisar de saber cinema: luz dramática, anamórfico e acção congelada.',
    thumbnail: '/media/packs/pack-cinematic-universe.png',
    accentColor: '#FF9B28',
  },
  {
    id: 'advertising-vfx',
    tier: 'advanced_creative_direction',
    titlePtMz: 'VFX Publicitário',
    shortLabelEn: 'Advertising VFX',
    descriptionPtMz: 'Esculturas líquidas, crómio, refracção de vidro, splash congelado e universos de produto.',
    thumbnail: '/media/packs/pack-advertising-vfx.png',
    accentColor: '#29B6F6',
  },
  {
    id: 'experimental-editorial',
    tier: 'advanced_creative_direction',
    titlePtMz: 'Editorial Experimental',
    shortLabelEn: 'Experimental Editorial',
    descriptionPtMz: 'Colagem surreal, fora da moldura, tipografia arquitectónica e afrofuturismo contemporâneo.',
    thumbnail: '/media/packs/pack-experimental-editorial.png',
    accentColor: '#E85D75',
  },
];

export const ALL_SHORTCUTS: ShortcutDefinition[] = [
  ...PACK_00_ESSENTIAL_STUDIO,
  ...PACK_01_ART_DIRECTOR,
  ...PACK_02_SURREAL_WORLDS,
  ...PACK_03_UNREAL_CGI,
  ...PACK_04_CINEMATIC_UNIVERSE,
  ...PACK_05_ADVERTISING_VFX,
  ...PACK_06_EXPERIMENTAL_EDITORIAL,
];

/**
 * Lookup map indexing every primary command AND alias (e.g. `/unrealengine` -> `/ue5cinematic`).
 */
export const SHORTCUT_BY_COMMAND: Record<string, ShortcutDefinition> = {};
for (const sc of ALL_SHORTCUTS) {
  SHORTCUT_BY_COMMAND[sc.command.toLowerCase()] = sc;
  for (const alias of sc.aliases) {
    SHORTCUT_BY_COMMAND[alias.toLowerCase()] = sc;
  }
}

export function resolveShortcutCommand(rawToken: string): ShortcutDefinition | undefined {
  const clean = rawToken.trim().toLowerCase();
  const normalized = clean.startsWith('/') ? clean : `/${clean}`;
  return SHORTCUT_BY_COMMAND[normalized];
}

export function getShortcutsByPack(packId: ShortcutPackCategoryId): ShortcutDefinition[] {
  return ALL_SHORTCUTS.filter((s) => s.packId === packId);
}

/**
 * Safely parses ONLY whitespace/start-bounded known `/command` tokens so URLs
 * (`https://example.com/path`) or aspect ratios (`4/5`) never trigger false shortcuts.
 */
export function parseShortcutCommands(text: string): {
  commands: string[];
  resolvedAliases: Array<{ input: string; resolvedTo: string }>;
} {
  const commands: string[] = [];
  const resolvedAliases: Array<{ input: string; resolvedTo: string }> = [];
  const rx = /(?:^|\s)(\/[a-z0-9]+)(?=$|\s|[,.;:!?])/gi;
  let match: RegExpExecArray | null;
  while ((match = rx.exec(text)) !== null) {
    const raw = match[1].toLowerCase();
    const def = SHORTCUT_BY_COMMAND[raw];
    if (!def) continue;
    if (raw !== def.command.toLowerCase()) {
      resolvedAliases.push({ input: raw, resolvedTo: def.command });
    }
    if (!commands.includes(def.command)) {
      commands.push(def.command);
    }
  }
  return { commands, resolvedAliases };
}

export const SHORTCUT_COMBINATION_PRESETS: ShortcutCombinationPreset[] = [
  {
    id: 'perfume-campaign',
    namePtMz: 'Campanha de Perfume',
    categoryLabelPtMz: 'Luxo & Fragrância',
    commands: ['/artdirector', '/surrealad', '/productuniverse', '/ue5cinematic'],
    defaultIntensity: 'surreal',
    conceptSummaryPtMz:
      'Frasco de perfume transformado num universo atmosférico de luxo com materiais CGI e luz cinematográfica.',
    exampleUserPromptPtMz: 'Cria uma campanha surreal e luxuosa para o meu perfume artesanal.',
    thumbnail: '/media/packs/preset-perfume.png',
  },
  {
    id: 'fashion-campaign',
    namePtMz: 'Campanha de Moda',
    categoryLabelPtMz: 'Moda & Editorial',
    commands: ['/portalbreak', '/editorialcutout', '/oversizedtype'],
    defaultIntensity: 'bold',
    conceptSummaryPtMz:
      'Sujeito de moda a emergir fisicamente de uma estrutura editorial tridimensional com tipografia integrada.',
    exampleUserPromptPtMz: 'Campanha de lançamento de colecção de moda com portal 3D e recorte editorial.',
    thumbnail: '/media/packs/preset-fashion.png',
  },
  {
    id: 'supercar-campaign',
    namePtMz: 'Campanha Supercar',
    categoryLabelPtMz: 'Automóvel & Escala',
    commands: ['/colossalscale', '/ue5cinematic', '/anamorphiccinema'],
    defaultIntensity: 'cinematic',
    conceptSummaryPtMz:
      'Automóvel imponente num ambiente cinematográfico monumental com superfícies reflectoras e escala dramática.',
    exampleUserPromptPtMz: 'Fotografa este carro desportivo num cenário monumental anamórfico.',
    thumbnail: '/media/packs/preset-supercar.png',
  },
  {
    id: 'skincare-campaign',
    namePtMz: 'Campanha de Skincare',
    categoryLabelPtMz: 'Beleza & Cuidado',
    commands: ['/artdirector', '/liquidsculpture', '/glassrefraction', '/productcgi'],
    defaultIntensity: 'bold',
    conceptSummaryPtMz:
      'Produto de skincare apresentado com esculturas líquidas, refracção de vidro realista e luz comercial premium.',
    exampleUserPromptPtMz: 'Apresenta este sérum facial com escultura líquida e luz de vidro refratado.',
    thumbnail: '/media/packs/preset-skincare.png',
  },
  {
    id: 'food-campaign',
    namePtMz: 'Campanha Alimentar',
    categoryLabelPtMz: 'Gastronomia & Bebida',
    commands: ['/artdirector', '/splashfreeze', '/macrocosmos'],
    defaultIntensity: 'bold',
    conceptSummaryPtMz:
      'Composição apetitosa com ingredientes suspensos, movimento líquido congelado e close-up sensorial.',
    exampleUserPromptPtMz: 'Campanha apetitosa para sumo natural de manga com splash congelado.',
    thumbnail: '/media/packs/preset-food.png',
  },
  {
    id: 'architecture-campaign',
    namePtMz: 'Campanha de Arquitectura',
    categoryLabelPtMz: 'Espaço & Escala',
    commands: ['/impossibleworld', '/epicwide', '/mattepainting'],
    defaultIntensity: 'cinematic',
    conceptSummaryPtMz:
      'Ambiente arquitectónico monumental com relações espaciais surreais e profundidade atmosférica de cinema.',
    exampleUserPromptPtMz: 'Mostra este edifício contemporâneo num mundo arquitectónico impossível.',
    thumbnail: '/media/packs/preset-architecture.png',
  },
  {
    id: 'technology-campaign',
    namePtMz: 'Campanha de Tecnologia',
    categoryLabelPtMz: 'Tech & Inovação',
    commands: ['/metamorphosis', '/hyperrealcgi', '/particleorbit'],
    defaultIntensity: 'surreal',
    conceptSummaryPtMz:
      'Produto tecnológico em interacção com materiais transformados, superfícies de precisão e partículas em órbita.',
    exampleUserPromptPtMz: 'Lançamento futurista deste smartphone com metal líquido e órbita de partículas.',
    thumbnail: '/media/packs/preset-technology.png',
  },
];
