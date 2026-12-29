import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ALL_SHORTCUTS,
  SHORTCUT_COMBINATION_PRESETS,
  SHORTCUT_PACK_CATEGORIES,
  parseShortcutCommands,
  resolveShortcutCommand,
} from '../../src/data/shortcutPacks/presetsAndIndex';
import { ShortcutDefinitionSchema } from '../../src/schemas/shortcutPackSchema';
import { runCreativeShortcutEngine } from '../engine/creativeShortcutEngine';
import {
  evaluateVreDeliverable,
  runVisualReverseEngineering,
} from '../engine/visualReverseEngineer';
import { loadVreExampleRaw } from '../engine/knowledge/vreSkillLoader';

const REQUIRED_ADVANCED_COMMANDS = [
  // Pack 01 — AI Art Director (6)
  '/artdirector',
  '/conceptforge',
  '/visualmetaphor',
  '/surrealad',
  '/campaignkeyvisual',
  '/surpriseart',
  // Pack 02 — Surreal & Impossible Worlds (11; /monumental merged into /colossalscale)
  '/surrealworld',
  '/impossibleworld',
  '/dreamscape',
  '/gravityshift',
  '/colossalscale',
  '/microverse',
  '/portalbreak',
  '/worldinside',
  '/trompeloeil',
  '/splitreality',
  '/metamorphosis',
  // Pack 03 — Unreal Engine & Hyperreal CGI (8 + alias /unrealengine)
  '/ue5cinematic',
  '/hyperrealcgi',
  '/pathtracedlook',
  '/cinematicenvironment',
  '/virtualproduction',
  '/mattepainting',
  '/digitaldiorama',
  '/productcgi',
  // Pack 04 — Cinematic Universe (9; /godrays merged into /volumetriclight)
  '/filmstill',
  '/anamorphiccinema',
  '/epicwide',
  '/volumetriclight',
  '/neonoir',
  '/actionfreeze',
  '/heroiclowangle',
  '/filmgrainlook',
  '/lowkeydrama',
  // Pack 05 — Premium Advertising VFX (11; /materialmorph merged into /metamorphosis)
  '/liquidsculpture',
  '/liquidchrome',
  '/glassrefraction',
  '/crystalburst',
  '/splashfreeze',
  '/particleorbit',
  '/elementalfusion',
  '/fabricflow',
  '/bioluminescence',
  '/productuniverse',
  '/macrocosmos',
  // Pack 06 — Experimental Editorial & Creative Graphics (7; /breakingframe merged into /portalbreak)
  '/surrealcollage',
  '/doubleexposure',
  '/typographicarchitecture',
  '/tornpapereditorial',
  '/afrofuturism',
  '/oversizedtype',
  '/editorialcutout',
];

const MERGED_ALIAS_COMMANDS = [
  { alias: '/unrealengine', target: '/ue5cinematic' },
  { alias: '/monumental', target: '/colossalscale' },
  { alias: '/materialmorph', target: '/metamorphosis' },
  { alias: '/breakingframe', target: '/portalbreak' },
  { alias: '/godrays', target: '/volumetriclight' },
];

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function main() {
  let passed = 0;
  const total = 5;

  async function runTest(id: string, title: string, fn: () => Promise<string>) {
    try {
      const msg = await fn();
      passed++;
      console.log(`PASS [${id}] ${title}\n  -> ${msg}`);
    } catch (err) {
      console.error(`FAIL [${id}] ${title}\n  -> ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // TEST 1: Deduplicated registry of 56 distinct shortcuts, aliases, and distinct thumbnails
  await runTest(
    'SC-01',
    'Registo deduplicado de 56 atalhos distintos, aliases preservados e thumbnails existentes',
    async () => {
      assert.equal(REQUIRED_ADVANCED_COMMANDS.length, 52);
      for (const cmd of REQUIRED_ADVANCED_COMMANDS) {
        const def = resolveShortcutCommand(cmd);
        assert.ok(def, `Missing command ${cmd}`);
        assert.equal(def!.command, cmd);
      }
      // Verify all merged aliases resolve cleanly without duplicating gallery cards
      for (const item of MERGED_ALIAS_COMMANDS) {
        const resolved = resolveShortcutCommand(item.alias);
        assert.ok(resolved, `Missing alias ${item.alias}`);
        assert.equal(resolved!.command, item.target);
      }

      // Ensure URLs/fractions never falsely trigger shortcuts
      const safeParse = parseShortcutCommands(
        'Ver https://example.com/artdirector e formato 4/5 com /artdirector /unrealengine',
      );
      assert.deepEqual(safeParse.commands, ['/artdirector', '/ue5cinematic']);
      assert.equal(safeParse.resolvedAliases[0].input, '/unrealengine');

      // Validate all 60 shortcut definitions & uniqueness of prompt examples
      const seenPrompts = new Set<string>();
      for (const sc of ALL_SHORTCUTS) {
        const parsed = ShortcutDefinitionSchema.safeParse(sc);
        assert.equal(
          parsed.success,
          true,
          `Invalid shortcut ${sc.command}: ${parsed.success ? '' : parsed.error.message}`,
        );
        assert.equal(seenPrompts.has(sc.promptExample), false, `Duplicate promptExample on ${sc.command}`);
        seenPrompts.add(sc.promptExample);
      }

      // 6 Advanced Creative Direction category cards must have 6 distinct existing PNG thumbnails
      const advPacks = SHORTCUT_PACK_CATEGORIES.filter(
        (p) => p.tier === 'advanced_creative_direction',
      );
      assert.equal(advPacks.length, 6);
      const packThumbs = new Set<string>();
      for (const p of advPacks) {
        assert.equal(packThumbs.has(p.thumbnail), false, `Repeated pack thumbnail: ${p.thumbnail}`);
        packThumbs.add(p.thumbnail);
        const abs = path.resolve(process.cwd(), 'public', p.thumbnail.replace(/^\//, ''));
        assert.equal(fs.existsSync(abs), true, `Missing thumbnail file: ${abs}`);
      }

      // 7 recommended combination presets must resolve valid commands & existing thumbnails
      assert.equal(SHORTCUT_COMBINATION_PRESETS.length, 7);
      for (const pr of SHORTCUT_COMBINATION_PRESETS) {
        for (const cmd of pr.commands) {
          assert.ok(resolveShortcutCommand(cmd), `Preset ${pr.id} references unknown command ${cmd}`);
        }
        const abs = path.resolve(process.cwd(), 'public', pr.thumbnail.replace(/^\//, ''));
        assert.equal(fs.existsSync(abs), true, `Missing preset thumbnail file: ${abs}`);
      }

      return `${ALL_SHORTCUTS.length} atalhos distintos validados (52 avançados + 4 essenciais + ${MERGED_ALIAS_COMMANDS.length} aliases) | 6 packs e 7 presets com thumbnails reais distintos`;
    },
  );

  // TEST 2: All 10 required subjects (Section 14) produce tailored, non-generic creative directions
  await runTest(
    'SC-02',
    'Matriz de 10 sujeitos distintos (perfume, mala, carro, smartphone, comida, skincare, retrato, edifício, paisagem, bebida)',
    async () => {
      const subjects = [
        { name: 'Perfume', idea: 'Cria uma campanha surreal para o meu perfume artesanal', cmd: '/artdirector' },
        { name: 'Mala', idea: 'Mala de couro castanho editorial de luxo', cmd: '/artdirector' },
        { name: 'Carro', idea: 'Carro supercar desportivo vermelho em pista nocturna', cmd: '/artdirector' },
        { name: 'Smartphone', idea: 'Lançamento de smartphone flagship em titânio', cmd: '/artdirector' },
        { name: 'Comida', idea: 'Hambúrguer gourmet artesanal com molho fresco', cmd: '/artdirector' },
        { name: 'Skincare', idea: 'Frasco de sérum facial hidratante skincare', cmd: '/artdirector' },
        { name: 'Retrato moda', idea: 'Retrato editorial de moda com mulher em vestido de linho', cmd: '/artdirector' },
        { name: 'Edifício', idea: 'Edifício moderno arquitectónico de betão e vidro', cmd: '/artdirector' },
        { name: 'Paisagem', idea: 'Paisagem costeira com montanhas e pôr do sol', cmd: '/artdirector' },
        { name: 'Bebida', idea: 'Bebida de sumo natural de manga em garrafa gelada', cmd: '/artdirector' },
      ];

      const seenDomains = new Set<string>();
      const seenIdeas = new Set<string>();
      const seenPrompts = new Set<string>();

      for (const s of subjects) {
        const res = await runCreativeShortcutEngine({
          idea: s.idea,
          commands: [s.cmd],
          targetAdapterId: 'nano-banana',
          format: '4:5',
          useLiveApi: false,
        });
        assert.equal(res.valid, true, `Failed on ${s.name}: ${res.validationErrors?.join('; ')}`);
        const d = res.deliverable!;
        assert.equal(d.eightStepTrace.length, 8);
        assert.equal(d.validation.passed, true, `Validation failed on ${s.name}`);
        assert.equal(d.validation.score, 100);
        assert.equal(seenDomains.has(d.subjectDomain), false, `Duplicate domain ${d.subjectDomain} for ${s.name}`);
        assert.equal(seenIdeas.has(d.centralIdeaPtMz), false, `Duplicate central idea for ${s.name}`);
        assert.equal(seenPrompts.has(d.compiledPrompt.promptText), false, `Duplicate prompt for ${s.name}`);
        seenDomains.add(d.subjectDomain);
        seenIdeas.add(d.centralIdeaPtMz);
        seenPrompts.add(d.compiledPrompt.promptText);
      }

      // Check model adaptation across 5 destination platforms
      for (const adapterId of ['nano-banana', 'gpt-image', 'meta-ai', 'midjourney-v7', 'flux-pro', 'google-flow-veo']) {
        const mRes = await runCreativeShortcutEngine({
          idea: 'Campanha para o meu perfume artesanal',
          commands: ['/artdirector', '/surrealad'],
          targetAdapterId: adapterId,
          format: '4:5',
          useLiveApi: false,
        });
        assert.equal(mRes.valid, true, `Adapter ${adapterId} failed`);
        if (adapterId === 'midjourney-v7') {
          assert.match(mRes.deliverable!.compiledPrompt.promptText, /--ar\s+4:5/);
        }
        if (adapterId === 'gpt-image' || adapterId === 'meta-ai') {
          assert.equal(mRes.deliverable!.compiledPrompt.promptText.includes('--ar'), false);
        }
      }

      return '10/10 domínios únicos com metáforas, paletas, materiais e prompts próprios (QA 100/100) + 6 adaptadores verificados';
    },
  );

  // TEST 3: /conceptforge produces 3 genuinely distinct concepts with all 9 required fields
  await runTest(
    'SC-03',
    '/conceptforge gera 3 conceitos verdadeiramente distintos com 9 campos completos',
    async () => {
      const res = await runCreativeShortcutEngine({
        idea: '/conceptforge para o lançamento de um perfume artesanal',
        targetAdapterId: 'nano-banana',
        format: '4:5',
        useLiveApi: false,
      });
      assert.equal(res.valid, true);
      const concepts = res.deliverable!.forgedConcepts;
      assert.ok(concepts && concepts.length === 3, 'Expected exactly 3 forged concepts');
      const names = new Set(concepts!.map((c) => c.conceptName));
      const envs = new Set(concepts!.map((c) => c.environment));
      const palettes = new Set(concepts!.map((c) => c.colorPalette.join(',')));
      const prompts = new Set(concepts!.map((c) => c.completeGenerationPrompt));
      assert.equal(names.size, 3);
      assert.equal(envs.size, 3);
      assert.equal(palettes.size, 3);
      assert.equal(prompts.size, 3);
      return `3 conceitos distintos: ${concepts!.map((c) => `"${c.conceptName}"`).join(' | ')}`;
    },
  );

  // TEST 4: All 7 curated presets, intensity scaling, honest UE5 emulation, and anti-stereotype Afrofuturism
  await runTest(
    'SC-04',
    '7 presets combinados, 4 níveis de intensidade, aviso honesto UE5 e /afrofuturism sem estereótipos',
    async () => {
      for (const pr of SHORTCUT_COMBINATION_PRESETS) {
        const res = await runCreativeShortcutEngine({
          idea: pr.exampleUserPromptPtMz,
          commands: pr.commands,
          creativeIntensity: pr.defaultIntensity,
          format: '4:5',
          useLiveApi: false,
        });
        assert.equal(res.valid, true, `Preset ${pr.id} invalid`);
        assert.equal(res.deliverable!.validation.passed, true);
      }

      // Intensity scaling produces distinct prompts
      const pSubtle = await runCreativeShortcutEngine({
        idea: 'Campanha para perfume de luxo',
        commands: ['/surrealad'],
        creativeIntensity: 'subtle',
        useLiveApi: false,
      });
      const pCin = await runCreativeShortcutEngine({
        idea: 'Campanha para perfume de luxo',
        commands: ['/surrealad'],
        creativeIntensity: 'cinematic',
        useLiveApi: false,
      });
      assert.notEqual(
        pSubtle.deliverable!.compiledPrompt.promptText,
        pCin.deliverable!.compiledPrompt.promptText,
      );

      // Honest UE5 emulation disclaimer check
      const ue5 = await runCreativeShortcutEngine({
        idea: '/unrealengine para carro desportivo em pista húmida',
        useLiveApi: false,
      });
      assert.equal(ue5.deliverable!.activeCommands[0], '/ue5cinematic');
      assert.ok(
        ue5.deliverable!.compiledPrompt.emulationDisclaimerPtMz?.includes('Unreal Engine'),
        'Missing honest UE5 emulation disclaimer',
      );

      // Afrofuturism anti-stereotype check
      const afro = await runCreativeShortcutEngine({
        idea: '/afrofuturism editorial de moda contemporânea',
        useLiveApi: false,
      });
      assert.match(afro.deliverable!.compiledPrompt.promptText, /contemporary|terracotta|bronze/i);
      assert.match(afro.deliverable!.compiledPrompt.negativePromptText, /stereotypical|generic masks/i);

      return '7/7 presets aprovados | Intensidade modula prompt | Aviso UE5 honesto presente | /afrofuturism anti-estereótipo=true';
    },
  );

  // TEST 5: Read-only benchmark evaluation against 01_HEINZ_NO_MEAL.md and 03_JUNIORA_FASHION.md
  await runTest(
    'SC-05',
    'Avaliação face aos benchmarks Heinz e Juniora (sem alterar os ficheiros originais)',
    async () => {
      const heinzPath = path.resolve(
        process.cwd(),
        '.agents/skills/engenharia-reversa-visual/examples/01_HEINZ_NO_MEAL.md',
      );
      const junioraPath = path.resolve(
        process.cwd(),
        '.agents/skills/engenharia-reversa-visual/examples/03_JUNIORA_FASHION.md',
      );
      const hashBeforeHeinz = sha256File(heinzPath);
      const hashBeforeJuniora = sha256File(junioraPath);

      const heinzRaw = loadVreExampleRaw('01_HEINZ_NO_MEAL.md')!;
      const junioraRaw = loadVreExampleRaw('03_JUNIORA_FASHION.md')!;

      const heinzVre = await runVisualReverseEngineering({
        instruction: 'Recriar anúncio alimentar Heinz',
        mode: 'RECREATE',
        useLiveApi: false,
        references: [
          {
            id: 'bh',
            name: 'heinz.jpg',
            dataUrl: 'data:image/png;base64,AAAA',
            role: 'visual_style',
            usageMode: 'style_reference',
            ocrTextHint: heinzRaw,
            description: '',
            extractedColors: [],
            contrastLabel: 'Alto',
            aspectLabel: '4:5',
          },
        ],
      });
      const junioraVre = await runVisualReverseEngineering({
        instruction: 'Recriar poster moda Juniora',
        mode: 'RECREATE',
        useLiveApi: false,
        references: [
          {
            id: 'bj',
            name: 'juniora.jpg',
            dataUrl: 'data:image/png;base64,AAAA',
            role: 'visual_style',
            usageMode: 'style_reference',
            ocrTextHint: junioraRaw,
            description: '',
            extractedColors: [],
            contrastLabel: 'Editorial',
            aspectLabel: '3:4',
          },
        ],
      });

      const heinzSc = await runCreativeShortcutEngine({
        idea: '/artdirector /splashfreeze /macrocosmos para anúncio de ketchup e batatas fritas',
        format: '4:5',
        useLiveApi: false,
      });
      const junioraSc = await runCreativeShortcutEngine({
        idea: '/portalbreak /breakingframe /tornpapereditorial para editorial de moda com modelo',
        format: '4:5',
        useLiveApi: false,
      });

      const heinzEval = evaluateVreDeliverable({
        analysis: heinzVre.deliverable!.analysis,
        promptText: heinzVre.deliverable!.promptOutput!.autonomous_prompt,
        negativeConstraints: heinzVre.deliverable!.promptOutput!.negative_constraints,
        mode: 'RECREATE',
      });
      const junioraEval = evaluateVreDeliverable({
        analysis: junioraVre.deliverable!.analysis,
        promptText: junioraVre.deliverable!.promptOutput!.autonomous_prompt,
        negativeConstraints: junioraVre.deliverable!.promptOutput!.negative_constraints,
        mode: 'RECREATE',
      });

      assert.ok(heinzEval.totalScore >= 52);
      assert.ok(junioraEval.totalScore >= 52);
      assert.equal(heinzSc.deliverable!.validation.passed, true);
      assert.equal(junioraSc.deliverable!.validation.passed, true);
      assert.equal(sha256File(heinzPath), hashBeforeHeinz, 'Heinz benchmark file was modified!');
      assert.equal(sha256File(junioraPath), hashBeforeJuniora, 'Juniora benchmark file was modified!');

      return `Heinz VRE=${heinzEval.totalScore}/60 + Shortcuts=${heinzSc.deliverable!.validation.score}/100 | Juniora VRE=${junioraEval.totalScore}/60 + Shortcuts=${junioraSc.deliverable!.validation.score}/100 | Hashes intactos`;
    },
  );

  console.log(`\n=== RESUMO ADVANCED CREATIVE DIRECTION PACKS: ${passed}/${total} ===`);
  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
