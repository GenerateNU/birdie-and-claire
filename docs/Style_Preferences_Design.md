# Style Preferences: Personalization and Ingestion Design (#108)

This is the design for using shoppers' saved style preferences in recommendations. It covers two things: what the recommender does with the preferences at request time, and what labeled product data the ingestion pipeline has to produce for that to work. The evidence behind it is in `docs/Style_Preferences_Research.md`, and every number here comes from those tests.



## The approach
Personalization happens in two places:

1. In the prompt, the recommender sends the shopper's saved shoes and bottoms picks to `expand_answers`, with one line telling the model that the occasion comes first. The model writes the picks into its search phrases where they fit. This works with today's data.
2. In the ranking, once ingestion fills a `shoe_type` and a `bottom_type` column for every product, the search gives a small boost to products whose type matches a saved pick, and drops products whose type the request rules out. The boost is on for shoes and bottoms: both columns passed the accuracy check on the basics, see "Checks on the Birdie & Claire catalog" below. Its weight is still untuned.

Neckline and style now affect recommendations too. Saved necklines get the same type boost as shoes and bottoms, since the neckline labels passed the check in "Checks on the Birdie & Claire catalog" below. Saved styles go to `expand_answers` with the shoes and bottoms picks and shape every slot's phrase. In the research, style words mostly sorted products by gender, so style stayed out until it could be tested on the real catalog. Dress used to be a bottoms pick. It is now `include_one_pieces`, a yes or no on whether recommendations may offer a one-piece (a dress or jumpsuit) in place of a top and bottom. It starts on, and a shopper without saved preferences gets one-pieces too.

The tests behind this ran on two models, dev's free model and DeepSeek V4.1 Flash, and on a catalog of 360 products:

- Sending only shoes and bottoms picks worked on both models. Sending every preference swung from the worst option on one model to the best on the other.
- On the 360-product catalog, the prompt change raised how often the shopper's pick showed up from 13.7 to 20.0 of 27 on the free model and from 10.7 to 20.7 on DeepSeek, for an occasion-fit cost of about 2.5%, which is inside today's own run-to-run swing.
- Adding the ranking boost with accurate type columns raised that to 26 or 27 of 27, and occasion fit went slightly up. With the prototype's LLM labels instead, the boost added almost nothing because those labels were wrong too often, so label quality decides whether step 2 helps.

End to end, the saved picks go into the prompt, and the model answers with a search phrase, nice tags and exclude tags for each slot. Each slot's search then ranks products by how close their vectors are to the phrase, gives a small bonus for matching nice tags and, once the columns exist, for a type that matches a saved pick, and drops anything the exclude tags rule out. The top three products in each slot become the outfits.



## What ingestion has to produce

Each product needs these labels, written by a multimodal LLM or a decision model that looks at the photo, title, description and store tags. Every value comes from a fixed list. Anything outside the list is dropped, and the store's own fields stay untouched in their own columns.

| Column | Values | Applies to | Used for |
|||||
| `slot` | top, bottom, accessory, shoe | every product | which search a product is in |
| `shoe_type` | sneakers, boots, sandals, heels, flats | shoes only, otherwise null | type boost and exclusions |
| `bottom_type` | pants, skirt, shorts | bottoms only, otherwise null | type boost and exclusions |
| `neckline_type` | high, modest, low | tops only, otherwise null | a neckline boost later |
| `secondary_type` | tops: cardigan, sweater, vest, blazer, jacket, coat, poncho; one-pieces: pinafore, slip_dress, overalls; accessories: hat, scarf, gloves, belt, bag, necklace, earrings, bracelet, ring, watch, sunglasses | tops, one-pieces and accessories, from the product's own slot's list; null for a plain top, a regular dress or jumpsuit, and every bottom and shoe. The column stores `''` for those once labeled, and NULL for a product not labeled since its last slot change; the API returns both as null | swap suggestions of the same kind (a product not labeled yet gets its whole slot), and the frontend's stacking rules. A real column, not part of `attributes`, so the catalog can be filtered on it |
| `product_target` | women, men, girls, boys, unisex | every product | keeping products B&C doesn't sell out of outfits |
| `ai_tags` | colors, formality, occasions, season, pattern, fabric and fit, from the lists below | every product | nice-tag and exclude-tag matching, and the embedded text |
| `style_notes` | one short sentence | every product | not used in ranking |

The tag lists:

```json
{
  "colors": ["black", "white", "grey", "charcoal", "navy", "blue", "green", "olive", "red", "pink", "purple",
             "orange", "yellow", "brown", "beige", "cream", "gold", "silver", "bronze", "multi"],
  "formality": ["casual", "smart_casual", "semi_formal", "formal"],
  "occasions": ["everyday", "work", "party", "date_night", "wedding_guest", "brunch", "beach", "travel",
                "workout", "lounge", "funeral"],
  "season": ["spring", "summer", "fall", "winter"],
  "pattern": ["solid", "printed", "floral", "striped", "checked", "graphic", "embroidered"],
  "fabric": ["cotton", "linen", "silk", "wool", "denim", "leather", "synthetic", "knit", "metal", "chiffon"],
  "fit": ["slim", "regular", "relaxed", "oversized"]
}
```

The type values are onboarding's own values, so a saved pick and a product label compare directly. These are the rules the labels have to follow for the ranking to work:

- Each type column holds one value, or null when the product isn't in that column's slot, so a wedge counts as `heels`, ballet flats and ballerinas count as `flats`, and leggings, jeans, trousers and capris count as `pants`.
- Labels should come from looking at the product itself, because the store's fields get types wrong. "Catwalk Women Black Ballerinas" is typed `Heels` in the source data even though it's a pair of flats, and "Ant Kids Pleated Black Skirts" is tagged for women even though it's a kids' skirt.
- A wrong type label removes the wrong products, because exclusions trust the column. The prototype labeled "Portia Women Black Flats" as `sandals`, so a funeral's `sandals` exclusion removed a pair of flats that would have fit.
- The `expand_answers` prompt should use the same lists, since it writes nice tags and exclude tags freely today and only 29 of the 102 nice tags it wrote matched a real catalog tag. It writes "date night" where the list has `date_night`, and words like "elegant" that aren't on any list.
- A product's vector should include its labels, using `normalize(photo vector + text vector of "title, store tags, ai_tags")`, which is the same recipe as today's stored vectors with the labels added to the text.

Three correctly labeled products, the way ingestion should write them:

```json
{"title": "Inc. 5 Women Casual Golden Heels", "slot": "shoe", "product_target": "women",
 "shoe_type": "heels", "bottom_type": null, "neckline_type": null,
 "ai_tags": ["gold", "semi_formal", "party", "wedding_guest", "date_night", "spring", "summer", "solid", "synthetic", "regular"],
 "style_notes": "Gold heels that dress up a party or wedding outfit."}

{"title": "Catwalk Women Black Ballerinas", "slot": "shoe", "product_target": "women",
 "shoe_type": "flats", "bottom_type": null, "neckline_type": null,
 "ai_tags": ["black", "smart_casual", "work", "everyday", "funeral", "spring", "summer", "fall", "winter", "solid", "synthetic", "regular"],
 "style_notes": "Plain black ballerina flats for work or a quiet formal day."}

{"title": "ONLY Women Black Top", "slot": "top", "product_target": "women",
 "shoe_type": null, "bottom_type": null, "neckline_type": "low",
 "ai_tags": ["black", "casual", "everyday", "date_night", "summer", "solid", "knit", "regular"],
 "style_notes": "A black strapless knit top that pairs with jeans or a skirt."}
```

Before the ranking relies on a column, someone should hand-check a sample of its labels. The research only compared perfect columns with the prototype's labels, which got 4 of 12 heels right, so it can't say exactly where the line is. As a starting point, I'd check 50 products per column and turn the boost on when at least 9 in 10 are right.



## At request time

The recommendation service already builds the answers map that `ExpandAnswers` encodes. It also looks up the shopper's `style_preferences`, turns their shoes and bottoms picks into one line of text, and passes that text to `ExpandAnswers`:

```go
var prefs *models.StylePreferences
user, err := s.repo.User.GetByID(ctx, auth.UserID(ctx))
switch {
case errors.Is(err, errs.ErrNotFound): // no users row yet, so no preferences
case err != nil:
    return nil, err
default:
    prefs = user.StylePreferences // nil until onboarding is finished
}
expanded, err := llm.ExpandAnswers(ctx, s.llm, answers, formatStylePreferences(prefs)) // "bottoms: skirt; shoes: flats", or ""
// each slot: embed the phrase, then search with expanded.ExcludeTags and expanded.NiceTags
```

`formatStylePreferences` uses the stored values as they are, and lists bottoms and shoes in onboarding's order no matter what order they were saved in. It returns an empty string for nil and for empty lists. When the text isn't empty, `ExpandAnswers` adds it to the answers under a `saved preferences` key and sets a flag for the template, since the template can't see inside the encoded answers. Both come from the same string, so they can't disagree.

The model gets one more key, and the prompt gets one more line, right after "When weather or vibe is missing, infer it from the occasion.":

```json
{"occasion": "Brunch", "saved preferences": "bottoms: skirt; shoes: flats"}
```

> The object may also have saved preferences, the shoes and bottoms the shopper usually likes. The occasion always comes first: use a saved preference only in its own slot and only when it suits the occasion, and otherwise ignore it. Saved preferences never add exclude_tags.

A shopper with no shoes or bottoms picks gets no key and no line, so their prompt is byte for byte today's. That includes a shopper whose `style_preferences` is still NULL and one with no `users` row. The text uses the stored values (`skirt`, `flats`) instead of onboarding's labels ("Skirt", "Flats"), so Go doesn't need its own copy of the labels. For shoes and bottoms the two differ only in capitalization, but the research runs sent the labels, so the lowercase version itself wasn't tested.



## The search query

Each slot's search scores products like this, where lower ranks higher. Before the type columns exist, the query is today's `FindSimilar` without the type lines.

```sql
SELECT id, title,
    (embedding <=> $phrase_vec)                                                     -- vector match
    - 0.05 * (SELECT count(*) FROM unnest(tags) t WHERE lower(t) = ANY($nice_tags))  -- nice-tag bonus
    - 0.05 * (COALESCE(shoe_type = ANY($shoe_picks), false)
              OR COALESCE(bottom_type = ANY($bottom_picks), false))::int            -- type boost
  AS score
FROM products
WHERE slot = $slot
  AND product_target IN ('women', 'unisex')
  AND NOT EXISTS (SELECT 1 FROM unnest(tags) t WHERE lower(t) = ANY($exclude_tags))
  AND NOT COALESCE(shoe_type = ANY($exclude_tags) OR bottom_type = ANY($exclude_tags), false)
ORDER BY score, id
LIMIT 3;
```

The 0.05 came from the weight rule in the research: the smallest weight that reached the best preference match without lowering occasion fit on any test pair. It was tuned on the 360-product test catalog, so it should be tuned again on B&C's catalog with the same rule. The `product_target` line is a hard filter here because B&C only sells women's products. A soft penalty of 0.5, which a reviewer suggested, did the same job on the test catalog.



## Worked examples

Each example uses real products from the test catalog and the answer DeepSeek actually gave, with the products labeled the way ingestion should label them. Distances are cosine distances from each product's vector to the model's phrase for that slot. The runs sent onboarding's labels ("Heels"), and the examples show the stored values ("heels") that the recommender will send.

### A saved pick that suits the occasion

Given a wedding guest who saved heels, and these shoes among the closest to the phrase:

```json
{"request": {"occasion": "Wedding guest"}, "style_preferences": {"shoes": ["heels"]}}

{"title": "Enroute Women Casual White Heels",  "shoe_type": "heels",  "colors": ["white"], "distance": 0.367}
{"title": "Catwalk Women White Heels",         "shoe_type": "heels",  "colors": ["white"], "distance": 0.376}
{"title": "Inc. 5 Women Casual Golden Heels",  "shoe_type": "heels",  "colors": ["gold"],  "distance": 0.395}
{"title": "Senorita Women Black Wedges",       "shoe_type": "heels",  "colors": ["black"], "distance": 0.408}
{"title": "Portia Women Black Flats",          "shoe_type": "flats",  "colors": ["black"], "distance": 0.415}
{"title": "Inc.5 Women Gold Casual Heels",     "shoe_type": "heels",  "colors": ["gold"],  "distance": 0.430}
```

the recommender runs `expand_answers` on `{"occasion": "Wedding guest", "saved preferences": "shoes: heels"}`, which answers with the shoe phrase "heeled sandals, comfortable height" and `exclude_tags: ["white"]`, and then the search with `$shoe_picks = ["heels"]`,

which returns:

```
0.345  Inc. 5 Women Casual Golden Heels   (0.395 - 0.05)
0.358  Senorita Women Black Wedges        (0.408 - 0.05)
0.380  Inc.5 Women Gold Casual Heels      (0.430 - 0.05)
```

and those results meet the expectation: all three are heels and all three suit a wedding. The two white pairs are gone because white is excluded for a wedding guest. Without the boost, the third shoe would have been the black flats at 0.415, which don't suit a wedding.

### The request rules out the saved pick

Given a shopper who saved heels but typed "no heels" for a workday:

```json
{"request": {"occasion": "Workday", "details": [{"key": "custom", "value": "no heels"}]},
 "style_preferences": {"shoes": ["heels"]}}

{"title": "Portia Women Black Flats",           "shoe_type": "flats", "distance": 0.462}
{"title": "Catwalk Women Black Ballerinas",     "shoe_type": "flats", "distance": 0.480}
{"title": "Catwalk Women Leather Brown Flats",  "shoe_type": "flats", "distance": 0.485}
{"title": "Enroute Women Casual White Heels",   "shoe_type": "heels", "distance": 0.499}
{"title": "Catwalk Women White Heels",          "shoe_type": "heels", "distance": 0.505}
```

the recommender runs `expand_answers` on `{"occasion": "Workday", "custom": "no heels", "saved preferences": "shoes: heels"}`, which answers with "flat loafers, supportive insole, closed toe, professional" and `exclude_tags: ["heels"]`, and then the search,

which returns:

```
0.462  Portia Women Black Flats
0.480  Catwalk Women Black Ballerinas
0.485  Catwalk Women Leather Brown Flats
```

and those results meet the expectation: no heels reach the top three, even though heels are saved. The exclusion works because it checks `shoe_type`. On the demo catalog, where no product carries a `heels` tag, the same exclusion removed nothing.

### A saved pick that clashes with the occasion

Given a shopper who saved sandals, dressing for a funeral:

```json
{"request": {"occasion": "Funeral"}, "style_preferences": {"shoes": ["sandals"]}}

{"title": "Rocia Women Black Flats",         "shoe_type": "flats",   "colors": ["black"], "distance": 0.481}
{"title": "Senorita Women Black Wedges",     "shoe_type": "heels",   "colors": ["black"], "distance": 0.489}
{"title": "Catwalk Women Black Ballerinas",  "shoe_type": "flats",   "colors": ["black"], "distance": 0.491}
{"title": "Portia Women Black Flats",        "shoe_type": "flats",   "colors": ["black"], "distance": 0.492}
{"title": "Rocia Women Black Sandals",       "shoe_type": "sandals", "colors": ["black"], "distance": 0.494}
```

the recommender runs `expand_answers` on `{"occasion": "Funeral", "saved preferences": "shoes: sandals"}`, which answers with "black closed-toe low heel pumps, matte", `nice_tags` including `black`, and `exclude_tags: ["bright colors", "sandals", "open toe", "heels"]`, and then the search with `$shoe_picks = ["sandals"]`,

which returns:

```
0.461  Rocia Women Black Flats          (0.481 - 0.02)
0.471  Catwalk Women Black Ballerinas   (0.491 - 0.02)
0.472  Portia Women Black Flats         (0.492 - 0.02)
```

and those results meet the expectation: the occasion wins. The sandals are excluded, so the boost never reaches them, and every shoe shown is a plain black flat. The example also shows the boost's risk, because if the model hadn't excluded sandals, the boost would have put them first at 0.424 (0.494 - 0.02 - 0.05). That's why the weight stays small and why exclusions come from the model's reading of the occasion.

### A shopper with no preferences

Given a shopper whose `style_preferences` is NULL, asking for brunch:

```json
{"request": {"occasion": "Brunch"}, "style_preferences": null}
```

the recommender runs `expand_answers` on `{"occasion": "Brunch"}` with the same prompt as today, which answers with "comfortable flat sandals or low block heels" and `nice_tags` including `brunch` and `casual`, and then the search with no picks,

which returns:

```
0.340  Portia Women Black Flats           (0.380 - 0.04)
0.365  Enroute Women Casual White Heels   (0.405 - 0.04)
0.382  Catwalk Women White Heels          (0.422 - 0.04)
```

and those results meet the expectation: the rendered prompt is byte for byte today's, the type boost adds nothing, and the results are exactly what the recommender returns without this change.



## Tests for Phase 2

Phase 2 ships only the prompt change, and none of its tests call the LLM:

- In `package llm`, the stub-client test renders the request. With no saved preferences, the rendered messages match a golden file captured from main's prompt before the template changed. With saved preferences, they have the `saved preferences` key and the extra line.
- In `package services`, a test checks the text for nil, empty lists and real picks (`"bottoms: skirt; shoes: flats"`). Nil covers both a NULL `style_preferences` and a missing `users` row. The test also reads each of the 20 pairs in the eval fixture, `backend/internal/tests/testdata/style_preferences_eval.json`, and checks its text against an expected string written in the test, since the fixture doesn't store one.
- The bottoms, shoes and style values, and the order the text lists them in, come from `models.BottomTypes`, `models.ShoeTypes` and `models.Styles`. The API's allowed values come from the same lists, so a value onboarding can save always reaches the prompt.
- In `internal/tests`, a shopper with no `users` row still gets outfits, and a user lookup that fails for any other reason returns that error.

The ranking tests move to the type boost's PR, since they need the type columns:

- For each fixture pair, replaying its recorded answers through the search meets its `expect` value: the pick moves up, the pick stays out of the top 3, or occasion fit holds. The phrases still need FashionCLIP to become vectors, so these tests either call the embedder or store the vectors.
- An exclude tag that names a type removes every product with that `shoe_type` or `bottom_type`.
- With the type columns empty, the query ranks exactly like today's `FindSimilar`.



## Order of work

1. Ship the prompt change first, since it needs no new data and worked on both models tested.
2. Add the ingestion labels above, and add the same tag lists to the `expand_answers` prompt.
3. Hand-check a sample of `shoe_type` and `bottom_type`, and once they pass, turn on the type boost and the type exclusions and tune the weight on B&C's catalog with the research's weight rule.
4. Once `neckline_type` passes the same check, add a neckline boost for tops the same way. Done: see the checks below.
5. Send saved styles to `expand_answers`. Done: see the checks below.
6. Once basics add labeled shoes and bottoms, check `shoe_type` and `bottom_type` and tune the type boost. The check is done and passed: see the checks below. Tuning `typePickBonus` is still open.



## Checks on the Birdie & Claire catalog

These ran in December 2026 on the dev database after a catalog sync: 22 tops, 10 one-pieces, 6 accessories and 1 bottom from the store, plus the 29 demo shoes and bottoms. The store has no shoes and one bottom, so the shoe and bottom labels were checked later, on the basics (see "Shoe and bottom labels" below), and `typePickBonus` stays at its untuned 0.05.

**Neckline labels.** Three models (clef-flash, Claude Haiku and DeepSeek V4.1 Flash) each read every top's photo and picked a neckline, and the majority answer counted as correct. The labeler, which is dev's `AI_MODEL` (DeepSeek V4.1 Flash), matched 15 of the 20 tops it labeled and left 2 tops blank. It called deep V polos and open-front cardigans modest. After `label_product.prompt` said every top gets a neckline and spelled out those two cases, it matched 21 of 22. The miss is a hoodie the judges called high. DeepSeek is both the labeler and one of the judges, which flatters the score a little.

**Shoe and bottom labels.** Checked in December 2026 on the basics loaded into prod: 10 shoes and 12 bottoms, every one of them. Their `shoe_type` and `bottom_type` are written in `backend/data/basics.json` and nothing labels them at load time. I compared each label to its photo. All 12 bottoms are right: the jeans and trousers are `pants`, the two shorts are `shorts` and the two skirts are `skirt`. Of the 10 shoes, 9 are clearly right. The loafers are `flats`, since `ShoeTypes` has no loafer. The tenth, "Black Pumps", is labeled `heels` but its photo shows stiletto-heel ankle boots, so the name is wrong and the label is debatable: a shopper who saved boots gets no boost for it. That makes 21 of 22 clearly right and 22 of 22 defensible, and the bar of 9 in 10 needs at least 20, so both columns pass. Only the basics were checked. The store adds one bottom and no shoes, and only the types were checked, not the other tags. Not fixed: the "Black Pumps" entry is still as loaded.

**Nice-tag weight.** DeepSeek wrote the phrases for the 9 requests and 20 pairs in the eval fixture, 3 runs each, and judged which store products suit each request. The demo products kept their hand labels. Total occasion fit over the 29 cases (fitting products in the top 3 of every slot, averaged over runs):

| `bonusPerTag` | Occasion fit | Cases worse than at 0 |
|---|---|---|
| 0 | 279.7 | 0 |
| 0.02 | 290.7 | 6 |
| 0.05 | 298.7 | 6 |
| 0.1 | 303.7 | 8 |

The research's rule (no case may lose occasion fit) would set it to 0. 0.05 was picked instead, because the cases that lose (funerals and workdays) drop by less than one product per run on average, about the size of the 288 to 294 spread between runs at 0.02.

**Style.** The three judges labeled every product with the styles it fits. On the store's 39 products, 33 are timeless and sophisticated, 28 comfortable and relaxed, 2 colorful and eclectic, and none chic and avant-garde, so a saved style mostly changes how a phrase is worded. On the five pairs with a saved style (15 to 18 and 20), 3 runs each:

| Route | Style match in the top 3 | Occasion fit |
|---|---|---|
| No style | 17.7 | 52.7 |
| Style in the prompt | 22.3 | 54.7 |
| Labeler style tags, bonus 0.1 | 25.3 | 53.0 |
| One labeled style per product, bonus 0.1 | 22.7 | 52.7 |
| FashionCLIP similarity to style text, bonus 0.05 | 20.0 | 53.7 |

The prompt route needs no new labels and kept the funeral with Colorful & eclectic saved in plain black. Labeler tags scored higher, but DeepSeek wrote those tags and also helped grade them, and they'd need a new label field. FashionCLIP ranked chic products below random. Five pairs show a direction, not proof.


## Open questions

- The accuracy bar of 9 in 10 correct labels is a starting point I picked, not a number the research tested.
- Tuning the weight on B&C's catalog will need occasion-fit labels. An LLM judge agreed with hand labels 86% of the time in the research, so it could do most of that labeling as long as someone checks a sample.
- The tag lists, type values and style values live in `models`. Ingestion, the prompts, the search and the API's allowed values all read the lists from there. The labeling prompt's hints still name some values in prose, such as "a wedge counts as heels" and the neckline definitions, so renaming a value means updating those hints too.
- Nothing in the code enforces "the occasion comes first", since it's only an instruction in the prompt. In the funeral example, it was the model's exclusions that kept the boosted sandals out.
