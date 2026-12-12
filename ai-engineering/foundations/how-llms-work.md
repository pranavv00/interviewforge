---
title: "How LLMs Work"
description: "Understand tokens, embeddings, self-attention, sampling controls, and context windows from an engineering perspective."
difficulty: beginner
---

Modern AI engineering interviews do not expect you to derive backpropagation by hand, but they do expect you to reason accurately about what happens between sending a prompt string and receiving generated tokens. Every production constraint—cost, latency, context limits, hallucinations, and non-determinism—traces directly back to how autoregressive transformers process and sample text.

## The core idea

An autoregressive Large Language Model (LLM) is a stateless next-token probability machine. Given a sequence of integer token IDs `[t_1, t_2, ..., t_n]`, a single forward pass outputs a probability distribution over the model's entire vocabulary for token `t_{n+1}`. A decoding algorithm picks one token from that distribution, appends it to the sequence, and feeds the updated sequence back in to generate `t_{n+2}` until a stop token or token limit is reached.

```
Input text ──> Tokenizer ──> Token IDs [412, 98, 2201]
                                │
                                ▼
                   Embedding lookup + Position
                                │
                                ▼
               N Transformer blocks (Attention + MLP)
                                │
                                ▼
                 Logits over vocabulary (~50k-150k)
                                │
                                ▼
          Softmax + Sampling (temp / top-p) ──> Next token ID
                                │
                                └─────── append & repeat ──────┘
```

Because the model has no built-in memory across API calls, "conversation history" is an application-layer illusion: every turn re-sends the relevant transcript (or relies on server-side KV caching for identical prefixes).

## Tokenization and embeddings

LLMs do not operate on characters or English words; they operate on subword tokens learned via algorithms such as Byte Pair Encoding (BPE). Common English words map to a single token, while rare identifiers, non-English scripts, whitespace, and punctuation often fragment into multiple tokens.

### Why tokenization surprises engineers

- **Character-level reasoning fails**: Asking a model to count letters in a word or reverse a string fails surprisingly often because the model sees opaque subword integers (`"strawberry"` might be `["str", "aw", "berry"]`), not individual characters.
- **Formatting burns tokens**: Indented JSON, repeated keys, and verbose Markdown tables consume far more tokens than compact schemas. Code and JSON often average closer to 2.5–3.5 characters per token rather than the classic ~4 characters/token heuristic for English prose.
- **Boundary artifacts**: Trailing spaces change token boundaries (`"apple"` and `" apple"` are different token IDs), which is why prompt templates avoid stray trailing whitespace before generation.

Once text becomes token IDs, each ID indexes into an embedding table mapping discrete integers to dense floating-point vectors (commonly thousands of dimensions wide), combined with positional information (such as RoPE, Rotary Position Embeddings) so word order is preserved.

## Attention and the KV cache

Inside each transformer layer, **self-attention** lets every token dynamically read relevant information from earlier tokens in the context window. Conceptually, each token emits three vectors:

- **Query (Q)**: What information this token is currently looking for.
- **Key (K)**: What topic or role each earlier token advertises.
- **Value (V)**: The payload retrieved when a Query aligns strongly with a Key.

Because causal attention only looks backward (token `i` cannot attend to token `j > i`), generating token `t_{n+1}` requires the Keys and Values of tokens `1..n` across every layer. Recomputing those K and V tensors from scratch on every generated token would make decoding `O(n^2)` per response. Instead, inference engines store past Keys and Values in GPU memory—the **KV cache**.

### Engineering consequences of the KV cache

| Phase | Work performed | Dominant bottleneck | What you see in metrics |
| :--- | :--- | :--- | :--- |
| **Prefill** | Processes all input prompt tokens in parallel | GPU compute (FLOPs) | Time to First Token (TTFT) |
| **Decode** | Generates 1 output token per step using cached K/V | GPU memory bandwidth | Inter-token latency (ITL / tokens per sec) |

As context grows, the KV cache grows linearly in memory (`2 * layers * kv_heads * head_dim * seq_len * bytes`). Serving long prompts concurrently rapidly saturates VRAM, which is why modern serving stacks rely on techniques like PagedAttention and Grouped-Query Attention (GQA) to pack and shrink K/V tensors.

> [!TIP]
> Prefill is parallel and cheap per token; decode is sequential and memory-bandwidth bound. That asymmetry explains why output tokens typically cost 3x–5x more than input tokens and take far longer per token to stream.

## Sampling, temperature, and determinism

At the end of a forward pass, the model produces raw scores called **logits** for every token in its vocabulary, which `softmax` converts into probabilities. Decoding parameters control how the next token is chosen:

```python
import math
import random

def sample_next_token(logits: list[float], temperature: float = 0.7, top_p: float = 0.9) -> int:
    if temperature <= 0:
        return max(range(len(logits)), key=lambda i: logits[i])  # greedy argmax

    scaled = [z / temperature for z in logits]
    max_z = max(scaled)
    exps = [math.exp(z - max_z) for z in scaled]
    total = sum(exps)
    probs = sorted(((i, e / total) for i, e in enumerate(exps)), key=lambda x: x[1], reverse=True)

    # Nucleus (top-p) truncation: keep smallest set of tokens whose cumulative mass >= top_p
    cumulative = 0.0
    nucleus = []
    for idx, p in probs:
        nucleus.append((idx, p))
        cumulative += p
        if cumulative >= top_p:
            break

    pick = random.random() * sum(p for _, p in nucleus)
    running = 0.0
    for idx, p in nucleus:
        running += p
        if running >= pick:
            return idx
    return nucleus[-1][0]
```

| Parameter | Low value | High value | Practical engineering guidance |
| :--- | :--- | :--- | :--- |
| `temperature` | `0.0`: always picks highest-probability token (greedy) | `1.0+`: flattens distribution, boosts rare tokens | Use `0.0`–`0.2` for extraction, classification, and tool calls; `0.7`–`0.9` for brainstorming or prose |
| `top_p` (nucleus) | `0.1`: restricts sampling to the top 10% probability mass | `1.0`: considers the entire vocabulary | Usually adjust either `temperature` or `top_p`, not both aggressively at once |
| `seed` | Fixed integer requests deterministic sampling | Unset varies per call | Improves reproducibility, though floating-point non-determinism across GPU batches still causes occasional drift |

> [!WARNING]
> Setting `temperature = 0` reduces variance, not model errors, and does not guarantee bitwise reproducibility across distributed inference batches in production APIs.

## Context windows and lost-in-the-middle

The **context window** is the maximum number of tokens (input + output combined, or input + max output depending on provider) a single call can hold. Larger windows do not imply uniform attention quality across every token. Empirical evaluations consistently show a U-shaped recall curve ("lost in the middle"): models retrieve facts reliably from the start and end of a long prompt while degrading on facts buried in the middle.

Reasoning models add another dimension: **test-time compute** (hidden or visible reasoning tokens generated before the final answer). Those reasoning tokens consume context window budget, add latency, and are billed as output tokens even when hidden from end users.

## Common interview questions

1. **Why do output tokens cost more and take longer to produce than input tokens?**
   Input prompt tokens are processed in parallel during prefill, saturating GPU tensor cores efficiently. Output tokens are generated one by one sequentially during decode, reading model weights and the growing KV cache from GPU memory for every single token, making decode memory-bandwidth bound.
2. **If you set `temperature = 0`, will your LLM pipeline always return identical outputs?**
   Mostly, but not strictly guaranteed across hosted APIs. Floating-point addition is non-associative, so dynamic batch sizes, Mixture-of-Experts (MoE) routing contention, and hardware kernel scheduling can still flip near-tied logits across calls.
3. **Why does an LLM with a 128k or 1M context window still need RAG?**
   Sending 500k tokens on every user query blows up latency (prefill time), dollar cost, and distraction errors ("lost in the middle"), whereas retrieval pulls only the relevant 2k–8k tokens and enforces access control at query time.
4. **What is the KV cache, and why does it limit serving throughput?**
   The KV cache stores previously computed Key and Value attention tensors for every token in active requests so they aren't recomputed at each decode step. Its memory footprint grows linearly with sequence length and batch size, capping how many concurrent users one GPU can serve.
5. **Why are LLMs notoriously bad at counting characters or doing exact multi-digit math?**
   BPE tokenizers merge characters into multi-character subwords, hiding character boundaries, and next-token prediction allocates fixed compute per token without scratchpad persistence unless the model generates intermediate reasoning steps or calls a tool.

## Pitfalls

- **Estimating token budgets by word count on code or JSON**: Code and structured payloads tokenize far more densely than English prose; always measure with the target model's tokenizer before enforcing truncation limits.
- **Confusing model knowledge cutoff with context**: Fine-tuning updates statistical weights slowly and poorly for rapidly changing facts; live facts belong in the prompt via retrieval or tools.
- **Assuming long context equals perfect recall**: Dumping 100 documents into the prompt degrades both precision and instruction adherence compared to filtering down to the top 5–10 relevant chunks.

## Key takeaways

- An LLM runs a stateless next-token loop: prefill processes inputs in parallel (TTFT), while decode streams outputs sequentially via the KV cache (memory-bandwidth bound).
- Tokenization splits text into subwords, directly driving cost, latency, and blind spots on character-level tasks.
- Use low temperature (`0`–`0.2`) for deterministic tool calls and extraction, and reserve larger context budgets for high-signal evidence rather than raw dumps.
- Never equate `temperature = 0` with unit-test determinism or long context windows with uniform retrieval accuracy.
