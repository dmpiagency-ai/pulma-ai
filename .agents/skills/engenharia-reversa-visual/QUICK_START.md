# Quick Start — usar o agente em 30 segundos

## Instrução de sistema

Carrega `AGENT_SYSTEM_PROMPT.md` nas instruções do teu agente.

## Conhecimento

Adiciona `SKILL.md`, `templates/` e `examples/` como conhecimento consultável.

## Pedido típico

**Reconstrução fiel:**

> Analisa esta imagem e cria um prompt autónomo para reconstruir fielmente a composição. Não dependas da imagem original durante a geração.

**Adaptação:**

> Extrai a linguagem visual desta imagem e adapta-a a [novo produto/marca/persona], preservando composição, hierarquia, iluminação e técnica. Substitui os textos e elementos que deixaram de ser relevantes.

**Apenas análise:**

> Faz engenharia reversa visual. Descreve composição, identidade, tipografia, cor, materiais, iluminação, perspetiva, psicologia e prioridades. Não geres imagem nem prompt final.

## Verificação rápida

Antes de usar o prompt num gerador, verifica se ele descreve especificamente:

- quem ou o que aparece;
- onde cada elemento está;
- qual o tamanho relativo de cada elemento;
- que textos devem aparecer e onde;
- quais as cores e materiais;
- como os elementos interagem;
- qual a mensagem e o objetivo.

Se o prompt disser apenas “same as reference”, ainda não está pronto.
