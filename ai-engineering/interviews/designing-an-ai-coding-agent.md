---
title: "Designing an AI Coding Agent"
description: "Architect an autonomous coding agent with codebase indexing, sandboxed execution, patch application, verification loops, and security controls."
difficulty: advanced
---

Designing an AI coding agent (capable of resolving GitHub issues, refactoring multi-file features, and running tests autonomously in CI or an IDE) tests everything at once: code retrieval, long-horizon loop control, context compaction, secure sandboxing, and deterministic verification.

## The core idea

Unlike a support chatbot, a coding agent operates inside a **high-feedback environment**: compilers, typecheckers, linters, and test runners tell the model objectively whether its edit worked. The core architecture pairs a **bounded Think-Act-Observe loop** with **AST-aware repo navigation**, **reliable diff/edit primitives**, and **ephemeral isolated sandboxes**—treating tests and static checks as the primary verification gate.

```
Issue / Task Spec + Repo Commit SHA
        │
        ▼
┌────────────────────────────────────────────────────────┐
│            Agent Control Plane (Orchestrator)          │
│  [Budget: max_steps=25, max_tokens=200k, wall=8m]      │
│  [Context Manager: Mask stale reads, pin spec + errors]│
└───────┬───────────────────────────┬────────────────────┘
        │ LLM Calls (Prefix-cached) │ Tool Calls (JSON-RPC / MCP)
        ▼                           ▼
┌──────────────────┐    ┌────────────────────────────────┐
│   LLM Gateway    │    │  Ephemeral MicroVM / Container │
│ (Frontier Model  │    │  - Repo workspace (git clone)    │
│  + Fast Locator) │    │  - AST Symbol Index / Ripgrep  │
└──────────────────┘    │  - Edit / Patch Tool           │
                        │  - Sandboxed Bash (No Egress)  │
                        │  - Test / Typecheck / Lint     │
                        └───────────────┬────────────────┘
                                        │
                                        ▼
                       [Verified Diff + Test Report -> PR]
```

## Step 1: Requirements and design constraints

### Functional requirements
- Accept a natural-language task (bug report, stack trace, feature spec) against a specific repository commit.
- Locate relevant symbols/files without stuffing the entire repository into context.
- Propose surgical edits across multiple files, run unit/integration tests, recover from failures, and emit a clean `git diff` plus verification summary.

### Non-functional constraints
- **Security**: Untrusted repositories and LLM-generated shell commands must never access host credentials, cloud metadata (`169.254.169.254`), or arbitrary internet endpoints.
- **Latency & throughput**: Interactive IDE mode expects fast feedback per step (`< 15s` per turn); background async PR mode targets `< 5–8 minutes` end-to-end with high pass rate (`pass@1`).
- **Cost discipline**: Long coding runs easily touch 20+ turns; prefix caching + observation masking must keep average task cost predictable.

## Step 2: Codebase search and navigation tools

A coding agent needs **multi-granular retrieval**—not just chunked vector RAG:

| Tool | Best used for | Why naive vector RAG falls short |
| :--- | :--- | :--- |
| **`ripgrep` / exact text search** | Finding error messages, routes, literal constants, config keys | Vector embeddings blur exact symbol spelling |
| **AST / LSP symbol graph** | Jump to definition, find all callers/references of `verifyToken()` | Text search matches comments/unrelated strings with the same name |
| **Semantic / hybrid code search** | Conceptual queries ("where is webhook signature validated?") when exact symbols are unknown | AST/grep can't map natural-language concepts to unfamiliar file names |
| **Bounded `read_file(path, start, end)`** | Inspecting exact implementation lines with line numbers | Prevents reading a 4,000-line generated file into context blindly |

A great optimization is the **Fast Repo Locator**: run a quick parallel search step (using a fast lightweight model or parallel `rg` + AST tools) to pinpoint the 3–8 candidate files before the frontier model starts editing.

## Step 3: Editing primitives (Whole-file vs Search-and-Replace vs Unified Diff)

How the agent edits files turns out to be one of the biggest drivers of benchmark accuracy:

1. **Whole-file rewrite**: Reliable on tiny files (< 150 lines), terrible on 800-line files (wastes output tokens, slow decode, risks accidentally truncating sections with `// ... existing code ...`).
2. **Unified diff (`git apply` style)**: Compact, yet LLMs notoriously miscount exact hunk line numbers (`@@ -142,7 +142,9 @@`) after several edits!
3. **Exact Search-and-Replace blocks (`old_string` -> `new_string`)**: The sweet spot for most coding agents. The model quotes a unique verbatim snippet around the target lines plus its replacement; the host verifies uniqueness (rejecting ambiguous 2-match blocks or missing snippets with the actual current lines so the model self-corrects!).

```python
def apply_search_replace(file_path: str, old_block: str, new_block: str) -> dict:
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()

    occurrences = content.count(old_block)
    if occurrences == 0:
        return {
            "ok": False,
            "error": "TARGET_NOT_FOUND",
            "hint": "Re-read the target line range; whitespace or recent edits changed the snippet.",
        }
    if occurrences > 1:
        return {
            "ok": False,
            "error": "AMBIGUOUS_MATCH",
            "hint": f"Matched {occurrences} locations. Include 2-3 surrounding lines to make old_block unique.",
        }

    updated = content.replace(old_block, new_block, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(updated)
    return {"ok": True, "path": file_path}
```

## Step 4: Execution sandbox and security isolation

Running LLM-generated code and tests (`npm test`, `pytest`, build scripts) means executing arbitrary untrusted code—including potentially malicious `postinstall` hooks or prompt-injected `Makefile` targets!

Hard non-negotiable sandbox controls:
- **Strong kernel/VM boundary**: Run inside **microVMs (Firecracker / gVisor / Kata Containers)** rather than bare Docker sharing the host kernel when serving multi-tenant repos.
- **No ambient secrets**: Never mount host `.ssh`, `.aws`, or production `.env` files inside the agent sandbox; inject read-only git fetch tokens only during clone before dropping network privileges.
- **Default-deny network egress**: Disable outbound network access once dependencies are installed (or proxy strictly through an allowlisted package registry mirror) to prevent data exfiltration and C2 callbacks.
- **Resource cgroups**: Enforce strict CPU, RAM, disk, PIDs, and per-command wall-clock timeouts (`60–120s`) so accidental `while True` loops or fork bombs fail fast.

> [!WARNING]
> Do not mount the host Docker socket (`/var/run/docker.sock`) inside an agent container—doing so gives any prompt-injected repository full root escape over the host machine.

## Step 5: Verification loop and context discipline

### Preventing "cheating" and fake passes
Agents left unchecked sometimes take shortcuts: deleting failing tests, loosening assertions, mocking out the module under test, or editing files outside task scope!
Safeguards:
- **Diff inspection & test integrity checks**: Reject or flag edits touching test-harness config or deleting existing assertions unless explicitly authorized.
- **Independent clean verification**: After the agent declares done, run the full repository typecheck, linter, and targeted + regression test suite in a fresh read-only pass (and inspect `git diff --stat` against task bounds).
- **Avoid "generate-test-blind" loops**: Before letting an agent declare victory on a bug fix, require observing the test **fail before the fix** (reproducer) and **pass after the fix**.

### Controlling context over 20+ turns
In coding loops, verbose test output (`3,000` lines of compiler warnings) and stale file reads quickly blow up prefill cost:
- Keep system instructions + tool definitions static at token 0 for **prefix caching** (coding agents routinely hit 80%+ cached input tokens!).
- Mask tool observations older than `N` turns (replacing old `read_file` dumps with `"[Viewed src/auth.ts lines 1-180 earlier]"`), keeping only the latest test failure output, recent edits, and active diff verbatim.
- Truncate shell outputs cleanly (keep first 30 + last 80 lines around the actual assertion failure rather than 5,000 lines of passing test noise).

## Step 6: Evaluation and parallel scaling

Measure coding agents on **execution-based benchmarks** (such as SWE-bench-style containerized issue resolution) plus your own private repository regression suite:
- Track **`pass@1` resolution rate**, **median steps & wall-clock time**, **cost per resolved task**, and **regression rate** (did existing tests break?).
- For tough tasks, **Best-of-N parallel sampling** inside isolated sandboxes (running 3–4 independent attempts at `temp > 0`, filtering strictly by full test suite + lint pass, and picking the cleanest minimal diff) often boosts hard bug resolution significantly when offline compute budgets allow.

> [!TIP]
> Truncating `stdout/stderr` smartly—keeping the tail of stack traces and summary failure lines instead of the top of verbose build logs—often improves fix rates more than switching to a bigger model, because the real assertion error stops getting cut off!

## Common interview questions

1. **Why is search-and-replace editing usually superior to unified line-number diffs or full-file rewrites in coding agents?**
   Full-file rewrites waste output decode latency and risk accidental truncation on big files; unified diff hunk headers require exact line arithmetic where LLMs frequently slip by 1–2 lines; unique verbatim search-and-replace blocks are compact, robust to minor line shifts, and fail safely with clear retry errors if ambiguous.
2. **How do you safely let an autonomous coding agent execute `pytest` or `npm test` on arbitrary user repositories?**
   Execute commands inside ephemeral microVMs (Firecracker/gVisor) with no host credentials mounted, cgroup CPU/RAM/PID limits, command timeouts, and dropped outbound network egress after dependency hydration.
3. **Why do coding agents benefit disproportionately from prompt prefix caching?**
   A coding trajectory executes 10–30 sequential turns reusing the exact same system prompt, tool schemas, repo map, and earlier file reads. Keeping that prefix byte-identical yields 70–90% input token cache hits, cutting both per-turn cost and TTFT dramatically.
4. **How do you stop a coding agent from "gaming" tests by deleting assertions or modifying test fixtures?**
   Separate task verification from agent self-reporting: run an immutable post-run evaluation check against protected test suites, inspect `git diff` path policies (flagging edits inside protected test harnesses), and require a failing reproducer before the patch plus passing verification after.

## Pitfalls

- **Giving the agent a single raw `bash` tool with no structured file/search tools**: Unstructured `cat`/`sed` bash scripts introduce quoting bugs and return messy unclipped output; provide clean typed `read_file`, `search_code`, and `edit_file` tools alongside bounded shell test execution.
- **Letting failing test runs repeat unchanged**: If tests fail with the identical error three turns in a row, inject a loop-breaker forcing step-back analysis or clean exit rather than burning 20 more turns.
- **Ignoring linter and typecheck signals**: Running only unit tests on dynamic languages misses type/lint errors until CI; bundle `typecheck + lint + targeted tests` into a fast single verification command.

## Key takeaways

- Combine multi-granular navigation (`ripgrep`, AST/LSP symbols, hybrid semantic search) with verbatim search-and-replace edits for reliable surgical patches.
- Isolate every code execution environment inside ephemeral microVMs with cgroup caps, zero ambient secrets, and blocked network egress.
- Rely on deterministic environment feedback (reproducer failure -> patch -> typecheck + tests pass) rather than LLM self-critique.
- Keep costs and latency bounded via static-top prefix caching, tail-preserving log truncation, and stale observation masking.
