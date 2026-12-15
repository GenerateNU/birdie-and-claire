# Embedder

[FashionCLIP](https://huggingface.co/patrickjohncyh/fashion-clip), served on Modal.
`POST /embed` turns text and images into 512-d vectors in the same space, so a
query like "clothes for a wedding" can be compared directly against product
photos. `GET /warm` starts a container ahead of time.


## Deploying to Modal

Do this once per Modal account, and again whenever `app/` changes.

1. `mise run setup` creates `ml/embedder/.venv` from `uv.lock`. If you change
   dependencies, run `uv sync` in `ml/embedder`.

2. Link the Modal CLI to your account. This opens a browser and writes a token
   to `~/.modal.toml`:

   ```sh
   cd ml/embedder
   uv run modal setup
   ```

3. Create the Modal environment the deploy task targets:

   ```sh
   uv run modal environment create birdie-and-claire
   ```

4. Deploy from the repository root. Modal prints the app's URL, which goes in
   `EMBEDDER_URL`:

   ```sh
   mise run ml:embedder:deploy
   ```

5. Create a proxy auth token in the Modal dashboard under Settings, Proxy Auth
   Tokens. The endpoint rejects any request without one. The token ID goes in
   `MODAL_PROXY_KEY` and the secret in `MODAL_PROXY_SECRET`.

The app runs on CPU and scales to zero when idle, so it costs nothing while
nobody uses it. The first request after a quiet period waits for a container
to start.

## Calling it

```sh
curl -X POST "$EMBEDDER_URL/embed" \
  -H "Modal-Key: $MODAL_PROXY_KEY" \
  -H "Modal-Secret: $MODAL_PROXY_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "inputs": [
      {"kind": "text", "value": "red silk dress"},
      {"kind": "image_url", "value": "https://example.com/dress.jpg"},
      {"kind": "image_base64", "value": "<base64 image bytes, no data: prefix>"}
    ]
  }'
```

```json
{ "embeddings": [[0.012, -0.034, ...], [...], [...]] }
```

- It returns one vector per input, in input order. 
- Vectors are L2-normalized, so cosine similarity is just dot product.
- A request takes 1 to 64 inputs. 
- Images can be up to 10 MB. 
  - Image URLs must be `https` and resolve to a public address, and redirects are not followed. 
- Any
invalid input fails the whole request with a 422 whose detail names the input,
  - for example `inputs[2]: ...`.

### Warming up

Call this when a user opens a page that will embed something soon. It returns
204 once a container is up and the model is loaded, and that container then
stays warm for 60 seconds.

```sh
curl "$EMBEDDER_URL/warm" \
  -H "Modal-Key: $MODAL_PROXY_KEY" \
  -H "Modal-Secret: $MODAL_PROXY_SECRET"
```
