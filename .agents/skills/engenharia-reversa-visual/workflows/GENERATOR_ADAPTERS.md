# Adaptação do prompt ao gerador de imagens

O conteúdo visual do prompt deve permanecer consistente. Só a forma de apresentação pode mudar conforme o gerador e a interface utilizados.

## Regra geral

Não assumir que todos os geradores interpretam da mesma forma os mesmos parâmetros. Se o utilizador não indicar gerador, produzir um prompt universal em linguagem natural, com blocos claros e prioridades explícitas.

## Nano Banana / modelos multimodais de edição e geração

- Usar um briefing visual natural e completo.
- Descrever composição, identidade, produto, interação, texto e direção de arte em linguagem concreta.
- Colocar o sujeito e as relações espaciais críticas perto do início.
- Escrever textos exatos entre aspas e preservar quebras de linha.
- Não depender da imagem original no prompt final quando o utilizador quer uma geração autónoma.
- Se a ferramenta estiver efetivamente a receber uma imagem para edição, seguir a instrução de edição do utilizador; não fingir que a imagem não existe.

## Midjourney e interfaces com parâmetros no fim

- Manter o briefing visual em linguagem natural.
- Colocar proporção e parâmetros de geração no final, apenas quando suportados pela interface/versão utilizada.
- Não confiar na geração de muito texto pequeno. Recomendar composição posterior quando os textos são críticos.
- Evitar excesso de descritores contraditórios.

## Fluxos SDXL / Flux e interfaces com prompt positivo/negativo

- Converter o prompt principal para o campo positivo.
- Mover apenas os erros realmente prováveis para o campo negativo.
- Não colocar instruções essenciais no negativo.
- Se houver campos separados para estilo, composição ou controlo, manter a mesma prioridade visual entre campos.

## Modelo não identificado

Usar o prompt universal com títulos curtos e instruções claras. Não inventar parâmetros, resoluções, flags ou capacidades específicas.

## Teste de adaptação

Depois da conversão, confirmar:

1. O sujeito principal continua descrito?
2. As posições e escalas não desapareceram?
3. O texto exato continua explícito?
4. As restrições negativas não contradizem o prompt positivo?
5. O prompt continua autónomo?
