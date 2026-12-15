# Language model: why it runs inside the backend, on Genkit

This explains how the backend talks to a language model and why it was built that way.

## What it does today

The backend uses a language model for two jobs:

- Recommendations. It turns a shopper's occasion answers and saved preferences into a short search description for each part of an outfit (top, bottom, shoes and so on), plus things to prefer or rule out. The product search then picks the actual products. The model never picks products itself.
- Catalog sync. When products come in from Shopify, it reads each product's photo and store details and labels it with its slot, type, colors, occasions and similar tags.

The model and the provider are settings, not code. Any provider with an OpenAI-compatible API works, so switching is a configuration change. The app uses OpenRouter. The backend logs each call's cost and response time, which is where to look for real numbers.

## Why inside the backend

The language model layer only sends web requests to a provider. It runs no model of its own and needs no special hardware. The image embedder is different: it's a separate Python service on Modal because the FashionCLIP model it runs is Python-only.

With no reason to split it out, the simplest home was the backend that's already deployed. That means one language, one deploy, no extra network hop, and no second service to secure or monitor. A separate service would allow more elaborate multi-step "agent" setups, but nothing in the app needs them.

## Why Genkit

Genkit is Google's open-source framework for calling language models from Go. It has reached version 1.0 and only breaks its stable features in major releases, and everything the app uses is in that stable part. It talks to any OpenAI-compatible provider through OpenAI's official client library, so changing provider or model needs no code. It also returns answers straight into typed Go structures and comes with a local tool for inspecting calls.

The rest of the backend talks to an interface of our own, not to Genkit directly. Replacing Genkit later would mean writing one adapter, without touching the features that use it.

## Alternatives considered

- Eino (ByteDance) was the close second, with mature support for multi-step workflows. It lost because it hadn't reached 1.0 and had recent breaking changes, it relied on a community copy of the OpenAI client rather than the official one, and the app doesn't need workflows.
- LangGraph (Python) is the most mature option for complex agent workflows, but it would have meant a second service in a second language with its own deploy. It only makes sense if the app outgrows one model call per job.
- LangChainGo was ruled out over its long-term maintenance, Flue because it would be a separate service, and ADK-Go because its support for the providers we needed was experimental.
