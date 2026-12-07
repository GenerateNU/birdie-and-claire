# Style Preferences: Personalization and Ingestion Design (#108)

This is the design for using shoppers' saved style preferences in recommendations. It covers two things: what the recommender does with the preferences at request time, and what labeled product data the ingestion pipeline has to produce for that to work. The evidence behind it is in `docs/Style_Preferences_Research.md`, and every number here comes from those tests.



## The approach
Personalization happens in two places:

1. In the prompt, the recommender sends the shopper's saved shoes and bottoms picks to `expand_answers`, with one line telling the model that the occasion comes first. The model writes the picks into its search phrases where they fit. This works with today's data.
2. In the ranking, once ingestion fills a `shoe_type` and a `bottom_type` column for every product, the search gives a small boost to products whose type matches a saved pick. Exclusions match tags only, not the type columns, so a request that rules out a type drops a product only when one of its tags names that type. Both columns passed the accuracy check on the basics, but the boost's weight measured best at 0 on those shoes and bottoms, so today it changes no shoe or bottom ranking. See "Checks on the Birdie & Claire catalog" below.

Neckline and style now affect recommendations too. Saved necklines get a type boost too, with their own untuned weight, since the neckline labels passed the check in "Checks on the Birdie & Claire catalog" below. Saved styles go to `expand_answers` with the shoes and bottoms picks and shape every slot's phrase. In the research, style words mostly sorted products by gender, so style stayed out until it could be tested on the real catalog. Dress used to be a bottoms pick. It is now `include_one_pieces`, a yes or no on whether recommendations may offer a one-piece (a dress or jumpsuit) in place of a top and bottom. Onboarding shows Dress and Jumpsuit as bottoms cards. Picking either turns it on, picking only other bottoms turns it off, and picking no bottoms leaves it on, so a shopper without saved preferences gets one-pieces too.

The tests behind this ran on two models, dev's free model and DeepSeek V4.1 Flash, and on a catalog of 360 products:

- Sending only shoes and bottoms picks worked on both models. Sending every preference swung from the worst option on one model to the best on the other.
- On the 360-product catalog, the prompt change raised how often the shopper's pick showed up from 13.7 to 20.0 of 27 on the free model and from 10.7 to 20.7 on DeepSeek, for an occasion-fit cost of about 2.5%, which is inside today's own run-to-run swing.
- Adding the ranking boost with accurate type columns raised that to 26 or 27 of 27, and occasion fit went slightly up. With the prototype's LLM labels instead, the boost added almost nothing because those labels were wrong too often, so label quality decides whether step 2 helps.

End to end, the saved picks go into the prompt, and the model answers with a search phrase, nice tags and exclude tags for each slot. Each slot's search then ranks products by how close their vectors are to the phrase, gives a small bonus for matching nice tags and a bonus for a type that matches a saved pick, weighted 0 today for shoes and bottoms, and drops anything the exclude tags rule out. The top three products in each slot become the outfits.



## What ingestion has to produce

Each product needs these labels, written by a multimodal LLM or a decision model that looks at the photo, title, description and store tags. Every value comes from a fixed list. Anything outside the list is dropped, and the store's own fields stay untouched in their own columns.

| Column | Values | Applies to | Used for |
|||||
| `slot` | top, bottom, accessory, shoe | every product | which search a product is in |
| `shoe_type` | sneakers, boots, sandals, heels, flats | shoes only, otherwise null | type boost; exclusions don't read it yet |
| `bottom_type` | pants, skirt, shorts | bottoms only, otherwise null | type boost; exclusions don't read it yet |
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
- A wrong type label would remove the wrong products once exclusions read the column, which today's search doesn't. The prototype, which did, labeled "Portia Women Black Flats" as `sandals`, so a funeral's `sandals` exclusion removed a pair of flats that would have fit.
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

The 0.05 came from the weight rule in the research: the smallest weight that reached the best preference match without lowering occasion fit on any test pair. It was tuned on the 360-product test catalog, and on B&C's shoes and bottoms no positive weight passed, so `typePickBonus`, which covers shoes and bottoms, is 0, and necklines keep `necklinePickBonus`, the untuned 0.05 (see "Type-pick weight" below). Today's `FindSimilar` also has no type exclusion line: exclusions match tags only. The `product_target` line is a hard filter here because B&C only sells women's products. A soft penalty of 0.5, which a reviewer suggested, did the same job on the test catalog.



## Worked examples

Each example uses real products from the test catalog and the answer DeepSeek actually gave, with the products labeled the way ingestion should label them. Distances are cosine distances from each product's vector to the model's phrase for that slot. The runs sent onboarding's labels ("Heels"), and the examples show the stored values ("heels") that the recommender will send. They apply exclusions to the type columns, as the design planned; today's search matches exclusions against tags only. They also ran on the research's test catalog at the research's weights: 0.05 for a type pick and 0.02 for a nice tag, the value the funeral example subtracts. Both have been re-measured on B&C's catalog since: `bonusPerTag` is 0.05, `typePickBonus` is 0 for shoes and bottoms, and necklines keep `necklinePickBonus` 0.05.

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

and those results meet the expectation: all three are heels and all three suit a wedding. The two white pairs are gone because white is excluded for a wedding guest. At B&C's shoe weight of 0, the third shoe is the black flats at 0.415, ahead of the gold casual heels at 0.430, and the flats don't suit a wedding. That is the case the boost exists for. In the B&C sweep, pair 1 (wedding guest, heels saved) gained from it in 1 of 3 runs, through the Black Pumps, and that gain didn't pay for what the weight cost elsewhere.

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

and those results meet the expectation: no heels reach the top three, even though heels are saved. Here the phrase alone keeps them out, since the heels are fourth and fifth by distance. Today's search would not remove them by type, because it matches exclusions against tags and not `shoe_type`: on the demo catalog, where no product carries a `heels` tag, the exclusion removed nothing, and on the basics it leaves the Black Pumps in (see "Type-pick weight").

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

and those results meet the expectation: the occasion wins. The sandals are excluded, so the boost never reaches them, and every shoe shown is a plain black flat. The example also shows the boost's risk, because if the model hadn't excluded sandals, the boost would have put them first at 0.424 (0.494 - 0.02 - 0.05). That risk is why the research kept the weight small and why exclusions come from the model's reading of the occasion, and B&C's shoe weight is now 0.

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



## Checks on the Birdie & Claire catalog

These ran in December 2026 on the dev database after a catalog sync: 22 tops, 10 one-pieces, 6 accessories and 1 bottom from the store, plus the 29 demo shoes and bottoms. The store has no shoes and one bottom, so the shoe and bottom labels were checked later, on the basics (see "Shoe and bottom labels" below), and `typePickBonus` was measured on them too (see "Type-pick weight" below).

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

**Type-pick weight.** Measured in December 2026 on the dev database with the basics loaded, on the shoe and bottom slots only: the 10 basic shoes, and the 12 basic bottoms plus the store's one bottom. `typePickBonus` applies to the shoe and bottom slots only. Necklines keep their own weight, `necklinePickBonus` 0.05, which was never swept and is marked untuned. Three judges (DeepSeek V4.1 Flash, Claude Haiku 5.5 and Gemini 3.8 Flash) read each product's photo and marked which of the fixture's 9 requests it suits, and the marks were reviewed by hand. Two workday marks were changed by hand, and "Workday, no heels" uses the workday marks minus heels. A pair's matching products come from `shoe_type` and `bottom_type`. The search replayed the fixture's recorded answers, 3 runs per request and per pair, through `FindSimilar`, with each slot phrase embedded once by dev's embedder (FashionCLIP on Modal). Those answers are #109's free-model answers, not DeepSeek's, which doesn't matter here because every weight replays the same inputs. The labels and the harness weren't kept, so this sweep can't be rerun as is; the replay tests under "Open questions" would make it rerunnable. "Majority" counts a product as fitting when two of the three judges said so, and "unanimous" when all three did. Occasion fit counts fitting products in the shoe and bottom top 3 over the 29 cases, averaged over runs, so these totals aren't comparable with the nice-tag table's, which used other labels and every slot. The last two columns don't depend on the fit labels:

| `typePickBonus` | Occasion fit, majority | Cases worse than at 0, majority | Occasion fit, unanimous | Cases worse than at 0, unanimous | Pick moves up (of 8 pairs) | Pick in the top 3 of a stays-out pair (of 3) |
|---|---|---|---|---|---|---|
| 0 | 128.3 | 0 | 99.0 | 0 | 7.3 | 0.3 |
| 0.01 | 128.3 | 1 | 99.0 | 0 | 7.7 | 0.7 |
| 0.02 | 128.0 | 2 | 98.7 | 1 | 7.7 | 0.7 |
| 0.05 | 126.7 | 3 | 98.0 | 2 | 7.7 | 1.3 |
| 0.1 | 125.7 | 5 | 98.0 | 2 | 8.0 | 2.7 |

The rule: take the largest weight at which no case loses occasion fit against 0 and no stays-out pair (2, 3 and 19) gets its pick into the top 3 more often than at 0, and of two weights with the same pick-moves-up gain take the smaller. At 0.05 the total fit drops 1.7 on the majority labels and 1.0 on the unanimous labels, against a run-to-run spread at 0 of 8 and 10, and no case loses more than 1 product in a run, which is the size #276 accepted for nice tags. What rules 0.05 out here is that there is nothing to trade it for, and a known miss it adds. The pick gain is 0.3 of 8 pairs at 0.05, all through the Pumps (pair 1), and at most 0.7 at any weight, reached at 0.1, where pair 20 adds the rest. The Pumps also reach the top 3 of "Workday, no heels" in 3 of 3 runs at 0.05, against 0 of 3 at 0. It is stricter than the nice-tag rule above because a type pick is a flat subtraction that carries no occasion signal, unlike a nice tag, so every loss is pure cost. Only 0 passes, on both label sets. At 0.01 the one failure is pair 19, "Workday, no heels" with heels saved, where the Black Pumps reach the top 3 in 1 of 3 runs, and the one gain is pair 1 reaching the same Pumps. The Pumps are the catalog's only heel, so the rest of the pairs rank the same at 0.01 as at 0, and the tie-break picks 0 either way. From 0.02 on, pair 8 (brunch, flats saved) loses fit on both label sets, as the Black Loafers, which the judges don't count as brunch shoes, pass a fitting sandal.

Given pair 3, a funeral with sandals saved, and its first recorded answer, the shoe phrase "black closed-toe pumps" with `exclude_tags: ["heels"]`, the search with `$shoe_picks = ["sandals"]` at 0 returns:

```
0.193  Black Pumps
0.277  Black Flats
0.303  Black Loafers
```

and that meets `pick_stays_out`: the closest sandal, Black Sandals, is fifth at 0.354. At 0.05 it scores 0.304, 0.001 behind the third shoe. The `heels` exclusion doesn't remove the Pumps, because exclusions match tags and the Pumps' `heels` is only in `shoe_type`. In the second answer, "black flat shoes", Black Sandals is already third at 0 (0.288), so that run misses the expectation at every weight, and at 0.05 the sandals rise to second. Only the third answer excluded sandals. The top 3 of a 10-shoe slot is 30% of it, and pairs 1 and 19 rest on one pair of shoes, so this shows a direction, not proof. The sweep should be re-run when the store has shoes.

**Style.** The three judges labeled every product with the styles it fits. On the store's 39 products, 33 are timeless and sophisticated, 28 comfortable and relaxed, 2 colorful and eclectic, and none chic and avant-garde, so a saved style mostly changes how a phrase is worded. On the five pairs with a saved style (15 to 18 and 20), 3 runs each:

| Route | Style match in the top 3 | Occasion fit |
|---|---|---|
| No style | 17.7 | 52.7 |
| Style in the prompt | 22.3 | 54.7 |
| Labeler style tags, bonus 0.1 | 25.3 | 53.0 |
| One labeled style per product, bonus 0.1 | 22.7 | 52.7 |
| FashionCLIP similarity to style text, bonus 0.05 | 20.0 | 53.7 |

The prompt route needs no new labels and kept the funeral with Colorful & eclectic saved in plain black. Labeler tags scored higher, but DeepSeek wrote those tags and also helped grade them, and they'd need a new label field. FashionCLIP ranked chic products below random. Five pairs show a direction, not proof.


**One-piece bias.** `wearsOnePiece` in `services/recommendation.go` gives an outfit its one-piece when the one-piece's score, less `onePieceBias`, is lower than the average of its top's and bottom's. Measured on 2026-12-07 against prod (74 active products: 22 store tops and 7 basic ones, 1 store bottom and 12 basic ones, 10 store one-pieces, 12 accessories, 10 basic shoes). The eval replays 26 requests through `RecommendProducts` as a shopper with no saved preferences, so one-pieces are searched: the 10 from the 2026-12-07 QA, 14 more, and 2 that type "I want to wear a dress". Each request is in one group. Dressy (wedding guest, party, date night, gala) should get at least 1 one-piece for most requests, everyday (work, errands, travel, work from home) should stay mostly separates, and open (brunch, baby shower, funeral, beach) only has to avoid worse swaps. A swap is an outfit whose shape differs from the one at the same rank at bias 0. It is worse when it fits the request less. A piece scores 1 for carrying one of the request's occasions in `attributes->'tags'` and 1 for one of its formality levels, and separates score the average of the top and bottom.

| `onePieceBias` | Dressy with a one-piece (of 8) | Everyday one-pieces (of 30) | Open one-pieces (of 18) | Asks for a dress, with one (of 2) | Worse swaps |
|---|---|---|---|---|---|
| -0.15 | 4 | 4 | 3 | 0 | 22 |
| -0.10 | 6 | 5 | 6 | 1 | 13 |
| -0.08 | 7 | 7 | 7 | 2 | 11 |
| -0.06 | 7 | 12 | 9 | 2 | 9 |
| -0.04 | 7 | 17 | 9 | 2 | 7 |
| -0.02 | 7 | 20 | 9 | 2 | 2 |
| 0 | 7 | 23 | 11 | 2 | 0 |
| 0.02 | 7 | 26 | 12 | 2 | 1 |
| 0.04 | 8 | 27 | 12 | 2 | 1 |
| 0.08 | 8 | 28 | 14 | 2 | 2 |
| 0.15 | 8 | 28 | 18 | 2 | 4 |

No value passes. At 0 the one-piece already wins 59 of 78 outfits, everyday requests included, so a positive bias only moves everyday requests further from the rule. A negative bias brings everyday down to 7 of 30 at -0.08, but it swaps 11 outfits across 9 requests to separates that fit worse, among them date night, holiday party and the outdoor summer wedding. `onePieceBias` stays 0. The 2026-12-07 QA most likely saw no dresses for another reason; the QA account itself wasn't checked. Onboarding saves `include_one_pieces` false when the shopper picks a bottom without also picking Dress or Jumpsuit, and then the one-piece slot is never searched. That setting was false for 4 of prod's 5 users. The two requests that ask for a dress already get one at 0, so a `prefer_one_piece` flag would only matter for a shopper who has one-pieces turned off.

To rerun, from `backend/`, with prod's env from Keyflare and `DATABASE_URL` built from its `DB_*` parts the way `productionDatabaseURL` in `cmd/tasks` builds it. The eval opens every connection read-only:

```bash
ONE_PIECE_EVAL=1 go test ./internal/services -run 'TestOnePieceEval$' -v -count=1
```

It replays the answers recorded in `internal/tests/testdata/one_piece_eval.json` and the phrase embeddings in `one_piece_eval_embeddings.json`, so it calls neither the model nor the embedder, and it takes about 2 minutes. After a change to the requests or the `expand_answers` prompt, record them again with the API's full env (one model call per request):

```bash
ONE_PIECE_EVAL_RECORD=1 go test ./internal/services -run TestRecordOnePieceEval -v -count=1
```

Rerun the sweep when the catalog changes. Today the store sells 1 bottom and no shoes, so nearly every separates outfit pairs a store top with a basic bottom, which carries `basicPenalty`. The eval doesn't cover saved preferences (type picks, saved style, one-pieces off) or included products. Each request has one recorded answer, so it doesn't show run-to-run spread from the model. The group and fit labels are mine, and 26 requests show a direction, not proof.

## Open questions

- The accuracy bar of 9 in 10 correct labels stays. It was a starting point the research never tested, and the neckline, shoe and bottom labels all passed it. The shoe and bottom check ran on the hand-labeled basics in `basics.json`, not on the LLM labeler, so it should run again once the store has shoes the labeler labels.
- `necklinePickBonus` is still the untuned 0.05 and needs its own sweep on the store's tops. Only 1 of the fixture's 20 pairs carries a neckline pick (pair 12, brunch with a low neckline saved), so that sweep needs more neckline pairs first.
- The ranking tests the design planned, which replay each eval pair's recorded answers through the search and check its `expect` value, aren't written. They would also need fit labels for the catalog's shoes and bottoms, which the type-pick sweep made and didn't keep. The tests that exist cover the boost on its own (`product_test.go`) and the picks each slot receives (`recommendation_test.go`).
- Picking a bottom in onboarding without Dress or Jumpsuit turns one-pieces off, and that, not `onePieceBias`, is the likely reason the 2026-12-07 QA saw no dresses (see "One-piece bias"). Whether picking pants should mean "no dresses" is undecided.
- The tag lists, type values and style values live in `models`. Ingestion, the prompts, the search and the API's allowed values all read the lists from there. The labeling prompt's hints still name some values in prose, such as "a wedge counts as heels" and the neckline definitions, so renaming a value means updating those hints too.
- "The occasion comes first" stays an instruction in the `expand_answers` prompt, with nothing in the code to enforce it. Manuel decided this, because enforcing it would be very hard and not useful. Pair 3 of the type-pick sweep, a funeral with sandals saved, shows how little stands behind it today: in the first recorded answer the sandals were fifth by distance alone, in the second they were third at every weight, and the `heels` exclusion left the Pumps in because exclusions match tags only. Only the third answer's exclusions took the sandals out.
