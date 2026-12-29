# Benchmark de avaliação — Engenharia Reversa Visual

Use este benchmark para testar a skill antes de a colocar em produção.

## Caso 1 — Pessoa e produto em ação

**Input:** anúncio de ketchup com mulher, garrafa, ketchup a cair nas batatas, pizza e hambúrguer em foreground.  
**Tem de identificar:** tom de pele, cabelo curto loiro-mel, top vermelho, jeans, cadeira vermelha, garrafa diagonal, fluxo de ketchup, tigela, escala dos alimentos, headline e fundo radial.  
**Falha crítica:** mudar cabelo/pele, desligar o fluxo de ketchup, reduzir alimentos, reorganizar a headline.

## Caso 2 — Supermercado e informação comercial

**Input:** anúncio FoodNest com funcionária, cartão de categorias e produtos em bancada.  
**Tem de identificar:** pele castanha quente, cabelo entrançado apanhado, uniforme castanho-terracota, luvas pretas, cartão preto, ribbons verdes, tiles amarelos, peixe, carne embalada, saco kraft e footer.  
**Falha crítica:** clarear pele, mudar uniforme, inventar categorias/contactos, omitir produtos ou deformar o layout.

## Caso 3 — Fashion collage

**Input:** modelo a sair de moldura burgundy com headline “Fashion Unbound”.  
**Tem de identificar:** pose dinâmica, vestido bege, tranças, clutch, ténis brancos, moldura 3D, sobreposição tipográfica, cartão de papel rasgado e footer.  
**Falha crítica:** transformar a moldura em retângulo plano ou colocar modelo simplesmente à frente.

## Caso 4 — Produto suspenso

**Input:** sneaker creme/castanho suspenso por corda.  
**Tem de identificar:** painéis, sola, atacadores, orientação diagonal, corda grossa, nó, banner, cápsulas de texto e fundo minimalista.  
**Falha crítica:** criar dois ténis, corda desligada, produto horizontal ou material plástico.

## Caso 5 — Cosmético e interface social

**Input:** body mist âmbar a atravessar um post social.  
**Tem de identificar:** mão, frasco, ângulo diagonal, interface branca, engagement, painel bege, desconto e preços.  
**Falha crítica:** colocar frasco atrás da interface, alterar preço, inventar texto ou perder a divisão em três zonas.

## Critério de aprovação

O agente só passa se gerar um prompt autónomo, com posições e relações físicas suficientes, e não perder nenhum dos elementos críticos identificados no caso.
