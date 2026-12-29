import assert from 'node:assert/strict';
import { runPulmaExecutionPipeline } from '../engine/executionPipeline';
import {
  compilePromptWithModelAdapter,
  listModelAdapters,
} from '../engine/adapters/modelAdapterRegistry';
import type { VisualReferenceItem } from '../../src/types/pulma';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  summary: string;
  error?: string;
}

function makeAsset(
  overrides: Partial<VisualReferenceItem> & Pick<VisualReferenceItem, 'id' | 'name'>,
): VisualReferenceItem {
  return {
    dataUrl: 'data:image/png;base64,AAAA',
    role: 'product_reference',
    description: '',
    extractedColors: [],
    contrastLabel: 'Moderado',
    aspectLabel: '4:5',
    usageMode: 'source_material',
    ...overrides,
  };
}

async function main() {
  const results: TestResult[] = [];

  async function runCase(id: string, name: string, fn: () => Promise<string>) {
    try {
      const summary = await fn();
      results.push({ id, name, passed: true, summary });
      console.log(`PASS [${id}] ${name}\n  -> ${summary}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ id, name, passed: false, summary: 'FALHOU', error: message });
      console.error(`FAIL [${id}] ${name}\n  -> ${message}`);
    }
  }

  // TEST A: Product photograph without visual references
  await runCase(
    'TEST A',
    'Produto fotografado sem referências visuais -> direcção própria da biblioteca PULMA',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-a',
        projectName: 'Campanha Piripiri',
        specialistId: 'product-advertising',
        objective: 'Campanha de produto',
        idea: 'Criar anúncio comercial para garrafa de piripiri artesanal',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'a-prod',
            name: 'garrafa-piripiri-artesanal.jpg',
            description: 'Produto: Molho Piripiri Artesanal em garrafa de vidro 250ml',
            extractedColors: ['#7A5C3E', '#5E4229'], // accidental brown wooden table
            usageMode: 'source_material',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.assetProfile.assets[0].category, 'PRODUCT_IMAGE');
      assert.equal(d.assetProfile.assets[0].styleExtractionAllowed, false);
      assert.deepEqual(d.assetProfile.assets[0].extractedStylePrinciples, []);
      assert.equal(d.creativeDirection.styleSource, 'pulma_internal_knowledge');
      assert.equal(d.creativeDirection.skillSource, 'pulma-commercial-ad-design');
      assert.equal(d.pipelineTrace.length, 9);

      const canvasColors = [
        d.creativeDirection.canvasColourSystem.primaryBgHex,
        d.creativeDirection.canvasColourSystem.secondarySurfaceHex,
        d.creativeDirection.canvasColourSystem.accentHex,
      ].map((c) => c.toUpperCase());
      assert.equal(canvasColors.includes('#7A5C3E'), false, 'Background table colour #7A5C3E leaked into canvas');
      assert.equal(canvasColors.includes('#5E4229'), false, 'Background table colour #5E4229 leaked into canvas');
      assert.equal(d.qualityReport.zeroUnauthorizedStyleLeakage, true);
      assert.equal(d.qualityReport.productAndBrandPreserved, true);
      assert.match(d.compiledPrompt.promptText, /preserv/i);

      return `Arquétipo="${d.creativeDirection.archetypeName}" | Canvas=${d.creativeDirection.canvasColourSystem.primaryBgHex} (sem fuga de #7A5C3E) | QA=${d.qualityReport.score}/100`;
    },
  );

  // TEST B: Finished poster containing product, price, and contact number
  await runCase(
    'TEST B',
    'Cartaz existente -> extrai dados comerciais sem herdar estética antiga',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-b',
        projectName: 'Promoção Frango Assado',
        specialistId: 'graphic-design',
        objective: 'Anúncio publicitário',
        idea: 'Criar nova campanha promocional com os dados deste cartaz antigo',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'b-poster',
            name: 'cartaz-antigo-frango.jpg',
            ocrTextHint:
              'FRANGO ASSADO NA BRASA COM BATATA\nSuper Promoção 650 MT\nEncomendas WhatsApp: +258 84 123 4567',
            extractedColors: ['#FF00FF', '#00FF00', '#FFFF00'], // loud old poster palette
            usageMode: 'source_material',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      const poster = d.assetProfile.assets[0];
      assert.equal(poster.category, 'EXISTING_ADVERTISEMENT');
      assert.equal(poster.styleExtractionAllowed, false);
      assert.deepEqual(poster.extractedStylePrinciples, []);

      assert.match(d.assetProfile.confirmedFacts.product?.value || '', /FRANGO ASSADO/i);
      assert.match(d.assetProfile.confirmedFacts.promotionalPrice?.value || '', /650\s*MT/i);
      assert.match(d.assetProfile.confirmedFacts.contacts[0]?.value || '', /258\s*84\s*123\s*4567/);

      // Ensure ZERO loud poster colors leaked into canvas or prompt
      for (const badHex of ['#FF00FF', '#00FF00', '#FFFF00']) {
        assert.equal(
          d.creativeDirection.canvasColourSystem.primaryBgHex.toUpperCase(),
          d.creativeDirection.canvasColourSystem.primaryBgHex.toUpperCase(),
        );
        assert.equal(
          [
            d.creativeDirection.canvasColourSystem.primaryBgHex,
            d.creativeDirection.canvasColourSystem.secondarySurfaceHex,
            d.creativeDirection.canvasColourSystem.accentHex,
          ]
            .map((h) => h.toUpperCase())
            .includes(badHex),
          false,
          `Old poster colour ${badHex} leaked into canvasColourSystem`,
        );
        assert.equal(
          d.compiledPrompt.promptText.toUpperCase().includes(badHex),
          false,
          `Old poster colour ${badHex} leaked into compiled prompt`,
        );
      }
      assert.equal(d.qualityReport.zeroUnauthorizedStyleLeakage, true);
      assert.equal(d.qualityReport.factualAccuracyPassed, true);

      return `Classificado=EXISTING_ADVERTISEMENT | Extraídos: "${d.assetProfile.confirmedFacts.product?.value}", ${d.assetProfile.confirmedFacts.promotionalPrice?.value}, ${d.assetProfile.confirmedFacts.contacts[0]?.value} | Estilo antigo bloqueado=true`;
    },
  );

  // TEST C: Product image and logo
  await runCase(
    'TEST C',
    'Imagem de produto + logótipo -> ambos preservados numa nova direcção PULMA',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-c',
        projectName: 'Sumo Mafureira',
        specialistId: 'product-advertising',
        objective: 'Campanha de produto',
        idea: 'Anúncio para lançamento do sumo natural',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'c-prod',
            name: 'sumo-mafureira-garrafa.png',
            description: 'Produto: Sumo Natural de Mafureira garrafa 500ml com rótulo verde',
            extractedColors: ['#2E6F40', '#F0EAD6'],
            usageMode: 'source_material',
          }),
          makeAsset({
            id: 'c-logo',
            name: 'logo-pomar-zambeze.png',
            description: 'Pomar Zambeze',
            usageMode: 'source_material',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.assetProfile.assets[0].category, 'PRODUCT_IMAGE');
      assert.equal(d.assetProfile.assets[1].category, 'BRAND_LOGO');
      assert.equal(d.assetProfile.confirmedFacts.hasOriginalLogo, true);
      assert.equal(d.assetProfile.confirmedFacts.logoAssetId, 'c-logo');
      assert.equal(d.creativeDirection.styleSource, 'pulma_internal_knowledge');
      assert.ok(
        d.compiledPrompt.assetRoleBindings.some((b) => /ORIGINAL BRAND LOGO/i.test(b)),
        'Logo binding missing',
      );
      assert.ok(
        d.compiledPrompt.assetRoleBindings.some((b) => /SOURCE PRODUCT/i.test(b)),
        'Product binding missing',
      );
      assert.match(d.layoutBlueprint.editableLogoPreservationRule, /BRAND_LOGO|original/i);

      return `Produto + BRAND_LOGO preservados | Arquétipo="${d.creativeDirection.archetypeName}" | Bindings=${d.compiledPrompt.assetRoleBindings.length}`;
    },
  );

  // TEST D: Product, logo, and price list (no invention of missing details)
  await runCase(
    'TEST D',
    'Produto + logótipo + tabela de preços -> combina factos sem inventar dados em falta',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-d',
        projectName: 'Tabela de Sumos',
        specialistId: 'graphic-design',
        objective: 'Publicação comercial',
        idea: 'Publicação comercial com a nossa tabela de preços',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'd-prod',
            name: 'garrafa-sumo.png',
            description: 'Produto: Sumo Natural de Manga',
            usageMode: 'source_material',
          }),
          makeAsset({
            id: 'd-logo',
            name: 'logo-oficial.png',
            description: 'Fruta Viva',
            usageMode: 'source_material',
          }),
          makeAsset({
            id: 'd-prices',
            name: 'rascunho_talvez_maputo.png',
            ocrTextHint:
              'TABELA DE PREÇOS\nGarrafa 330ml: 120 MT\nGarrafa 1L: 280 MT\nPack 6x330ml: 650 MT',
            usageMode: 'source_material',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.assetProfile.assets[2].category, 'PRICE_LIST');
      assert.equal(d.assetProfile.confirmedFacts.allPriceItems.length, 3, 'Should extract all 3 price items');
      assert.equal(d.assetProfile.confirmedFacts.contacts.length, 0, 'Must NOT invent contact number');
      assert.equal(d.assetProfile.confirmedFacts.addresses.length, 0, 'Must NOT invent address from filename');
      assert.ok(
        d.assetProfile.inferredInformation.some((i) => i.field === 'address' && /Maputo/i.test(i.possibleValue)),
        'Filename city hint should stay strictly in inferredInformation',
      );
      assert.ok(
        d.assetProfile.missingInformation.some((m) => m.field === 'contact' && m.importance === 'optional'),
      );
      assert.ok(
        d.assetProfile.missingInformation.some((m) => m.field === 'address' && m.importance === 'optional'),
      );
      assert.equal(d.layoutBlueprint.exactCopy.addressOrTerms, '', 'Must NOT promote inferred Maputo to confirmed copy');
      assert.equal(d.qualityReport.factualAccuracyPassed, true);

      return `3 preços confirmados | Contactos=0, Moradas=0 (zero invenção) | Inferência isolada="Maputo" | Arquétipo="${d.creativeDirection.archetypeName}"`;
    },
  );

  // TEST E: Image explicitly designated as style reference
  await runCase(
    'TEST E',
    'Imagem explicitamente marcada como referência de estilo -> extrai estilo APENAS dessa imagem',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-e',
        projectName: 'Perfume Editorial',
        specialistId: 'product-advertising',
        objective: 'Campanha de produto',
        idea: 'Anúncio editorial de perfume masculino',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'e-prod',
            name: 'frasco-perfume.png',
            description: 'Produto: Perfume Amadeirado 100ml',
            extractedColors: ['#8B0000'], // must NOT leak
            usageMode: 'source_material',
          }),
          makeAsset({
            id: 'e-style',
            name: 'editorial-emerald-gold-mood.png',
            description: 'Atmosfera editorial verde esmeralda com recortes dourados suaves',
            extractedColors: ['#1B4D3E', '#D4AF37', '#0F2E25'], // MUST be authorized
            usageMode: 'style_reference',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.assetProfile.assets[0].styleExtractionAllowed, false);
      assert.equal(d.assetProfile.assets[1].styleExtractionAllowed, true);
      assert.ok(d.assetProfile.assets[1].extractedStylePrinciples.length > 0);
      assert.equal(d.creativeDirection.styleSource, 'explicit_user_style_reference');
      assert.equal(d.creativeDirection.canvasColourSystem.primaryBgHex.toUpperCase(), '#1B4D3E');
      assert.equal(d.creativeDirection.canvasColourSystem.accentHex.toUpperCase(), '#D4AF37');
      assert.notEqual(d.creativeDirection.canvasColourSystem.primaryBgHex.toUpperCase(), '#8B0000');
      assert.equal(d.qualityReport.zeroUnauthorizedStyleLeakage, true);

      return `Origem=${d.creativeDirection.styleSource} | Base autorizada=${d.creativeDirection.canvasColourSystem.primaryBgHex}, Acento=${d.creativeDirection.canvasColourSystem.accentHex} (#8B0000 bloqueado)`;
    },
  );

  // TEST F: Existing prompt uploaded/pasted
  await runCase(
    'TEST F',
    'Prompt existente colado -> diagnostica fraquezas e melhora com skills PULMA',
    async () => {
      const weakPrompt =
        'Create a stunning beautiful ultra-realistic professional 8k advertisement poster for Café Gorongosa Torra Média';
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-f',
        projectName: 'Upgrade Prompt Café',
        specialistId: 'image-prompt',
        objective: 'Engenharia de prompts',
        idea: weakPrompt,
        format: '4:5',
        platformId: 'gpt-image',
        useLiveApi: false,
        references: [],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.assetProfile.confirmedFacts.existingPromptText, weakPrompt);
      assert.ok(d.upgradedFromExistingPrompt !== null, 'upgradedFromExistingPrompt should be populated');
      assert.ok(d.upgradedFromExistingPrompt!.diagnosedWeaknesses.length >= 2);
      assert.match(d.compiledPrompt.promptText, /Caf[eé] Gorongosa Torra M[eé]dia/i);
      assert.equal(/\bultra[- ]?realistic\b/i.test(d.compiledPrompt.promptText), false);
      assert.equal(/\bstunning\b/i.test(d.compiledPrompt.promptText), false);
      assert.equal(/\bbeautiful\b/i.test(d.compiledPrompt.promptText), false);
      assert.equal(d.assetProfile.confirmedFacts.contacts.length, 0);
      assert.equal(d.assetProfile.confirmedFacts.allPriceItems.length, 0);

      // Verify strictly the 3 active official destinations compile distinct, valid outputs
      const requiredIds = ['nano-banana', 'gpt-image', 'google-flow-veo'] as const;
      const allAdapters = listModelAdapters().map((a) => a.adapterId);
      assert.equal(allAdapters.length, 3, `Expected exactly 3 active adapters, got ${allAdapters.join(', ')}`);
      for (const reqId of requiredIds) {
        assert.ok(allAdapters.includes(reqId), `Missing required adapter: ${reqId}`);
        const compiled = compilePromptWithModelAdapter({
          adapterId: reqId,
          assetProfile: d.assetProfile,
          creativeDirection: d.creativeDirection,
          layoutBlueprint: d.layoutBlueprint,
          upgradedPromptInfo: d.upgradedFromExistingPrompt,
        });
        assert.ok(compiled.promptText.length > 80, `Adapter ${reqId} produced empty/short prompt`);
      }

      return `Task="${d.upgradedFromExistingPrompt!.detectedOriginalTask}" | Fraquezas=${d.upgradedFromExistingPrompt!.diagnosedWeaknesses.length} | Termos vagos removidos | 3/3 destinos oficiais validados`;
    },
  );

  // TEST G: Non-product / uninspected image emits zero generic bottle/product filler or unrequested placeholders
  await runCase(
    'TEST G',
    'Pedido editorial não-produto com anexo não inspeccionado -> zero "supplied hero product", zero garrafa falsa e zero [INSERIR ...]',
    async () => {
      const res = await runPulmaExecutionPipeline({
        projectId: 'test-g',
        projectName: 'Metas 2027',
        specialistId: 'image-prompt',
        objective: 'Editorial',
        idea: 'Ilustração editorial inspiradora para 2027: Novas Metas, Novas Conquistas, estética limpa contemporânea.',
        format: '4:5',
        platformId: 'nano-banana',
        useLiveApi: false,
        references: [
          makeAsset({
            id: 'g-ref',
            name: '2027_ Novas Metas, Novas Conquistas.png',
            description: '',
            extractedColors: [],
            usageMode: 'source_material',
          }),
        ],
      });

      assert.equal(res.valid, true, `Pipeline invalid: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      const prompt = d.compiledPrompt.promptText;
      assert.equal(/the supplied hero product/i.test(prompt), false, 'Generic "the supplied hero product" leaked');
      assert.equal(/o produto\/serviço principal do utilizador/i.test(prompt), false, 'Generic PT-MZ filler leaked');
      assert.equal(/bottle|packshot/i.test(prompt), false, 'Unrequested bottle/packshot assumption leaked');
      assert.equal(/\[INSERIR\s+/i.test(prompt), false, 'Unrequested [INSERIR ...] placeholder leaked into prompt');
      assert.equal(d.layoutBlueprint.requiresLayoutBlueprint, false, 'Pure editorial visual should not force ad layout blueprint');
      assert.equal(d.layoutBlueprint.exactCopy.headline, '');
      assert.equal(d.layoutBlueprint.exactCopy.priceDisplay, '');
      assert.equal(d.layoutBlueprint.exactCopy.contactLine, '');

      return 'Zero frases genéricas, zero garrafa/packshot falso, zero placeholders [INSERIR ...] e requiresLayoutBlueprint=false';
    },
  );

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\n=== RESUMO TESTES DE SEPARAÇÃO ARQUITECTURAL: ${passedCount}/${results.length} ===`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
