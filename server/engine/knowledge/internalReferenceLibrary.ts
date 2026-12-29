/**
 * PULMA Internal Creative Reference Library
 * Grounded in the installed `pulma-commercial-ad-design` skill
 * (`.agents/skills/pulma-commercial-ad-design/references/visual-pattern-library.md`).
 *
 * CRITICAL ARCHITECTURAL SEPARATION:
 * These internal archetypes govern art direction, composition, typography, lighting,
 * and commercial hierarchy. They NEVER replace the user's real product photo or logo.
 */

export interface InternalAdArchetype {
  id: string;
  internalRefCode: string;
  namePtMz: string;
  summaryPtMz: string;
  bestForKeywords: RegExp;
  compositionGrid: string;
  focalHierarchy: string;
  studioCanvasPalette: {
    primaryBgHex: string;
    secondarySurfaceHex: string;
    accentHex: string;
    textContrastRule: string;
    rationalePtMz: string;
  };
  typographySystem: {
    displayStyle: string;
    supportingStyle: string;
    hierarchyRule: string;
  };
  lightingRig: string;
  cameraAndLens: string;
  negativeSpaceReservation: string;
  zoneLayout: {
    topHeaderZone: string;
    headlineZone: string;
    heroProductZone: string;
    priceAndOfferZone: string;
    ctaAndContactZone: string;
    footerAndTermsZone: string;
  };
}

export const PULMA_INTERNAL_AD_ARCHETYPES: InternalAdArchetype[] = [
  {
    id: 'price-led-food-promo',
    internalRefCode: 'pulma-ad-ref-01',
    namePtMz: 'Promoção Gastronómica Guiada por Preço',
    summaryPtMz:
      'Oferta principal imediata no topo, prato-herói em destaque na metade inferior e bloco de preço de alto contraste à direita.',
    bestForKeywords:
      /\b(restaurante|frango|comida|refei[çc][aã]o|prato|pizza|hamb[uú]rguer|grelhad[ao]|batata|takeaway|churrasco|menu|almo[çc]o|jantar|lanche|padaria|bolo|sobremesa)\b/i,
    compositionGrid:
      'Vertical 4:5 or 9:16 finished promotional poster layout: deep matte dark-slate upper header band (top 34%) carrying a bold integrated Portuguese headline, high-angle hero meal anchoring the lower-central focal stage (bottom 54%) with subtle depth separation, crisp accent price badge pocket at mid-right when a price is confirmed, and a grounded bottom strip (bottom 10%) for confirmed CTA or contact.',
    focalHierarchy:
      '1. Primary appetizing hero dish photographed from 35-degree tabletop angle -> 2. Oversized promotional headline -> 3. High-contrast price callout -> 4. Ordering CTA and contact footer.',
    studioCanvasPalette: {
      primaryBgHex: '#14110F',
      secondarySurfaceHex: '#231C18',
      accentHex: '#E85D1A',
      textContrastRule: 'Warm cream typography (#F7F3EE) over deep espresso-charcoal slate (#14110F); minimum 7:1 contrast ratio.',
      rationalePtMz: 'Paleta de estúdio gastronómico PULMA: fundo escuro quente que valoriza texturas grelhadas, molhos e cores reais do prato.',
    },
    typographySystem: {
      displayStyle: 'Bold condensed geometric uppercase grotesque with tight leading for immediate mobile feed impact.',
      supportingStyle: 'Clean medium neo-grotesque sans-serif for dish details, price unit (MT), and contact footer.',
      hierarchyRule: 'Headline 3.5x body size, price callout 2.8x body size with bold tabular numerals, footer/terms at compact legible floor.',
    },
    lightingRig:
      'Key warm-daylight softbox (4200K) positioned 45 degrees back-left to reveal glossy sauces, crispy edges, and gentle steam; negative fill card camera-right; subtle warm rim separating dish silhouette from dark matte slate background.',
    cameraAndLens:
      '50mm macro-capable prime lens, f/4 aperture for crisp dish hero with soft background falloff, 35-degree elevated culinary angle, authentic matte ceramic surface textures.',
    negativeSpaceReservation:
      'Keep generous clean visual contrast behind the integrated upper headline and mid-right offer zone with balanced outer breathing margins so every Portuguese word reads effortlessly on mobile screens.',
    zoneLayout: {
      topHeaderZone: 'Canto superior esquerdo: logótipo original com área de respiro (12% da margem).',
      headlineZone: 'Faixa superior central/esquerda (top 14%–34%): título curto de oferta em 2 linhas.',
      heroProductZone: 'Área principal inferior-central (36%–84%): fotografia real do prato preservada integralmente com sombra de contacto natural.',
      priceAndOfferZone: 'Destaque médio-direito (28%–48%): selo de preço em MT com numerais tabulares fortes.',
      ctaAndContactZone: 'Faixa inferior acima do rodapé (84%–93%): CTA prático (ex.: Pedir pelo WhatsApp) + contacto confirmado.',
      footerAndTermsZone: 'Rodapé (93%–98%): morada ou condições curtas (ou omitido se não fornecidos).',
    },
  },
  {
    id: 'product-in-action-lifestyle',
    internalRefCode: 'pulma-ad-ref-02',
    namePtMz: 'Produto em Acção Dinâmica',
    summaryPtMz:
      'Composição diagonal enérgica que liga o produto ao contexto de consumo real com tipografia empilhada de forte presença.',
    bestForKeywords:
      /\b(molho|piripiri|pimenta|snack|pipoca|condimento|tempero|azeite|mel|manteiga|creme culin[aá]rio|fast food)\b/i,
    compositionGrid:
      'Dynamic diagonal tension from upper-right pouring/hero product angle toward lower-left serving moment; clear stacked headline pocket upper-left; crisp foreground context props kept slightly soft.',
    focalHierarchy:
      '1. Hero product and pouring/serving action line -> 2. Stacked uppercase benefit headline -> 3. Foreground consumption cue -> 4. Brand logo & CTA.',
    studioCanvasPalette: {
      primaryBgHex: '#171311',
      secondarySurfaceHex: '#281F1A',
      accentHex: '#F28C28',
      textContrastRule: 'Crisp off-white (#FAF6F0) headlines against deep roasted umber backdrop (#171311).',
      rationalePtMz: 'Paleta quente de contraste alto escolhida pela PULMA para dar energia comercial sem competir com as cores da embalagem original.',
    },
    typographySystem: {
      displayStyle: 'High-energy stacked uppercase sans-serif with slight optical compression.',
      supportingStyle: 'Clean medium sans-serif for concise flavour/use note and CTA button.',
      hierarchyRule: 'Dominant 2–3 word headline anchor; supporting microcopy kept under 12 words.',
    },
    lightingRig:
      'Directional cross-lighting (4000K key camera-left + narrow back-rim gel amber) illuminating droplets, glass contours, and product label squarely without specular blowout.',
    cameraAndLens:
      '65mm commercial lens, f/5.6 for crisp label readability and dynamic foreground depth cue, locked high-speed shutter look freezing realistic texture.',
    negativeSpaceReservation:
      'Frame the top-left quadrant (35% width, 40% height) with high-contrast matte background clarity so the stacked Portuguese headline and brand lockup stay razor-sharp without competing with foreground motion.',
    zoneLayout: {
      topHeaderZone: 'Canto superior esquerdo: logótipo original com contraste alto.',
      headlineZone: 'Quadrante superior esquerdo: título empilhado em 2–3 linhas.',
      heroProductZone: 'Diagonal central-direita: produto real preservado em escala dominante com rótulo legível.',
      priceAndOfferZone: 'Abaixo do título ou junto ao produto à esquerda: bloco de preço em MT se fornecido.',
      ctaAndContactZone: 'Base direita/central: botão de encomenda ou CTA WhatsApp.',
      footerAndTermsZone: 'Rodapé limpo com contacto/morada apenas se confirmados.',
    },
  },
  {
    id: 'bold-brand-packshot-campaign',
    internalRefCode: 'pulma-ad-ref-03',
    namePtMz: 'Campanha de Packshot de Alto Impacto',
    summaryPtMz:
      'Embalagem-herói em primeiro plano à direita sobre ambiente de estúdio saturado e controlado, com título condensado empilhado à esquerda.',
    bestForKeywords:
      /\b(sumo|bebida|garrafa|lata|refrigerante|[aá]gua|cerveja|vinho|caf[eé]|ch[aá]|energ[eé]tico|iogurte|leite|embalagem|packshot)\b/i,
    compositionGrid:
      'Asymmetric finished commercial poster grid: left column (45%) anchored by bold stacked condensed Portuguese typography and subtle geometric depth band; right column (55%) dominated by an oversized angled hero bottle/packshot on a reflective dark mineral plinth.',
    focalHierarchy:
      '1. Oversized true-to-life packshot (right foreground) -> 2. Stacked condensed headline (left) -> 3. Price/pack indicator -> 4. Logo and CTA footer.',
    studioCanvasPalette: {
      primaryBgHex: '#10141C',
      secondarySurfaceHex: '#1A2230',
      accentHex: '#FF681C',
      textContrastRule: 'Pure crisp off-white (#F6F6F4) headline and amber accent (#FF9B28) pills over deep obsidian-navy studio background (#10141C).',
      rationalePtMz: 'Fundo de estúdio obsidiana-cobalto selecionado pela PULMA para separar embalagens coloridas e vidro com máxima nitidez comercial.',
    },
    typographySystem: {
      displayStyle: 'Oversized condensed grotesque display capitals stacked tightly on the left axis.',
      supportingStyle: 'Clean geometric regular sans-serif for volume/pack specs, price, and practical WhatsApp CTA.',
      hierarchyRule: 'Clear left-aligned vertical rhythm; never cross typography directly over product label.',
    },
    lightingRig:
      'Twin vertical strip-boxes flanking the bottle/packshot to trace clean architectural reflections on glass or foil; soft overhead diffused fill keeping label typography accurate and evenly exposed; crisp floor bounce separating product base.',
    cameraAndLens:
      '85mm commercial tabletop telephoto lens, f/8 for edge-to-edge packaging geometry without wide-angle distortion, low 10-degree heroic tilt.',
    negativeSpaceReservation:
      'Keep the left 42% vertical band smoothly lit and free of prop clutter so the integrated stacked headline, price badge, and CTA read with poster-grade clarity without ever overlapping the product label.',
    zoneLayout: {
      topHeaderZone: 'Topo esquerdo: logótipo original com área livre de segurança.',
      headlineZone: 'Coluna esquerda (18%–54%): título condensado empilhado.',
      heroProductZone: 'Coluna direita (45%–94%): packshot real preservado em grande escala com condensação natural subtil se aplicável.',
      priceAndOfferZone: 'Coluna esquerda inferior (56%–70%): preço unitário ou pack em MT.',
      ctaAndContactZone: 'Base esquerda (74%–88%): CTA de pedido + contacto confirmado.',
      footerAndTermsZone: 'Faixa inferior discreta: condições ou lista compacta.',
    },
  },
  {
    id: 'editorial-cutout-collage',
    internalRefCode: 'pulma-ad-ref-04',
    namePtMz: 'Editorial Assimétrico em Papel & Camadas',
    summaryPtMz:
      'Estética editorial sobre superfície arquitectónica quente com recorte do sujeito, bloco geométrico de apoio e tipografia limpa.',
    bestForKeywords:
      /\b(moda|vestido|roupa|boutique|beleza|perfume|cosm[eé]tico|joalharia|acess[oó]rio|atelier|capulana|editorial|lan[çc]amento)\b/i,
    compositionGrid:
      'Textured warm-stone editorial canvas with generous outer margins (10%), asymmetric geometric framing block offset behind subject cutout, overlapping depth planes keeping clean upper band for display headline.',
    focalHierarchy:
      '1. Subject/product hero silhouette -> 2. Monumental editorial framing word/zone behind subject -> 3. Restrained campaign headline -> 4. Logo and boutique CTA.',
    studioCanvasPalette: {
      primaryBgHex: '#EAE4DC',
      secondarySurfaceHex: '#D8CFC2',
      accentHex: '#C85A32',
      textContrastRule: 'Deep charcoal ink (#151619) over warm architectural paper-stone (#EAE4DC); subtle terracotta accent (#C85A32).',
      rationalePtMz: 'Superfície editorial pedra/papel quente seleccionada pela PULMA para comunicar sofisticação artesanal e elevada leitura.',
    },
    typographySystem: {
      displayStyle: 'High-contrast modern editorial serif or bold architectural sans-serif used sparingly.',
      supportingStyle: 'Wide-tracked uppercase micro-labels paired with crisp regular body text.',
      hierarchyRule: 'Maximum 3 text weights; spacious breathing room between headline, product, and contact.',
    },
    lightingRig:
      'Large diffused window-style key light (5000K) from camera-left producing soft elongated editorial shadows on warm stone backdrop; subtle bounce fill camera-right to retain garment/packaging texture.',
    cameraAndLens:
      '70mm portrait/editorial lens, f/5.6, crisp eye-level perspective with faithful fabric weave and metallic finish.',
    negativeSpaceReservation:
      'Keep generous clean margins around the upper editorial masthead headline and lower-left CTA corner so the finished poster breathes like a luxury magazine cover.',
    zoneLayout: {
      topHeaderZone: 'Topo central ou esquerdo: logótipo original com margens generosas.',
      headlineZone: 'Faixa superior (12%–26%): título editorial curto.',
      heroProductZone: 'Área central-direita assimétrica (24%–82%): sujeito/peça real preservada com sombra macia.',
      priceAndOfferZone: 'Bloco geométrico lateral esquerdo: preço em MT se fornecido.',
      ctaAndContactZone: 'Base esquerda: CTA discreto e elegante + contacto WhatsApp se confirmado.',
      footerAndTermsZone: 'Margem inferior: morada ou condições editoriais.',
    },
  },
  {
    id: 'oversized-type-foreground-hero',
    internalRefCode: 'pulma-ad-ref-05',
    namePtMz: 'Primeiro Plano Dramático & Tipografia Monumental',
    summaryPtMz:
      'Fundo em blocos cromáticos divididos, perspectiva arrojada do produto em primeiro plano e microcopy disciplinado nas margens.',
    bestForKeywords:
      /\b(t[eé]nis|sapato|cal[çc]ado|sneaker|desporto|mochila|bon[eé]|streetwear|rel[oó]gio|óculos)\b/i,
    compositionGrid:
      'Split horizontal colour-block studio floor and wall backdrop; dynamic foreground hero product angled slightly toward camera; bold monumental rear display typography spanning the upper backdrop behind the hero silhouette.',
    focalHierarchy:
      '1. Exaggerated foreground product texture and silhouette -> 2. Monumental rear headline zone -> 3. Edge microcopy & price -> 4. Logo and CTA.',
    studioCanvasPalette: {
      primaryBgHex: '#16181D',
      secondarySurfaceHex: '#262930',
      accentHex: '#FF681C',
      textContrastRule: 'Crisp white/stone typography (#F4F4F2) and signal-orange accent (#FF681C) against matte split graphite (#16181D / #262930).',
      rationalePtMz: 'Bicolor grafite de estúdio PULMA concebido para destacar silhuetas de calçado e acessórios sem ruído visual.',
    },
    typographySystem: {
      displayStyle: 'Ultra-bold extended uppercase grotesque scaled large across upper rear band.',
      supportingStyle: 'Clean monospaced/geometric micro-labels aligned to safe outer grid edges.',
      hierarchyRule: 'Monumental backdrop word + quiet disciplined edge metadata.',
    },
    lightingRig:
      'Hard crisp side key light carving sole treads, stitching, and material ridges; cool fill keeping matte blacks detailed; subtle floor reflection anchor.',
    cameraAndLens:
      '35mm dynamic commercial wide-prime close to product (moderate perspective, zero distortion of logo marks), f/5.6, low ground-level horizon.',
    negativeSpaceReservation:
      'Keep the upper split wall band cleanly matte behind the monumental display headline so the foreground hero overlaps it with crisp dimensional depth.',
    zoneLayout: {
      topHeaderZone: 'Topo esquerdo: logótipo original nítido.',
      headlineZone: 'Plano de fundo superior (14%–40%): título monumental.',
      heroProductZone: 'Primeiro plano central/inferior (38%–82%): produto real em ângulo dinâmico com contacto no piso.',
      priceAndOfferZone: 'Canto médio-direito ou base esquerda: preço em MT se fornecido.',
      ctaAndContactZone: 'Base direita: botão/CTA claro de encomenda.',
      footerAndTermsZone: 'Rodapé minimalista com contacto confirmado.',
    },
  },
  {
    id: 'minimal-product-feature-callouts',
    internalRefCode: 'pulma-ad-ref-06',
    namePtMz: 'Destaque Minimalista de Produto & Benefícios',
    summaryPtMz:
      'Canvas sereno com amplo espaço negativo, produto isolado com sombra ancorada e etiquetas concisas para características confirmadas.',
    bestForKeywords:
      /\b(electr[oó]nica|telem[oó]vel|auscultador|auricular|computador|gadgets?|skin ?care|s[eé]rum|shampoo|sabonete|tecnologia|acess[oó]rio tech)\b/i,
    compositionGrid:
      'Calm architectural minimalism: 45%+ pure negative space, single centered or gently tilted hero product casting realistic soft grounded shadow, structured top header area and two subtle lateral callout zones for confirmed product traits.',
    focalHierarchy:
      '1. Crisp isolated hero product -> 2. Concise benefit headline -> 3. Up to 3 short verified callout pills -> 4. Logo, price, and CTA.',
    studioCanvasPalette: {
      primaryBgHex: '#15171B',
      secondarySurfaceHex: '#20242B',
      accentHex: '#D96B27',
      textContrastRule: 'High-contrast alabaster (#F5F4F0) typography with refined copper accent (#D96B27) callout pins on matte slate (#15171B).',
      rationalePtMz: 'Fundo mate minimalista seleccionado pela PULMA para produtos técnicos e cosméticos onde clareza e precisão transmitem confiança.',
    },
    typographySystem: {
      displayStyle: 'Clean medium-bold geometric sans-serif with balanced tracking.',
      supportingStyle: 'Crisp regular sans-serif inside slim rounded callout badges.',
      hierarchyRule: 'Strict restraint: maximum 3 verified feature labels around the hero.',
    },
    lightingRig:
      'Broad soft overhead diffusion dome paired with controlled lateral negative fill to sculpt metallic/matte contours and clean soft contact shadow beneath product.',
    cameraAndLens:
      '90mm studio macro lens, f/8 sharpness front-to-back, orthographic-leaning three-quarter product view.',
    negativeSpaceReservation:
      'Maintain calm outer negative-space margins around the integrated top headline and crisp minimal callouts so the product silhouette commands effortless focus.',
    zoneLayout: {
      topHeaderZone: 'Topo central/esquerdo: logótipo original minimalista.',
      headlineZone: 'Faixa superior (12%–26%): headline conciso focado no benefício principal.',
      heroProductZone: 'Centro absoluto (28%–74%): produto real isolado com sombra natural de apoio.',
      priceAndOfferZone: 'Abaixo do produto (76%–84%): preço confirmado em MT ou selo discreto.',
      ctaAndContactZone: 'Base central (86%–94%): CTA directo + contacto confirmado.',
      footerAndTermsZone: 'Rodapé reservado para especificações curtas confirmadas.',
    },
  },
  {
    id: 'retail-service-trust-catalog',
    internalRefCode: 'pulma-ad-ref-07',
    namePtMz: 'Catálogo Comercial & Confiança de Serviço',
    summaryPtMz:
      'Painel estruturado à esquerda para lista de preços/serviços confirmados, área visual limpa à direita e CTA forte de WhatsApp.',
    bestForKeywords:
      /\b(supermercado|mercearia|fornecedor|servi[çc]o|cl[ií]nica|sal[aã]o|oficina|consultoria|limpeza|transporte|entregas?|grossista|tabela|lista de pre[çc]os|cat[aá]logo|whatsapp|encomenda)\b/i,
    compositionGrid:
      'Clean finished commercial two-column trust poster: structured dark information card occupying the left 48% displaying the crisp headline and confirmed price/service items, paired with a bright crisp visual display on the right 52% showing the authentic hero product assortment or service, grounded by a clear bottom CTA bar when contact info is confirmed.',
    focalHierarchy:
      '1. Clear service/offer headline -> 2. Verified structured price/item checklist -> 3. Hero product assortment or service visual -> 4. Prominent WhatsApp CTA and contact footer.',
    studioCanvasPalette: {
      primaryBgHex: '#12151A',
      secondarySurfaceHex: '#1E222A',
      accentHex: '#FF9B28',
      textContrastRule: 'Clean white item names (#F6F6F4) and amber prices (#FF9B28) over solid dark card panel (#1E222A) for effortless mobile reading.',
      rationalePtMz: 'Estrutura modular de alta legibilidade PULMA concebida para tabelas de preços, serviços e encomendas rápidas por WhatsApp.',
    },
    typographySystem: {
      displayStyle: 'Strong dependable bold sans-serif headline with clear sentence case.',
      supportingStyle: 'Tabular-numeral clean list font for exact items and verified MT prices.',
      hierarchyRule: 'Item label left-aligned, price right-aligned; generous line height for mobile thumb scrolling.',
    },
    lightingRig:
      'Even clean commercial daylight studio fill (5200K) on right visual subject with crisp product separation and honest true-to-life packaging colors.',
    cameraAndLens:
      '50mm commercial standard lens, f/6.3, honest straight-on eye-level framing conveying reliability and transparency.',
    negativeSpaceReservation:
      'Keep the left 48% information panel clean, structured, and high-contrast (#12151A / #1E222A) so every confirmed headline, price item, and contact line renders razor-sharp.',
    zoneLayout: {
      topHeaderZone: 'Topo esquerdo: logótipo original + título curto da empresa/serviço.',
      headlineZone: 'Painel esquerdo topo (14%–26%): headline directo da oferta ou catálogo.',
      heroProductZone: 'Coluna direita (52% largura): foto real do produto/serviço preservada.',
      priceAndOfferZone: 'Painel esquerdo central (28%–76%): lista exacta de preços/itens confirmados (sem inventar itens).',
      ctaAndContactZone: 'Barra inferior de destaque (80%–92%): CTA WhatsApp + contacto confirmado.',
      footerAndTermsZone: 'Rodapé (93%–98%): morada ou condições apenas se fornecidas.',
    },
  },
  {
    id: 'editorial-campaign-visual',
    internalRefCode: 'pulma-ad-ref-08',
    namePtMz: 'Direcção Visual Editorial Contemporânea',
    summaryPtMz:
      'Composição equilibrada com hierarquia clara, iluminação natural controlada e foco directo no tema indicado pelo utilizador.',
    bestForKeywords:
      /\b(campanha|institucional|metas|conquistas|evento|confer[eê]ncia|cartaz|poster|editorial|retrato|paisagem|conceito|mensagem)\b/i,
    compositionGrid:
      'Balanced editorial composition with clear focal anchor, clean visual hierarchy, generous breathing room, and structured foreground-to-background depth.',
    focalHierarchy:
      '1. Primary subject defined by the user brief -> 2. Supporting environmental or graphic framing -> 3. Clean breathing space for optional copy.',
    studioCanvasPalette: {
      primaryBgHex: '#14161A',
      secondarySurfaceHex: '#20242B',
      accentHex: '#FF681C',
      textContrastRule: 'High-contrast off-white typography (#F6F6F4) over deep charcoal-slate (#14161A) when text is needed.',
      rationalePtMz: 'Paleta editorial equilibrada com contraste limpo e sem assumir embalagem ou produto inexistente.',
    },
    typographySystem: {
      displayStyle: 'Clean modern sans-serif display with disciplined spacing.',
      supportingStyle: 'Legible regular sans-serif for concise supporting text when requested.',
      hierarchyRule: 'Clear focal separation with uncluttered negative space.',
    },
    lightingRig:
      'Directional diffused studio key light (4800K) sculpting form and depth with soft controlled shadows and crisp subject separation.',
    cameraAndLens:
      '50mm standard prime lens, f/4.5 for natural perspective without distortion and crisp focal clarity.',
    negativeSpaceReservation:
      'Keep margins balanced and uncluttered so the primary subject reads cleanly at mobile scale.',
    zoneLayout: {
      topHeaderZone: 'Faixa superior: espaço reservado para marca ou assinatura apenas se aplicável.',
      headlineZone: 'Zona superior/central: espaço limpo para título principal quando solicitado.',
      heroProductZone: 'Área focal principal: elemento central definido pelo pedido do utilizador.',
      priceAndOfferZone: 'Zona secundária opcional: destaque complementar apenas quando fornecido.',
      ctaAndContactZone: 'Base inferior: chamada à acção ou contacto apenas quando fornecidos.',
      footerAndTermsZone: 'Margem inferior limpa.',
    },
  },
];

export function getInternalArchetypeById(id: string): InternalAdArchetype {
  return (
    PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === id) ??
    PULMA_INTERNAL_AD_ARCHETYPES[PULMA_INTERNAL_AD_ARCHETYPES.length - 1]
  );
}
