# PULMA Commercial Ad — Output Template

Use this template when returning a commercial advertising direction and prompt.

## 1. Direcção escolhida

One sentence with the campaign concept and selected visual family.

## 2. Leitura das referências

- Reference role and principle 1.
- Reference role and principle 2.
- What will be adapted to the user's product/brand.
- What must not be copied.

## 3. Prompt for the image model (English)

```text
[DELIVERABLE AND FORMAT]
Create an original [poster/social advertisement/product campaign] in [aspect ratio] for [product/business]. The communication objective is [objective]. Design for mobile-first viewing.

[IMAGE ROLE MAPPING]
Reference A: preserve the exact supplied product identity, packaging, proportions, label and brand marks.
Reference B: use only as inspiration for [layout / typography hierarchy / colour rhythm / lighting]. Do not reproduce its brand, model, exact copy or distinctive artwork.
Logo asset: place the supplied logo without redrawing, recolouring or distorting it.

[ART DIRECTION]
[One coherent art direction, not a list of unrelated styles.]

[COMPOSITION]
[Describe top-to-bottom or left-to-right hierarchy, hero scale, placement, overlap, foreground/background and negative space.]

[PRODUCT / SUBJECT]
[Exact preservation and placement rules.]

[TYPOGRAPHY]
[Typeface character, weight, size hierarchy, alignment, line breaks and safe text zones.]

[EXACT COPY OR TEXT-FREE ZONES]
[Insert exact user-approved strings OR explicitly request blank zones for later typesetting.]

[COLOUR / LIGHT / MATERIAL]
[Concrete palette, lighting, texture, shadows, camera perspective and photographic treatment.]

[CTA / DETAILS]
[Exact CTA and placement; price/contact details only when supplied.]

[NEGATIVE CONSTRAINTS]
No invented logo, no fake text, no misspelled copy, no extra price, no altered packaging, no changed product shape, no random watermark, no irrelevant objects, no copied reference brand, no clipped mandatory text, no low-contrast text.
```

## 4. Copy exacta

List all strings exactly as approved by the user. Mark missing facts as `[INSERIR ...]`; never invent them.

## 5. Mapa de layout

- Header/logo:
- Headline:
- Supporting copy:
- Product/hero:
- Price/offer:
- Benefits/details:
- CTA/contact:
- Terms/footer:

## 6. Modo de produção

- Model-native text OR hybrid artwork + typesetting.
- External model and intended aspect ratio.
- What to verify after generation.
