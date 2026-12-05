# Multi-Agent Systems and Memory: research notes

## Scope and method
I researched primary sources (papers, official docs, vendor engineering blogs) from 2023 to 2026, focusing on what is known as of late 2025 to 2026. Each bullet runs finding -> why it matters -> source. Numbers are as reported by the source. Memory-vendor benchmarks are disputed, so I flag every number that comes from a vendor's own evaluation.

---

## 1. Memory systems: architectures in use

- **MemGPT / Letta (Oct 2023).** MemGPT treats the context window like RAM and external stores like disk. The model pages data in and out with its own function calls: the "main context" is in the prompt, the "external context" is recall and archival storage. This is the origin of "model-controlled memory". Letta is the productized version. [arXiv 2310.08560](https://arxiv.org/abs/2310.08560v2), [Berkeley Sky project page](https://sky.cs.berkeley.edu/project/memgpt/)
- **Mem0 (Apr 2025).** (Pipeline description from the paper body, not re-checked this session.) Mem0 runs an extract-and-update pipeline: an LLM pulls salient facts from each exchange and decides whether to ADD, UPDATE, DELETE or ignore them against what is already stored. There is an optional graph variant. Write asynchronously, then reconcile: is each stored fact still valid (keep, update or delete)?
  - Claimed results on LoCoMo (vendor-run): **26% relative** gain over OpenAI memory on LLM-as-judge, **91% lower p95 latency** and **>90% fewer tokens** than full context. The graph variant adds about 2%. -> [arXiv 2504.19413](https://arxiv.org/abs/2504.19413)
- **Zep / Graphiti (Jan 2025).** A temporally aware knowledge graph. Facts are edges that carry validity time, so an old fact gets invalidated instead of overwritten, and you can still ask what was true at time T.
  - Claimed results (vendor-run): DMR **94.8% vs MemGPT 93.4%**. On LongMemEval, up to **+18.5% accuracy** and **90% lower latency** than baselines. -> Use this when facts change over time (addresses, plans, org charts) and you need history, not just the latest value. -> [arXiv 2501.13956](https://arxiv.org/abs/2501.13956)
- **LangMem (LangChain, 2025-02-18).** Three memory types:
  - semantic: facts, stored as a profile or a collection
  - episodic: past interactions, often distilled into few-shot examples (no dedicated utilities yet)
  - procedural: learned behaviour, stored as **rewritten system-prompt instructions**. An optimizer reviews successful and failed runs and edits the prompt (`metaprompt`, `gradient`, `prompt_memory`).
  - Procedural memory can live as playbooks in a knowledge base, or, as LangMem shows, in the prompt itself. [LangMem SDK launch](https://www.langchain.com/blog/langmem-sdk-launch)
- **Anthropic memory tool + context editing (2025-09-29).**
  - The memory tool is a client-side file directory that persists across conversations. You control where it is stored.
  - Context editing automatically clears stale tool calls and results near the limit.
  - Internal agentic-search eval: memory + context editing **+39%**, context editing alone **+29%**. On a 100-turn web-search eval, context editing **cut tokens 84%** and let runs finish that otherwise ran out of context.
  - -> "Files as memory" is now a first-party API primitive. -> [Claude, Managing context on the Developer Platform](https://claude.com/resources/articles/context-management)
- **Taxonomy origin.** CoALA (Sumers, Yao, Narasimhan, Griffiths; Sep 2023) frames language agents with modular memory: working memory plus long-term episodic, semantic and procedural memory, and internal versus external actions. Common memory types map onto it. The abstract only says "modular memory components"; the four names come from the paper body. -> [arXiv 2309.02427](https://arxiv.org/abs/2309.02427)

## 2. Memory benchmarks and the "benchmark wars"

- **LoCoMo (2024).** Very long multi-session dialogues, used by Mem0, Zep and Letta.
  - Known problems (Zep's critique): conversations are short enough that a **full-context baseline scores about 73%**, which beats Mem0. There are no knowledge-update questions. Category 5 lacks ground truth. There are speaker misattributions and ambiguous questions. -> [Zep, "Lies, damn lies, statistics" (2025-05-06, updated 2026-06-03)](https://www.getzep.com/blog/lies-damn-lies-statistics-is-mem0-really-sota-in-agent-memory/)
  - A third-party audit claims a large share of LoCoMo answer keys are wrong and that lenient judges accept wrong answers. **(Unverified; not peer-reviewed.)** [DEV post](https://dev.to/penfieldlabs/we-audited-locomo-64-of-the-answer-key-is-wrong-and-the-judge-accepts-up-to-63-of-intentionally-33lg)
- **The dispute, in numbers. This is contested; there is no neutral leaderboard.**
  - Mem0's paper put Zep at 65.99% and Mem0-graph at 68.44%.
  - Zep re-ran itself at **75.14% ±0.17**. It says Mem0 misconfigured Zep: both speakers were given the user role, timestamps went into the text instead of `created_at`, and searches ran sequentially, which inflated latency. -> same Zep source
  - Letta scored **74.0%** with gpt-4o-mini by putting conversation history in a file and giving the agent plain file-search tools. Letta's team (who built MemGPT) also says they could not reproduce how Mem0 ran MemGPT on LoCoMo. -> [Letta, Benchmarking AI agent memory (2025-08-12)](https://www.letta.com/blog/benchmarking-ai-agent-memory)
  - -> Takeaway: on LoCoMo, a well-prompted agent with grep over a file is roughly as good as specialized memory layers, and full context is a strong baseline. Evaluate on your own data.
- **LongMemEval (Oct 2024, ICLR 2025).** 500 questions testing five abilities: information extraction, multi-session reasoning, **temporal reasoning, knowledge updates and abstention**. Commercial assistants and long-context LLMs lose about **30% accuracy** over sustained interactions.
  - Fixes it proposes: session decomposition, fact-augmented key expansion, time-aware query expansion. -> This benchmark tests the "Is it still valid?" step that LoCoMo misses. Prefer it for evaluating update and forgetting logic. -> [arXiv 2410.10813](https://arxiv.org/abs/2410.10813v2)
- **Letta's argument.** Memory quality depends more on whether the agent knows *when and how* to call retrieval than on the retrieval backend. Simple tools that models were trained on (files, grep) can beat knowledge graphs the model uses poorly. -> [Letta](https://www.letta.com/blog/benchmarking-ai-agent-memory)

## 3. Context window management: compaction, context rot, offloading

- **Context rot (Chroma, 2025-07-14).** 18 models were tested, including GPT-4.1, Claude 4, Gemini 2.5 and Qwen3. Accuracy drops as input length grows **even when the task stays the same**.
  - Lower similarity between the question and the target fact ("needle") speeds up the decline.
  - **A single distractor hurts**, and four compound the damage.
  - Surprisingly, **shuffled haystacks beat coherent ones** across all 18 models.
  - On LongMemEval, focused ~300-token inputs consistently beat the full ~113K-token input.
  - -> Long context does not replace retrieval or curation. Removing irrelevant but similar-looking content matters as much as including the right content. -> [Chroma, Context Rot](https://www.trychroma.com/research/context-rot)
- **Anthropic's framing.** Context is an "attention budget" that degrades gradually. Pick strategies by task:
  - compaction for long back-and-forth
  - structured note-taking (NOTES.md, to-dos) for milestone-based work
  - sub-agents returning **1-2K-token** summaries for parallel research
  - Clearing tool results is the lightest-touch, safest form of compaction. Tune compaction prompts for recall first. -> [Anthropic, Effective context engineering (2025-09-29)](https://anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- **Compaction vs reset.** Anthropic found Sonnet 4.5 showed "context anxiety" (wrapping up early near the limit), so they used full **context resets with a structured handoff** instead of compaction. Opus 4.5 largely lost this behaviour, so resets were dropped. -> Which is better depends on the model. -> [Anthropic, Harness design for long-running apps (2026-03-24)](https://anthropic.com/engineering/harness-design-long-running-apps)
- **Restorable compression (Manus).** Drop a web page body but keep the URL; drop a document but keep its path. The agent can always re-fetch. Keep failed actions in context so the model learns from them. This is a safer middle path between eviction (risky) and summarization (lossy). [Manus (2025-07-18)](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
- **Cognition's take.** For long single-agent runs, a dedicated (even fine-tuned) compression model that distils actions, decisions and events extends usable context, though it is "hard to get right". -> [Cognition, Don't build multi-agents (2025-06-12)](https://cognition.com/blog/dont-build-multi-agents)
- **What Claude Code keeps after compaction.** Root CLAUDE.md, auto memory and the plan are re-injected from disk. The 5 most recently modified files are re-read (files over 5K tokens become references only). Skill bodies are capped at 5K each / 25K total. Path-scoped rules are summarized away. -> [Claude Code context-window docs](https://code.claude.com/docs/en/context-window)

## 4. Multi-agent: when it pays, and the debate

- **Anthropic's research system (2025-06-13).**
  - An Opus 4 lead with Sonnet 4 subagents beat single-agent Opus 4 by **90.2%** on an internal research eval.
  - On BrowseComp, three factors explained **95% of performance variance**, and **token usage alone explained 80%**.
  - Agents use about **4x** the tokens of chat; multi-agent systems use about **15x**.
  - Running 3-5 subagents at once, each using 3+ tools in parallel, cut research time by **up to 90%**.
  - Not a good fit: tasks that need shared context or have many dependencies, and **most coding**.
  - -> Multi-agent mainly works as a way to **spend more tokens in parallel on breadth-first, read-heavy tasks**. -> [Anthropic, multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- **Cognition, "Don't build multi-agents" (2025-06-12).** Principles: share full agent traces, not just messages; and "actions carry implicit decisions". The Flappy Bird example: parallel subagents built a Mario-style background and a bird that didn't match it. Default to a single-threaded linear agent. -> [Cognition](https://cognition.com/blog/dont-build-multi-agents)
- **Cognition follow-up, "Multi-agents: what's actually working" (2026-04-22).** The position has softened. Multi-agent works when **extra agents add intelligence, not actions; writes stay single-threaded**.
  - **Generator-verifier review loop.** Devin Review finds about 2 bugs per PR, ~58% of them severe. The reviewer sees only the diff, with a clean context.
  - **"Smart friend" escalation** to a stronger model. This fails when the primary model is too weak to know when to ask.
  - **Manager + child agents**, coordinated over an internal MCP.
  - **Read-only search subagents.**
  - Still failing: parallel-writer swarms, over-prescriptive managers, children that assume shared state, and sub-agents that don't report back by default.
  - -> [Cognition (2026)](https://cognition.com/blog/multi-agents-working)
- **Where the two camps now agree.** Read-heavy fan-out, single writer, a clean-context reviewer, and a manager that synthesizes. Claude Code's design follows the same shape:
  - Subagents start with a **fresh, isolated context** and don't see the parent history unless explicitly forked.
  - They return **only a summary**.
  - They can nest **up to 3 layers deep** by default (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`).
  - -> [Claude Code subagents docs](https://code.claude.com/docs/en/sub-agents.md)

## 5. Why multi-agent systems fail (MAST)

- **MAST taxonomy (UC Berkeley, arXiv 2503.13657, v3 Oct 2025).** 1,642 traces from 7 frameworks (MetaGPT, ChatDev, HyperAgent, AppWorld, AG2, Magentic-One, OpenManus). **Failure rates ranged from 41% to 86.7%.** There are 14 modes in 3 categories. The category totals below are my sums of the per-mode figures.
  - **System design (~44%)**: step repetition **15.7%**, unaware of termination conditions **12.4%**, disobeying the task spec **11.8%**, loss of history 2.8%, disobeying the role spec 1.5%.
  - **Inter-agent misalignment (~32%)**: reasoning-action mismatch **13.2%**, task derailment 7.4%, failing to ask for clarification 6.8%, conversation reset 2.2%, ignoring another agent's input 1.9%, withholding information 0.85%.
  - **Task verification (~24%)**: incorrect verification 9.1%, no or incomplete verification 8.2%, premature termination 6.2%.
  - Annotator agreement was κ=0.88. An LLM judge (o1) reached 94% accuracy, κ=0.77.
  - Interventions on ChatDev: clearer role specs plus giving the CEO the final say **+9.4%**; adding a top-level objective verification step **+15.6%**. The authors conclude that prompt fixes help only modestly and that reliable systems need **structural** redesign.
  - -> [arXiv 2503.13657](https://arxiv.org/html/2503.13657v3), [Berkeley MAST page](https://sky.cs.berkeley.edu/project/mast/)
- **What MAST says about deadlocks.** "Step repetition" plus "unaware of termination conditions" add up to about **28%** of failures. Three fixes target this: max iterations, explicit convergence criteria, and a supervisor with final authority. Verification failures (~24%) argue for a dedicated verifier with a clean context (Cognition's review loop).
- **Framework guards.** LangGraph raises `GraphRecursionError` when a run exceeds its step limit (`recursion_limit`). The Claude Agent SDK exposes `max_turns`/`max_budget_usd`. The OpenAI Agents SDK has `max_turns`. -> [LangGraph GRAPH_RECURSION_LIMIT](https://docs.langchain.com/oss/python/langgraph/errors/GRAPH_RECURSION_LIMIT.md), [Claude Agent SDK loop](https://code.claude.com/docs/en/agent-sdk/agent-loop). (I could not confirm exact default values on primary pages in this session. Commonly cited defaults are 25 for LangGraph and 10 for the OpenAI Agents SDK. **Unverified.**)

## 6. Mixture-of-agents, debate, critic-refiner

- **MoA (Together AI, Jun 2024, ICLR 2025).** Layers of proposer models feed an aggregator. Using **only open-source models**, MoA scored **65.1% on AlpacaEval 2.0 vs GPT-4o's 57.5%**. -> [arXiv 2406.04692](https://arxiv.org/abs/2406.04692v1)
- **Self-MoA (Feb 2025).** Sampling the **single best model** several times and aggregating beat mixing different models: **+6.6%** on AlpacaEval 2.0 and **+3.8%** on average across MMLU, CRUX and MATH. MoA is very sensitive to proposer *quality*, and mixing in weaker models drags the average down. Quality matters more than diversity. [arXiv 2502.00674](https://arxiv.org/abs/2502.00674)
- **Multi-agent debate re-examined (Feb 2025).** 5 debate methods, 9 benchmarks, 4 models. Debate **often failed to beat chain-of-thought or self-consistency** despite using more compute. Using *heterogeneous* models consistently helped. -> Before building debate or MoA, compare against N samples plus majority vote at the same token budget. -> [arXiv 2502.08788](https://arxiv.org/abs/2502.08788v3)
- **Critic-refiner works best with an external signal or a clean-context critic.**
  - Cognition's reviewer sees only the diff.
  - Anthropic's evaluator grades with Playwright against agreed "sprint contracts" (one sprint had 27 criteria). It is worth its cost only when the task is beyond what the model does reliably alone.
  - -> [Cognition 2026](https://cognition.com/blog/multi-agents-working), [Anthropic harness v2](https://anthropic.com/engineering/harness-design-long-running-apps)
  - Self-critique without external feedback is weak for reasoning tasks. -> [Huang et al., arXiv 2310.01798](https://arxiv.org/pdf/2310.01798)

## 7. Blackboard architectures for LLMs

- **Google-affiliated blackboard system for data discovery (arXiv 2510.01285; v2 Jan 2026).** A central agent posts requests to a shared blackboard. Subagents, each owning a data-lake partition or web search, **volunteer** to respond, so the coordinator doesn't need to know each agent's skills in advance. Results: **13-57% relative gains** in end-to-end success and up to 9% in discovery F1 over the best baseline (KramaBench, modified DSBench and DA-Code). -> The fit is many heterogeneous sources and no central catalogue. Volunteering replaces a router that might misclassify, a common orchestrator risk. [arXiv 2510.01285](https://arxiv.org/abs/2510.01285v2), [Google Research pub](https://research.google/pubs/blackboard-multi-agent-systems-for-information-discovery-in-data-science/)
- A related 2025 paper explores blackboard-based LLM multi-agent systems more generally ([arXiv 2507.01701](https://arxiv.org/pdf/2507.01701)). I did not read it in depth.
- **Practical form today.** The shared filesystem or git repo is the blackboard: Anthropic's research system has subagents write outputs to storage and pass back references, and Ralph and Anthropic harnesses use plan and progress files. A git-based blackboard works the same way. [Anthropic research system](https://www.anthropic.com/engineering/multi-agent-research-system)

## 8. Interoperability: A2A

- **Agent2Agent (A2A).** Google launched it in April 2025 and donated it to the Linux Foundation in June 2025. As of **2026-04-09** it had **150+ supporting organizations** (up from 50+), 22K+ GitHub stars and SDKs in 5 languages. **A2A 1.0** is the first stable spec and adds multi-tenancy, modernized security and **signed Agent Cards** for cryptographic identity. Positioning: **A2A is agent-to-agent across organizations; MCP is agent-to-tool**. -> [Linux Foundation press release (2026-04-09)](https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year?hsLang=en), [Google: donating A2A to LF](https://developers.googleblog.com/en/google-cloud-donates-a2a-to-linux-foundation/)
- Cross-team agents (e.g. a refund agent and a shipping agent): A2A standardizes discovery and messaging, but it does **not** prevent cross-team handoff loops. You still need iteration caps and an authority. Cognition's 2026 note that "agents assume they share state with children" applies fully across organizational boundaries. (The reported merger of IBM's ACP into A2A in 2025 is **unverified** here; the LF release I read does not mention it.)

---


## Sources
- Packer et al., MemGPT (2023): https://arxiv.org/abs/2310.08560v2
- Chhikara et al., Mem0 (2025-04-28): https://arxiv.org/abs/2504.19413
- Rasmussen et al., Zep temporal KG (2025-01-20): https://arxiv.org/abs/2501.13956
- Zep, "Lies, damn lies, statistics" (2025-05-06, upd. 2026-06-03): https://www.getzep.com/blog/lies-damn-lies-statistics-is-mem0-really-sota-in-agent-memory/
- Letta, Benchmarking AI agent memory (2025-08-12): https://www.letta.com/blog/benchmarking-ai-agent-memory
- LangChain, LangMem SDK launch (2025-02-18): https://www.langchain.com/blog/langmem-sdk-launch
- Sumers et al., CoALA (2023): https://arxiv.org/abs/2309.02427
- Wu et al., LongMemEval (2024/ICLR 2025): https://arxiv.org/abs/2410.10813v2
- LoCoMo audit (unverified, third party): https://dev.to/penfieldlabs/we-audited-locomo-64-of-the-answer-key-is-wrong-and-the-judge-accepts-up-to-63-of-intentionally-33lg
- Claude, Managing context on the Developer Platform (2025-09-29): https://claude.com/resources/articles/context-management
- Anthropic, Effective context engineering (2025-09-29): https://anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Anthropic, How we built our multi-agent research system (2025-06-13): https://www.anthropic.com/engineering/multi-agent-research-system
- Anthropic, Harness design for long-running apps (2026-03-24): https://anthropic.com/engineering/harness-design-long-running-apps
- Claude Code docs, context window: https://code.claude.com/docs/en/context-window ; subagents: https://code.claude.com/docs/en/sub-agents.md ; Agent SDK loop: https://code.claude.com/docs/en/agent-sdk/agent-loop
- Chroma, Context Rot (2025-07-14): https://www.trychroma.com/research/context-rot
- Manus, Context engineering lessons (2025-07-18): https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus
- Cognition, Don't build multi-agents (2025-06-12): https://cognition.com/blog/dont-build-multi-agents
- Cognition, Multi-agents: what's actually working (2026-04-22): https://cognition.com/blog/multi-agents-working
- Cemri et al., Why do multi-agent LLM systems fail? (MAST, v3 2025-10): https://arxiv.org/html/2503.13657v3
- Wang et al., Mixture-of-Agents (2024): https://arxiv.org/abs/2406.04692v1
- Li et al., Rethinking Mixture-of-Agents / Self-MoA (2025): https://arxiv.org/abs/2502.00674
- Stop overvaluing multi-agent debate (2025): https://arxiv.org/abs/2502.08788v3
- Huang et al., LLMs cannot self-correct reasoning yet (2023): https://arxiv.org/pdf/2310.01798
- Salemi et al., LLM-based multi-agent blackboard system (2025/2026): https://arxiv.org/abs/2510.01285v2
- Linux Foundation, A2A one-year update (2026-04-09): https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year?hsLang=en
- LangGraph, GRAPH_RECURSION_LIMIT: https://docs.langchain.com/oss/python/langgraph/errors/GRAPH_RECURSION_LIMIT.md
