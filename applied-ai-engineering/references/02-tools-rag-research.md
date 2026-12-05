# Tools, retrieval and RAG: research notes

## Scope and method
Web research on: tool design and dynamic tool loading, MCP, chunking and contextual retrieval, late interaction, hybrid search and RRF, rerankers, query rewriting and HyDE, GraphRAG, long context vs RAG, filtered vector search, semantic caching, and RAG evaluation. Primary sources were preferred, and numbers are as read on 2026-12-05. **[unverified]** marks items I could not re-read this session because the shared fetch budget ran out; those come from search-result metadata or well-known papers. **[vendor]** marks self-reported vendor benchmarks.

---

## 1. Tool design for agents

- **Consolidate tools around workflows, not API endpoints.** Anthropic's guide (Sep 11 2025) recommends tools such as `schedule_event`, which finds availability and books, instead of separate `list_users` / `list_events` / `create_event`. Likewise `search_logs` instead of `read_logs`. It also says too many or overlapping tools distract agents. Change the *shape* of the toolset, not just the descriptions. [Anthropic, Writing tools for agents](https://anthropic.com/engineering/writing-tools-for-agents)
- **Return high-signal, token-efficient results.** The same guide recommends:
  - Resolve UUIDs to human-readable names, which reduced hallucinated IDs.
  - Offer a `response_format` enum (CONCISE or DETAILED). In a Slack example, a concise response was 72 tokens vs 206 for detailed.
  - Paginate, filter and truncate with sensible defaults. Claude Code caps tool responses at **25,000 tokens** by default.
  - When truncating or erroring, write error messages that tell the agent how to fix the call, not opaque codes.
  [Anthropic](https://anthropic.com/engineering/writing-tools-for-agents)
- **Namespacing:** prefix tools by service and resource (`asana_search`, `asana_projects_search`). Whether prefix or suffix naming works better varied by model in their evals. [Anthropic](https://anthropic.com/engineering/writing-tools-for-agents)
- **Evaluate tools with agents, not by eye.** Generate dozens of realistic tasks with verifiable outcomes, run each in a simple agent loop, and track accuracy, tool-call count, tokens and tool errors. Then feed the transcripts back to an LLM to refine the descriptions, and hold out a test set to avoid overfitting. Small description edits were enough to move SWE-bench Verified results. [Anthropic](https://anthropic.com/engineering/writing-tools-for-agents)
- **OpenAI's function-calling guidance agrees and adds detail:**
  - "Aim for fewer than 20 functions" at the start of a turn (a soft limit). Defer large or rarely used tools with tool search.
  - Use enums and object structure to make invalid states unrepresentable. Their bad example is `toggle_light(on: bool, off: bool)`.
  - Pass the "intern test": could someone use the function from what the model is shown?
  - Merge functions that are always called in sequence.
  - Don't make the model fill arguments your code already knows; pass `order_id` from code.
  - Adding examples may *hurt* reasoning models.
  [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling)
- **Tool definitions are expensive context.** A 5-server MCP setup with 58 tools used about 55K tokens before the conversation started; Jira alone was about 17K. Anthropic has seen 134K tokens of tool definitions. [Anthropic, Advanced tool use (Nov 24 2025)](https://anthropic.com/engineering/advanced-tool-use)
- **Dynamic tool loading is now a first-party API feature.** Anthropic's Tool Search Tool marks tools `defer_loading` and lets the model search for them on demand.
  - MCP-eval accuracy: Opus 4 went from 49% to 74%, Opus 4.5 from 79.5% to 88.1%.
  - Context use dropped from about 77K to 8.7K tokens (-85%).
  - Decision rule: use it when definitions exceed about 10K tokens, when there are 10 or more tools, or when you connect several MCP servers. Skip it for under 10 tools or when most tools are used every session.
  [Anthropic](https://anthropic.com/engineering/advanced-tool-use), [Tool search docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)
- **Programmatic tool calling:** the model writes code that calls tools, and only the final result enters the context. This cut average tokens from 43,588 to 27,297 (-37%) on complex research tasks. In one example, about 200 KB of expense data shrank to about 1 KB in context. Use it for three or more dependent calls, large intermediate data, or fan-out. [Anthropic](https://anthropic.com/engineering/advanced-tool-use)
- **Tool use examples:** adding concrete example calls to tool definitions raised complex-parameter accuracy from 72% to 90% (internal). They are worth it for nested or optional-heavy schemas and for tools that are easily confused. [Anthropic](https://anthropic.com/engineering/advanced-tool-use)
- **Strict tool schemas have hard limits:** Anthropic allows at most 20 strict tools per request, 24 optional parameters and 16 union parameters in total. See `01-prompting-research.md`. [Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

## 2. MCP (Model Context Protocol)

- MCP standardizes how a host exposes **tools, resources and prompts** from external servers. The current spec revision is **2025-11-25**, released on MCP's first anniversary. **[unverified details]** Per the changelog, it adds asynchronous "tasks" for long-running operations and further auth and elicitation changes. Check the changelog before relying on specific features. [MCP changelog](https://modelcontextprotocol.io/specification/latest/changelog), [MCP anniversary post](https://blog.modelcontextprotocol.io/posts/2025-11-25-first-mcp-anniversary/), [WorkOS summary](https://workos.com/blog/mcp-2025-11-25-spec-update)
- **Security implication:** every MCP server's tool descriptions and outputs go into the model's context, so a third-party server is both an injection carrier and a supply-chain risk. This maps to OWASP LLM03 (supply chain) and LLM06 (excessive agency). Never add tools you do not trust, and treat installed MCP servers the same way. [OWASP cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
- **Context cost:** MCP makes it trivial to attach hundreds of tools, which is exactly the case the tool-search and deferred-loading features exist for (see §1). [Anthropic](https://anthropic.com/engineering/advanced-tool-use)

## 3. Chunking and contextual retrieval

- **Contextual Retrieval (Anthropic, Sep 2024).** An LLM writes a 50-100 token context blurb for each chunk ("this chunk is from X's Q2 filing, discussing...") and prepends it before *both* embedding and BM25 indexing. Top-20 retrieval failure rates:

  | Configuration | Failure rate | Change vs baseline |
  |---|---|---|
  | Baseline | 5.7% | — |
  | Contextual embeddings | 3.7% | -35% |
  | + contextual BM25 | 2.9% | -49% |
  | + reranking | 1.9% | -67% |

  One-time cost was about $1.02 per million document tokens with prompt caching. Passing **20** chunks beat 5 or 10. The post also says knowledge bases under 200K tokens (about 500 pages) can skip RAG and be put entirely in the prompt with prompt caching. [Anthropic](https://anthropic.com/news/contextual-retrieval)
- **Late chunking (Jina, 2024).** Embed the *whole document* with a long-context embedding model, then mean-pool the token embeddings within each chunk span, so every chunk vector "knows" the document context. No extra LLM calls or training are needed. Gains on BeIR were modest: +1.5 to +1.9 nDCG@10 absolute (about 3% relative). They were largest for small chunks and long documents. It is limited by the embedder's context window (8,192 tokens in the paper), and overlapping chunks gave no benefit. -> It's a cheap alternative to contextual retrieval, with smaller gains. [arXiv 2409.04701](https://arxiv.org/html/2409.04701v3)
- **Late interaction (ColBERT family)** stores one vector *per token* and scores with MaxSim. It sits between bi-encoders (one vector per document) and cross-encoders. Jina-ColBERT-v2 is multilingual and reduces storage via dimension reduction, and PLAID is the efficient serving engine. The cost is many times the storage of a single-vector index. Consider it when cross-encoder latency is too high but bi-encoder precision is too low. **[unverified numbers: storage multipliers not re-read]** [Jina-ColBERT-v2](https://arxiv.org/html/2408.16672v3), [PLAID](https://arxiv.org/pdf/2205.09707)

## 4. Hybrid search and RRF

- **The k=60 default is confirmed.** Elasticsearch computes `score = Σ 1/(rank_constant + rank)` with ranks starting at 1, `rank_constant` defaulting to **60** (minimum 1), and `rank_window_size` defaulting to `size`. Standard RRF in that doc has **no per-retriever weights**: each child retriever carries equal weight. A larger window improves relevance at a performance cost. Pagination is stable only while the window size stays fixed. [Elastic RRF docs](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion)
- **Why it matters:** RRF ignores score magnitudes, so you can fuse BM25 and cosine without calibration, but you also can't say "trust dense more". If one retriever is clearly better on your eval, use weighted RRF or score fusion, where your engine supports it. **[unverified: support for weighted RRF varies by engine and version]**
- **Contextual BM25 + dense + rerank** is the combination with the strongest published numbers (see §3): dense + BM25, merged with RRF, then a cross-encoder. [Anthropic](https://anthropic.com/news/contextual-retrieval)

## 5. Rerankers: current landscape

- **Purpose-built rerankers vs LLM-as-reranker [vendor].** Voyage/MongoDB (Oct 2025) report that a dedicated reranker is faster and ranks better than GPT-5, Gemini 2.5 Pro and Qwen3-32B used as rerankers. In one setup, LLM reranking *lowered* NDCG compared with no reranking. Cohere rerank-v3.5 was the fastest model they tested. These are self-reported by a vendor that sells rerankers. [MongoDB/Voyage blog](https://mongodb.com/company/blog/technical/case-against-llms-as-rerankers)
- **Market options for 2025-26** include Cohere Rerank 4 (Fast/Pro, with a longer context window), Voyage rerank-2.5 and 2.5-lite (instruction-following), and open models such as the Qwen3-Reranker family and mixedbread or BGE rerankers. OpenRouter now publishes rerank model rankings. **[unverified: no neutral head-to-head benchmark read this session]** [OpenRouter rerank rankings](https://openrouter.ai/rankings/rerank), [Voyage rerank-2.5](https://mongodb.com/company/blog/product-release-announcements/rerank-2-5-and-rerank-2-5-lite-instruction-following-rerankers), [VentureBeat on Rerank 4](https://venturebeat.com/ai/coheres-rerank-4-quadruples-the-context-window-to-cut-agent-errors-and-boost)
- **Instruction-following rerankers** accept a natural-language instruction, such as "prefer 2026 documents" or "prefer official docs". This gives a soft alternative to metadata filters for preferences, as opposed to hard constraints. [Voyage](https://mongodb.com/company/blog/product-release-announcements/rerank-2-5-and-rerank-2-5-lite-instruction-following-rerankers)

## 6. Query rewriting and HyDE

- **The original HyDE paper (Gao et al., Dec 2022, ACL 2023)** used an instruction-following LLM to write a hypothetical document, embedded it with an unsupervised encoder (Contriever), and used that vector for search. It was proposed for *zero-shot* retrieval without relevance labels. **[unverified this session: exact gains]** [arXiv 2212.10496](https://arxiv.org/abs/2212.10496v1)
- **Practical evidence is thin and selective.** Elastic's Jul 2026 write-up used 5,000 arXiv abstracts. HyDE improved precision and recall by 50% on **2 of 3** hand-picked queries and tied on the third. The author warns this is a tiny evaluation.
  - HyDE helps with short, casual queries against formal or jargon-heavy corpora.
  - It doesn't help when the query already names the key concepts.
  - It *hurts* on ambiguous queries, because the fake document commits to one interpretation.
  - It adds an LLM round trip per query. Use a small model, cache the hypothetical documents, and apply it only to short queries (about 10 words or fewer).
  [Elastic Search Labs](https://www.elastic.co/search-labs/blog/hyde-semantic-search-elasticsearch)
- **Context rot argues for precise queries.** Chroma found retrieval degrades faster when the needle (the passage that holds the answer) is *less similar* to the question. Closing the query-document gap, which is what HyDE does, matters more as context grows. [Chroma](https://trychroma.com/research/context-rot)

## 7. GraphRAG: when it helps

- **Systematic comparison (Han et al., arXiv 2502.11371, v2 Oct 2025)** compared RAG and GraphRAG variants with the same chunking, embeddings and Llama 3.1 8B/70B:
  - **Plain RAG wins** on single-hop (NQ F1 64.8 vs 63.0), detail-oriented questions (NovelQA 55.3 vs 46.9), inference questions (92.2 vs 86.9) and *unanswerable* questions (96.0 vs 80.1). Global GraphRAG dropped to 19.3% on null queries and often hallucinated.
  - **GraphRAG wins** on multi-hop (MultiHop-RAG 70.3 HippoRAG2 vs 67.0), comparison (60.6 vs 57.6) and especially **temporal** questions (50.6 vs 30.7).
  - **Summarization:** earlier "GraphRAG is better" claims were undermined by LLM-judge position bias; swapping answer order flipped verdicts.
  - **Hybrid:** routing queries to RAG or GraphRAG gave about +1 point. Concatenating both retrievals gave +6.4 points at 70B, at twice the cost, and hurt null queries at 8B.
  - Built knowledge graphs covered only about 65% of answer entities.
  [arXiv 2502.11371](https://arxiv.org/html/2502.11371v2)
- **Cost:** classic GraphRAG indexing is expensive because an LLM extracts entities and summarizes communities. Microsoft's LazyGraphRAG defers that work to query time and claims indexing cost on par with vector RAG. **[unverified: exact "0.1% of GraphRAG" figure not re-read]** [Microsoft Research, LazyGraphRAG](https://www.microsoft.com/en-us/research/blog/lazygraphrag/). A complementary analysis is "When to use Graphs in RAG" (arXiv 2506.05690). [arXiv 2506.05690](https://arxiv.org/html/2506.05690v3)
- -> **Decision rule:** default to hybrid RAG. Add a graph only if your eval set has many multi-hop, comparison or time-ordered questions, and keep plain RAG on the path for "not found" answers.

## 8. Long context vs RAG, and "lost in the middle" follow-ups

- **Neither approach dominates.** LaRA (Feb 2025) has 2,326 cases across 11 models and found no silver bullet. The right choice depends on model size, long-context ability, context length, task type and chunk characteristics. [arXiv 2502.09977](https://arxiv.org/abs/2502.09977v2). A second study, "Long Context vs. RAG for LLMs: An Evaluation and Revisits" (Jan 2025), is listed but was not read this session. [arXiv 2501.01880](https://arxiv.org/html/2501.01880v1)
- **Small corpora: skip RAG.** Under about 200K tokens, Anthropic recommends putting the whole corpus in the prompt with caching (latency more than 2x lower, cost up to 90% lower). [Anthropic](https://anthropic.com/news/contextual-retrieval)
- **Context rot (Chroma, Jul 14 2025)** tested 18 models, including GPT-4.1, Claude 4, Gemini 2.5 and Qwen3.
  - Reliability falls as input length grows, even on trivial tasks such as repeating words.
  - A single topically related distractor hurts accuracy, and four compound the effect.
  - In their needle tests, **needle position made no notable difference**. That is a partial departure from the U-shape in "Lost in the Middle".
  - Coherent haystacks were *harder* than shuffled ones.
  - On LongMemEval, a focused ~300-token prompt beat a ~113K-token full prompt by a large margin.
  -> Precision of retrieval (fewer, better chunks) matters even with 1M-token windows. [Chroma](https://trychroma.com/research/context-rot)
- **Lost in the Middle follow-ups.** "Found in the Middle" (Hsieh et al., ACL Findings 2024) attributes the U-shape to positional attention bias and shows that calibrating it improves use of mid-context information. A 2025 study reports that positional biases *shift* as inputs approach the context-window limit. **[unverified: magnitudes not re-read]** [Found in the Middle](https://aclanthology.org/2024.findings-acl.890), [arXiv 2508.07479](https://arxiv.org/html/2508.07479v1)
- **The research disagrees on position effects. [contested]** Treat position effects as model-specific. Put the best chunks first and last, but don't count on that to rescue a noisy context. Fewer distractors is the robust fix.

## 9. Vector DB filtering: pre, post and in-graph

- **Naive filtering breaks HNSW.** HNSW keeps about `m` links per node (about 21 on layer 0 at m=16 in Qdrant's benchmark). If 96% of points are filtered out, fewer than one link per node survives and traversal gets stuck. With a 1% filter, a *plain* filtered graph search reached **0.1% recall**. [Qdrant, Aug 2026](https://qdrant.tech/blog/filtered-vector-search-acorn/)
- **The fixes in a modern engine (Qdrant):**
  1. *Filterable HNSW* adds extra edges between points that share an indexed payload value. Index build takes 4.4-5.6x longer, and recall at 1% selectivity reaches 99.8%.
  2. *ACORN* (search time) explores neighbors of neighbors when direct neighbors fail the filter. It fixes AND-filters across fields: on a 4% two-keyword intersection, recall went from 39.7% to 100% at about 6.7x latency.
  3. A *query planner* estimates filter cardinality and falls back to the payload index or a brute-force scan below `full_scan_threshold`.
  [Qdrant](https://qdrant.tech/blog/filtered-vector-search-acorn/), [ACORN paper](https://arxiv.org/html/2403.04871v1)
- **So "pre-filter vs post-filter" is a three-way choice in practice:**
  - *Post-filter* (search, then filter): fast, but returns fewer than k results when the filter is selective.
  - *Naive pre-filter* inside HNSW: recall collapses at low selectivity.
  - *Filter-aware index plus planner*: what you actually want. Create payload indexes on every filter field and measure recall per filter shape.
  [Qdrant](https://qdrant.tech/blog/filtered-vector-search-acorn/)
- **Security angle:** OWASP LLM08 (Vector and Embedding Weaknesses) covers cross-tenant leakage and poisoned embeddings. RBAC filters must be enforced server-side on every query, never inferred by the LLM. [OWASP Top 10 2025](https://www.hackerone.com/ai/owasp-top-10-llms-2025)

## 10. Semantic caching pitfalls

- **One global similarity threshold is fundamentally flawed.** vCache (arXiv 2502.03771, rev. Sep 2025) shows that the similarity distributions of *correct* and *incorrect* cache hits overlap heavily. Any single threshold either serves wrong answers or gives up many valid hits, and it offers no error guarantee. vCache instead learns a threshold *per cached entry* online, using a sigmoid fit of similarity vs correctness. It occasionally calls the LLM to label uncertain cases, and it meets a user-set maximum error rate δ. It reports up to 2x higher hit rate and up to 6x lower error than static thresholds. [arXiv 2502.03771](https://arxiv.org/html/2502.03771v4)
- **Thresholds:** start around 0.85 and calibrate on paraphrase and near-miss pairs. But expect the best threshold to differ by query cluster. Track error rate in production, not just hit rate, and prefer per-intent thresholds or verification. [vCache](https://arxiv.org/html/2502.03771v4)
- **Prompt caching is a separate thing.** Provider prompt caching reuses an identical *prefix* and is exact and safe. Semantic caching reuses an *answer* and is approximate and risky. Use prompt caching first: it is risk-free and, per Anthropic, cuts cost up to 90% for long static prefixes. [Anthropic](https://anthropic.com/news/contextual-retrieval)

## 11. RAG evaluation

- **RAGAS metric definitions** (docs v0.1.21 plus the paper):
  - **Faithfulness** is the share of claims in the answer that the retrieved context supports. It needs no reference answer.
  - **Answer/response relevancy** generates N questions from the answer (`strictness`, ideally 3-5) and averages their embedding similarity to the original question. It penalizes incomplete or padded answers and needs no reference.
  - **Context precision** is average precision over the ranked chunks: are the relevant chunks ranked high?
  - **Context recall** estimates how much of an *annotated reference answer* the retrieved context covers. **It requires ground truth.**
  - **Context entity recall** = |entities in context ∩ entities in reference| / |entities in reference|. It requires ground truth.
  - **Answer correctness** blends factuality and semantic similarity against the reference, with default weights 0.75 and 0.25. It requires ground truth.
  [RAGAS metrics docs](https://docs.ragas.io/en/v0.1.21/references/metrics.html), [RAGAS paper](https://arxiv.org/pdf/2309.15217)
- **ARES (NAACL 2024)** generates synthetic queries and answers, fine-tunes lightweight judges for context relevance, answer faithfulness and answer relevance, and uses *prediction-powered inference* with a small human-labelled set to put confidence intervals on the scores. -> Use it when you need statistically defensible comparisons between RAG configurations. **[unverified details this session]** [arXiv 2311.09476](https://arxiv.org/html/2311.09476v2), [ACL Anthology](https://aclanthology.org/2024.naacl-long.20)
- **Other tools [unverified this session]:**
  - TruLens popularized the "RAG triad": context relevance, groundedness and answer relevance, all judged by an LLM without references.
  - DeepEval offers pytest-style RAG metrics: contextual precision, recall and relevancy, faithfulness and answer relevancy.
  Both are LLM-as-judge, so validate the judge against human labels, and beware position bias in pairwise judging, as found in the GraphRAG study. [GraphRAG eval bias](https://arxiv.org/html/2502.11371v2)
- **Retrieval metrics without LLMs:** if you have labelled `<query, relevant doc>` pairs, classic recall@k, nDCG@10 and MRR are cheaper, deterministic and comparable over time. Anthropic's contextual-retrieval study used recall@20 (1 − failure rate). [Anthropic](https://anthropic.com/news/contextual-retrieval)

---


## Sources
- Anthropic, Writing effective tools for agents, Sep 2025: https://anthropic.com/engineering/writing-tools-for-agents
- Anthropic, Advanced tool use (Tool Search, Programmatic Tool Calling, Tool Use Examples), Nov 2025: https://anthropic.com/engineering/advanced-tool-use
- Anthropic, Tool search tool docs: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Anthropic, Structured outputs docs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- OpenAI, Function calling guide: https://developers.openai.com/api/docs/guides/function-calling
- MCP changelog: https://modelcontextprotocol.io/specification/latest/changelog ; anniversary post: https://blog.modelcontextprotocol.io/posts/2025-11-25-first-mcp-anniversary/ ; WorkOS summary: https://workos.com/blog/mcp-2025-11-25-spec-update
- OWASP LLM Prompt Injection Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html
- OWASP Top 10 for LLM Apps 2025 (HackerOne summary): https://www.hackerone.com/ai/owasp-top-10-llms-2025
- Anthropic, Contextual Retrieval, Sep 2024: https://anthropic.com/news/contextual-retrieval
- Günther et al., Late Chunking, 2024: https://arxiv.org/html/2409.04701v3
- Jina-ColBERT-v2: https://arxiv.org/html/2408.16672v3 ; PLAID: https://arxiv.org/pdf/2205.09707
- Elastic, Reciprocal rank fusion docs: https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion
- MongoDB/Voyage, The case against LLMs as rerankers, Oct 2025: https://mongodb.com/company/blog/technical/case-against-llms-as-rerankers
- Voyage rerank-2.5 release: https://mongodb.com/company/blog/product-release-announcements/rerank-2-5-and-rerank-2-5-lite-instruction-following-rerankers
- OpenRouter rerank rankings: https://openrouter.ai/rankings/rerank ; VentureBeat on Cohere Rerank 4: https://venturebeat.com/ai/coheres-rerank-4-quadruples-the-context-window-to-cut-agent-errors-and-boost
- Gao et al., HyDE, Dec 2022: https://arxiv.org/abs/2212.10496v1
- Elastic Search Labs, HyDE in Elasticsearch, Jul 2026: https://www.elastic.co/search-labs/blog/hyde-semantic-search-elasticsearch
- Han et al., RAG vs. GraphRAG: A Systematic Evaluation, v2 Oct 2025: https://arxiv.org/html/2502.11371v2
- When to use Graphs in RAG, 2025: https://arxiv.org/html/2506.05690v3
- Microsoft Research, LazyGraphRAG: https://www.microsoft.com/en-us/research/blog/lazygraphrag/
- LaRA, Feb 2025: https://arxiv.org/abs/2502.09977v2 ; Long Context vs. RAG revisits, Jan 2025: https://arxiv.org/html/2501.01880v1
- Chroma, Context Rot, Jul 2025: https://trychroma.com/research/context-rot
- Hsieh et al., Found in the Middle, ACL Findings 2024: https://aclanthology.org/2024.findings-acl.890
- Positional biases shift near context limits, 2025: https://arxiv.org/html/2508.07479v1
- Liu et al., Lost in the Middle: https://arxiv.org/abs/2307.03172
- Qdrant, Filtered vector search and ACORN, Aug 2026: https://qdrant.tech/blog/filtered-vector-search-acorn/
- Patel et al., ACORN, 2024: https://arxiv.org/html/2403.04871v1
- vCache: Verified Semantic Prompt Caching, rev. Sep 2025: https://arxiv.org/html/2502.03771v4
- RAGAS metrics docs: https://docs.ragas.io/en/v0.1.21/references/metrics.html ; RAGAS paper: https://arxiv.org/pdf/2309.15217
- Saad-Falcon et al., ARES, NAACL 2024: https://arxiv.org/html/2311.09476v2

Reading-list items not read in this pass (fetch budget exhausted): Arpit's "What Matters in Production RAG", "BM25", "MinHash" posts; Pinecone HNSW; Qdrant "Filtering in Vector Search" (the newer Qdrant ACORN article above covers the same ground); OpenAI cross-encoder cookbook; HF reranker-training posts; "Evolution of Tool Use in LLM Agents" (arXiv 2603.22862); MongoDB RRF basics.
