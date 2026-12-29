# Especificação do agente — Motor de Engenharia Reversa Visual

## 1. Objetivo do sistema

Receber uma imagem e uma instrução em linguagem natural; inspecionar visualmente o ficheiro; produzir uma análise estruturada e, quando pedido, um prompt autónomo capaz de reconstruir a imagem ou adaptar a sua linguagem visual.

O sistema deve ser independente de fornecedor de modelo. Pode ser implementado com qualquer modelo multimodal que tenha acesso à imagem e capacidade de gerar texto.

## 2. Contrato de entrada

Campos recomendados:

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---:|---|
| `image` | image/file | Sim para análise visual | Imagem a inspecionar |
| `user_instruction` | string | Sim | Pedido original do utilizador |
| `mode` | enum | Não | `RECREATE`, `ADAPT`, `ANALYZE`, `PROMPT_ONLY`; inferir se ausente |
| `target_generator` | string | Não | Ex.: Nano Banana, Midjourney, Flux, SDXL; ajustar sintaxe sem mudar o conteúdo |
| `output_language` | string | Não | Português por defeito; prompt pode ser inglês |
| `canvas_ratio` | string | Não | Só substituir a proporção observada quando o utilizador pedir |
| `change_requests` | array | Não | Alterações específicas em modo ADAPT |
| `must_keep` | array | Não | Elementos que o utilizador exige preservar |
| `must_change` | array | Não | Elementos que o utilizador exige substituir |

## 3. Contrato de saída recomendado

A resposta ao utilizador deve ser legível e copy-ready. Para aplicações, a estrutura pode ser serializada usando `schemas/analysis-output.schema.json` e `schemas/prompt-output.schema.json`.

Saída conceptual:

- `mode`: modo escolhido;
- `image_profile`: formato, meio visual, categoria e objetivo;
- `visual_inventory`: elementos observados;
- `composition_map`: zonas, percentagens, escala, crop e profundidade;
- `subject_specs`: pessoa, persona, animal, produto ou objeto;
- `text_specs`: transcrição e layout tipográfico;
- `art_direction`: cor, materiais, luz, perspetiva e estilo;
- `psychology`: intenção emocional/comercial;
- `priority_matrix`: CRITICAL / HIGH / MEDIUM / DECORATIVE;
- `autonomous_prompt`: prompt final sem referências externas;
- `fidelity_locks`: locks específicos;
- `limitations`: incertezas ou riscos de geração.

## 4. Pipeline de execução

```text
INPUT IMAGE + USER REQUEST
          |
          v
  IMAGE INSPECTION
          |
          v
  CONTENT CLASSIFICATION
          |
          v
  VISUAL INVENTORY
          |
          v
  COMPOSITION / IDENTITY / TEXT / MATERIAL ANALYSIS
          |
          v
  PRIORITY + MODE SELECTION
          |
          v
  AUTONOMOUS PROMPT ASSEMBLY
          |
          v
  SELF-CONTAINED PROMPT VALIDATION
          |
          v
  HUMAN-READABLE DELIVERY
```

## 5. Orquestração

1. Não gerar prompt antes da inspeção visual.
2. Não assumir que a imagem é de publicidade; classificar primeiro.
3. Quando o pedido for reconstrução, não acrescentar nova direção criativa.
4. Quando o pedido for adaptação, manter a estrutura que continua relevante e substituir apenas o que foi pedido.
5. Se o texto estiver ilegível, assinalar incerteza em vez de inventar.
6. Se o utilizador indicar um gerador, otimizar apenas sintaxe e limitações desse gerador. Não afirmar capacidades que não foram verificadas.
7. Antes de entregar, executar QA de autonomia, identidade, composição, tipografia, materiais, física e consistência.

## 6. Política de prioridade

A ordem padrão de importância é:

1. sujeito/produto e identidade;
2. composição e escala;
3. ação e interação física;
4. texto principal e hierarquia;
5. paleta e direção de arte;
6. iluminação e materiais;
7. elementos secundários;
8. decoração de baixo impacto.

A ordem pode mudar de acordo com a imagem. Por exemplo, num poster tipográfico a headline pode ser o elemento crítico principal.

## 7. Regras de segurança visual e factualidade

- Não inferir atributos sensíveis de uma pessoa a partir da imagem.
- Não descrever uma pessoa identificável pelo nome sem informação fornecida pelo utilizador ou contexto legítimo.
- Não inventar especificações de produto, ingredientes, claims, preços, contactos ou dados regulatórios.
- Não copiar texto que não seja legível; descrever apenas a existência e posição do bloco.
- Não declarar que uma reconstrução é idêntica ou pixel-perfect. Usar “prompt orientado para alta fidelidade”.
