# Single Agent Loops and Systems: research notes

## Scope and method
Web research on primary sources (papers, official docs, vendor engineering blogs) published 2022 to 2026, focused on what changed in late 2025 to 2026. Each bullet is finding -> why it matters -> source. Numbers are as reported by the source. Vendor-run benchmarks are marked as such; anything not confirmed from the primary page is flagged "(unverified)".

---

## 1. Agent loop design: workflows vs agents

- **Workflows and agents are different things.** In a workflow, code fixes the path. In an agent, the model picks its own steps and tools. Anthropic lists five workflow patterns: prompt chaining, routing, parallelization (sectioning or voting), orchestrator-workers, and evaluator-optimizer. -> Most production "agents" are really workflows plus one agentic step. Name which one you are building before picking a framework. -> [Anthropic, Building effective agents, 2024-12-19](https://www.anthropic.com/engineering/building-effective-agents)
- **Use the simplest thing that works.** Often that is one LLM call with retrieval and examples. Add complexity "only when it demonstrably improves outcomes". Use agents when you cannot predict how many steps a task needs, success criteria are clear, and feedback loops exist. The loop costs more and errors compound, so you need a reason to use it.
- **Tool design (ACI) can matter more than the prompt.** On SWE-bench, Anthropic spent more time on tools than on the overall prompt. One fix was making tools require absolute file paths, because relative paths broke once the agent changed directory. -> Treat tool schemas like a UX surface ("poka-yoke" them, i.e. make misuse hard). -> same source
- **Tool-writing rules from Anthropic (2025-09-11):**
  - Build a few consolidated tools rather than wrapping every endpoint. Example: one `schedule_event` tool instead of `list_users` + `list_events` + `create_event`.
  - Namespace tool names (`asana_search`, `jira_search`).
  - Return readable names, not UUIDs. This reduced hallucinations.
  - Offer a `response_format` of concise or detailed. In a Slack example, concise used about 1/3 of the tokens (72 vs 206).
  - Paginate or truncate. Claude Code caps tool responses at **25,000 tokens** by default.
  - Make error messages actionable.
  - Evaluate tools with realistic multi-call tasks, then let an agent read the transcripts and improve the tools.
  - -> [Anthropic, Writing effective tools for agents](https://anthropic.com/engineering/writing-tools-for-agents)
- **Limit turns and spend explicitly.** The Claude Agent SDK stops a run with result subtype `error_max_turns` or `error_max_budget_usd` when `max_turns` / `max_budget_usd` is hit. Both default to no limit. The budget check runs after each response, so actual spend can overshoot by one response plus any running subagents. Read-only tools run in parallel; state-changing tools (Edit, Write, Bash) run one at a time. Leave headroom under the budget cap. [Claude Agent SDK: How the agent loop works](https://code.claude.com/docs/en/agent-sdk/agent-loop)

## 2. ReAct, Plan-and-Execute, LLMCompiler, ReWOO, Reflexion: what the papers actually showed

- **ReAct (Yao et al., arXiv Oct 2022, ICLR 2023).**
  - With only **1-2 in-context examples**, it beat imitation and RL baselines by **+34%** absolute success rate on ALFWorld and **+10%** on WebShop.
  - On HotpotQA/FEVER the abstract claims only qualitative gains (less hallucination and error propagation than chain-of-thought), with no headline number.
  - -> The famous gains are on *interactive decision-making*, not QA. -> [arXiv 2210.03629](https://arxiv.org/abs/2210.03629), [Google Research blog](https://research.google/blog/react-synergizing-reasoning-and-acting-in-language-models/)
- **ReWOO (May 2023)** plans all tool calls upfront, without waiting for observations, then runs them. It reported **5x token efficiency** and **+4% accuracy** on HotpotQA vs ReAct-style interleaving. -> Plan-then-execute saves tokens because the full history is not re-sent on every step. The cost is that it cannot adapt mid-plan. -> [arXiv 2305.18323](https://arxiv.org/abs/2305.18323)
- **LLMCompiler (Dec 2023, ICML 2024).** A planner emits a DAG of function calls, a task-fetching unit dispatches them, and an executor runs independent calls in parallel. Compared with ReAct it was faster, cheaper and more accurate. The benefit comes mostly from *parallelism*, not from planning itself. [arXiv 2312.04511](https://arxiv.org/abs/2312.04511)
- **Reflexion (Mar 2023, NeurIPS 2023).** Verbal self-reflections stored in an "episodic memory buffer" lifted HumanEval pass@1 to **91%** vs GPT-4's 80%. The gain depends on an external success signal (here, unit tests). Without one, self-reflection is much weaker (see the "Cannot self-correct reasoning yet" line of work: [arXiv 2310.01798](https://arxiv.org/pdf/2310.01798)). [arXiv 2303.11366](https://arxiv.org/abs/2303.11366)
- **Caveat on dates.** These papers used 2022-2023 models. Current frontier models are trained on agentic traces, and native tool calling has replaced the "Thought:/Action:" text protocol. The *ideas* (interleave, plan, reflect) carry over, but the exact gaps do not. Re-measure on your own task.

## 3. Ralph loop: practitioner experience

- **Origin and core loop.** Geoffrey Huntley's post of **2025-07-14** defines it as `while :; do cat PROMPT.md | claude-code ; done`: one process, one repo, **one task per loop**.
  - Main context acts as a scheduler. Expensive reads go to subagents. His prompts allow up to hundreds of parallel subagents for searching or studying code, but **only 1 subagent for build/test**, to avoid "bad form back pressure".
  - -> The inner loop should fan out *reads* but serialize *verification*. -> [ghuntley.com/ralph](https://ghuntley.com/ralph/)
- **Failure modes he reports.**
  - Placeholder or stub implementations: "the reward function is compiling code".
  - Duplicate implementations when ripgrep misses existing code. The fix is a prompt "sign" telling it to search first and not assume something is unimplemented.
  - A broken build that needs `git reset --hard`.
  - Compile errors flooding the context window.
  - Huntley says it suits greenfield work and gets to about "90% done". Senior engineers are still needed. -> same source
- **Cost claim (contested / anecdotal).** A "$50k contract" MVP was reportedly delivered for **$297**. This comes from a shared iMessage, not a measured study. Treat it as marketing-grade evidence. -> same source
- **Jan 2026 framing.** Huntley calls Ralph a monolithic orchestrator pattern. He argues *against* multi-agent microservices for now ("a red hot mess"). You learn by "watching the loop" and fixing each failure permanently. -> [ghuntley.com/loop (2026-01-17)](https://ghuntley.com/loop/)
- **Community playbook (Clayton Farr; adopted widely around Dec 2025).**
  - Two prompt modes. *Planning*: gap analysis of specs vs code -> `IMPLEMENTATION_PLAN.md`, with no commits. *Building*: pick the top task, implement, validate, update the plan, commit, exit.
  - `AGENTS.md` holds only operational commands (~60 lines). It is not a progress log.
  - The plan is disposable. Regenerate it when the loop drifts.
  - Of ~200K advertised context, ~176K is usable. Aim for **40-60% utilization** (the "smart zone").
  - Backpressure comes from tests, typecheck, lint, and build. For subjective criteria, use LLM-as-judge with binary pass/fail.
  - Running with `--dangerously-skip-permissions` makes the **sandbox the only security boundary**.
  - -> [The Ralph Playbook](https://claytonfarr.github.io/ralph-playbook)
  - The 40-60% figure is a practitioner heuristic, not a measured threshold. It is consistent with Chroma's context-rot results (S4 research file).
- **Anthropic's own long-running harness (2025-11-26)** independently arrived at the same shape.
  - An **initializer agent** writes a JSON feature list (200+ features, all marked failing), `init.sh`, `claude-progress.txt`, and an initial commit.
  - Each later **coding agent** does one feature, then commits clean, mergeable code.
  - The feature list is JSON on purpose: models are less likely to rewrite it wholesale than a Markdown file. Agents may only flip the `passes` field.
  - Failure modes: one-shotting too much, and declaring victory early.
  - End-to-end browser testing (Puppeteer MCP) "substantially improved" results vs unit tests or curl alone.
  - -> [Anthropic, Effective harnesses for long-running agents](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- **Harness v2 (2026-03-24): planner / generator / evaluator.**
  - The evaluator clicks through the running app with Playwright and grades it against "sprint contracts" (one sprint had 27 criteria).
  - Cost: a solo run took 20 min / $9; the full harness took 6 h / $200, "over 20x more" but far more functional.
  - **Context resets vs compaction.** Sonnet 4.5 showed "context anxiety" (wrapping up early as it neared the limit), so resets were essential. Opus 4.5 largely lost that behavior, so resets were dropped.
  - As models improved (Opus 4.6), sprints and per-sprint evaluation were removed. The planner and evaluator stayed only for tasks at the edge of what the model can do.
  - -> Harness pieces have a shelf life. Re-test whether each one still earns its cost after every model upgrade. -> [Anthropic, Harness design for long-running apps](https://anthropic.com/engineering/harness-design-long-running-apps)

## 4. How coding agents work (Claude Code, Codex, Cursor)

- **Claude Code context budget (official docs, illustrative numbers).** Before the first prompt:
  - system prompt ~4.2K tokens
  - auto-memory ~0.7K
  - MCP tool *names* ~0.1K (schemas are deferred via tool search)
  - skill *descriptions* ~0.45K
  - CLAUDE.md files ~2.1K
  - A subagent's research uses its own window (~9.9K in the example) and returns a ~420-token summary.
  - -> Progressive disclosure is the design principle: names and descriptions up front, bodies on demand. -> [Claude Code: Explore the context window](https://code.claude.com/docs/en/context-window)
- **What survives Claude Code compaction.**
  - Re-injected from disk: system prompt, project-root CLAUDE.md and unscoped rules, auto memory, the plan-mode plan.
  - Re-read: **up to 5 most recently modified files**. Any file >5K tokens comes back only as a path reference.
  - Invoked skill bodies: capped at **5K tokens each / 25K total**, oldest dropped first.
  - Lost (summarized away): path-scoped rules and nested CLAUDE.md files.
  - Auto-compaction triggers near a model-specific window. `/autocompact 500k` tunes it. `/compact focus on X` steers the summary. A `PreCompact` hook can archive the full transcript first.
  - -> Put anything that must survive compaction in root CLAUDE.md, not in the first prompt. Put critical instructions at the top of SKILL.md, because truncation keeps the start. -> same source + [Agent SDK loop docs](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- **Anthropic's published compaction recipe.** Keep architectural decisions, unresolved bugs, and implementation details. Drop redundant tool output. Clearing tool results is "one of the safest lightest touch forms of compaction". Tune the compaction prompt for recall first, then precision. -> [Anthropic, Effective context engineering, 2025-09-29](https://anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- **Codex loop internals (OpenAI, 2026-01-23).**
  - Prompt order: system, then tools/instructions, then input. The input holds the sandbox description, `AGENTS.md` (32 KiB default cap), environment, then the user message.
  - Each request keeps the prior prompt as an **exact prefix** so the prompt cache hits.
  - Config changes mid-session are *appended* as new messages, never edited in place.
  - Things that break the cache: changing tools, model, sandbox/approval mode, or cwd. An MCP bug that listed tools in nondeterministic order also caused misses.
  - Codex is stateless (no `previous_response_id`) to support zero-data-retention customers.
  - Total payload grows quadratically, but caching makes sampling cost linear.
  - Compaction uses a `/responses/compact` endpoint that returns an opaque encrypted `compaction` item, triggered by `auto_compact_limit`.
  - -> Two leading harnesses converge on: append-only history, stable prefix, server-side or LLM compaction. -> [OpenAI, Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop)
- **Grep vs embeddings: the debate as of 2026.**
  - Claude Code first used RAG with Voyage embeddings. Agentic search (glob/grep/read, with the model choosing how many rounds) "outperformed everything. By a lot". Boris Cherny admits this was mostly internal "vibes" plus some benchmarks.
  - Reasons given: indexes go stale, and storing an index of sensitive code is a security liability. Accepted cost: more latency and tokens.
  - -> [Latent Space podcast, 2025-05-07](https://www.latent.space/p/claude-code)
  - **Counter-evidence (vendor-run):** Cursor reports that adding semantic search to grep raised answer accuracy by **12.5% on average (6.5-23.5% by model)**, with +2.6% code retention on 1,000+ file repos. Cursor's conclusion is that the *combination* works best. -> [Cursor, Improving agent with semantic search, 2025-11-06](https://cursor.com/blog/semsearch)
  - Verdict: **contested, and each side measures something different.** Grep wins on freshness, simplicity, and security. Embeddings help on large repos and on conceptual queries whose wording does not appear in the code. Practical default: grep first, semantic search when the wording won't match.
- **Edit formats.**
  - Aider's benchmark on GPT-4 Turbo: unified diffs scored **61% vs 20%** for SEARCH/REPLACE on a laziness benchmark (89 refactor tasks), with **3x fewer** lazy "...rest of code" comments.
  - Their design rules:
    - Use a familiar format (git diff).
    - **Drop line numbers** and treat each hunk as search-and-replace.
    - Edit whole functions, not individual lines. Line-level edits gave 30-50% more errors.
    - Apply patches flexibly. Disabling fuzzy matching gave **9x more** edit errors.
  - -> [Aider, Unified diffs make GPT-4 Turbo 3x less lazy](https://aider.chat/docs/unified-diffs.html), [Aider edit formats](https://aider.chat/docs/more/edit-formats.html)
  - OpenAI ships a dedicated `apply_patch` tool for the same reason: a line-number-free diff format the model is trained on. -> [OpenAI apply_patch tool docs](https://developers.openai.com/api/docs/guides/tools-apply-patch)
  - Claude Code's `Edit` is exact-string replacement, which also avoids line numbers.
  - Results are model-specific (the Aider numbers are from a 2023-24 model).
- **AST/LSP edits in practice.** No major harness uses AST rewriting as its *default* edit primitive. They use string-match or patch edits plus LSP/diagnostics for verification. AST transforms are best for mechanical refactors (renames, signature changes) run as a tool or codemod. This is inference from the harness docs above, not a published benchmark.

## 5. Context engineering (the 2025-2026 core skill)

- **Context rot is gradual, not a cliff.** Every token spends attention budget (n² pairwise attention). Advice:
  - Write the system prompt at the "right altitude", between brittle if-else rules and vague guidance.
  - Use a minimal, non-overlapping tool set. "If a human can't clearly choose a tool, neither can an agent."
  - Give a few canonical examples, not a list of edge cases.
  - Retrieve just in time: keep lightweight references such as paths and URLs.
  - For long tasks, combine compaction, structured note-taking (NOTES.md or to-dos), and subagents that return **1,000-2,000-token** condensed summaries.
  - -> [Anthropic, Effective context engineering](https://anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- **Manus lessons (Yichao "Peak" Ji, 2025-07-18), from 4 framework rewrites:**
  - **KV-cache hit rate is the #1 production metric.**
    - Input:output token ratio is about **100:1**.
    - Cached input costs **$0.30/MTok vs $3/MTok** uncached on Claude Sonnet (10x).
    - Keep the prefix stable: no second-precision timestamps at the top.
    - Keep context append-only and serialize JSON deterministically (key order).
  - **Mask tools, don't remove them.** Removing tools mid-run breaks the cache and confuses references to past actions. Use logit masking or prefill instead, with shared prefixes (`browser_`, `shell_`).
  - **File system as restorable compression.** Drop page content but keep the URL; drop a document but keep its path.
  - **Recite goals.** Rewriting `todo.md` pushes objectives to the end of the context, which counters lost-in-the-middle over the **~50 tool calls** of a typical task.
  - **Keep errors in context** so the model updates its beliefs.
  - **Avoid self-few-shotting.** Add controlled variation, because repetitive batches (e.g. 20 resumes) drift.
  - -> [Manus, Context engineering lessons](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
- **Tension to know about.** Compaction and tool removal both *break the prompt cache*. Manus avoids rewriting history and prefers restorable offloading. Claude Code and Codex compact only near the limit. So compact rarely and deliberately, not every few turns.

## 6. Durable execution for agents

- **Pattern consensus.** Model calls and tool calls become *durable steps* (activities). The agent loop is deterministic orchestration code whose step results are journaled. A crash replays the journal and skips completed steps. This makes "checkpoint after every step" automatic.
- **Temporal + OpenAI Agents SDK.** Announced 2025-07-30; Python integration **GA 2026-03-23**. `Runner.run` works unchanged, and each agent invocation runs as a Temporal Activity. You get retries for rate limits and network errors, crash resume without redoing finished steps, per-agent scaling, and traces in both UIs. The announcement cites no customer metrics. -> [Temporal blog](https://temporal.io/blog/announcing-openai-agents-sdk-integration), [Temporal docs](https://docs.temporal.io/develop/python/integrations/openai-agents-sdk)
- **Framework-agnostic durability.** Pydantic AI supports about ten backends, including Temporal, DBOS, Prefect, and Restate.
  - Temporal wraps tool calls and MCP in activities. Tool args are serialized into history, so encrypt secrets with a payload codec.
  - DBOS runs workflows as Postgres-backed checkpoints inside your own process, with no separate cluster.
  - -> Choose by ops appetite: Temporal for a dedicated cluster with mature tooling; DBOS when Postgres is enough; Restate and Inngest are lighter, event-driven alternatives. -> [Pydantic AI durable execution overview](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/index.md), [DBOS: crashproof agents](https://dbos.dev/blog/durable-execution-crashproof-ai-agents)
- **LangGraph semantics that catch people out.**
  - `interrupt()` needs a checkpointer plus `thread_id`. Resume with `Command(resume=...)`.
  - **On resume the whole node re-runs from the top**, so any side effect before `interrupt()` must be idempotent (upserts). Better, put it in a separate node.
  - Don't wrap `interrupt()` in a bare try/except, because it catches the pause signal.
  - Don't reorder interrupts non-deterministically: resume values are matched by position.
  - -> [LangGraph interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts.md), [Durable execution](https://docs.langchain.com/oss/python/langgraph/durable-execution)
- **Claude Agent SDK.** Sessions can be resumed or forked by `session_id`. A `session_store` adapter mirrors transcripts to your backend so a stateless host can resume. A session is a transcript file that can live in pluggable storage. [Agent SDK agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- **Anthropic research system lesson.** Errors in stateful agents compound. They resume from checkpoints rather than restart, and use **rainbow deployments** so in-flight long runs are not broken by a new release. -> [Anthropic, multi-agent research system, 2025-06-13](https://www.anthropic.com/engineering/multi-agent-research-system)

## 7. Human-in-the-loop: current SDK primitives

- **OpenAI Agents SDK.** Guardrails run at three points:
  - input guardrails: first agent only
  - output guardrails: final agent only
  - tool guardrails: per tool, on args or results
  - A failure trips a "tripwire" exception.
  - **Approvals:** mark a tool `needsApproval`. The run returns `interruptions` plus a resumable `state`, which you can serialize (`result.to_state()`), store, and resume hours later.
  - Queue-based approval plus resume is now a built-in primitive. [OpenAI, Guardrails and human review](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals)
- **Claude Agent SDK permission modes.**
  - `default`: an unapproved call goes to the `canUseTool` callback; with no callback, it is denied.
  - `acceptEdits`, `plan`, `dontAsk`: for headless runs; deny anything not pre-approved.
  - `auto`: a model classifier reviews risky actions.
  - `bypassPermissions`: isolated environments only.
  - Hooks such as `PreToolUse` can block a call. The model then receives the rejection as the tool result.
  - Tool-level confirmation is a config flag here. [Agent SDK agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)
- **LangGraph** patterns: approve/reject with `Command(goto=...)`, edit state, interrupt inside a tool to edit args, and parallel interrupts resumed by ID. -> [LangGraph interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts.md)

## 8. Agent SDK landscape (late 2026)

| SDK | Loop model | Notable primitives | Source |
|---|---|---|---|
| Claude Agent SDK (formerly Claude Code SDK) | Claude Code's loop as a library (bundles native binary) | built-in Read/Edit/Bash/Grep/WebFetch, subagents, skills, hooks, permission modes, `max_turns`/`max_budget_usd`, compaction, session resume/fork | [docs](https://code.claude.com/docs/en/agent-sdk/agent-loop) |
| OpenAI Agents SDK | Runner loop over Responses API | handoffs, guardrails/tripwires, `needsApproval`, sessions, tracing; Temporal integration | [docs](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals) |
| LangGraph | explicit state graph | checkpointers, `interrupt()`, time travel, stores | [docs](https://docs.langchain.com/oss/python/langgraph/durable-execution) |
| Pydantic AI | typed agent | pluggable durability (Temporal, DBOS, Prefect, Restate, ...) | [docs](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/index.md) |

Decision rule (synthesis):
- Want a coding-style agent with files and shell out of the box? Use the Claude Agent SDK.
- Need multi-provider handoffs and approvals? Use the OpenAI Agents SDK.
- Need an explicit, auditable state machine? Use LangGraph.
- Need crash-proof multi-hour runs? Put the loop on a durable-execution engine whichever SDK you use.

---


## Sources
- Anthropic, Building effective agents (2024-12-19): https://www.anthropic.com/engineering/building-effective-agents
- Anthropic, Writing effective tools for agents (2025-09-11): https://anthropic.com/engineering/writing-tools-for-agents
- Anthropic, Effective context engineering for AI agents (2025-09-29): https://anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Anthropic, Effective harnesses for long-running agents (2025-11-26): https://anthropic.com/engineering/effective-harnesses-for-long-running-agents
- Anthropic, Harness design for long-running application development (2026-03-24): https://anthropic.com/engineering/harness-design-long-running-apps
- Anthropic, How we built our multi-agent research system (2025-06-13): https://www.anthropic.com/engineering/multi-agent-research-system
- Claude Code docs, Explore the context window: https://code.claude.com/docs/en/context-window
- Claude Agent SDK, How the agent loop works: https://code.claude.com/docs/en/agent-sdk/agent-loop
- OpenAI, Unrolling the Codex agent loop (2026-01-23): https://openai.com/index/unrolling-the-codex-agent-loop
- OpenAI, Guardrails and human review: https://developers.openai.com/api/docs/guides/agents/guardrails-approvals
- OpenAI, apply_patch tool: https://developers.openai.com/api/docs/guides/tools-apply-patch
- Manus, Context engineering for AI agents (2025-07-18): https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus
- Yao et al., ReAct (2022): https://arxiv.org/abs/2210.03629
- Xu et al., ReWOO (2023): https://arxiv.org/abs/2305.18323
- Kim et al., LLMCompiler (2023/ICML 2024): https://arxiv.org/abs/2312.04511
- Shinn et al., Reflexion (2023): https://arxiv.org/abs/2303.11366
- Huang et al., LLMs cannot self-correct reasoning yet (2023): https://arxiv.org/pdf/2310.01798
- Geoffrey Huntley, Ralph Wiggum as a "software engineer" (2025-07-14): https://ghuntley.com/ralph/
- Geoffrey Huntley, everything is a ralph loop (2026-01-17): https://ghuntley.com/loop/
- Clayton Farr, The Ralph Playbook: https://claytonfarr.github.io/ralph-playbook
- Latent Space, Claude Code with Boris Cherny and Cat Wu (2025-05-07): https://www.latent.space/p/claude-code
- Cursor, Improving agent with semantic search (2025-11-06): https://cursor.com/blog/semsearch
- Aider, Unified diffs make GPT-4 Turbo 3x less lazy: https://aider.chat/docs/unified-diffs.html ; edit formats: https://aider.chat/docs/more/edit-formats.html
- Temporal, OpenAI Agents SDK integration (2025-07-30; GA 2026-03-23): https://temporal.io/blog/announcing-openai-agents-sdk-integration
- Pydantic AI, durable execution overview: https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/index.md
- DBOS, durable execution for crashproof agents: https://dbos.dev/blog/durable-execution-crashproof-ai-agents
- LangGraph docs, interrupts: https://docs.langchain.com/oss/python/langgraph/interrupts.md ; durable execution: https://docs.langchain.com/oss/python/langgraph/durable-execution
