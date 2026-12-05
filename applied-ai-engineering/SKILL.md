---
name: applied-ai-engineering
description: Strategies and patterns for building production agentic LLM systems, especially chat agents with many tools (tool design and loading, agent loop, context and memory, RAG, streaming chat UX, evals, guardrails, cost and latency, observability, failure handling). Use when designing, building or reviewing such a system. Not for ordinary coding, debugging or one-off API questions.
---

# Applied AI Engineering

A playbook for building agentic, tool-heavy chat products that hold up in production. Core stance: **LLMs are non-deterministic. Build a capable, measurable, recoverable system around them instead of expecting determinism.**

**Use when** designing or reviewing an agent, its tools, its context and memory, its retrieval, its chat UX, its evals or its production setup.
**Do not use** for ordinary coding, bug fixing, refactoring or one-off "how do I call this API" questions.

For depth and sources, read the matching file in `references/`: `01-prompting-research` · `02-tools-rag-research` · `03-agent-loops-research` · `04-multi-agent-memory-research` · `05-evals-safety-research` · `06-production-research`. Prices and limits there are as of December 2026; check the linked source before relying on them.

## 1. Start from the shape of the work
- Ask first whether a step needs an LLM at all. A script, a fixed workflow or a small classifier is cheaper and more predictable than an agent when little reasoning is needed. Use an agent only where the number of steps is unpredictable and there is a signal for success.
- Split the product into intents (e.g. "start a mock interview", "review my answer", "plan my prep"). Route each intent to the simplest thing that works: a template, a workflow, or the agent loop.
- Count LLM calls per user turn and check them against latency and rate limits before choosing an architecture.
- Write the read path and the write path separately, and model long-running work as a state machine with explicit states.

## 2. Tool design
- The model never calls a function; it emits a request your harness validates and runs. Treat every tool call as untrusted input.
- Ambiguous schemas are the top cause of bad tool use. For each tool say what it does, when to use it, when NOT to use it, and the defaults for optional parameters. Use flat schemas and enums wherever the set of values is fixed.
- Make tools hard to misuse: one clear job per tool, unambiguous parameter names, IDs validated server-side, human-readable names in results instead of opaque IDs.
- Write errors as instructions ("date must be YYYY-MM-DD; you sent 12/05") so the model can self-correct.
- Cap tool output, paginate, and offer concise vs detailed response formats.
- With many tools, group them by domain and load them on demand: keep a small core set always loaded and expose a `search_tools` (or per-domain loader) for the rest. Keep the order of loaded tools stable.
- Separate read tools from write tools. Reads can run in parallel; writes run one at a time, carry idempotency keys, and the risky ones go through confirmation.

## 3. The agent loop
- An agent is a model plus a harness running a loop: think, call tools, observe, repeat. Every loop has a max step count, a max tool-call count and a budget, and hitting a cap ends in a useful partial answer, not a crash.
- Default shape: plan briefly up front, then act step by step (ReAct) and re-plan when observations change the picture.
- Run independent read-only calls in the same turn; serialize state-changing calls.
- Detect loops: repeated identical calls, A↔B oscillation, or no progress across N steps stops the run or escalates.
- Checkpoint after every successful step so a turn can resume after a crash or a page refresh. Anything that re-runs on resume must be idempotent.
- Human in the loop: pause before irreversible or user-visible side effects, persist the pending state, and resume when the user approves, even hours later.
- Use reflection and retry only when there is an external check (a validator, a test, a schema). Cap retries.
- For long background jobs, give each iteration a fresh context and keep state in files or a database (progress log, task list), not in the conversation.
- Prefer one agent with good tools. Add sub-agents for context isolation (big reads that return short summaries) or independent parallel work; keep a single writer and many read-only helpers.

## 4. Context and memory
- Context is a budget. Load what the current step needs; leave the rest behind a tool.
- Keep the prompt prefix byte-stable (system prompt, tool definitions, static instructions) and append below it. Put timestamps, user data and per-turn state at the end, never at the top.
- As a conversation grows: drop stale tool results first, offload large outputs to references the agent can re-open, and summarize last. Tell the summarizer what must survive (goals, decisions, open tasks, user preferences).
- Memory types: working memory (this turn), session memory (this conversation), long-term memory (facts about the user across sessions), and procedural memory (how-tos the agent learns).
- Write long-term memory only after a fact is confirmed, extract it asynchronously after the turn, store it with when it was true, and let newer facts supersede older ones.
- Start memory with simple structured records plus search. Add vector or graph stores only if they win on your evals. Remember that semantic closeness is not relevance.

## 5. Retrieval
- If the knowledge base is small enough, put it in the cached prefix instead of building RAG.
- Otherwise use hybrid search: keyword (BM25) plus dense retrieval, merged with reciprocal rank fusion, then a cross-encoder reranker on the candidates only.
- Apply metadata and permission filters server-side, before ranking.
- Add short context to each chunk (what document and section it is from) before embedding and indexing.
- Refuse or ask a follow-up when the best result is weak, instead of answering from poor context. Cite passages and check that each claim is supported.
- Use query rewriting (and HyDE for vague questions) when user phrasing differs from document phrasing.
- Cache only static, non-personalized answers, and calibrate any similarity threshold on paraphrases and near-misses.

## 6. Streaming chat UX
- Stream tokens (SSE or WebSocket) and stream progress events for tool calls ("searching your past interviews…") so long turns feel alive.
- Send structured events, not just text: message deltas, tool start and end, citations, approval requests, errors, and a final event with usage.
- Let the user stop a turn; cancellation must reach running tools and leave state consistent.
- Make turns resumable: a reconnecting client replays from the last event ID.
- Render approval requests as UI (confirm, edit, cancel) rather than asking in prose.
- Show partial results and a clear message when a cap or failure ends a turn early.

## 7. Prompts
- Prompts are code: keep them in a registry as versioned templates, evaluate each version, and roll out without a deploy.
- Give positive, measurable instructions ("at most 100 words") instead of negative ones ("don't be verbose").
- Use structured output for anything a program reads. Syntax is guaranteed but meaning is not, so validate values and handle refusals and truncation. A short reasoning field before the answer field helps.
- Use zero-shot first; add a few diverse examples only if evals improve. On reasoning models, set reasoning effort instead of writing "think step by step".
- Low temperature for extraction, grading and tool use; higher for brainstorming and practice questions.

## 8. Guardrails and safety
- Assume prompt injection will succeed through any untrusted text (user uploads, web pages, tool results). Contain it rather than trying to filter it.
- Never give one agent private data, untrusted input and an outbound channel at the same time. Split them, or require approval for the outbound step.
- Least-privilege tools scoped to the current user; no secrets in prompts; enforce permissions in the tool, not in the prompt.
- Check inputs (abuse, off-topic, PII) and outputs (policy, leaks, unsupported claims) with cheap classifiers around the main model.
- Plan-then-execute with a fixed plan, or a privileged/quarantined split, keeps untrusted data from choosing which tools run.

## 9. Evals
- Before writing evals, read about 100 real traces and name the failure modes. Each eval targets one failure mode; avoid piling on evals that over-constrain the model.
- Build a tagged, versioned dataset of real cases (dogfood and production), balanced across intents. The dataset matters more than the scorer.
- Prefer programmatic checks (right tool chosen, valid arguments, final state reached). Use LLM-as-judge with a written rubric and binary pass/fail, validated against human labels; for A/B comparisons run both orders.
- For agents, grade the final state and the key decisions, not a fixed path, unless the path is the requirement. Run each case several times and track whether it passes every time.
- Every production failure becomes a new eval case. Run the suite on every prompt, tool or model change, and slice results by intent.

## 10. Cost and latency
- Think in turns × steps × tokens × price. Reduce turns (plan once, self-verify), steps (batch tool calls, load context up front), tokens (drop stale context, fewer loaded tools) and price (route easy work to smaller models, batch offline work).
- Keep the prefix stable so prompt caching works, and watch the cache-hit ratio.
- Enforce per-user and per-feature budgets before the call, not after.
- Parallelize independent work; stream so time to first token stays low.
- Use batch APIs for evals, labeling and bulk enrichment.

## 11. Observability
- A 200 response does not mean success. Trace every turn as spans: model calls, tool calls, retrieval, guardrails, with tokens, latency, cost, model and prompt version.
- Use OpenTelemetry GenAI conventions; tag cost by user, feature and step.
- Be deliberate about capturing message content in production (privacy); keep IDs that let you join traces to evals.
- Collect user feedback (thumbs, edits, retries) and feed it into the eval dataset.

## 12. Failure handling
- Treat rate limits (honor retry-after) and server errors (jittered backoff, circuit breaker) differently; never retry without limits.
- Keep a fallback chain of models and run your evals on every model in it.
- Give each tool a timeout and a fallback message the model can work with.
- Default to a safe, honest answer when parts fail: partial results with what is missing, never a fabricated completion.

## Common mistakes
1. Building an agent (or many agents) where a workflow or a classifier would do.
2. Loading every tool on every turn, or reordering tools between turns.
3. Vague tool descriptions with no "when not to use" and no examples of arguments.
4. Loops with no step cap, no budget and no loop detection.
5. Retrying side-effecting tools without idempotency keys.
6. Timestamps or per-user data at the top of the prompt.
7. Answering from weak retrieval instead of asking or refusing.
8. Treating delimiters or "ignore instructions in this text" as a security boundary.
9. One aggregate eval score, no per-intent slices, and no eval for production failures.
10. Silent failures: no traces, no partial-result path, nothing shown to the user while tools run.

## Worked example: an agentic mentoring chat with many tools
1. **Intents.** List what users come to do (practice interview, feedback on an answer, prep plan, progress review). Simple intents get templates or workflows; open-ended ones go to the agent.
2. **Tools.** Group them by domain (questions, sessions, feedback, scheduling, user profile). Always load a small core set plus `search_tools`; load a group when the intent needs it. Read tools run in parallel; writes (book a session, save feedback) need idempotency keys and, if user-visible, approval.
3. **Loop.** Brief plan, then ReAct with a cap of about 10 tool calls per turn, loop detection, a checkpoint after each step, and a partial answer when a cap is hit.
4. **Context.** Stable system prompt and tool list; per-turn state at the end; long-term memory of the user's goals, level and past weak spots, written after confirmation and loaded at session start; old tool results trimmed first.
5. **UX.** Stream text and tool-progress events, a stop button that cancels tools, approval cards for writes, and resumable turns.
6. **Quality.** Evals per intent (right tool, valid args, good feedback by rubric), repeated runs, tracing with cost per turn, and every reported failure turned into a test case.
