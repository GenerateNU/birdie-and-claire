# Basics: filling the gaps in the store catalog

Birdie & Claire doesn't sell pants, shoes or jackets, so the recommender can't build a full outfit from the store alone. Basics are stock pieces (jeans, sneakers, a white tee and so on) that fill those gaps. This doc explains where they come from, how they're stored, and how the store's own pieces stay ahead of them.

## What's in the set

There are 35 basics, all womenswear, in neutral colors (black, white, denim, camel, grey):

- 12 bottoms: jeans, trousers, skirts and shorts
- 10 shoes: sneakers, boots, loafers, flats, pumps and sandals
- 7 tops: tees, a button-down, a camisole, and jackets (a trench, a blazer, a denim jacket)
- 6 accessories: belts, bags, earrings and sunglasses

They're defined in a single list in the repo (`backend/data/basics.json`). Each entry has a fixed ID, a name, its outfit slot, its type and its tags. A person writes and checks every label by hand. No language model labels basics when they load.

## Where the images come from

Photos were hand-picked from Pixabay, then Pexels. Anything we couldn't find there was generated with OpenAI's image tool. In the final set, 24 of 35 images are generated, 8 come from Pixabay and 3 from Pexels. A person checked every image either way.

Why these sources:

- Pixabay's license allows commercial use without attribution and doesn't forbid embedding images. Its terms ban scraping, so each photo was downloaded by hand, once. Nothing in the app calls Pixabay.
- Pexels has similar terms.
- OpenAI's terms give us ownership of generated images as far as the law allows.
- Only front-on shots on plain backgrounds were used, so basics sit well next to the store's product photos. Anything with a visible logo was skipped, since the license doesn't cover logos for commercial use.

Ruled out:

- Adobe Stock: its license bans AI and machine-learning use, and every image gets embedded.
- Unsplash: its license restricts AI and machine-learning use.
- Freepik: the free plan requires attribution, AI images need a paid plan for commercial use, and its AI terms are unclear.
- Amazon and affiliate APIs: they require a link to the retailer and don't allow storing images.
- Other stores' catalogs: that would be scraping, and the photos belong to them.
- Open datasets: the clean ones are non-commercial only. The one commercial-friendly set is phone photos of clothes lying on beds and rugs.

## How basics are stored

A basic is a product like any store product, except it has no Shopify identity. The app treats it as a basic for that reason. Basics load through their own loader, not the Shopify sync, because they only change when the list changes. The loader updates each basic in place by its ID, so running it again never creates duplicates, and it skips basics whose name and image haven't changed.

Images are copied into our own public storage bucket rather than linked from the source site, so they can't disappear. Each basic gets two versions of its image:

- a transparent PNG, which the outfit canvas draws. A transparent background matters because the canvas removes white backgrounds and would otherwise erase a white tee.
- the same image flattened onto white, which only the image embedder reads. The embedder ignores transparency and would see black where the PNG is clear.

## How Birdie & Claire pieces stay ahead

Basics exist to complete an outfit, not to compete with the store. Two rules keep them in their place:

- A basic gets a small ranking penalty, so it only wins a slot when it's clearly a better match than every store piece.
- Every outfit includes at least one store piece whenever the store has one that fits. If the best match in every slot is a basic, the recommender swaps one slot for its best store option.

## Sources

- [Pixabay content license](https://pixabay.com/service/license/) and [terms](https://pixabay.com/service/terms/): commercial use, logos, and the scraping ban
- [Pexels help center](https://help.pexels.com/hc/de-de/articles/900005880463): limits on automated collection for machine learning
- [OpenAI Services Agreement](https://openai.com/policies/services-agreement/): ownership of generated images
- [Adobe Stock license terms](https://adobe.com/content/dam/cc/en/legal/terms/enterprise/pdfs/PSLT-Stock-WW-2022v1.pdf): the AI and machine-learning ban
- [Unsplash help center](https://help.unsplash.com/en/articles/2612332-what-do-you-mean-by-compiling-photos-to-replicate-a-similar-or-competing-service): limits on AI and machine-learning use
- [Freepik AI usage rights](https://www.freepik.com/ai/faq/legal-aspects-and-usage-rights): attribution and paid plans
- [Amazon Associates policies](https://affiliate-program.amazon.com/help/operating/policies): no storing images, and image links kept for 24 hours at most
- [Amazon Berkeley Objects](https://registry.opendata.aws/amazon-berkeley-objects/) and [DeepFashion](https://mmlab.ie.cuhk.edu.hk/projects/DeepFashion.html): non-commercial licenses
- [CC0 clothing dataset](https://github.com/alexeygrigorev/clothing-dataset): the 5,000 phone photos
