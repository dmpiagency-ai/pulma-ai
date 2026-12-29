# Integração num projeto de IA

## Objetivo

Usar a skill como módulo de conhecimento de um agente multimodal que recebe imagens e devolve análises e prompts de geração autónomos.

## Componentes mínimos

1. **Image input:** upload ou referência a ficheiro visual acessível ao modelo.
2. **Multimodal analysis:** modelo com capacidade real de inspecionar imagem.
3. **Skill loader:** carrega `SKILL.md` e, quando necessário, exemplos e templates.
4. **Prompt composer:** estrutura o prompt de acordo com o modo selecionado.
5. **Quality gate:** valida autonomia e consistência antes da entrega.
6. **Output renderer:** apresenta análise e prompt em blocos fáceis de copiar.

## Configuração recomendada

- Instrução permanente: `AGENT_SYSTEM_PROMPT.md`.
- Skill/conhecimento: `SKILL.md`.
- Exemplos: diretório `examples/`.
- Templates: diretório `templates/`.
- Contrato técnico: `AGENT_SPEC.md` e `schemas/`.

## Instrução operacional para o agente

Quando receber uma imagem:

1. Ler o pedido do utilizador.
2. Inspecionar a imagem original com visão multimodal.
3. Se o pedido for “recria”, escolher `RECREATE`.
4. Se o pedido for “usa este estilo com outro produto”, escolher `ADAPT`.
5. Analisar primeiro; só depois construir o prompt.
6. Consultar os exemplos como padrões estruturais, nunca como substitutos da imagem atual.
7. Gerar uma descrição integral de cada componente crítico.
8. Remover do prompt final toda a dependência de imagem anexada ou contexto anterior.
9. Executar o QA checklist.
10. Entregar o prompt final e mencionar limitações reais de tipografia quando aplicável.

## Regra para uso de exemplos

Os ficheiros em `examples/` são modelos de profundidade e organização. O agente não deve copiar automaticamente a personagem, paleta, marca ou copy de um exemplo para uma nova imagem. Deve transferir apenas a técnica relevante quando o utilizador pedir adaptação.

## Regra sobre imagens de referência

A imagem é uma fonte de observação durante a análise. O prompt final é um briefing textual completo e não pode conter instruções vagas como “same as reference”, “use uploaded image” ou “preserve the original layout” sem descrever layout, sujeito, escala e posições.
