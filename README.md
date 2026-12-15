# Birdie & Claire outfit styling hub

A web app where shoppers build outfits around Birdie & Claire pieces. They
answer a short style quiz, describe an occasion, and get three outfit ideas made
from the B&C catalog plus a few generic staples. They can edit an outfit, save
it to collections, share it with a link, and send its B&C pieces straight to a
Shopify cart.

This README covers what was built, what it runs on, and how to run your own
copy. `CONTRIBUTING.md` is the guide for developers changing the code.

## What the app does

- **Sign in with an emailed code.** No passwords. Supabase sends an 8-digit
  code.
- **Style quiz.** New users pick a style (colorful, professional, chic,
  casual), necklines, bottoms and shoes, and say whether they already own B&C
  pieces. Existing customers pick those pieces from the catalog. Everything can
  be changed later in settings.
- **Outfits for an occasion.** The user picks an occasion (work day, wedding,
  casual outing, night out, or their own words), then the setting and weather,
  a vibe, any B&C items the outfits must include, and free-text notes. The app
  returns three outfits.
- **Build from scratch, or start from a saved outfit.**
- **Outfit editor.** Swap any piece, with suggestions for similar items, plus
  undo and tags.
- **Saved outfits and collections**, such as a "Weddings" collection.
- **Share and buy.** An outfit can be made public with a link that shows a
  preview card in Messages, Slack and social apps. "Add all to cart" opens the
  B&C Shopify store with the outfit's B&C pieces already in the cart.
- **My pieces.** The B&C pieces a user owns.
- **Catalog sync.** The app reads the B&C Shopify catalog when it starts and
  then once a day, and labels new products automatically.

## How it differs from the Charter

| Charter | What was built |
| --- | --- |
| Past purchases shape recommendations | Users can record pieces they own, but recommendations don't use them yet. Owned pieces are marked as owned when picking items. |
| Start from a B&C template outfit or your own | Only from your own saved outfits. There are no B&C template outfits. |

## How recommendations work

```
occasion answers + style quiz
        |
        v
 language model        rewrites the answers as short descriptions of
 (OpenRouter)          what each piece of the outfit should look like
        |
        v
 FashionCLIP           turns those descriptions into vectors and ranks the
 (Modal)               catalog items whose photos and text match best, per piece
        |
        v
 combine (fixed rules) takes the top matches for each piece to build three
                       outfits and makes sure each has at least one B&C
                       piece; basics rank slightly behind B&C items
```

The `docs/` folder explains the bigger decisions: why the language model runs
inside the backend (`LLM_Research.md`), how style answers shape results
(`Style_Preferences_Design.md`), and where the basics come from
(`Basics_Research.md`).

## What it runs on

```
             https://your-domain
                    |
   DigitalOcean droplet (one server)
   +------------------------------------+
   |  Caddy: website + HTTPS            |
   |  API (Go)                          |
   +------------------------------------+
      |          |          |         |
  Supabase    Modal     OpenRouter  Shopify
  database,   FashionCLIP  language  B&C catalog
  sign-in,    search       model     and cart
  images
                 Resend sends the sign-in emails for Supabase
```

## Services and keys

Every setting lives in one file, `.env`, at the root of the project. Copy
`.env.example` to `.env` and fill it in. `.env.example` has every name and no
values. Never commit or share `.env`.

| Service | What it does | Plan | Values in `.env` |
| --- | --- | --- | --- |
| DigitalOcean | Runs the website and API | Basic droplet, 2 GB RAM | `DEPLOY_HOST`, `DOMAIN` |
| Supabase | Database, sign-in, image storage | Free (a free project pauses after a week with no activity; Pro avoids that) | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SUPABASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `S3_ENDPOINT`, `S3_PUBLIC_URL`, `S3_REGION`, `S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |
| Resend | Sends the sign-in code emails | Free tier is enough to start | Entered in Supabase, not in `.env` |
| Modal | Runs FashionCLIP, the image and text search model | Starter, pay per use | `EMBEDDER_URL`, `MODAL_PROXY_KEY`, `MODAL_PROXY_SECRET` |
| OpenRouter | The language model (DeepSeek V4.1 Flash) | Pay per use, add credits | `AI_URL`, `AI_API_KEY`, `AI_MODEL` |
| Shopify | Reads the B&C catalog | The existing B&C store | `SHOPIFY_URL`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` |

## Setting up your own copy

Set up each service below, putting its values in `.env` as you go.
`.env.example` explains the format of every value. Then deploy from a computer
with [mise](https://mise.jdx.dev) installed.

### Supabase

Create a project. Its database tables are created on the first deploy, so
there is nothing to copy across. A few settings matter:

- Connect the database through the **session pooler (port 5432)**, not the
  transaction pooler. The transaction pooler breaks database migrations.
- Create a **public** storage bucket for the basics' pictures, and S3 access
  keys for it. The app reads pictures by public URL.
- Sign-in uses an emailed code, not a link. Set the email code length to **8**
  and put `{{ .Token }}` in the sign-in and sign-up email templates.
- Turn on **custom SMTP** (see Resend). Supabase's own sender only sends a few
  emails an hour.

### Resend

Sends the sign-in emails through Supabase's custom SMTP setting. Verify the
domain the emails come from. Until you do, Resend only delivers to your own
address.

### Modal

Runs FashionCLIP. `ml/embedder/README.md` explains how to deploy it to your
account and create the proxy token that `.env` needs. It runs on CPU and shuts
down when idle, so it costs little.

### OpenRouter

Add credits and create an API key. The app uses
`deepseek/deepseek-v4.1-flash`. Any OpenAI-compatible provider works instead;
only the three `AI_*` values change.

### Shopify

Use a Dev Dashboard app with the `read_products` permission, installed on the
B&C store. The app and the store must belong to the same Shopify organization.

### DigitalOcean

Create an Ubuntu droplet with 2 GB of memory and your SSH key, and point your
domain at its IP address. Install Docker on it and add **2 GB of swap**.
Building the app needs more than 2 GB of memory, and without swap the droplet
freezes during the first deploy.

### Deploy

```sh
mise run deploy
```

This copies the code and `.env` to the droplet, builds the app there, applies
any database changes, and gets the HTTPS certificate. It ends with
`live at https://<your-domain>`. Run it again after any change to the code or
to `.env`.

### Load the basics

Basics are generic staples (white tee, jeans, flats and so on) that complete
outfits next to B&C pieces. They are not for sale. The list is
`backend/data/basics.json`, and their pictures are the `basics-images` folder
that came with this package. Load them once after the first deploy:

```sh
mise run deploy:basics -- --images basics-images
```

Running it again is safe. To add or change a basic, edit `basics.json`, add its
picture to the folder, and run it again.

## Contacts

See the Contacts page of the Project Charter.
