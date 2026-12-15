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
| The quiz asks about colors | No colors question. Style, neckline, bottoms and shoes only. |
| Past purchases shape recommendations | Users can record pieces they own, but recommendations don't use them yet. Owned pieces are marked as owned when picking items. |
| Start from a B&C template outfit or your own | Only from your own saved outfits. There are no B&C template outfits. |
| Personalized recommendations | Recommendations come from the occasion flow. The home page shows recent outfits, collections and new B&C arrivals, not a personalized feed. |
| (not in the Charter) | Weather, vibe and must-include items in the occasion flow. Generic staples ("basics") to complete outfits. Link previews for shared outfits. Swap suggestions in the editor. |
| (not in the Charter) | Account deletion is a command an admin runs, not a button in the app. |

## How recommendations work

```
occasion answers + style quiz
        |
        v
 language model        rewrites the answers as short descriptions of
 (OpenRouter)          what each piece of the outfit should look like
        |
        v
 FashionCLIP           turns those descriptions into vectors and finds the
 (Modal)               catalog items whose photos and text match best
        |
        v
 three outfits         at least one B&C piece each; basics fill the gaps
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
| Supabase | Database, sign-in, image storage | Pro (free projects pause after a week idle) | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SUPABASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `S3_ENDPOINT`, `S3_PUBLIC_URL`, `S3_REGION`, `S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |
| Resend | Sends the sign-in code emails | Free tier is enough to start | Entered in Supabase, not in `.env` |
| Modal | Runs FashionCLIP, the image and text search model | Starter, pay per use | `EMBEDDER_URL`, `MODAL_PROXY_KEY`, `MODAL_PROXY_SECRET` |
| OpenRouter | The language model (DeepSeek V4.1 Flash) | Pay per use, add credits | `AI_URL`, `AI_API_KEY`, `AI_MODEL` |
| Shopify | Reads the B&C catalog | The existing B&C store | `SHOPIFY_URL`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` |

## Setting up your own copy

Do these in order. You need a computer with [mise](https://mise.jdx.dev) and
Git installed, and the project folder unzipped.

### 1. Supabase

1. Create a project on the Pro plan. Save the database password.
2. **Connect, Session pooler:** copy host, user and database name into `DB_HOST`,
   `DB_USER`, `DB_NAME`. Set `DB_PORT=5432` and `DB_PASSWORD` to the password.
   Use the session pooler (port 5432), not the transaction pooler (6543), which
   breaks migrations.
3. **Project Settings, API:** the project URL goes in both `SUPABASE_URL` and
   `VITE_SUPABASE_URL`. The publishable (anon) key goes in
   `VITE_SUPABASE_ANON_KEY`.
4. **Storage:** create a **public** bucket named `basics`. Set
   `S3_BUCKET=basics`, `S3_REGION` to the project's region (for example
   `us-east-1`), `S3_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3`
   and `S3_PUBLIC_URL=https://<project-ref>.supabase.co/storage/v1/object/public/basics`.
5. **Storage, S3 Access Keys:** create a key. Its ID and secret go in
   `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.
6. **Authentication, Sign In / Providers, Email:** set the email OTP length to
   **8**.
7. **Authentication, Emails, SMTP Settings:** turn on custom SMTP with your
   Resend details (step 2 below). Supabase's built-in email only sends a few
   messages an hour.
8. **Authentication, Emails, Templates:** in both "Magic link or OTP" and
   "Confirm sign up", put `{{ .Token }}` in the message. That is the code the
   user types in.
9. **Authentication, URL Configuration:** set the Site URL to
   `https://<your-domain>`.

The tables are created on the first deploy. There is no data to copy across.

### 2. Resend

1. Create an account and verify the domain the emails come from (Domains, Add
   domain, then add the DNS records it shows). Until a domain is verified,
   Resend only delivers to your own address.
2. Create an API key. In Supabase's SMTP settings use host `smtp.resend.com`,
   port `465`, user `resend`, the API key as the password, and a sender on your
   verified domain.

### 3. Modal (FashionCLIP)

Follow `ml/embedder/README.md`. It deploys the model to your Modal account and
gives you `EMBEDDER_URL`, `MODAL_PROXY_KEY` and `MODAL_PROXY_SECRET`. It runs on
CPU and shuts down when idle, so a quiet day costs close to nothing.

### 4. OpenRouter

Create an account, add credits, and create an API key. Then set:

```
AI_URL=https://openrouter.ai/api/v1
AI_API_KEY=<your key>
AI_MODEL=deepseek/deepseek-v4.1-flash
```

Any OpenAI-compatible service works here if you ever want to switch. Only these
three values change.

### 5. Shopify

In the Shopify Dev Dashboard, use an app with the `read_products` permission,
installed on the B&C store and owned by the same Shopify organization. Its
client ID and secret go in `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET`.
`SHOPIFY_URL` is the store's `https://<store>.myshopify.com` address.

### 6. The droplet

1. Create a DigitalOcean droplet: Ubuntu 24.04, Basic, 2 GB RAM. Add your
   computer's SSH key when asked.
2. Point your domain's DNS **A record** at the droplet's IP address.
3. Install Docker on it, once:

   ```sh
   ssh root@<droplet-ip> 'apt-get update && apt-get install -y docker.io docker-compose-v2 docker-buildx'
   ```

4. In `.env`, set `DEPLOY_HOST=root@<droplet-ip>` and `DOMAIN=<your-domain>`.

### 7. Deploy

From the project folder:

```sh
mise install
mise run deploy
```

This copies the code and `.env` to the droplet, builds the app there, applies
any database changes, and waits until the site answers. It ends with
`live at https://<your-domain>`. The first run takes several minutes and also
gets the HTTPS certificate. On startup the app pulls in the Shopify catalog.

Run the same command after any change to the code or to `.env`.

### 8. Load the basics

Basics are generic staples (white tee, jeans, flats and so on) that complete
outfits next to B&C pieces. They are not for sale. The list is
`backend/data/basics.json`, and their pictures are the `basics-images` folder
that came with this package. Load them once after the first deploy:

```sh
mise run deploy:basics -- --images basics-images
```

It uploads each picture to Supabase Storage and adds the basic to the catalog.
Running it again is safe: it updates what is already there. To add or change a
basic, edit `basics.json`, put its PNG in the folder under the name in its
`image_file`, and run it again.

## Day to day

- **Ship a change:** `mise run deploy`.
- **Delete a user and their data:** `mise run db:prod:user:delete -- someone@example.com`
- **See the server's logs:**

  ```sh
  ssh root@<droplet-ip> 'cd /opt/birdie-and-claire && docker compose -f deploy/docker-compose.yml --env-file .env logs --tail 100 api'
  ```

## When something goes wrong

- **The deploy says the API never became healthy.** Read the logs. The API
  stops at startup and names any missing or wrong `.env` value, an unreachable
  bucket, or a database it can't reach.
- **"Couldn't send the code" at sign-in.** Check Supabase, Logs, Auth. It's
  almost always SMTP: a wrong Resend key, or an unverified sender domain.
- **The emailed code is a link, not numbers.** The `{{ .Token }}` template
  change (Supabase step 8) is missing.
- **"Create outfits" fails.** Check that the OpenRouter key has credits, and
  that `EMBEDDER_URL` and the Modal proxy token are right.

## Contacts

See the Contacts page of the Project Charter.
