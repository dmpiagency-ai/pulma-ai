import {
  StopMotionSpecificationSchema,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../src/schemas/videoDirectorSchema';

export function buildStopMotionSpecification(input: {
  intention: string;
  answers: Record<string, string>;
  visualDNA: StructuredVisualDNA;
}): StopMotionSpecification {
  const chosenMaterial =
    input.answers.material ||
    (/papel|paper/i.test(input.intention) && /argila|clay/i.test(input.intention)
      ? 'Argila polimérica fosca esculpida à mão combinada com papel algodão 300g recortado em camadas'
      : /papel|paper/i.test(input.intention)
        ? 'Papel algodão pigmentado 280–350gsm em relevo recortado e cartão mate estruturado'
        : /argila|clay|plasticina/i.test(input.intention)
          ? 'Plasticina e argila fosca de baixa reflectância com marcas subtis de escultura manual'
          : 'Miniatura física artesanal combinando papel fosco 300g, madeira tratada e elementos esculpidos mate');

  const cadence =
    input.answers.cadencia ||
    (/15\s*fps/i.test(input.intention) ? '15fps comercial controlado' : '12fps artesanal (em twos a 24fps)');

  const scale = input.answers.escala || 'Maquete tabletop à escala 1:3 sobre ardósia natural escura';

  const spec: StopMotionSpecification = {
    materials: `${chosenMaterial}. Acabamento rigorosamente fosco com micro-textura táctil (fibras visíveis no papel, marcas subtis de polegar na argila) e ausência de brilho plástico CGI.`,
    physicalEnvironment: `${scale}. Cenário fechado em estúdio escuro (${input.visualDNA.colourPalette.dominant[0].hex}) com camadas físicas em profundidade e suportes invisíveis fora de quadro.`,
    objectMovement:
      'Deslocamento incremental por passos medidos com leve peso físico, antecipação de 2 frames antes de saltos/aberturas e substituição controlada (object replacement) para pétalas, cortes ou gotas.',
    frameToFrameBehavior: `Cadência discreta ${cadence} preservando micro-boil táctil subtil em arestas artesanais. Proibida interpolação digital optical-flow ou motion blur de 60fps.`,
    cameraStability:
      'Tripé pesado travado com motion-control rígido opcional de baixa amplitude (máx. 4% push-in ou 12cm slider lateral). Zero câmara na mão ou trepidação aleatória.',
    lightingConsistency:
      'Iluminação física LED/DMX travada a 3200K constante (45° esquerda + rim light âmbar posterior), eliminando flicker de exposição e mantendo sombras de contacto sólidas coladas à base.',
    intendedAnimationRhythm:
      'Alternância deliberada entre rajadas curtas de revelação (6–10 frames em movimento) e pausas estáveis de leitura (holds de 8–16 frames) para impacto publicitário.',
    transitionLogic:
      'Transições físicas dentro da própria maquete: cortinas de papel recortado a abrir/fechar, match-cut de silhueta em ardósia e rotação discreta entre planos mantendo eixo constante.',
  };

  return StopMotionSpecificationSchema.parse(spec);
}
