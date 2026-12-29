import {
  DirectorSceneSchema,
  GlobalContinuityDocSchema,
  type DirectorScene,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredCreativeBrief,
  type StructuredVisualDNA,
  type VideoDirectorMode,
} from '../../src/schemas/videoDirectorSchema';

export function buildGlobalContinuityDoc(input: {
  projectId: string;
  mode: VideoDirectorMode;
  visualDNA: StructuredVisualDNA;
  brief: StructuredCreativeBrief;
  stopMotionSpec: StopMotionSpecification | null;
}): GlobalContinuityDoc {
  const doc: GlobalContinuityDoc = {
    projectId: input.projectId,
    subjectLock: input.visualDNA.subjectIdentity,
    wardrobeOrPackagingLock: input.visualDNA.preservationConstraints[0] || `Preservar geometria e acabamentos de "${input.brief.productOrSubject}".`,
    colourTemperatureKelvin: input.mode === 'stop_motion' ? '3200K tungsténio constante (sem flicker)' : '3200K–4500K travado entre cenas',
    keyLightDirection: input.mode === 'stop_motion' ? '45° esquerda rasante com rim posterior âmbar oposto' : 'Lateral esquerda constante com recorte traseiro direito',
    environmentAndHorizonLock: input.stopMotionSpec
      ? input.stopMotionSpec.physicalEnvironment
      : input.visualDNA.environment,
    lensSetSignature: input.mode === 'cinematography'
      ? 'Anamórfica 40mm T2.0 / 65mm T2.8 (flare âmbar controlado)'
      : input.mode === 'stop_motion'
        ? 'Macro 50mm / 85mm f/4–f/5.6 (rig de tripé pesado)'
        : 'Prime comercial 50mm / 65mm / 85mm macro f/4–f/5.6',
    materialAndTextureLock: input.stopMotionSpec ? input.stopMotionSpec.materials : input.visualDNA.materials,
    transitionGrammar: input.stopMotionSpec
      ? input.stopMotionSpec.transitionLogic
      : 'Match-cut direccional por forma/cor e corte em acção preservando eixo de 180°.',
  };

  return GlobalContinuityDocSchema.parse(doc);
}

export function buildStoryboardScenes(input: {
  projectId: string;
  projectName: string;
  mode: VideoDirectorMode;
  intention: string;
  format: string;
  sceneCount: number;
  totalDurationSec: number;
  maxClipDurationSec: number;
  visualDNA: StructuredVisualDNA;
  brief: StructuredCreativeBrief;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
  referenceThumbnails: string[];
  fallbackThumb: string;
}): DirectorScene[] {
  const count = Math.max(2, Math.min(8, input.sceneCount));
  const perClip = Math.max(
    2,
    Math.min(input.maxClipDurationSec, Math.round(input.totalDurationSec / count)),
  );
  const domBase = input.visualDNA.colourPalette.dominant[0]?.hex || '#0D0E10';
  const domAccent = input.visualDNA.colourPalette.dominant[1]?.hex || '#FF681C';
  const isStop = Boolean(input.stopMotionSpec);
  const isMotion = input.mode === 'motion_design';

  const beats = [
    {
      title: 'Gancho Sensorial de Abertura',
      purpose: 'Captar atenção nos primeiros 2 segundos revelando textura, luz e escala do universo visual.',
      shotSize: 'Plano Macro / Grande Plano Detalhe',
      angle: 'Picado controlado (20°–25°)',
      movement: isStop ? 'Push-in rígido em tripé travado (4% ao longo do plano)' : 'Dolly-in motorizado suave de 15 cm',
      lens: isStop ? 'Macro 50mm f/4 (nitidez táctil sem distorção)' : input.mode === 'cinematography' ? 'Anamórfica 40mm T2.0' : 'Macro 85mm f/4',
      action: isStop
        ? `Os elementos de papel e argila abrem-se frame a frame revelando texturas artesanais que preparam a entrada de ${input.brief.productOrSubject}.`
        : isMotion
          ? `Camadas geométricas escuras e arestas ${domAccent} aceleram em curva cubic-bezier(0.22,1,0.36,1) estabelecendo a tensão de marca.`
          : `Luz lateral entra progressivamente sobre os materiais principais revelando micro-texturas físicas de ${input.brief.productOrSubject}.`,
      transition: isStop
        ? 'Match-cut físico através de dobra ou pétala de papel para o plano seguinte.'
        : 'Corte em acção seguindo o vector de entrada luminosa.',
      sound: isStop
        ? 'Foley táctil ASMR (farfalhar seco de papel 300g, toque macio em argila) sincronizado aos passos de 12fps.'
        : 'Textura ambiente quente de baixa frequência e subtil crescendo no movimento inicial.',
    },
    {
      title: 'Prova Material & Construção',
      purpose: 'Demonstrar autenticidade física, densidade e rigor construtivo do sujeito ou produto.',
      shotSize: 'Plano Médio Curto',
      angle: 'Frontal ao nível do sujeito (0°)',
      movement: isStop ? 'Slider motorizado rígido lateral de 10 cm (estável)' : 'Travelling lateral preciso de baixa velocidade',
      lens: isStop ? 'Macro 85mm f/4.5' : 'Prime 65mm f/4',
      action: isStop
        ? `Objectos secundários em substituição controlada (object replacement) orbitam e encaixam com pequenas pausas de 4 frames em torno do eixo central.`
        : isMotion
          ? `Formas translúcidas em vidro fumado atravessam os planos Z convergindo numa silhueta nítida central.`
          : `Detalhe de interacção física (condensação, reflexo especular ou gesto controlado) evidencia a qualidade real de ${input.brief.productOrSubject}.`,
      transition: 'Continuação direccional convergindo para a silhueta herói.',
      sound: isStop
        ? 'Percussão seca em madeira e micro-cliques precisos alinhados ao ritmo de substituição.'
        : 'Detalhe diegético limpo (vidro, movimento de tecido ou ar) com acento rítmico subtil.',
    },
    {
      title: 'Revelação Herói',
      purpose: 'Entregar máxima legibilidade geométrica e impacto comercial ao sujeito principal.',
      shotSize: 'Plano Médio Herói',
      angle: 'Ligeiro contra-picado heróico (-6°)',
      movement: isStop ? 'Tripé travado com micro recuo controlado (3%)' : 'Aproximação contida travando em estabilidade firme',
      lens: 'Prime 65mm f/5.6 (foco de ponta a ponta no sujeito)',
      action: isStop
        ? `Camadas de papel afastam-se lateralmente revelando ${input.brief.productOrSubject} em destaque absoluto sobre a base escura com sombras de contacto sólidas.`
        : `${input.brief.productOrSubject} ocupa o terço central em ${input.format}, esculpido por luz de recorte ${domAccent} sobre fundo ${domBase} limpo.`,
      transition: 'Corte limpo preservando o eixo frontal para o plano de assinatura.',
      sound: isStop
        ? 'Abertura seca de papel seguida de impacto acústico quente e pausa limpa.'
        : 'Nota harmónica definida sublinhando a revelação principal do produto.',
    },
    {
      title: 'Assinatura & Espaço de Marca',
      purpose: 'Consolidar memorabilidade com 35% de espaço negativo livre para logótipo e CTA na pós-produção.',
      shotSize: 'Plano Aberto Equilibrado',
      angle: 'Frontal nivelado (0°)',
      movement: 'Câmara fixa absoluta em tripé (zero drift)',
      lens: 'Prime 50mm f/5.6',
      action: isStop
        ? `A composição artesanal estabiliza definitivamente; uma única peça de papel ${domAccent} repousa e segura-se em hold estável nos últimos 2 segundos.`
        : `Composição final estável com ${input.brief.productOrSubject} ancorado na metade inferior e terço superior completamente desobstruído (${domBase}) para texto.`,
      transition: 'Hold estável de 1.5s para leitura e fade controlado.',
      sound: 'Resolução musical curta e decaimento suave até silêncio limpo.',
    },
    {
      title: 'Reforço Sensorial Secundário',
      purpose: 'Destacar um segundo detalhe de diferenciação antes do fecho comercial.',
      shotSize: 'Plano Detalhe Close-Up',
      angle: 'Lateral a 30° mantendo eixo de 180°',
      movement: 'Órbita curta de 10° em rig estabilizado',
      lens: 'Macro 100mm f/4',
      action: `Sublinhar micro-detalhe superficial e resposta óptica de luz quente (${domAccent}) sobre ${input.brief.productOrSubject}.`,
      transition: 'Match-cut de aresta luminosa.',
      sound: 'Ponte sonora rítmica discreta conduzindo ao clímax.',
    },
    {
      title: 'Profundidade & Contexto',
      purpose: 'Criar respiro rítmico e sofisticação espacial dentro do mesmo estúdio.',
      shotSize: 'Plano Conjunto em Profundidade',
      angle: 'Três-quartos (15°)',
      movement: 'Recuo axial lento (pull-back controlado)',
      lens: 'Prime 35mm f/4',
      action: `Planos frontais desfocados enquadram ${input.brief.productOrSubject} preservando a mesma temperatura Kelvin e geometria da maquete/estúdio.`,
      transition: 'Corte suave no pico do recuo.',
      sound: 'Ambiência quente estendida com leve abertura estéreo.',
    },
  ];

  const scenes: DirectorScene[] = [];
  for (let i = 0; i < count; i++) {
    const template =
      i === count - 1
        ? beats[3]
        : i === 0
          ? beats[0]
          : i === 1
            ? beats[1]
            : i === count - 2
              ? beats[2]
              : beats[4 + ((i - 2) % 2)];

    const thumb = input.referenceThumbnails[i % Math.max(1, input.referenceThumbnails.length)] || input.fallbackThumb;

    const scene: DirectorScene = {
      sceneId: `${input.projectId}-sc-${String(i + 1).padStart(2, '0')}`,
      sceneNumber: i + 1,
      sceneTitle: template.title,
      narrativePurpose: template.purpose,
      durationSec: perClip,
      environment: input.continuity.environmentAndHorizonLock,
      subject: `${input.brief.productOrSubject} (${input.continuity.subjectLock})`,
      action: template.action,
      composition:
        i === count - 1
          ? `Formato ${input.format}: sujeito ancorado na base/terço inferior com 35% de espaço negativo superior limpo em ${domBase}.`
          : `Formato ${input.format}: equilíbrio figura-fundo com contraste ${input.visualDNA.colourPalette.contrastRatio} e separação nítida do plano traseiro.`,
      shotSize: template.shotSize,
      cameraAngle: template.angle,
      cameraMovement: template.movement,
      lensCharacteristics: template.lens,
      lighting: `${input.continuity.colourTemperatureKelvin}; direcção ${input.continuity.keyLightDirection}; acento rim em ${domAccent}.`,
      materialDetails: input.continuity.materialAndTextureLock,
      animationMethod: isStop
        ? `${input.stopMotionSpec!.frameToFrameBehavior} ${input.stopMotionSpec!.objectMovement}`
        : isMotion
          ? 'Interpolação de keyframes com curva cubic-bezier(0.22, 1, 0.36, 1) e parallax Z.'
          : 'Acção física contínua e realista de estúdio sem morphing artificial.',
      transition: i === count - 1 ? 'Hold final estável (1.5s) e fade-out controlado.' : template.transition,
      continuityRequirements: `Partilha obrigatoriamente GlobalContinuityDoc (${input.continuity.projectId}): ${input.continuity.wardrobeOrPackagingLock} Luz travada em ${input.continuity.colourTemperatureKelvin}. ${i === 0 ? 'Estabelece âncora de cor e escala.' : `Alinhar estado inicial ao frame final da Cena ${String(i).padStart(2, '0')}.`}`,
      soundDirection: template.sound,
      thumbnailUrl: thumb,
    };

    scenes.push(DirectorSceneSchema.parse(scene));
  }

  return scenes;
}
