# QA Checklist — Prompt de engenharia reversa

Pontuar cada área de 0 a 5. 0 = ausente/incorreto; 5 = específico e coerente.

| Área | Pergunta | Nota |
|---|---|---:|
| Autonomia | O prompt funciona sem a imagem carregada? | /5 |
| Conteúdo | Os objetos e sujeitos certos foram identificados? | /5 |
| Identidade | Pele, cabelo, rosto, produto e construção estão descritos? | /5 |
| Composição | Posições, escalas, crops e profundidade estão claros? | /5 |
| Tipografia | Texto, linhas, pesos, cores e posições estão definidos? | /5 |
| Cor | A paleta e a função das cores são coerentes? | /5 |
| Materiais | Cada material tem comportamento próprio? | /5 |
| Física | Ações, contactos e movimentos são possíveis? | /5 |
| Fotografia | Perspetiva, foco e iluminação estão descritos? | /5 |
| Direção de arte | O estilo corresponde ao tipo de peça? | /5 |
| Psicologia | A mensagem e o objetivo foram preservados? | /5 |
| Consistência | Não há contradições ou redundâncias? | /5 |

**Interpretação:**
- 52–60: pronto para teste de geração;
- 42–51: corrigir áreas fracas antes da geração;
- 30–41: prompt incompleto;
- abaixo de 30: voltar à análise visual.

## Verificação de dependência

Reprovar se o prompt final contiver expressões como “use the reference image”, “same as the uploaded image”, “as shown above”, “preserve the original composition” sem descrever o conteúdo concreto.
