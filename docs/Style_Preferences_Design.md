# Style preferences: how they shape recommendations

During onboarding a shopper can save the necklines, bottoms, shoes and styles they like, and whether they wear dresses and jumpsuits. This doc explains what the recommender does with those answers, why, and what is still unproven.

## The occasion comes first

A saved preference only counts when it suits the occasion. A shopper who saved sandals should still get closed shoes for a funeral. This rule lives in the instructions to the language model, and nothing in the code enforces it. That was a deliberate decision: enforcing it would be very hard and not worth it. It isn't airtight, though. In testing, a funeral request with sandals saved still ranked sandals third in one of three answers.

## Where preferences are used

```
shopper's occasion answers + saved preferences
        |
        v
[ language model ]   writes a search phrase per outfit slot,
        |            plus tags to prefer and tags to rule out
        v
[ product search ]   ranks the catalog by similarity to each phrase,
        |            nudged by tags and saved picks
        v
three outfits
```

The shopper's saved bottoms, shoes and styles go to the language model along with their occasion answers, and the model works them into its search phrases where they fit. Shoes and bottoms only affect their own slot, while a saved style can shape every slot. A shopper with no saved preferences gets the same prompt as before preferences existed.

The search can also give a small boost to products whose labeled type matches a saved pick. Necklines get this boost, at a starting weight nobody has tuned yet. The shoe and bottom boost is off: measured on Birdie & Claire's catalog, every positive weight pushed the wrong shoes up for some occasions and gained almost nothing.

A shopper who picks Dress or Jumpsuit in onboarding can be offered a one-piece instead of a top and bottom. One who picks only other bottoms isn't. A shopper who picked no bottoms, or has no saved preferences, gets one-pieces too.

When the model decides something doesn't suit the request ("no heels", "nothing white"), the search drops every product with that tag or type. Colors are the exception. A product sold in several colors is never ruled out because of one of them.

## What product labels the ranking needs

All of this depends on accurate labels on every product: its outfit slot, its type within the slot (neckline, bottom type, shoe type), and tags for color, formality, occasion, season, pattern, fabric and fit. Every label comes from a fixed list, so a saved pick and a product label compare directly.

The language model labels store products during the Shopify catalog sync. It looks at the photo, not just the store's own fields, because those are sometimes wrong (a pair of flats typed as heels, for example). The basics, the stock shoes, bottoms and accessories that fill gaps in the store catalog, are labeled by hand in the basics list, and nothing relabels them when they load.

A wrong label can remove a good product. Exclusions read the type labels, so a mislabeled pair of flats can disappear from an outfit it would have suited. Before the ranking relies on a new label, someone should hand-check a sample of it. The bar so far is 9 in 10 correct.

## What was tested

These are records of past experiments. They can't be rerun from the repo as it stands.

- On a 360-product test catalog, sending saved shoes and bottoms in the prompt raised how often the shopper's pick appeared from about half of cases to about three quarters, at an occasion-fit cost smaller than the normal run-to-run swing. A type boost on top raised it to nearly every case, but only with accurate labels. With an early automated labeler that got most heels wrong, the boost added almost nothing, which is why label quality comes before the boost.
- Sending only shoes and bottoms worked on both models tried. Sending every preference was the best option on one model and the worst on the other. Necklines are left out of the prompt and only affect ranking.
- Neckline labels on the store's tops matched three models' judgments in 21 of 22 tops.
- Shoe and bottom labels on the basics, checked by eye against each photo, were clearly right in 21 of 22. The odd one is a shoe named "Black Pumps" whose photo shows heeled ankle boots.
- A small bonus for matching preferred tags improved overall occasion fit. A few funeral and workday cases got slightly worse, by less than the normal run-to-run variation.
- Most store products read as professional or casual, so a saved style mostly changes how the search phrase is worded. Putting the style in the prompt improved style matches without hurting occasion fit, so that's the route the app takes.

## Known open issues

- The shoe and bottom labels were only checked on the hand-labeled basics, because the store sold no shoes at the time. Once it does, check the labeler's shoe and bottom labels and measure the shoe and bottom boost again.
- The neckline boost has never been tuned. Tuning it needs more test cases with a saved neckline; the current test set has one.
- No automated test replays recorded model answers through the search and checks the outfits that come out. The existing tests cover the boost and what each slot receives, not end-to-end ranking quality.
- The labeling instructions describe some label values in prose (for example, that a wedge counts as a heel). Renaming a value means updating that prose too, not only the list.
