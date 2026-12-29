# Engenharia Reversa Visual — AI Skill Project

**Versão:** 2.0.0  
**Idioma principal:** Português (Moçambique/Portugal)  
**Uso:** agentes multimodais e geradores de prompts para imagem  
**Objetivo:** transformar uma imagem observada num prompt autónomo, específico e tecnicamente estruturado, capaz de reconstruir a composição sem depender da imagem original durante a geração.

## O que está incluído

```text
engenharia-reversa-visual/
├── README.md
├── SKILL.md                       # Skill principal completa
├── AGENT_SYSTEM_PROMPT.md         # Instrução para configurar o agente
├── AGENT_SPEC.md                  # Especificação técnica e contrato do agente
├── PROJECT_INTEGRATION.md         # Guia de integração num projeto de IA
├── QUICK_START.md                 # Arranque rápido
├── CHANGELOG.md
├── schemas/
│   ├── analysis-output.schema.json
│   └── prompt-output.schema.json
├── evaluation/
│   ├── BENCHMARK.md
│   └── SCORING_RUBRIC.md
├── config/
│   └── skill.json                 # Manifesto legível por aplicações
├── workflows/
│   ├── RECREATE.md                # Reconstrução fiel
│   ├── ADAPT.md                   # Adaptação da linguagem visual
│   ├── ANALYZE.md                 # Análise sem geração de prompt
│   └── GENERATOR_ADAPTERS.md      # Adaptação para diferentes famílias de geradores
├── templates/
│   ├── PROMPT_TEMPLATE.md         # Estrutura universal de prompt
│   ├── COMPOSITION_MAP.md         # Mapa espacial e percentagens
│   ├── TEXT_LOCK.md               # Transcrição e controlo tipográfico
│   └── PROMPT_QA.md               # Verificação pré-entrega
└── examples/
    ├── README.md
    ├── 01_HEINZ_NO_MEAL.md
    ├── 02_FOODNEST_SUPERMARKET.md
    ├── 03_JUNIORA_FASHION.md
    ├── 04_SUSPENDED_SNEAKER.md
    ├── 05_VELOURA_BODY_MIST.md
    ├── 06_AMAZING_AROMA.md
    ├── 07_LEOPARD_BAG.md
    ├── 08_BLACK_PANTHER_SOCIAL_BAG.md
    └── 09_VILUC_IPHONE_TURTLE.md
```

## Instalação como skill

### Opção A — Plataforma que suporta `SKILL.md`

1. Descompacte o ZIP.
2. Copie a pasta `engenharia-reversa-visual` para a diretoria de skills do seu agente.
3. Configure o agente para carregar `SKILL.md` como instrução operacional.
4. Mantenha a pasta `examples/` acessível ao agente para consulta de padrões e exemplos.

### Opção B — Campo de instruções de sistema

1. Abra `AGENT_SYSTEM_PROMPT.md`.
2. Copie o conteúdo para as instruções permanentes do agente.
3. Disponibilize `SKILL.md`, `templates/` e `examples/` como ficheiros de conhecimento, caso a plataforma permita.

### Opção C — Projeto de agente multimodal

Use `config/skill.json` como manifesto e implemente o fluxo descrito em `SKILL.md`. A skill não depende de uma API específica e pode ser integrada em qualquer aplicação multimodal que consiga receber/inspecionar imagens e produzir texto.

## Como o agente deve funcionar

1. Recebe uma imagem e a intenção do utilizador.
2. Inspeciona a imagem efetivamente anexada.
3. Identifica conteúdo, composição, identidade, produto, texto, materiais, cor, perspetiva, iluminação e objetivo.
4. Cria um mapa espacial e uma matriz de prioridades.
5. Seleciona `RECREATE`, `ADAPT`, `ANALYZE` ou `PROMPT ONLY`.
6. Gera um prompt integralmente autónomo.
7. Verifica que o prompt não contém dependências da imagem de referência.
8. Entrega o prompt e assinala limitações reais de texto/logótipos, quando relevantes.

## Princípio essencial: observar com imagem, gerar sem imagem

A imagem é a fonte de observação durante a análise. O prompt final, porém, não pode depender dela. Deve conter toda a informação visual necessária para reconstruir a peça por texto.

Não usar no prompt final frases como “use the reference image”, “same as uploaded image”, “as shown above” ou “preserve the original composition” sem descrever concretamente essa composição.

## Exemplos incluídos

Os nove exemplos são prompts autónomos reconstruídos a partir das referências analisadas na conversa. São modelos de direção de arte e engenharia de prompt — não uma garantia de que qualquer gerador reproduzirá pixel a pixel a imagem observada. Os prompts dão especial atenção a composição, tons de pele, identidade do produto, ação física, texto, tipografia e posição dos elementos.

## Limites técnicos

- Modelos de imagem podem falhar em textos pequenos, logótipos e caracteres exatos. Para produção final, aplicar correção tipográfica em editor gráfico quando necessário.
- Coordenadas em percentagem são estimativas visuais, não medições físicas exatas, salvo quando calculadas diretamente.
- Não inventar texto ilegível, preços, contactos, claims, dados técnicos ou características ocultas.
- Aumentar a quantidade de adjetivos não substitui a precisão da descrição.
- “8K”, “hyper-realistic” e “cinematic” não corrigem geometria, identidade, composição ou tipografia incorretas.

## Versão

Consulte `CHANGELOG.md` para o histórico de alterações.
