# Production LLM Systems (state of practice, Dec 2026): research notes

## Scope and method
Web research done 2026-12-05 on prompt caching, cost levers, OpenTelemetry GenAI conventions, observability, reliability patterns, streaming, production agent case studies, and self-improving agents. **[verified 2026-12-05]** means the source was read that day. **[not re-fetched]** means the primary source was located but could not be re-read this session because the fetch budget ran out; figures come from the published source as I know it. **Prices and limits change often:** every number here is as seen on 2026-12-05, and you should check the linked page before relying on it.

---

## 1. Prompt caching, per provider (as of 2026-12-05)

### Anthropic (Claude API) [verified 2026-12-05] [docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- **Breakpoints:** up to **4** `cache_control` markers per request. **Automatic caching** is a single top-level `cache_control` that moves the breakpoint to the last cacheable block as the conversation grows. It uses one of the 4 slots and is not available on Bedrock.
- **TTL:** 5 min by default, refreshed free on every hit. Set `"ttl": "1h"` for one hour. When you mix TTLs, the 1h entries must come before the 5m entries.
- **Price multipliers on base input:** 5-min write **1.25x**, 1-hour write **2x**, read **0.1x**. Opus 5.5 and Sonnet 5.5 read at 0.05x, and some newer models at 0.025x.
- **Minimum cacheable length** depends on the model: **512** tokens (newest models), **1,024**, **2,048**, or **4,096** (e.g. Opus 4.5/4.6 and Haiku 4.5). A shorter prompt is silently not cached: check that `cache_creation_input_tokens` and `cache_read_input_tokens` are not both 0.
- **Lookback:** a write happens only at a breakpoint. A read searches backwards up to **20 blocks** per breakpoint. If a growing conversation moves more than 20 blocks past the last write, add a second breakpoint.
- **Invalidation order:** tools → system → messages, so a change invalidates its own level and everything after it. Changing tool definitions invalidates everything. Changing `tool_choice`, adding or removing images, or (on some models) changing thinking or effort settings invalidates the message cache.
- **Usage accounting:** `input_tokens` counts **only the uncached tokens after the last breakpoint**. Total input = read + creation + input_tokens.
- **Pre-warm** the cache with `max_tokens: 0`. Caches are isolated per organization, and per workspace on the first-party API.

### OpenAI [verified 2026-12-05] [docs](https://developers.openai.com/api/docs/guides/prompt-caching)
- Caching is automatic or implicit. On **GPT-5.6+** there is a **1,024**-token minimum and an explicit TTL: `prompt_cache_options.ttl` = `"30m"` (default) or `"12h"` (Responses API only). On GPT-5.6+, writes cost **1.25x** (30m) or **2.5x** (12h), and reads cost **0.1x** (0.05x on some models). Earlier models have **no write surcharge** and retain caches for about 5-10 min in memory (up to 1h), or up to 24h with extended retention.
- **`prompt_cache_key`** routes related requests to the same cache. Keep it to about **15 requests/min per key**. Above that, traffic overflows to other machines and gets fewer hits, so split hot prefixes across several keys.
- Usage fields: `usage.input_tokens_details.cached_tokens` and `cache_write_tokens`. The page claims cached input is discounted by "up to 95%".

### Google Gemini [verified 2026-12-05] [docs](https://aistudio.google.com/docs/caching?lang=rest)
- **Implicit caching is on by default** for Gemini 2.5+ and has **no storage fee**. Minimum request size is 2,048 tokens on 2.5 and 4,096 on Gemini 3/4. The discount is **90%** on Gemini 3.x Flash and 3.1 Pro (80% on Flex and Batch for 3.1 Pro), and **95%** on Gemini 4.
- **Explicit caches** (create a cache object with a TTL) exist for Gemini 2.5 and 3 through GenerateContent. Gemini 4 and the Interactions API support **implicit caching only**. The page doesn't state a default TTL or storage price for explicit caches; check the [Vertex context-cache docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/context-cache/context-cache-overview) and the pricing page.
- Google's advice: order the request from static to volatile, don't change `thinking_level` or reorder tools mid-session, send requests that share a prefix close together in time, and track `cached/total input` as a metric.

### Caching takeaways
- **Cache hit rate is an SLO.** Alert when `cache_read / total_input` drops, which usually means someone put a timestamp, UUID, or reordered tool list into the prefix. Gemini's docs recommend tracking exactly this ratio. [Gemini docs](https://aistudio.google.com/docs/caching?lang=rest)
- **Batch + cache:** the discounts stack on Anthropic, but hits within a batch are best-effort, typically **30-98%**. Use the 1-hour TTL for batches. [verified] [Anthropic batch docs](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

## 2. Cost optimization levers

- **Batch APIs.**
  - *Anthropic Message Batches:* **50% off**. Up to 100,000 requests or 256 MB per batch. Most batches finish in under 1 h, and any batch expires at 24 h. Results are kept for 29 days, and batch jobs are not ZDR-eligible. [verified] [docs](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
  - *OpenAI Batch API:* 50% off with a 24 h completion window. [not re-fetched] [docs](https://developers.openai.com/api/docs/guides/batch)
  - *OpenAI Flex processing:* batch-level prices on the synchronous API, in exchange for slower responses and occasional "resource unavailable" errors. **Priority** processing is the opposite: you pay more for lower and steadier latency. [not re-fetched] [Flex docs](https://developers.openai.com/docs/guides/flex-processing), [pricing](https://openai.com/api/pricing/)
  - *Gemini* has Batch and Flex tiers, and their cache discounts differ from Standard (see section 1).
- **Model routing.** RouteLLM trains routers on preference data and sends easy queries to smaller models while keeping close to frontier quality. Router quality depends on the domain, so validate it on your own eval slices. [not re-fetched] [arXiv 2406.18665](https://arxiv.org/abs/2406.18665), [LMSYS blog](https://lmsys.org/blog/2024-07-01-routellm/)
- **Uber's cost levers (Nov 2026):**
  - Move narrow skills onto a smaller worker model.
  - Cut turns per skill where a step can be merged.
  - Watch for polling loops: notification polling was a large share of spend in their most expensive sessions.
  - With 100+ MCP tools, tool definitions alone took **50-70k tokens** before any user input. "Code mode" (the agent writes code against the tools instead of calling them one at a time) keeps intermediate data out of context.

  [verified] [Uber](https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/). These are the tokens-per-step and steps-per-turn levers in practice.
- **Distill a stable workflow into a small model.** In Arpit Bhayani's post, a QLoRA-tuned **Qwen2.5-3B** was trained on 5,116 oracle-generated multi-turn traces. Each trace had to pass 8 programmatic checks, and the loss was masked to assistant turns only. Results: **93.0%** on 500 held-out scenarios vs 92% for cached Gemini 2.5 Pro and 20% for the untuned 3B. Input tokens dropped from about 5,200 to 450.

  The author's caveats: the environment is simulated and its labels are oracle-defined, and it is a single run. Local hardware is compared with API prices, and when the rules change you must retrain instead of editing a prompt. **Decision rule:** distill only workflows that are high-volume, slow to change, and checkable by code. [verified] [Arpit: Compiling a workflow into a 3B model](https://arpitbhayani.me/blogs/compiling-an-sop-into-a-3b-model/)
- **Multi-agent cost.** Anthropic found single agents use about **4x** the tokens of chat and multi-agent systems about **15x**. Token usage alone explained about 80% of the performance variance on their browsing eval. Their multi-agent setup beat single-agent Opus 4 by **90.2%** on an internal research eval. **Implication:** use multi-agent only when the task is valuable and parallelizable enough to pay for the extra tokens. [not re-fetched] [Anthropic: multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)

## 3. OpenTelemetry GenAI semantic conventions (status Dec 2026)

- **Status: still "Development" (experimental).** In semconv **v1.42.0 (2026-06-12)** the GenAI and MCP conventions moved out of the main repo into `open-telemetry/semantic-conventions-genai`, and the old pages are now deprecated redirect stubs. As of July and September 2026 the new repo had **no tagged release**. [verified] [dev.to status write-up](https://dev.to/azena-ai/opentelemetrys-genai-semantic-conventions-are-not-stable-yet-heres-what-actually-shipped-in-2026-3mke), [Dash0 explainer, 2026-09-14](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained), [OTel registry (deprecated stub)](https://opentelemetry.io/docs/specs/semconv/attributes-registry/gen-ai/)
- **Attribute renames to know:**
  - `gen_ai.system` is **deprecated; use `gen_ai.provider.name`**. Note the value is `x_ai`, not `xai`.
  - `gen_ai.response.finish_reasons` is an **array**, not `finish_reason`.
  - `gen_ai.usage.prompt_tokens/completion_tokens` were replaced by `gen_ai.usage.input_tokens/output_tokens`.

  [verified] [registry](https://opentelemetry.io/docs/specs/semconv/attributes-registry/gen-ai/)
- **Cache and reasoning attributes:** `gen_ai.usage.cache_read.input_tokens`, `gen_ai.usage.cache_creation.input_tokens`, `gen_ai.usage.reasoning.output_tokens`. **Gotcha:** in OTel, `input_tokens` *includes* cached tokens, but Anthropic's `usage.input_tokens` *excludes* them. A naive mapping under-counts input, so normalize in one mapping layer. [verified] [registry](https://opentelemetry.io/docs/specs/semconv/attributes-registry/gen-ai/), [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- **Span names:**
  - `{gen_ai.operation.name} {gen_ai.request.model}` (e.g. `chat claude-…`)
  - `execute_tool {tool.name}`
  - `invoke_agent {agent.name}`
  - `invoke_workflow {name}`
- **Well-known operation names:** `chat, text_completion, generate_content, embeddings, retrieval, execute_tool, create_agent, invoke_agent, invoke_workflow, plan`, plus memory operations. **Correlation attributes:** `gen_ai.conversation.id`, `gen_ai.agent.name`, `gen_ai.tool.name`, `gen_ai.tool.call.id`. [verified] [genai spans spec](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md), [Dash0](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained)
- **Content capture is opt-in:** `gen_ai.system_instructions`, `gen_ai.input.messages`, `gen_ai.output.messages`, controlled by `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` = `NO_CONTENT` (default) / `SPAN_ONLY` / `EVENT_ONLY` / `SPAN_AND_EVENT`. You can also offload content to external storage and keep only a `*_ref` attribute. Dash0 advises capturing full content only outside production, or redacting it first. [verified] [spans spec](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md), [Dash0](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained)
- **Metrics:**
  - `gen_ai.client.token.usage`
  - `gen_ai.client.operation.duration`
  - `gen_ai.client.operation.time_to_first_chunk` (client-side TTFT)
  - Agent counters: `gen_ai.invoke_agent.tool_calls`, `gen_ai.invoke_agent.inference_calls`

  **Useful signal:** if model calls rise while tool calls stay flat, the agent is deliberating without acting. If calls to the same tool keep rising, it is probably stuck in a retry loop. [verified] [Dash0](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained)
- **Practice:** pin your instrumentation library version and keep attribute names in one mapping module, because names can still change without a deprecation window. Uber computes 12 per-skill measures from OTel hooks **without recording prompt text**. [verified] [Dash0](https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained), [Uber](https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/)

## 4. LLM observability tools [not re-fetched unless marked]
- **Langfuse** (OSS and cloud; built on OTel; ClickHouse backend): traces, cost, prompt management, datasets and experiments, LLM-as-judge on live traces. It now advertises v4 and an AI gateway. [Langfuse docs](https://langfuse.com/docs), [guides](https://langfuse.com/guides)
- **LangSmith, Braintrust, Arize Phoenix, Datadog LLM Observability, Helicone, and gateway-native logging** (LiteLLM, Vercel AI Gateway) cover overlapping ground. The trend is to send OTel GenAI spans to more than one backend. The deciding factors are self-hosting and PII rules, how well it integrates evals, and pricing per span. No single winner is established, so treat any ranking as opinion.

## 5. Rate limits, fallbacks, circuit breakers

- **Anthropic limits:**
  - Token bucket with continuous refill, measured as RPM, ITPM (input tokens/min), and OTPM (output tokens/min) per model.
  - 429 responses carry a `retry-after` header, and `anthropic-ratelimit-*` headers report remaining capacity.
  - For most current models, **cache reads don't count toward ITPM**, so caching also raises effective throughput.
  - 529 `overloaded_error` means the provider is at capacity, not you. Retry it with backoff or fail over.
  - Sudden traffic spikes can hit acceleration limits, so ramp up gradually.

  [not re-fetched] [rate limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors)
- **OpenAI** returns `x-ratelimit-remaining-requests/tokens` and `x-ratelimit-reset-*` headers. Read them and back off *before* you get a 429. [not re-fetched] [OpenAI pricing/docs](https://developers.openai.com/api/docs/pricing.md)
- **Gateway pattern (LiteLLM router as reference):**
  - Per-deployment `allowed_fails` and then a **cooldown**, which is a circuit breaker per deployment.
  - Bounded `num_retries`.
  - Ordered `fallbacks`.
  - A separate **context-window fallback**: on a "context too long" error, switch to a larger-context model instead of retrying.

  [not re-fetched] [LiteLLM reliability](https://docs.litellm.ai/docs/proxy/reliability), [router config](https://docs.litellm.ai/docs/router/api_reference/configuration)
- **Fallback-chain details worth handling:**
  - **Caches don't move across providers.** The first requests after failing over to a different provider pay full price and run at uncached latency, so budget for that spike.
  - Fallback models need **their own eval pass**, because prompts are tuned per model. Uber now plans to "compile SKILL.md per model family". [verified] [Uber](https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/)
  - A changed `tool_choice` or tool set breaks the Anthropic cache even on the same model. [verified] [Anthropic caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- **Durable execution for agents.** Temporal, and its OpenAI Agents SDK and Vercel AI SDK integrations, run each LLM and tool call as an *activity*. Activities retry automatically, and the workflow resumes from where it stopped after a crash instead of starting over. This gives idempotent step boundaries, so a retried step never repeats a side effect such as a purchase. [not re-fetched] [Temporal: Durable AI](https://docs.temporal.io/ai), [OpenAI Agents SDK integration](https://temporal.io/blog/announcing-openai-agents-sdk-integration). Anthropic's research agent likewise resumes from where the error occurred and uses **rainbow deployments** so running agents aren't broken mid-task by a deploy. [not re-fetched] [Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system)

## 6. Streaming: SSE, cancellation, resumable streams

- **Resumable streams.** The Vercel AI SDK's `resumable-stream` writes generated chunks to Redis. A client that reconnects (after a refresh or network drop) replays what it missed from a GET endpoint, and generation keeps running server-side. The AI SDK docs note that stream resumption **does not work together with abort/cancel**, so you must choose per feature. [not re-fetched] [AI SDK: resume streams](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams.md), [Upstash guide](https://upstash.com/blog/resumable-llm-streams). With plain SSE, put an `id:` on each event and resume from the client's `Last-Event-ID` header against a server-side buffer. [not re-fetched] [Ably: resume tokens & Last-Event-ID](https://ably.com/blog/resume-tokens-last-event-id-llm-streaming-reconnection)
- **OpenAI background mode.** With `background: true`, the response runs server-side. You can poll it, or reattach to the stream from a given `sequence_number` (`starting_after`). Developers report that a background stream can't be reattached once it is more than about 5 minutes old, so after that you poll for the result. [not re-fetched] [OpenAI background guide](https://developers.openai.com/api/docs/guides/background), [community report](https://community.openai.com/t/stream-background-this-response-can-no-longer-be-streamed-because-it-is-more-than-5-minutes-old/1372287)
- **Dropped streams:** a retry re-sends the prompt. Prompt caching keeps the re-sent prefix cheap, and server-side resumable generation means nothing is regenerated. The remaining trade-off is that a cancel no longer saves compute when you use resumable streams.

## 7. Agent reliability: production case studies

- **Anthropic multi-agent research system.** Lead agent plus parallel subagents. Key details: prompts that teach the lead to delegate with clear objectives, output formats, and task boundaries; effort-scaling rules (simple queries get 1 agent and a few tool calls, complex ones get many); parallel tool calls cut research time by up to about 90%; end-state LLM-judge evals with a rubric, starting from about 20 queries; full production tracing; resume-from-checkpoint; rainbow deploys. Weakness: the subagents run synchronously, so the slowest one sets the pace (the straggler problem). [not re-fetched] [Anthropic](https://www.anthropic.com/engineering/multi-agent-research-system)
- **Uber agent skills at scale.** Skills grew from 1 to more than 5,000 in a year, with over 1M invocations a month. Skills are tiered (Domain / Core / Always-on, about 100 always-on). Agents file "papercut" bug reports about their own friction, and hundreds were fixed. Skills are pruned as models improve, because "removing words or whole skills can improve results". Deterministic steps are done by scripts, not LLMs. [verified] [Uber](https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/)
- **Workflows before agents.** Anthropic's "Building effective agents" advises starting with the simplest pattern (a single call, then prompt chains or routing) and adding autonomy only when it measurably helps. First ask whether you need an LLM at all. [not re-fetched] [Anthropic](https://www.anthropic.com/engineering/building-effective-agents)

## 8. Self-improving agents and tool creation

- **GEPA is reflective *prompt* evolution, not tool creation.** It samples trajectories, has an LLM reflect in natural language on what went wrong, proposes prompt edits, and keeps a Pareto frontier of candidates. It reports beating GRPO (an RL method) by about 10% on average (up to 20%) with **up to 35x fewer rollouts**, and beating MIPROv2. It was an ICLR 2026 oral. It is available as a DSPy optimizer. [not re-fetched; venue verified via search] [arXiv 2507.19457](https://arxiv.org/abs/2507.19457), [ICLR 2026](https://iclr.cc/virtual/2026/poster/10009493)
- **Voyager** is the canonical "write a tool, keep it" design. Its pieces: an automatic curriculum; a **skill library of executable code** indexed by embeddings of skill descriptions; and an iterative loop that feeds back environment results, execution errors, and self-verification. It reports about 3.3x more unique items and tech-tree milestones up to 15.3x faster than earlier methods in Minecraft. [not re-fetched] [arXiv 2305.16291](https://arxiv.org/abs/2305.16291)
- **Industrial version: skills plus evals.** Uber's SKILL.md marketplace adds a linter and a quality score, ablation evals before promotion, telemetry-based ranking, and retirement of stale skills. Test a tool before trusting it. [verified] [Uber](https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/)
- **Safety of self-written tools.** Agent-written code is the OWASP agentic risk ASI05 (Unexpected Code Execution), and tool registries are ASI04 (Agentic Supply Chain). Sandbox the code, review it before promoting it to shared tiers, and scope its credentials. [verified] [OWASP Agentic Top 10](https://genai.owasp.org/top-10-for-agentic-applications-2026/)

## 9. Sync vs async vs batch: decision rules
- **Sync + streaming:** a human is waiting and needs the first token in about 1 s. Budget for p99, and cap `max_tokens` and turns.
- **Async (queue + webhook or poll, or OpenAI background mode, or a durable workflow):** anything over about 30-60 s, multi-step agents, or work that needs retries without the user seeing them. [OpenAI background](https://developers.openai.com/api/docs/guides/background), [Temporal](https://docs.temporal.io/ai)
- **Flex / low-priority sync:** batch-like prices without restructuring into batch files, if you can tolerate 429s and slow responses. [OpenAI Flex](https://developers.openai.com/docs/guides/flex-processing)
- **Batch:** evals, backfills, labeling, embeddings. 50% off, usually done in under 1 h, hard limit 24 h. Combine with the 1-hour cache TTL. [Anthropic batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- **Compile or distill:** stable, high-volume, code-verifiable workflows. [Arpit 3B post](https://arpitbhayani.me/blogs/compiling-an-sop-into-a-3b-model/)

---


## Sources
- Anthropic prompt caching (read 2026-12-05): https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Anthropic batch processing (read 2026-12-05): https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Anthropic rate limits / errors: https://platform.claude.com/docs/en/api/rate-limits , https://platform.claude.com/docs/en/api/errors
- OpenAI prompt caching (read 2026-12-05): https://developers.openai.com/api/docs/guides/prompt-caching
- OpenAI Batch / Flex / Background / pricing: https://developers.openai.com/api/docs/guides/batch , https://developers.openai.com/docs/guides/flex-processing , https://developers.openai.com/api/docs/guides/background , https://openai.com/api/pricing/
- Gemini caching (read 2026-12-05): https://aistudio.google.com/docs/caching?lang=rest ; Vertex: https://docs.cloud.google.com/vertex-ai/generative-ai/docs/context-cache/context-cache-overview
- OTel GenAI: https://opentelemetry.io/docs/specs/semconv/attributes-registry/gen-ai/ ; https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-spans.md ; https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained ; https://dev.to/azena-ai/opentelemetrys-genai-semantic-conventions-are-not-stable-yet-heres-what-actually-shipped-in-2026-3mke
- Uber, Optimizing Uber's agent skills (2026-11-23): https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/
- Arpit Bhayani, Compiling a workflow into a 3B model: https://arpitbhayani.me/blogs/compiling-an-sop-into-a-3b-model/
- Anthropic, How we built our multi-agent research system (2025): https://www.anthropic.com/engineering/multi-agent-research-system
- Anthropic, Building effective agents (2024): https://www.anthropic.com/engineering/building-effective-agents
- RouteLLM (2024): https://arxiv.org/abs/2406.18665 , https://lmsys.org/blog/2024-07-01-routellm/
- GEPA (2025; ICLR 2026): https://arxiv.org/abs/2507.19457
- Voyager (2023): https://arxiv.org/abs/2305.16291
- LiteLLM reliability: https://docs.litellm.ai/docs/proxy/reliability
- Temporal Durable AI: https://docs.temporal.io/ai ; https://temporal.io/blog/announcing-openai-agents-sdk-integration
- Vercel AI SDK resume streams: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams.md ; Upstash: https://upstash.com/blog/resumable-llm-streams ; Ably: https://ably.com/blog/resume-tokens-last-event-id-llm-streaming-reconnection
- OWASP Agentic Top 10 2026: https://genai.owasp.org/top-10-for-agentic-applications-2026/
- Langfuse: https://langfuse.com/docs , https://langfuse.com/guides
