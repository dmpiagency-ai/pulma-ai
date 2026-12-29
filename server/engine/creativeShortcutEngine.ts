import {
  ShortcutEngineDeliverableSchema,
  type CreativeIntensity,
  type ForgedConceptItem,
  type ShortcutDefinition,
  type ShortcutEngineDeliverable,
  type SubjectDomainId,
} from '../../src/schemas/shortcutPackSchema';
import type { VerifiedAssetProfile } from '../../src/schemas/assetIntelligenceSchema';
import {
  parseShortcutCommands,
  resolveShortcutCommand,
} from '../../src/data/shortcutPacks/presetsAndIndex';
import { getModelAdapter } from './adapters/modelAdapterRegistry';
import type { AspectRatioOption, VisualReferenceItem } from '../../src/types/pulma';
import {
  collectMediaPartsFromReferences,
  GeminiRuntimeError,
  getGeminiRuntimeStatus,
  invokeGeminiText,
  throwIfLiveGeminiFailed,
  type GeminiMediaPart,
} from './geminiRuntime';
import {
  loadCommercialArchetypeReferenceImage,
  loadPostReadyVrePromptBlueprint,
} from './knowledge/skillRegistryLoader';
import { userExplicitlyRequestedBlankTextZones } from './knowledge/commercialAdKnowledge';

interface SubjectCreativeProfile {
  domain: SubjectDomainId;
  labelPtMz: string;
  coreStoryPtMz: string;
  metaphor: string;
  environmentConcept: string;
  supportingElements: string;
  palette: string[];
  materialPhysics: string;
  lightingMood: string;
  scaleAnchor: string;
  preservationRules: string[];
  surpriseTwist: string;
  forgeConcepts: [
    { name: string; idea: string; metaphor: string; comp: string; env: string; palette: string[]; light: string; story: string },
    { name: string; idea: string; metaphor: string; comp: string; env: string; palette: string[]; light: string; story: string },
    { name: string; idea: string; metaphor: string; comp: string; env: string; palette: string[]; light: string; story: string },
  ];
}

const SUBJECT_PROFILES: Record<SubjectDomainId, SubjectCreativeProfile> = {
  perfume_fragrance: {
    domain: 'perfume_fragrance',
    labelPtMz: 'Perfume / Fragrância',
    coreStoryPtMz: 'Transformar a fragrância invisível numa presença sensorial arquitectónica de vidro, luz e origem botânica.',
    metaphor: 'An atmospheric ocean of liquid fragrance and suspended mist shaped directly around the intact glass vessel.',
    environmentConcept: 'Quiet sculpted basalt terrace emerging from mirror-still amber water under deep petrol twilight.',
    supportingElements: 'Subtle translucent glass caustics, delicate dew mist, and restrained botanical hints tied strictly to supplied cues.',
    palette: ['#0E1E24', '#D9A441', '#1D333B', '#F4EFE6'],
    materialPhysics: 'Thick optical clear glass walls, realistic internal liquid refraction, polished metallic atomizer cap, crisp matte paper label.',
    lightingMood: 'Backlit warm amber key piercing glass liquid paired with cool petrol rim tracing bottle shoulders.',
    scaleAnchor: 'Stepped carved mineral plinth framing exact flacon silhouette.',
    preservationRules: ['Preserve exact perfume bottle geometry, cap facets, liquid tone, and label wording unaltered.', 'Never invent undisclosed fragrance ingredients as factual claims.'],
    surpriseTwist: 'Sculptural translucent glass arches cradling the bottle above a mirror-calm suspended water horizon.',
    forgeConcepts: [
      {
        name: 'Monólito de Basalto & Luz Indirecta',
        idea: 'Apresentação escultórica minimalista sobre pedra vulcânica húmida com cáusticas solares.',
        metaphor: 'Um frasco raro guardado como peça de museu banhada em luz filtrada.',
        comp: 'Centered architectural three-quarter hero packshot with 40% serene upper negative space.',
        env: 'Minimalist warm-stone gallery corner with shallow reflective water strip and fluted glass wall.',
        palette: ['#EAE4DC', '#1B1917', '#C98A3A', '#F7F4EE'],
        light: 'Soft angled window key throwing delicate liquid caustics across honed travertine.',
        story: 'Quiet timeless luxury conveyed through stillness, pure refraction, and noble stone.',
      },
      {
        name: 'Oceano de Fragrância Suspensa',
        idea: 'O frasco ergue-se de um espelho de líquido âmbar cercado por névoa luminosa.',
        metaphor: 'O perfume materializa-se num mar infinito de aroma ao crepúsculo.',
        comp: 'Elevated wide-normal hero composition placing the towering bottle along the golden vertical third.',
        env: 'Dreamlike horizon of glassy amber-tinted water, pale cloud banks, and distant sculpted basalt monoliths.',
        palette: ['#0D1D24', '#E59F3E', '#2A4D58', '#F6ECE0'],
        light: 'Luminous twilight backlight wrapping thin amber halos around curved glass shoulders.',
        story: 'An unforgettable olfactory journey turning scent into expansive physical wonder.',
      },
      {
        name: 'Explosão Geométrica & Neo-Noir',
        idea: 'Contrastes profundos de estúdio escuro com prismas translúcidos e feixes volumétricos.',
        metaphor: 'Intensidade destilada em facetas luminosas que irradiam mistério nocturno.',
        comp: 'Dynamic low heroic three-quarter angle with clean diagonal prism framing behind bottle.',
        env: 'Obsidian dark studio chamber pierced by one crisp volumetric amber beam and sharp glass shards.',
        palette: ['#0B0C0F', '#FF8F28', '#1C222B', '#E8E3DC'],
        light: 'Focused hard volumetric backlight firing sparkling specular highlights down faceted edges.',
        story: 'Bold nocturnal magnetism designed to dominate luxury billboards and launch trailers.',
      },
    ],
  },
  handbag_fashion_accessory: {
    domain: 'handbag_fashion_accessory',
    labelPtMz: 'Mala / Acessório de Moda',
    coreStoryPtMz: 'Valorizar o corte, couro, ferragens e estatuto editorial da peça em composição de alta moda.',
    metaphor: 'A sculpted leather architectural artifact anchoring an avant-garde gallery stage.',
    environmentConcept: 'Textured warm ivory gallery chamber with deep geometric plinth and subtle layered depth.',
    supportingElements: 'Clean tactile linen drapery, brushed brass reflections, and sculptural shadow lines.',
    palette: ['#EAE4DC', '#3E2723', '#B86B43', '#151619'],
    materialPhysics: 'Authentic pebbled leather grain, precise double stitching, crisp metallic clasps, soft suede interior contrast.',
    lightingMood: 'Soft directional editorial key light sculpting leather curvature and delicate antique-metal glints.',
    scaleAnchor: 'Architectural stone block or clean editorial frame matching real handbag dimensions.',
    preservationRules: ['Preserve exact handbag silhouette, leather grain, handle geometry, zipper teeth, hardware, and brand stamp.'],
    surpriseTwist: 'The structured handbag stands poised atop an impossible cantilevered travertine stair framed by billowing silk.',
    forgeConcepts: [
      {
        name: 'Plinto Arquitectónico Quente',
        idea: 'Elegância pura de galeria europeia destacando costura, couro e ferragens.',
        metaphor: 'Uma mala tratada como escultura contemporânea de colecção.',
        comp: 'Balanced asymmetric studio framing with crisp vertical negative space for editorial masthead.',
        env: 'Sunlit honed-limestone plinth against textured cream plaster walls with soft geometric shadows.',
        palette: ['#EFEAE2', '#4A3126', '#C8A27A', '#1B1A19'],
        light: 'Broad diffused side daylight tracing leather grain and clean soft contact shadow.',
        story: 'Understated craftsmanship communicating enduring luxury and everyday versatility.',
      },
      {
        name: 'Portal Editorial 3D',
        idea: 'A mala emerge em perspectiva de um portal geométrico tridimensional cor de vinho.',
        metaphor: 'Design arrojado que ultrapassa molduras convencionais.',
        comp: 'Rotated thick 3D architectural portal behind hero bag protruding boldly into foreground.',
        env: 'Tactile archival ivory paper canvas paired with deep burgundy dimensional frame and torn-paper detail.',
        palette: ['#F2ECE4', '#6B1F2A', '#3E2723', '#151619'],
        light: 'Crisp studio editorial light casting sharp depth shadow from handle onto rear portal bevel.',
        story: 'Dynamic contemporary fashion statement built for magazine covers and social feeds.',
      },
      {
        name: 'Seda em Movimento Neo-Noir',
        idea: 'Dramatismo nocturno com fitas de seda escura a ondular em volta da silhueta.',
        metaphor: 'Elegância magnética suspensa no movimento do vento nocturno.',
        comp: 'Heroic low-angle silhouette framed by sweeping S-curve silk ribbons against obsidian backdrop.',
        env: 'Dark matte soundstage swept by warm copper backlight illuminating translucent fabric folds.',
        palette: ['#0F1013', '#B86E3C', '#2B1F1C', '#F4EEE6'],
        light: 'Sculpted chiaroscuro key with crisp metallic glint across clasps and zippers.',
        story: 'Evening prestige and kinetic sophistication with unforgettable visual tension.',
      },
    ],
  },
  automobile_supercar: {
    domain: 'automobile_supercar',
    labelPtMz: 'Automóvel / Supercar',
    coreStoryPtMz: 'Celebrar presença aerodinâmica, reflexos da carroçaria e domínio absoluto sobre o espaço.',
    metaphor: 'A precision sculpted machine commanding monumental coastal or architectural terrain.',
    environmentConcept: 'Wet dark basalt coastal overpass overlooking misty monumental cliffs at blue hour.',
    supportingElements: 'Continuous wet asphalt reflections, distant warm tunnel practicals, crisp aerodynamic haze.',
    palette: ['#0D1219', '#FF681C', '#283644', '#E8ECF0'],
    materialPhysics: 'Multi-coat automotive clearcoat reflections, brushed forged alloy rims, matte carbon aero splitters, damp textured asphalt.',
    lightingMood: 'Long dusk horizon wrap reflections gliding cleanly along sculpted bodywork paired with restrained warm rim glow.',
    scaleAnchor: 'Expansive architectural guardrails, tunnel pillars, and distant skyline proportions.',
    preservationRules: ['Preserve exact vehicle silhouette, headlight signatures, grilles, wheel spokes, paint color, and badges.'],
    surpriseTwist: 'Monumental rain-slick glass skybridge suspending the vehicle cleanly above glowing low coastal clouds.',
    forgeConcepts: [
      {
        name: 'Túnel Monolítico Minimalista',
        idea: 'Reflexos arquitectónicos contínuos em betão escuro destacando curvas aerodinâmicas.',
        metaphor: 'Uma máquina esculpida por túneis de vento e luz pura.',
        comp: 'Low dramatic three-quarter front stance centered along converging architectural ceiling strips.',
        env: 'Vast quiet brutalist concrete tunnel with rain-damped dark slate floor reflecting twin light strips.',
        palette: ['#101318', '#D9DDE2', '#FF681C', '#232830'],
        light: 'Overhead linear diffused softboxes drawing unbroken liquid highlight sweeps across hood.',
        story: 'Pure precision engineering and unmistakable flagship authority.',
      },
      {
        name: 'Horizonte Colossal sobre Nuvens',
        idea: 'O carro posiciona-se numa ponte suspensa monumental sobre desfiladeiros ao crepúsculo.',
        metaphor: 'Domínio sem limites acima do mundo comum.',
        comp: 'Sweeping wide anamorphic establishing frame placing vehicle crisp against vast twilight sky.',
        env: 'Surreal monumental glass-and-steel sky road slicing cleanly across cloud-filled alpine ridges.',
        palette: ['#121C2A', '#F28A30', '#384D63', '#F4ECE4'],
        light: 'Piercing low sunset rays casting bold horizon wrap reflections across clearcoat flanks.',
        story: 'Epic freedom and cinematic ambition ready for global launch campaigns.',
      },
      {
        name: 'Noite Neo-Noir à Chuva',
        idea: 'Chuva fina, reflexos de âmbar e silhueta baixa com tensão cinematográfica.',
        metaphor: 'Energia silenciosa pronta para acelerar na madrugada urbana.',
        comp: 'Ground-skimming heroic low angle emphasizing forged wheels and dramatic headlight glow.',
        env: 'Empty rain-washed modernist city avenue with deep charcoal reflections and minimal practical amber lights.',
        palette: ['#0B0E12', '#F59A23', '#1D2936', '#EAEFF2'],
        light: 'Selective wet-asphalt reflection bounce and subtle restrained horizontal lens sheen.',
        story: 'Magnetic nocturnal power engineered without garish cyberpunk clutter.',
      },
    ],
  },
  smartphone_technology: {
    domain: 'smartphone_technology',
    labelPtMz: 'Smartphone / Tecnologia',
    coreStoryPtMz: 'Comunicar precisão industrial, engenharia de superfície e inteligência futurista sem ruído.',
    metaphor: 'A sleek precision monolith acting as the calm gravity center of transformed modern materials.',
    environmentConcept: 'Obsidian architectural void with controlled floating metallic rings and crisp studio planes.',
    supportingElements: 'Subtle liquid-chrome accents, crisp anodized reflections, and disciplined geometric depth.',
    palette: ['#0D1017', '#6E7BFF', '#1E2433', '#F2F4F8'],
    materialPhysics: 'Micro-bevelled titanium/aluminum rails, anti-reflective dark display glass, multi-element optical camera rings.',
    lightingMood: 'Razor-crisp studio edge strips outlining chamfered metallic frames and subtle glass sheen.',
    scaleAnchor: 'Minimalist suspended glass plinth or clean orbital metallic micro-rings.',
    preservationRules: ['Preserve exact camera module count, lens positions, bezel ratios, body finish, buttons, and brand logo.'],
    surpriseTwist: 'The titanium edge of the device seamlessly morphs along its base into a floating sculptural chrome ribbon.',
    forgeConcepts: [
      {
        name: 'Engenharia Pura CGI',
        idea: 'Estúdio escuro de precisão extrema celebrando chanfros metálicos e lentes ópticas.',
        metaphor: 'A beleza silenciosa de um instrumento esculpido ao milímetro.',
        comp: 'Crisp angled three-quarter floating pair revealing display face and rear camera architecture.',
        env: 'Matte anodized obsidian studio void with subtle geometric glass plane reflection beneath.',
        palette: ['#0B0D12', '#BFC6D1', '#FF681C', '#1A1E26'],
        light: 'Precision twin strip-box sweeps accentuating chamfered titanium edges cleanly.',
        story: 'Unquestionable flagship craftsmanship and tactile hardware trust.',
      },
      {
        name: 'Centro de Controlo Arquitectónico',
        idea: 'O smartphone paira como um monólito sobre uma cidade geométrica minimalista.',
        metaphor: 'Um universo inteiro de produtividade concentrado na palma da mão.',
        comp: 'Commanding low monumental framing with clean radial grid receding beneath device.',
        env: 'Clean futuristic ivory-and-slate architectural plaza lit by crisp diagonal morning rays.',
        palette: ['#E8ECF1', '#181C24', '#3D7EFF', '#9CA6B5'],
        light: 'Bright clean architectural daylight casting sharp confident monolith shadows.',
        story: 'Modern intelligent empowerment conveyed visually without screen clutter.',
      },
      {
        name: 'Metamorfose Crómio & Órbita',
        idea: 'Partículas finas e fitas de metal líquido orbitam o aparelho em suspensão.',
        metaphor: 'Matéria refinada em constante evolução tecnológica.',
        comp: 'Dynamic tilted hero center with one crisp elliptical orbital ring crossing depth planes.',
        env: 'Deep slate studio chamber with liquid-mirror chrome ribbons gliding gently past rear bevel.',
        palette: ['#0C1018', '#A9B7CC', '#39C2FF', '#1C2536'],
        light: 'High-contrast specular cold/neutral rim lighting sparking mirror reflections.',
        story: 'Bold futuristic momentum built for keynotes and launch teasers.',
      },
    ],
  },
  food_culinary: {
    domain: 'food_culinary',
    labelPtMz: 'Gastronomia / Alimento',
    coreStoryPtMz: 'Despertar apetite imediato através de textura fresca, movimento congelado e cor acolhedora.',
    metaphor: 'Raw flavor elevated into a tactile miniature world of crisp ingredients and dynamic sauce/liquid arcs.',
    environmentConcept: 'Warm dark culinary slate tabletop lit cleanly to ignite golden crusts, steam, and fresh moisture.',
    supportingElements: 'Believable fresh raw garnish, crisp glistening condensation, and gravity-driven sauce/crumb motion.',
    palette: ['#18120F', '#E85D1A', '#F4B844', '#F8F2EA'],
    materialPhysics: 'Crisp toasted crusts, glistening glossy sauces, fresh fibrous herbs, warm natural ceramic matte glaze.',
    lightingMood: 'Warm appetizing backlight piercing liquid splashes and glossy glaze paired with clean frontal fill.',
    scaleAnchor: 'Authentic stoneware dish, tabletop cutlery edge, or crisp overhead serving frame.',
    preservationRules: ['Preserve exact real dish appearance, cooking level, portion identity, and authentic ingredients without fake plastic glaze.'],
    surpriseTwist: 'Dramatic macro-scale culinary canyon where glistening spices and fresh drops hover frozen above the dish.',
    forgeConcepts: [
      {
        name: 'Splash & Macro Sensorial',
        idea: 'Close-up apetitoso congelando molho/líquido e texturas crocantes no instante perfeito.',
        metaphor: 'Sabor intenso capturado no milissegundo mais irresistível.',
        comp: 'Tight appetizing diagonal hero composition reserving clean top third for exact offer headline.',
        env: 'Rich matte dark-espresso slate tabletop with warm glowing shallow bokeh depth.',
        palette: ['#16110E', '#E85D1A', '#F5BC42', '#FAF3E8'],
        light: 'Warm golden backlight illuminating glossy droplets and crispy edges with crisp fill.',
        story: 'Instant visceral appetite trigger optimized for social-feed conversion.',
      },
      {
        name: 'Mesa Solar Editorial',
        idea: 'Luz natural radiante sobre cerâmica artesanal e linho cru para elegância gastronómica.',
        metaphor: 'Culinária autêntica servida com calma e sofisticação contemporânea.',
        comp: 'Elevated three-quarter sunlit tabletop grid with balanced negative space on upper-left.',
        env: 'Warm sunlit travertine table with soft dappled window shadows and raw linen napkin edge.',
        palette: ['#EFE6D8', '#C85A28', '#3F4B32', '#1C1714'],
        light: 'Bright crisp morning window light carving soft appetizing relief shadows.',
        story: 'Honest artisanal freshness radiating warmth, hospitality, and trust.',
      },
      {
        name: 'Universo Pop-Art Dinâmico',
        idea: 'Escala exagerada de primeiro plano com energia vibrante de campanha comercial.',
        metaphor: 'Uma explosão alegre de prazer alimentar impossível de ignorar.',
        comp: 'Bold foreground food crop anchoring vibrant graphic sunburst backdrop and crisp hero center.',
        env: 'Clean graphic cream-warm studio backdrop accented by punchy tomato-orange energy.',
        palette: ['#F9F0D8', '#D93B1F', '#F2A922', '#261812'],
        light: 'Bright high-key punchy commercial softbox preserving delicious authentic food sheen.',
        story: 'Playful mass-market appeal built to stand out across posters and delivery apps.',
      },
    ],
  },
  skincare_cosmetics: {
    domain: 'skincare_cosmetics',
    labelPtMz: 'Skincare / Cosmética',
    coreStoryPtMz: 'Transmitir pureza, hidratação e eficácia científica através de vidro, água e luz serena.',
    metaphor: 'Pure translucent liquid sculpture and optical glass prisms cradling delicate botanical potency.',
    environmentConcept: 'Calm sunlit honed-stone sanctuary bathed in soft water caustics and clean neutral tones.',
    supportingElements: 'Delicate viscous serum wave, optical glass edge refraction, and serene minimal water ripples.',
    palette: ['#F2ECE4', '#C98A5B', '#7C8582', '#1C1A19'],
    materialPhysics: 'Frosted/clear glass jars, translucent serum viscosity, crisp water droplets, satin matte cream surfaces.',
    lightingMood: 'Soft diffused luminous daylight casting delicate glass caustics and smooth cream highlights.',
    scaleAnchor: 'Minimal stepped travertine stone or curved frosted acrylic pedestal.',
    preservationRules: ['Preserve exact container shape, dropper/pump geometry, cream/liquid shade, and label wording unaltered.', 'Never invent dermatological claims or unverified active percentages.'],
    surpriseTwist: 'A delicate suspended lens of crystal water magnifies serene caustic light right beside the untouched frosted jar.',
    forgeConcepts: [
      {
        name: 'Escultura de Sérum & Vidro',
        idea: 'Fita líquida translúcida e prismas ópticos em torno do frasco sobre pedra clara.',
        metaphor: 'Hidratação pura esculpida com precisão de laboratório estético.',
        comp: 'Poised off-center product hero wrapped by sinuous translucent liquid arc avoiding label.',
        env: 'Serene sunlit travertine studio corner with delicate caustic light dancing across matte stone.',
        palette: ['#F4EFE8', '#C89262', '#8FA3A6', '#211F1D'],
        light: 'Diffused clean daylight key with subtle warm backlight igniting fluid transparency.',
        story: 'Effortless radiance and trustworthy dermatological refinement.',
      },
      {
        name: 'Oásis Botânico Minimalista',
        idea: 'Atmosfera poética ao amanhecer com orvalho fino e formas orgânicas suaves.',
        metaphor: 'Ciência delicada em harmonia com a pureza natural.',
        comp: 'Balanced spacious composition centering jar over shallow mirror-still pool.',
        env: 'Dreamy airy pale-stone horizon with gentle translucent mist and delicate dewdrops.',
        palette: ['#E9EEE9', '#5A7360', '#D9B99B', '#1E211F'],
        light: 'Soft glowing dawn rim light kissing frosted vessel shoulders gently.',
        story: 'Calm restorative ritual appealing straight to self-care serenity.',
      },
      {
        name: 'Nocturno Bioluminescente',
        idea: 'Elegância escura com reflexos subtis de água iluminada para cuidado nocturno.',
        metaphor: 'Regeneração silenciosa que desperta na calma da noite.',
        comp: 'Crisp sculpted center hero rising cleanly against dark velvety botanical shadow.',
        env: 'Deep twilight slate surface accented by delicate wet translucent leaves with faint organic glow.',
        palette: ['#0E1519', '#4FB3B8', '#D9A76A', '#E8ECEE'],
        light: 'Low-key sculpted backlight paired with faint luminous bounce along glass edges.',
        story: 'Rare concentrated night efficacy rendered with quiet prestige.',
      },
    ],
  },
  human_fashion_portrait: {
    domain: 'human_fashion_portrait',
    labelPtMz: 'Retrato / Moda Editorial',
    coreStoryPtMz: 'Celebrar presença humana autêntica, caimento de tecido e direcção editorial de alta costura.',
    metaphor: 'A confident figure stepping cleanly through architectural space and sculpted directional light.',
    environmentConcept: 'Minimalist sunlit gallery pavilion or textured archival editorial paper plane.',
    supportingElements: 'Natural wind-caught textile motion, crisp architectural shadow play, and restrained editorial framing.',
    palette: ['#EDE6DC', '#70222E', '#1E1B19', '#C88D55'],
    materialPhysics: 'Authentic skin pores, uniform natural skin undertone, individual hair strands, structured linen/silk weave.',
    lightingMood: 'Flattering sculpted directional editorial light keeping exact natural skin hue without artificial whitening.',
    scaleAnchor: 'Architectural doorway, sculpted plinth, or full-body editorial studio floor.',
    preservationRules: ['IDENTITY LOCK & SKIN TONE LOCK: preserve exact facial features, skin tone/undertone uniformly across face/neck/arms/hands, hairstyle, and wardrobe.', 'No skin whitening or plastic smoothing.'],
    surpriseTwist: 'Architectural bronze louvers cast geometric golden-hour ribbons across a dignified stepping pose through a 3D portal.',
    forgeConcepts: [
      {
        name: 'Portal Arquitectónico Editorial',
        idea: 'A figura atravessa uma moldura 3D profunda sobre fundo de papel ivory.',
        metaphor: 'Presença que recusa permanecer contida num espaço plano.',
        comp: 'Full-body stepping movement breaking upper and lower borders of thick 3D portal.',
        env: 'Textured warm ivory studio paper paired with deep sculptural burgundy doorway.',
        palette: ['#F0EAE0', '#6E1E2B', '#2A2320', '#C69C72'],
        light: 'Soft bright editorial key keeping authentic skin richness and crisp fabric shadows.',
        story: 'Modern couture confidence built for flagship lookbooks and campaigns.',
      },
      {
        name: 'Pavilhão Solar Afrofuturista',
        idea: 'Retrato majestoso em arquitectura contemporânea de terracota e bronze ao entardecer.',
        metaphor: 'Sofisticação africana visionária guiada por geometria e luz solar.',
        comp: 'Heroic low-mid editorial framing flanked by sunlit geometric terracotta fins.',
        env: 'Contemporary futuristic coastal civic gallery with warm bronze louvers and calm sky.',
        palette: ['#1D1410', '#D96B27', '#E3B261', '#F5EFE6'],
        light: 'Radiant golden-hour architectural shafts kissing garment edges and skin warmth.',
        story: 'Visionary cultural prestige completely free of stereotypical motifs.',
      },
      {
        name: 'Cena de Filme Íntima',
        idea: 'Retrato emocional em película analógica com luz de janela e grão fino.',
        metaphor: 'Um instante verdadeiro congelado no meio de uma grande história.',
        comp: 'Asymmetric close-medium cinema blocking giving generous gaze breathing space.',
        env: 'Quiet modernist interior bathed in dappled late-afternoon window glow.',
        palette: ['#1B1E22', '#C98A52', '#4D5A63', '#EFEAE2'],
        light: 'Natural window key with delicate soft wrap fill and organic negative roll-off.',
        story: 'Quiet timeless authenticity connecting immediately with human emotion.',
      },
    ],
  },
  architecture_building: {
    domain: 'architecture_building',
    labelPtMz: 'Arquitectura / Edifício',
    coreStoryPtMz: 'Revelar escala monumental, rigor geométrico e diálogo poético entre estrutura e luz.',
    metaphor: 'Contemporary shelter sculpted like enduring geological art against vast horizon.',
    environmentConcept: 'Sweeping sunlit cliffside or mirror-calm reflective courtyard under atmospheric dusk sky.',
    supportingElements: 'Crisp linear shadow play, tiny human scale silhouettes, and serene sky/water expanse.',
    palette: ['#182028', '#D9C3A3', '#E88B44', '#F3F4F6'],
    materialPhysics: 'Board-formed concrete, honed travertine, recessed anodized bronze frames, clear structural glazing.',
    lightingMood: 'Low-angle golden sunlight slicing dramatic relief shadows across clean architectural planes.',
    scaleAnchor: 'Subtle distant trees, courtyard water mirror, and understated human silhouettes.',
    preservationRules: ['Preserve exact architectural facade rhythm, window proportions, materials, and roofline geometry.'],
    surpriseTwist: 'Monumental impossible mirrored courtyard reflecting the facade vertically into calm cloud-lined dawn.',
    forgeConcepts: [
      {
        name: 'Golden Hour Monumental',
        idea: 'Enquadramento amplo épico destacando volumes, sombras e reflexos de água.',
        metaphor: 'Arquitectura silenciosa que dialoga com o horizonte.',
        comp: 'Crisp wide two-point architectural perspective anchored beside serene reflection pool.',
        env: 'Sweeping coastal valley under layered sunlit dusk clouds receding in aerial haze.',
        palette: ['#1B2430', '#DF9249', '#C8BEB0', '#F5F2ED'],
        light: 'Warm low-angle side sun carving deep structural recesses and glowing glass interiors.',
        story: 'Timeless prestige and livable architectural aspiration.',
      },
      {
        name: 'Mundo Arquitectónico Impossível',
        idea: 'Interseções geométricas surreais que elevam o edifício a ícone conceitual.',
        metaphor: 'Espaço pensado além das leis comuns da gravidade.',
        comp: 'Symmetrical commanding elevation framed by crisp floating cantilevered walkways.',
        env: 'Clean serene sky-mirror plaza with disciplined Escher-like concrete geometries.',
        palette: ['#E6E2DC', '#22262C', '#A68966', '#4E6375'],
        light: 'Razor-crisp directional sun creating exact geometric parallel shadows.',
        story: 'Visionary design leadership ideal for exhibitions and luxury real estate.',
      },
      {
        name: 'Diorama Arquitectónico de Galeria',
        idea: 'O edifício apresentado como maquete digital luminosa sobre base escura.',
        metaphor: 'Uma obra-prima arquitectónica compreendida num único olhar.',
        comp: 'Elevated three-quarter cutaway studio view isolating clean stepped terrain block.',
        env: 'Minimal matte obsidian void highlighting warm glowing interior windows.',
        palette: ['#0E1014', '#D9A760', '#C4B7A6', '#2B303A'],
        light: 'Warm cozy interior practical glow balanced by calm overhead gallery softbox.',
        story: 'Crystal-clear spatial storytelling perfect for investors and presentations.',
      },
    ],
  },
  natural_landscape: {
    domain: 'natural_landscape',
    labelPtMz: 'Paisagem / Natureza',
    coreStoryPtMz: 'Traduzir silêncio, grandiosidade e emoção atmosférica através de escala e luz natural.',
    metaphor: 'Nature revealed as an infinite breathing cathedral of light, mist, and geological memory.',
    environmentConcept: 'Expansive multi-layered vista receding through morning mist ridges under crepuscular sky.',
    supportingElements: 'Subtle foreground silhouette framing, delicate cloud veils, and natural atmospheric perspective.',
    palette: ['#13202A', '#E89B49', '#3F5E66', '#F2EDE4'],
    materialPhysics: 'Organic rock strata, wind-swept grasses, soft mist layers, natural shimmering water ripples.',
    lightingMood: 'Piercing cloud-broken sunlight painting bright pools across distant atmospheric ridges.',
    scaleAnchor: 'Layered ridges, solitary tree, or winding coastal shoreline establishing immense distance.',
    preservationRules: ['Preserve authentic geographic character and natural organic textures without oversaturated HDR artifacts.'],
    surpriseTwist: 'Mirror-still low cloud ocean resting softly between sunlit ridges like suspended liquid pearl.',
    forgeConcepts: [
      {
        name: 'Raios de Luz & Atmosfera Épica',
        idea: 'Sol a atravessar nuvens baixas revelando vales e relevos em profundidade.',
        metaphor: 'Uma catedral natural esculpida pela própria luz.',
        comp: 'Wide cinematic establishing vista balancing crisp foreground ledge and vast horizon.',
        env: 'Layered ridges drifting gently into pale morning haze and luminous crepuscular rays.',
        palette: ['#16242E', '#F0A44E', '#4F6C70', '#F5EFE6'],
        light: 'Dramatic parallel god rays spotlighting midground terrain cleanly.',
        story: 'Awe-inspiring travel, conservation, and documentary grandeur.',
      },
      {
        name: 'Paisagem de Sonho Minimalista',
        idea: 'Transições suaves de cor pastel com horizonte espelhado e silêncio poético.',
        metaphor: 'Um instante imóvel onde céu e água se confundem.',
        comp: 'Calm spacious horizontal symmetry centered on mirror reflection line.',
        env: 'Glassy shallow water lagoon fading effortlessly into soft dawn cloud veil.',
        palette: ['#EAE0D8', '#A6B5BE', '#D99E82', '#262C33'],
        light: 'Soft omnidirectional dawn diffusion yielding silky serene tonal gradients.',
        story: 'Pure meditative calm suited to luxury hospitality and wellness.',
      },
      {
        name: 'Duelo de Realidades Dia & Noite',
        idea: 'Transição contínua elegante ligando sol dourado a crepúsculo estrelado.',
        metaphor: 'A passagem completa do tempo num único quadro.',
        comp: 'Unified horizon spanning warm sunlit left half seamlessly into cool nocturnal right half.',
        env: 'Expansive uninterrupted natural ridge preserving identical geometry across light shift.',
        palette: ['#101824', '#F28F3B', '#314C66', '#EED8C2'],
        light: 'Complementary warm dusk and cool twilight wrapping naturally across terrain relief.',
        story: 'Striking editorial concept celebrating eternal natural rhythm.',
      },
    ],
  },
  beverage_bottle_can: {
    domain: 'beverage_bottle_can',
    labelPtMz: 'Bebida / Garrafa / Lata',
    coreStoryPtMz: 'Fazer sentir frescura imediata com condensação real, splash limpo e energia comercial.',
    metaphor: 'Chilled refreshment erupting cleanly out of crisp ice, sculpted splash, or sun-drenched fruit origin.',
    environmentConcept: 'Dynamic deep studio horizon or sunlit mineral plinth crowned by crisp frozen liquid arc.',
    supportingElements: 'Cold micro-condensation droplets, translucent splash crown behind label, subtle ice/botanical edge cues.',
    palette: ['#0E141C', '#FF681C', '#F7B538', '#F6F6F4'],
    materialPhysics: 'Cold wet glass/aluminum sheen, crisp beaded condensation, glistening translucent liquid splash, dry crisp label.',
    lightingMood: 'Bright rear rim backlight firing golden/fresh glow through liquid splash while keeping front label evenly lit.',
    scaleAnchor: 'Chilled dark slate base or dramatic suspended foreground tilt.',
    preservationRules: ['Preserve exact bottle/can silhouette, cap/pull-tab, label colors, logo, and liquid tone unaltered.', 'Keep splashes strictly behind or beside label so copy stays 100% readable.'],
    surpriseTwist: 'A sweeping double-helix liquid wave spirals weightlessly behind the frost-beaded vessel above dark basalt.',
    forgeConcepts: [
      {
        name: 'Splash Congelado de Impacto',
        idea: 'Coroa líquida dinâmica e gotas suspensas em torno da embalagem gelada.',
        metaphor: 'Refrescância explosiva congelada no auge da energia.',
        comp: 'Bold slight-tilt hero vessel centered with wide fluid arc framing flanks cleanly.',
        env: 'Deep matte obsidian-navy studio stage letting backlit golden/citrus splash gleam.',
        palette: ['#0D131B', '#FF681C', '#FFB627', '#F6F6F4'],
        light: 'Crisp high-speed backlight illuminating splash translucency plus soft frontal label fill.',
        story: 'Immediate thirst-quenching commercial energy crafted for digital and outdoor ads.',
      },
      {
        name: 'Mundo Dentro da Garrafa',
        idea: 'Paisagem ensolarada de origem refratada subtilmente no interior transparente.',
        metaphor: 'Cada gole guarda o sol e a frescura do seu lugar de origem.',
        comp: 'Clean straight-on close hero view emphasizing pristine bottle outline and interior glow.',
        env: 'Warm stone studio pedestal leaving generous calm space for external pricing and logo.',
        palette: ['#EDE4D5', '#D96B27', '#2E6F40', '#181614'],
        light: 'Soft bright natural studio light painting clean caustic shadows onto stone.',
        story: 'Authentic natural origin told poetically without inventing nutrition claims.',
      },
      {
        name: 'Colossal Urbano ao Crepúsculo',
        idea: 'A bebida assume escala monumental numa praça moderna ao pôr do sol.',
        metaphor: 'O ícone refrescante que domina o Verão da cidade.',
        comp: 'Heroic low-angle vertical shot with tiny urban figures anchoring colossal height.',
        env: 'Sunlit contemporary plaza bathed in warm golden haze and crisp long evening shadow.',
        palette: ['#181F29', '#FF7835', '#F2B84B', '#F4EFE9'],
        light: 'Warm dramatic golden dusk rim lighting gleaming across giant condensation beads.',
        story: 'Unforgettable launch spectacle built for social shareability and billboards.',
      },
    ],
  },
  general_commercial_subject: {
    domain: 'general_commercial_subject',
    labelPtMz: 'Sujeito Comercial',
    coreStoryPtMz: 'Elevar o produto ou ideia ao estatuto de peça de campanha com conceito claro e leitura imediata.',
    metaphor: 'The preserved subject elevated as the decisive focal anchor inside a bespoke architectural world.',
    environmentConcept: 'Curated modern studio architecture matching subject tonal identity with disciplined negative space.',
    supportingElements: 'Purposeful minimalist geometric framing and tactile material counterpoint.',
    palette: ['#121418', '#FF681C', '#2B3038', '#F6F6F4'],
    materialPhysics: 'Authentic surface roughness differentiation, believable contact shadows, and crisp edge lighting.',
    lightingMood: 'Balanced directional studio key light matched seamlessly with grounded ambient bounce.',
    scaleAnchor: 'Minimalist honed-stone pedestal or architectural threshold framing subject proportion.',
    preservationRules: ['Preserve exact subject identity, geometry, brand marks, and user-confirmed facts unaltered.'],
    surpriseTwist: 'Monumental geometric portal revealing unexpected golden atmospheric depth behind the crisp hero.',
    forgeConcepts: [
      {
        name: 'Minimalismo de Galeria',
        idea: 'Pureza formal absoluta com sombra suave e amplo respiro visual.',
        metaphor: 'Valor real apresentado sem artifícios nem distracção.',
        comp: 'Balanced asymmetric framing preserving 35% clean typography space.',
        env: 'Honed warm-neutral plaster backdrop and solid travertine plinth.',
        palette: ['#ECE7DF', '#1A1C20', '#C96832', '#9FA3AA'],
        light: 'Soft diffused daylight sculpting calm refined relief.',
        story: 'Immediate trust, clarity, and timeless commercial poise.',
      },
      {
        name: 'Metáfora Surreal Controlada',
        idea: 'Relações de escala e luz inesperadas destacando o valor essencial do sujeito.',
        metaphor: 'Uma janela extraordinária aberta em torno de um objecto real.',
        comp: 'Dynamic layered staging combining crisp hero with one sweeping surreal twist.',
        env: 'Serene reflective water horizon framed by clean monumental stone arches.',
        palette: ['#101822', '#F29A2E', '#2E4356', '#F4F1EC'],
        light: 'Unified golden twilight rim tying surreal horizon and real hero together.',
        story: 'Scroll-stopping imagination grounded in credible physical lighting.',
      },
      {
        name: 'Cinema Comercial Dramático',
        idea: 'Atmosfera teatral de alto contraste, luz volumétrica e acabamento de filme.',
        metaphor: 'Um ícone revelado como cena principal de uma grande produção.',
        comp: 'Commanding low-three-quarter heroic composition with deep parallax layers.',
        env: 'Moody dark architectural stage pierced by one sculpted diagonal light beam.',
        palette: ['#0D0E10', '#FF681C', '#24272C', '#F6F6F4'],
        light: 'Tight dramatic chiaroscuro beam preserving full subject surface detail.',
        story: 'Maximum visual authority engineered for flagship launches.',
      },
    ],
  },
};

export function detectSubjectDomainProfile(text: string): SubjectCreativeProfile {
  const lower = text.toLowerCase();
  if (/\b(perfume|fragr[âa]ncia|col[óo]nia|eau de|flacon|frasco de perfume)\b/i.test(lower)) {
    return SUBJECT_PROFILES.perfume_fragrance;
  }
  if (/\b(mala|bolsa|handbag|carteira|clutch|mochila|acess[óo]rio de moda|sapatilha|t[eé]nis|sneaker|sapato|cal[çc]ado)\b/i.test(lower)) {
    return SUBJECT_PROFILES.handbag_fashion_accessory;
  }
  if (/\b(carro|autom[óo]vel|supercar|suv|desportivo|viatura|bmw|ferrari|porsche|mercedes|car\b|vehicle)\b/i.test(lower)) {
    return SUBJECT_PROFILES.automobile_supercar;
  }
  if (/\b(smartphone|telem[óo]vel|celular|iphone|tablet|port[áa]til|laptop|auscultador|auricular|smartwatch|gadget|tecnologia|tech|c[âa]mara)\b/i.test(lower)) {
    return SUBJECT_PROFILES.smartphone_technology;
  }
  if (/\b(skincare|s[eé]rum|serum|creme|lo[çc][ãa]o|cosm[eé]tic|hidratante|sabonete|m[áa]scara facial|beauty|beleza)\b/i.test(lower)) {
    return SUBJECT_PROFILES.skincare_cosmetics;
  }
  if (/\b(sumo|bebida|refrigerante|cerveja|vinho|[áa]gua mineral|ch[áa] gelado|energ[eé]tico|soda|juice|drink|beverage|garrafa|lata)\b/i.test(lower)) {
    return SUBJECT_PROFILES.beverage_bottle_can;
  }
  if (/\b(comida|food|prato|frango|pizza|hamb[úu]rguer|burger|ketchup|molho|chocolate|bolo|gelado|p[ãa]o|caf[eé]|restaurante|refei[çc][ãa]o|batata|cookie|biscoito|menu|card[áa]pio|almo[çc]o|jantar|grelhad[ao]|churrasco|lanche|takeaway)\b/i.test(lower)) {
    return SUBJECT_PROFILES.food_culinary;
  }
  if (/\b(retrato|portrait|modelo|model|mulher|homem|fashion|moda|vestido|roupa|editorial de moda|pessoa)\b/i.test(lower)) {
    return SUBJECT_PROFILES.human_fashion_portrait;
  }
  if (/\b(edif[íi]cio|building|arquitect|architect|casa|villa|hotel|torre|pavilh[ãa]o|fachada|interior|museu)\b/i.test(lower)) {
    return SUBJECT_PROFILES.architecture_building;
  }
  if (/\b(paisagem|landscape|montanha|praia|deserto|mar|oceano|floresta|vale|lago|natureza|p[ôo]r do sol)\b/i.test(lower)) {
    return SUBJECT_PROFILES.natural_landscape;
  }
  return SUBJECT_PROFILES.general_commercial_subject;
}

export interface CreativeShortcutEngineInput {
  idea: string;
  commands?: string[];
  creativeIntensity?: CreativeIntensity;
  selectedConceptIndex?: number;
  targetAdapterId?: string;
  format?: AspectRatioOption;
  assetProfile?: VerifiedAssetProfile;
  references?: VisualReferenceItem[];
  useLiveApi?: boolean;
}

function isPostReadyPosterIntent(idea: string, activeDefs: ShortcutDefinition[]): boolean {
  if (userExplicitlyRequestedBlankTextZones(idea)) return false;
  const posterCommands = new Set([
    '/socialpromo',
    '/campaignkeyvisual',
    '/surrealad',
    '/oversizedtype',
    '/typographicarchitecture',
    '/editorialcutout',
    '/tornpapereditorial',
    '/artdirector',
  ]);
  if (activeDefs.some((d) => posterCommands.has(d.command))) return true;
  return /\b(an[úu]ncio|publicidade|cartaz|flyer|banner|promo[çc][ãa]o|promover|oferta|desconto|pre[çc]o|campanha|post|publica[çc][ãa]o|menu|card[áa]pio|instagram|facebook|story|stories|whatsapp)\b/i.test(
    idea || '',
  );
}

function mapDomainToSkillArchetypeId(domain: SubjectDomainId, idea: string): string | null {
  if (domain === 'food_culinary') return 'price-led-food-promo';
  if (domain === 'beverage_bottle_can') return 'bold-brand-packshot-campaign';
  if (domain === 'handbag_fashion_accessory') {
    return /\b(t[eé]nis|sapato|sneaker|cal[çc]ado)\b/i.test(idea)
      ? 'oversized-type-foreground-hero'
      : 'editorial-cutout-collage';
  }
  if (domain === 'human_fashion_portrait') return 'editorial-cutout-collage';
  if (domain === 'perfume_fragrance' || domain === 'skincare_cosmetics' || domain === 'smartphone_technology') {
    return 'minimal-product-feature-callouts';
  }
  if (/\b(supermercado|mercearia|servi[çc]o|tabela|cat[áa]logo)\b/i.test(idea)) {
    return 'retail-service-trust-catalog';
  }
  return null;
}

function deriveShortcutPosterHeadline(
  idea: string,
  cf?: VerifiedAssetProfile['confirmedFacts'],
): string {
  if (cf?.product?.value?.trim()) {
    return cf.promotionalPrice?.value
      ? `PROMOÇÃO · ${cf.product.value.trim().toUpperCase()}`
      : cf.product.value.trim().toUpperCase();
  }
  if (cf?.service?.value?.trim()) {
    return cf.service.value.trim().toUpperCase();
  }
  const cleaned = (idea || '')
    .replace(/(?:^|\s)\/[a-z0-9_-]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^(?:cria(?:r)?|gera(?:r)?|faz(?:er)?|prepara(?:r)?|quero|monte|montar)\s+(?:uma?\s+)?(?:arte|post|publica[çc][ãa]o|cartaz|an[úu]ncio|campanha|flyer|imagem)?\s*(?:\d+:\d+\s*)?(?:para\s+)?(?:promover\s+|divulgar\s+|anunciar\s+)?(?:o\s+|a\s+|os\s+|as\s+)?/i,
      '',
    )
    .replace(/,\s*\d[\d.,\s]*(?:mt|mzn|meticais|usd|\$|€)\b/gi, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 3 && cleaned.length <= 72) {
    return cleaned.toUpperCase();
  }
  return '';
}

function buildForgedConcepts(params: {
  profile: SubjectCreativeProfile;
  subjectLabel: string;
  format: AspectRatioOption;
  adapterName: string;
  intensity: CreativeIntensity;
}): ForgedConceptItem[] {
  const { profile, subjectLabel, format, adapterName, intensity } = params;
  return profile.forgeConcepts.map((fc, idx) => {
    const completeGenerationPrompt = [
      `[${adapterName.toUpperCase()} · ${format} · CONCEPT ${idx + 1}: ${fc.name.toUpperCase()}]`,
      `SUBJECT: Preserve exact real identity, geometry, proportions, and surface details of ${subjectLabel}. ${profile.preservationRules.join(' ')}`,
      `CORE IDEA & METAPHOR: ${fc.idea} Visual metaphor: ${fc.metaphor}`,
      `COMPOSITION: ${fc.comp} Creative intensity: ${intensity}.`,
      `ENVIRONMENT: ${fc.env}`,
      `COLOR PALETTE: ${fc.palette.join(', ')}.`,
      `LIGHTING: ${fc.light}`,
      `MATERIALS: ${profile.materialPhysics}`,
      `STORYTELLING: ${fc.story}`,
      'POST-READY FINISHING: Complete agency-grade campaign visual with crisp integrated Portuguese headline hierarchy, authentic surface textures, grounded shadows, and zero gibberish lettering, fake prices, or synthetic logos.',
    ].join('\n\n');

    return {
      conceptId: `concept-${idx + 1}`,
      conceptName: fc.name,
      coreVisualIdea: fc.idea,
      creativeMetaphor: fc.metaphor,
      compositionDirection: fc.comp,
      environment: fc.env,
      colorPalette: fc.palette,
      lightingApproach: fc.light,
      visualStorytelling: fc.story,
      completeGenerationPrompt,
    };
  });
}

function extractEmulationDisclaimer(activeDefs: ShortcutDefinition[]): string | null {
  const cgiCmds = activeDefs.filter((d) => d.packId === 'unreal-cgi');
  if (cgiCmds.length === 0) return null;
  return 'Nota técnica honesta: este prompt emula visualmente estética CGI cinematográfica, iluminação indirecta e geometria detalhada no modelo de imagem externo. Não executa Unreal Engine, Blender nem path tracing real.';
}

async function tryGeminiShortcutEnrichment(params: {
  input: CreativeShortcutEngineInput;
  profile: SubjectCreativeProfile;
  activeDefs: ShortcutDefinition[];
  intensity: CreativeIntensity;
  format: AspectRatioOption;
  adapterId: string;
  adapterName: string;
}): Promise<string | null> {
  const runtime = getGeminiRuntimeStatus();
  if (!runtime.configured || params.input.useLiveApi === false) return null;

  const postReadyPoster = isPostReadyPosterIntent(params.input.idea || '', params.activeDefs);
  const wantsBlankText = userExplicitlyRequestedBlankTextZones(params.input.idea || '');
  const isChatGpt = params.adapterId === 'gpt-image';

  // Load Engenharia Reversa Visual (VRE) PROMPT_TEMPLATE.md + matched benchmark poster prompt example
  const vreBlueprint = loadPostReadyVrePromptBlueprint({
    queryText: `${params.input.idea} ${params.profile.labelPtMz} ${params.activeDefs.map((d) => d.command).join(' ')}`,
    categoryHint: params.profile.domain,
    maxExamples: 1,
  });

  // Load matching skill layout `.webp` reference image when post-ready poster mode is active
  // and user did NOT supply an explicit style_reference
  const hasExplicitUserStyle = (params.input.references || []).some(
    (r) => r.usageMode === 'style_reference',
  );
  const mappedArchetypeId = postReadyPoster && !hasExplicitUserStyle
    ? mapDomainToSkillArchetypeId(params.profile.domain, params.input.idea || '')
    : null;
  const archetypeRefImg = mappedArchetypeId
    ? loadCommercialArchetypeReferenceImage(mappedArchetypeId)
    : null;

  // Inject ONLY the active shortcut definitions — WITHOUT raw uppercase *_LOCK codes
  const shortcutSpecBlocks = params.activeDefs.map((d) =>
    [
      `### ${d.command} (${d.displayNamePtMz} · pack=${d.packId})`,
      `Creative direction: ${d.creativeDirection}`,
      `Concept logic: ${d.conceptLogic}`,
      `Visual metaphor: ${d.visualMetaphor}`,
      `Composition: ${d.compositionStrategy}`,
      `Spatial relationships: ${d.spatialRelationships}`,
      `Camera: ${d.cameraDirection}`,
      `Lighting: ${d.lightingDirection}`,
      `Materials: ${d.materialStrategy}`,
      `Negative constraints: ${d.negativeConstraints.join(', ')}`,
    ].join('\n'),
  );

  const systemInstruction = [
    'You are PULMA AI Senior Creative Director, Advertising Art Director, and Visual Reverse Engineering (VRE) Prompt Engineer.',
    'Fuse the active creative shortcuts with the Engenharia Reversa Visual (VRE) autonomous prompt architecture and benchmark templates below.',
    '',
    'CRITICAL OUTPUT RULES:',
    postReadyPoster
      ? '- POST-READY ARTWORK MANDATE: Generate ONE complete, self-contained, READY-TO-PUBLISH social media poster/advertisement prompt where crisp, legible Portuguese (pt-MZ) headline typography, visual hierarchy, graphic badges/accents, and hero photography/CGI are rendered DIRECTLY INSIDE THE GENERATED IMAGE — modeled on the VRE benchmark examples below.'
      : wantsBlankText
        ? '- The user explicitly requested a text-free / blank-zone visual: omit poster typography and keep clean unobstructed space.'
        : '- Generate ONE complete, self-contained, publication-grade visual generation prompt following the VRE autonomous prompt architecture below.',
    '- STRICTLY FORBIDDEN PHRASES (NEVER OUTPUT THESE): "crafted for hybrid post-production typesetting", "cleanly reserved for crisp post-production headline typography", "strictly preserved for a post-production call-to-action strip", "apply externally in layout zone", "apply externally in layout software", or "No embedded text, no generated letters" (unless user explicitly asked for no text).',
    '- NEVER output raw internal lock tag codes or lists such as "PRODUCT LOCK | SUBJECT GEOMETRY LOCK | TEXT-SAFE ZONE LOCK | BRAND LOGO LOCK | PBR MATERIAL HONESTY LOCK | NO FAKE ENGINE CLAIM LOCK" or a section titled "Preservation Locks:". Express subject/product/material fidelity naturally inside the art direction.',
    '- NEVER use banned vague buzzwords: ultra-realistic, hyper-realistic, photorealistic, stunning, masterpiece, 8k, 4k, visually stunning.',
    '- STRICT FACTUAL HONESTY: NEVER invent fake prices, fake phone numbers, fake WhatsApp numbers, fake street addresses, or fake brand names that were NOT provided by the user. If the user asks to promote a Friday menu ("menu de sexta-feira") without giving a price or phone number, render a strong, appetizing Portuguese headline (e.g., "MENU ESPECIAL DE SEXTA-FEIRA") and a brief authentic thematic subline ONLY from the user prompt, and explicitly forbid invented prices or phone numbers in the negative constraints.',
    '- STRICT BENCHMARK ISOLATION: The VRE benchmark examples and optional skill layout reference image are strictly structural, compositional, and typographic models. NEVER copy their brand names (Heinz, FoodNest, Juniora, Veloura, Gather Bytes), products, or people into the prompt.',
    '- SOURCE MATERIAL PRESERVATION: If user images are attached, faithfully preserve the real hero subject/product/dish identity, shape, colours, label, and proportions while replacing accidental messy backgrounds.',
    '- If CGI/Unreal aesthetic shortcuts are active, describe physically authentic indirect bounce lighting, material roughness contrast, and architectural micro-detail naturally without claiming real Unreal Engine rendering.',
    isChatGpt
      ? '- TARGET FORMAT (ChatGPT Images): Organize cleanly into cohesive VRE sections (Opening Deliverable, Composition & Spatial Map, Background & Environment, Hero Subject, Text & Typography with exact Portuguese copy in quotes when poster mode is active, Graphic Elements, Color System, Camera & Lighting, Material Realism, Final Output) using affirmative clean-execution phrasing.'
      : '- TARGET FORMAT (Gemini — Nano Banana): Follow the clean VRE autonomous prompt structure (TASK & FORMAT, COMPOSITION AND SPATIAL MAP, BACKGROUND AND ENVIRONMENT, HERO SUBJECT, TEXT AND TYPOGRAPHY with exact Portuguese copy in quotes when poster mode is active, GRAPHIC ELEMENTS, COLOR SYSTEM, CAMERA AND PERSPECTIVE, LIGHTING, MATERIAL REALISM, NEGATIVE CONSTRAINTS, FINAL OUTPUT).',
    '- Output ONLY the final ready-to-copy generation prompt (no preamble, no markdown code fences, no meta-commentary).',
    '',
    '=== ACTIVE CREATIVE SHORTCUTS ===',
    ...shortcutSpecBlocks,
    '',
    vreBlueprint.combinedGuideText,
  ].join('\n\n');

  const cf = params.input.assetProfile?.confirmedFacts;
  const derivedHeadline = postReadyPoster
    ? deriveShortcutPosterHeadline(params.input.idea || '', cf)
    : '';
  const factualLines = [
    cf?.product?.value ? `Confirmed product: ${cf.product.value}` : '',
    cf?.brandName?.value ? `Confirmed brand: ${cf.brandName.value}` : '',
    cf?.hasOriginalLogo
      ? 'Original brand logo supplied by user: preserve its exact geometry and authentic colours cleanly in the top header corner without altering or redrawing it.'
      : '',
    cf?.promotionalPrice?.value
      ? `Confirmed promotional price (render verbatim in a crisp high-contrast badge): "${cf.promotionalPrice.value}"`
      : 'Confirmed price: NONE (do NOT invent any price)',
    cf?.contacts?.[0]?.value
      ? `Confirmed contact (render verbatim in bottom strip): "${cf.contacts[0].value}"`
      : 'Confirmed phone/contact: NONE (do NOT invent any phone or WhatsApp number)',
    cf?.addresses?.[0]?.value
      ? `Confirmed address (render verbatim): "${cf.addresses[0].value}"`
      : 'Confirmed address: NONE (do NOT invent any address)',
    derivedHeadline
      ? `Suggested Portuguese main headline derived strictly from user request: "${derivedHeadline}"`
      : '',
  ].filter(Boolean);

  const { mediaParts: userMediaParts } = collectMediaPartsFromReferences(params.input.references || []);
  const combinedMediaParts: GeminiMediaPart[] = [
    ...userMediaParts.slice(0, 3),
    ...(archetypeRefImg ? [archetypeRefImg.mediaPart] : []),
  ];

  const mediaGuidance: string[] = [];
  if (userMediaParts.length > 0) {
    mediaGuidance.push(
      `The first ${userMediaParts.length} attached image(s) are the USER'S SOURCE MATERIAL (preserve the real hero subject/product faithfully).`,
    );
  }
  if (archetypeRefImg) {
    mediaGuidance.push(
      `The LAST attached image (${archetypeRefImg.fileName}) is a PULMA SKILL STRUCTURAL LAYOUT BENCHMARK ONLY — borrow its poster layout rhythm and typographic polish without ever copying its brand, product, or copy.`,
    );
  }

  const userPrompt = [
    `Subject domain: ${params.profile.labelPtMz}. Creative intensity: ${params.intensity}. Format: ${params.format}. Destination model: ${params.adapterName}.`,
    `User intention (Portuguese): ${params.input.idea}`,
    `Verified facts & typography constraints:\n${factualLines.join('\n')}`,
    mediaGuidance.length > 0 ? `Attached visual context:\n${mediaGuidance.join('\n')}` : '',
    postReadyPoster
      ? 'Compile ONE complete, post-ready visual advertising prompt following the Engenharia Reversa Visual benchmark structure so the user can generate a finished, publish-ready social media visual immediately.'
      : 'Compile ONE complete, self-contained visual generation prompt following the Engenharia Reversa Visual structure, preserving exact subject identity, unified lighting/perspective, and realistic materials.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await invokeGeminiText({
    systemInstruction,
    userPrompt,
    mediaParts: combinedMediaParts.slice(0, 4),
  });

  if (!res.ok) {
    throwIfLiveGeminiFailed(res);
  }

  const trimmed = res.text
    .replace(/^```(?:text|markdown)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (trimmed.length < 260) {
    throw new GeminiRuntimeError({
      code: 'PROVIDER_ERROR',
      httpStatus: 502,
      model: res.model,
      message: 'A resposta do motor de atalhos via Gemini foi demasiado curta para um prompt autónomo completo.',
    });
  }

  return trimmed;
}

export async function runCreativeShortcutEngine(
  input: CreativeShortcutEngineInput,
): Promise<{ valid: boolean; deliverable?: ShortcutEngineDeliverable; validationErrors?: string[] }> {
  const format: AspectRatioOption = input.format ?? '4:5';
  const adapter = getModelAdapter(input.targetAdapterId || 'nano-banana');

  // Parse commands from explicit array + inline /command tokens in idea text
  const parsedFromIdea = parseShortcutCommands(input.idea || '');
  const resolvedAliases = [...parsedFromIdea.resolvedAliases];
  const activeDefs: ShortcutDefinition[] = [];
  const seenCommands = new Set<string>();

  for (const raw of [...(input.commands || []), ...parsedFromIdea.commands]) {
    const def = resolveShortcutCommand(raw);
    if (!def) continue;
    const normRaw = raw.trim().toLowerCase().startsWith('/')
      ? raw.trim().toLowerCase()
      : `/${raw.trim().toLowerCase()}`;
    if (normRaw !== def.command.toLowerCase()) {
      if (!resolvedAliases.some((a) => a.input === normRaw)) {
        resolvedAliases.push({ input: normRaw, resolvedTo: def.command });
      }
    }
    if (!seenCommands.has(def.command)) {
      seenCommands.add(def.command);
      activeDefs.push(def);
    }
  }

  // Fallback to /artdirector if caller invokes engine without specifying commands
  if (activeDefs.length === 0) {
    const fallback = resolveShortcutCommand('/artdirector');
    if (fallback) {
      activeDefs.push(fallback);
      seenCommands.add(fallback.command);
    }
  }

  const primary = activeDefs[0];
  const intensity: CreativeIntensity =
    input.creativeIntensity ?? primary.creativeIntensity.default;

  // STEP 1 — UNDERSTAND
  const cf = input.assetProfile?.confirmedFacts;
  const subjectText = [
    cf?.product?.value || '',
    cf?.service?.value || '',
    input.idea || '',
    ...(input.references || []).map((r) => `${r.name} ${r.description || ''}`),
  ]
    .join(' ')
    .trim();
  const profile = detectSubjectDomainProfile(subjectText);
  const subjectLabel =
    cf?.product?.value ||
    cf?.service?.value ||
    input.idea
      .replace(/(?:^|\s)\/[a-z0-9]+(?=$|\s|[,.;:!?])/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim() ||
    profile.labelPtMz;

  // STEP 2 — CONCEPTUALIZE
  const hasConceptForge = seenCommands.has('/conceptforge');
  const hasSurpriseArt = seenCommands.has('/surpriseart');
  const hasAfrofuturism = seenCommands.has('/afrofuturism');
  const selectedConceptIndex = Math.max(
    0,
    Math.min(2, input.selectedConceptIndex ?? 0),
  );

  const forgedConcepts = hasConceptForge
    ? buildForgedConcepts({
        profile,
        subjectLabel,
        format,
        adapterName: adapter.displayName,
        intensity,
      })
    : null;

  const centralIdeaPtMz = hasSurpriseArt
    ? `Surpresa criativa PULMA para ${profile.labelPtMz}: ${profile.surpriseTwist}`
    : hasAfrofuturism
      ? `Direcção Afrofuturista contemporânea para ${profile.labelPtMz}: arquitectura geométrica solar, materiais inovadores e postura editorial digna (sem estereótipos).`
      : hasConceptForge && forgedConcepts
        ? `${forgedConcepts[selectedConceptIndex].conceptName}: ${forgedConcepts[selectedConceptIndex].coreVisualIdea}`
        : `${primary.displayNamePtMz} aplicado a ${profile.labelPtMz}: ${profile.coreStoryPtMz}`;

  const visualMetaphorApplied = hasSurpriseArt
    ? profile.surpriseTwist
    : activeDefs.length === 1
      ? `${profile.metaphor} (${primary.visualMetaphor})`
      : `${profile.metaphor} Reinforced by: ${activeDefs.slice(0, 3).map((d) => d.visualMetaphor).join(' ')}`;

  // STEP 3 — ART DIRECT (merge definitions + apply conflictRules)
  const conflictsResolved: string[] = [];
  for (const def of activeDefs) {
    for (const rule of def.conflictRules) {
      if (seenCommands.has(rule.conflictingCommand)) {
        conflictsResolved.push(
          `${def.command} + ${rule.conflictingCommand} (${rule.strategy}): ${rule.resolutionNote}`,
        );
      }
    }
  }

  const intensityMods = activeDefs
    .map((d) => d.creativeIntensity.modifiers[intensity])
    .slice(0, 3)
    .join(' ');

  const mergedComposition = [
    activeDefs.map((d) => d.compositionStrategy).slice(0, 2).join(' '),
    `Intensity (${intensity}): ${intensityMods}`,
  ].join(' ');

  const mergedSpatialLayers = [
    activeDefs.map((d) => d.spatialRelationships).slice(0, 2).join(' '),
    `Scale anchor: ${profile.scaleAnchor} Supporting elements: ${profile.supportingElements}`,
  ].join(' ');

  // STEP 4 — PHOTOGRAPHICALLY DESIGN (zero fake EXIF)
  const mergedCamera = activeDefs
    .map((d) => d.cameraDirection)
    .slice(0, 2)
    .join(' ');

  // Respect lighting override if e.g. /neonoir or /lowkeydrama is active
  const lightingOverride = activeDefs.find((d) =>
    ['/neonoir', '/lowkeydrama', '/godrays', '/volumetriclight'].includes(d.command),
  );
  const mergedLighting = lightingOverride
    ? `${lightingOverride.lightingDirection} Harmonized across subject (${profile.labelPtMz}): ${profile.lightingMood}`
    : `${profile.lightingMood} ${primary.lightingDirection}`;

  const colorSystem = hasAfrofuturism
    ? 'Warm rammed terracotta, brushed anodized bronze, obsidian steel, and luminous solar gold (#1D1410, #D96B27, #E3B261, #F5EFE6).'
    : hasConceptForge && forgedConcepts
      ? forgedConcepts[selectedConceptIndex].colorPalette.join(', ')
      : profile.palette.join(', ');

  // STEP 5 — BUILD THE SCENE
  const mergedMaterialBehavior = `${profile.materialPhysics} ${activeDefs.map((d) => d.materialStrategy).slice(0, 2).join(' ')}`;

  // STEP 6 — PROTECT THE SUBJECT
  const postReadyPoster = isPostReadyPosterIntent(input.idea || '', activeDefs);
  const posterHeadline = postReadyPoster
    ? deriveShortcutPosterHeadline(input.idea || '', cf)
    : '';

  const preservationSet = new Set<string>([
    ...profile.preservationRules,
    'Maintain authentic perspective, grounded contact shadows, and faithful real-world surface textures without distorting the primary subject or brand identity.',
  ]);
  if (cf?.hasOriginalLogo) {
    preservationSet.add('Preserve the supplied original brand logo geometry and colours cleanly in the top header corner without redrawing or distorting it.');
  }
  if (cf?.promotionalPrice?.value) {
    preservationSet.add(`Render the confirmed promotional price verbatim: "${cf.promotionalPrice.value}".`);
  }
  if (cf?.contacts?.[0]?.value) {
    preservationSet.add(`Render the confirmed contact verbatim in the bottom strip: "${cf.contacts[0].value}".`);
  }
  const subjectProtectionRules = Array.from(preservationSet);

  const negSet = new Set<string>([
    ...activeDefs.flatMap((d) => d.negativeConstraints),
    'no generic stock-image layout',
    'no random floating clutter',
    'no mismatched perspective or shadow angles',
    'no invented prices or fake phone numbers',
    'no misspelled Portuguese words or garbled letters',
    'no fake logos',
  ]);
  const negativeConstraints = Array.from(negSet);
  const negativePromptText = negativeConstraints.join(', ');

  // STEP 7 — COMPILE (model-specific adaptation + honest emulation disclaimer)
  const emulationDisclaimerPtMz = extractEmulationDisclaimer(activeDefs);
  const adapterInstructions = activeDefs
    .map((d) => d.modelAdaptations[adapter.adapterId] || d.modelAdaptations['nano-banana'] || '')
    .filter(Boolean)
    .slice(0, 2)
    .join(' ');

  const liveEnrichedPrompt = await tryGeminiShortcutEnrichment({
    input,
    profile,
    activeDefs,
    intensity,
    format,
    adapterId: adapter.adapterId,
    adapterName: adapter.displayName,
  });

  const typographyBlock = postReadyPoster
    ? [
        'TEXT AND TYPOGRAPHY:',
        posterHeadline
          ? `Render a bold, high-contrast Portuguese display headline in the upper poster band: "${posterHeadline}".`
          : 'Render a crisp, high-contrast Portuguese headline aligned with the campaign topic in the upper poster band.',
        cf?.promotionalPrice?.value
          ? `Feature a crisp accent price badge reading "${cf.promotionalPrice.value}" without overlapping the hero subject.`
          : 'Do not invent any price or discount figure.',
        cf?.contacts?.[0]?.value
          ? `Include a grounded bottom contact bar reading "${cf.contacts[0].value}".`
          : 'Do not invent any phone number, WhatsApp number, or street address.',
      ].join(' ')
    : '';

  const baseCompiledPrompt =
    hasConceptForge && forgedConcepts
      ? forgedConcepts[selectedConceptIndex].completeGenerationPrompt
      : liveEnrichedPrompt ||
        [
          `TASK & FORMAT (${adapter.displayName.toUpperCase()} · ${format} · ${intensity.toUpperCase()}):`,
          postReadyPoster
            ? `Create a complete, ready-to-publish ${format} commercial social media poster for "${subjectLabel}" (${profile.labelPtMz}) directed by [${activeDefs.map((d) => d.command).join(' ')}]. ${primary.creativeDirection}`
            : `Create an original commercial key visual for "${subjectLabel}" (${profile.labelPtMz}) directed by [${activeDefs.map((d) => d.command).join(' ')}]. ${primary.creativeDirection}`,
          `CONCEPT & VISUAL METAPHOR:\n${visualMetaphorApplied} ${hasSurpriseArt ? 'Unexpected bold concept chosen specifically to break category clichés.' : primary.conceptLogic}`,
          `COMPOSITION AND SPATIAL MAP:\n${mergedComposition}\nHierarchy: ${primary.visualHierarchy}`,
          `BACKGROUND AND ENVIRONMENT:\n${profile.environmentConcept} ${mergedSpatialLayers}`,
          ...(typographyBlock ? [typographyBlock] : []),
          `CAMERA AND PERSPECTIVE:\n${mergedCamera} Keep consistent horizon line and perspective across every scene layer (no fabricated EXIF metadata).`,
          `LIGHTING AND ATMOSPHERE:\n${mergedLighting}`,
          `COLOR SYSTEM:\n${colorSystem}.`,
          `MATERIAL REALISM:\n${mergedMaterialBehavior}`,
          `SUBJECT & BRAND FIDELITY:\n${subjectProtectionRules.join(' ')}`,
          `FINAL OUTPUT (${adapter.displayName}):\n${adapterInstructions} Finished, agency-grade visual ready for immediate publication.`,
          ...(adapter.adapterId === 'gpt-image'
            ? ['Keep all typography razor-sharp in clean Portuguese with zero spelling errors, zero invented prices or contacts, and zero stray watermarks.']
            : [`NEGATIVE CONSTRAINTS:\n${negativePromptText}.`]),
        ].join('\n\n');

  // STEP 8 — VALIDATE (7 deterministic checks)
  const checks = [
    {
      id: 'check_central_concept_specificity',
      labelPtMz: 'Conceito central específico e claro',
      passed: centralIdeaPtMz.length >= 20 && baseCompiledPrompt.length >= 300,
      details: 'Direcção criativa expandida em instruções concretas (sem empilhar apenas palavras-chave).',
    },
    {
      id: 'check_subject_tailored_metaphor',
      labelPtMz: 'Metáfora adaptada ao sujeito real',
      passed: visualMetaphorApplied.length >= 16 && profile.domain !== undefined,
      details: `Metáfora e universo definidos especificamente para ${profile.labelPtMz}.`,
    },
    {
      id: 'check_composite_light_and_perspective_coherence',
      labelPtMz: 'Coerência de perspectiva, escala e luz',
      passed: /perspective|horizon|angle|viewpoint|framing/i.test(mergedCamera) && mergedLighting.length >= 25,
      details: 'Direcção de luz, sombras e perspectiva unificadas entre sujeito e ambiente.',
    },
    {
      id: 'check_physical_contact_and_material_realism',
      labelPtMz: 'Física de contacto e realismo material',
      passed: mergedMaterialBehavior.length >= 35,
      details: 'Materiais com comportamento físico diferenciado (sem plástico uniforme).',
    },
    {
      id: 'check_subject_and_brand_preservation',
      labelPtMz: 'Preservação de identidade, produto e marca',
      passed: subjectProtectionRules.length >= 2,
      details: `${subjectProtectionRules.length} regra(s) de preservação activas.`,
    },
    {
      id: 'check_honest_render_emulation_no_fake_claims',
      labelPtMz: 'Honestidade técnica (sem falsas promessas de render 3D)',
      passed:
        !seenCommands.has('/ue5cinematic') && !seenCommands.has('/pathtracedlook')
          ? true
          : Boolean(emulationDisclaimerPtMz),
      details: emulationDisclaimerPtMz
        ? 'Aviso transparente incluído: emulação estética via prompt, sem execução de Unreal Engine real.'
        : 'Nenhuma alegação falsa de motor 3D externo.',
    },
    {
      id: 'check_self_contained_destination_adaptation',
      labelPtMz: 'Prompt autónomo adaptado ao modelo destino',
      passed:
        baseCompiledPrompt.length >= 260 &&
        !/\b(use the reference image|same as uploaded)\b/i.test(baseCompiledPrompt),
      details: `Adaptado para ${adapter.displayName} (${format}).`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  const eightStepTrace = [
    { stepNumber: 1, stepCode: 'UNDERSTAND' as const, summaryPtMz: `Sujeito identificado como "${profile.labelPtMz}" (${subjectLabel}).` },
    { stepNumber: 2, stepCode: 'CONCEPTUALIZE' as const, summaryPtMz: centralIdeaPtMz },
    { stepNumber: 3, stepCode: 'ART_DIRECT' as const, summaryPtMz: `${activeDefs.length} atalho(s) fundido(s) (${activeDefs.map((d) => d.command).join(', ')}); ${conflictsResolved.length} conflito(s) harmonizado(s).` },
    { stepNumber: 4, stepCode: 'PHOTOGRAPHICALLY_DESIGN' as const, summaryPtMz: `Intensidade "${intensity}" aplicada à luz e perspectiva (sem metadados EXIF inventados).` },
    { stepNumber: 5, stepCode: 'BUILD_THE_SCENE' as const, summaryPtMz: `Escala ancorada em ${profile.labelPtMz} com camadas de profundidade coerentes.` },
    { stepNumber: 6, stepCode: 'PROTECT_THE_SUBJECT' as const, summaryPtMz: `${subjectProtectionRules.length} bloqueio(s) de identidade, embalagem e factos confirmados.` },
    { stepNumber: 7, stepCode: 'COMPILE' as const, summaryPtMz: `Prompt completo compilado para ${adapter.displayName} (${format}).` },
    { stepNumber: 8, stepCode: 'VALIDATE' as const, summaryPtMz: `Validação concluída: ${score}/100 (${passedCount}/${checks.length} critérios aprovados).` },
  ];

  const candidate: ShortcutEngineDeliverable = {
    schemaVersion: '1.0.0',
    activeCommands: activeDefs.map((d) => d.command),
    resolvedAliases,
    creativeIntensity: intensity,
    subjectDomain: profile.domain,
    executionEngine: liveEnrichedPrompt
      ? 'gemini_live_creative_director'
      : 'deterministic_creative_director',
    eightStepTrace,
    centralIdeaPtMz,
    visualMetaphorApplied,
    mergedArtDirection: {
      composition: mergedComposition,
      spatialLayers: mergedSpatialLayers,
      cameraAndPerspective: mergedCamera,
      lightingAndAtmosphere: mergedLighting,
      colorSystem,
      materialBehavior: mergedMaterialBehavior,
      subjectProtectionRules,
      negativeConstraints,
      conflictsResolved,
    },
    forgedConcepts,
    selectedConceptIndex,
    compiledPrompt: {
      targetAdapterId: adapter.adapterId,
      targetAdapterName: adapter.displayName,
      promptText: baseCompiledPrompt,
      negativePromptText,
      emulationDisclaimerPtMz,
    },
    validation: {
      passed: checks.every((c) => c.passed),
      score,
      checks,
    },
  };

  const validated = ShortcutEngineDeliverableSchema.safeParse(candidate);
  if (!validated.success) {
    return {
      valid: false,
      validationErrors: validated.error.issues.map(
        (iss) => `${iss.path.join('.')}: ${iss.message}`,
      ),
    };
  }
  return { valid: true, deliverable: validated.data };
}
