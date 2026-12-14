# CodeSentinel

**Live demo:** https://code-sentinel-steel.vercel.app
> Runs on free hosting: the first request can take about a minute to wake up, and a review can take several minutes. Daily review count is limited to protect the API budget.

An AI code review agent that reads a GitHub repository or pull request and reports bugs, security issues, and improvements like a senior developer would. It uses **RAG (Retrieval-Augmented Generation)** so it can review codebases far larger than an LLM's context window.

## Example output

CodeSentinel reviewed its own repository: [before fixes](docs/sample-report-before.md) · [after fixes](docs/sample-report.md)

![CodeSentinel screenshot](docs/screenshot.png)

## How it works

```
repo / PR → chunk code → embed → vector search → inject relevant code into prompt → LLM review → report
```

1. **Chunk**: split each file into overlapping, line-based pieces that remember their file and line numbers
2. **Embed**: turn each chunk into a vector with a small local model (all-MiniLM-L6-v2, run through ONNX, so no GPU or PyTorch is needed)
3. **Retrieve**: for each review question, find the most relevant chunks by cosine similarity
4. **Inject**: put those chunks into the prompt, so the LLM reviews real code and cites file and lines
5. **Report**: structured findings with severity, category, and a suggested fix

## Architecture

```mermaid
flowchart LR
    U["User"] --> FE["React app (Vercel)"]
    FE -->|"POST /reviews"| API["FastAPI (Render, Docker)"]
    FE -->|"poll GET /reviews/id"| API
    API --> RL{"Rate limit + daily budget"}
    RL -->|"allowed"| JOB["Background job (max 2 at once)"]
    JOB --> GH["GitHub API: fetch repo snapshot"]
    JOB --> EMB["Chunk + embed (ONNX MiniLM)"]
    EMB --> VDB[("ChromaDB")]
    VDB --> LENS["4 review lenses: retrieve top chunks"]
    LENS --> LLM["LLM via OpenRouter"]
    LLM --> VER["Verification pass"]
    VER --> REP["Markdown report + cache"]
```

## Features

**PR review mode**
- [x] MCP server in Python exposing tools to AI clients
- [x] GitHub API integration: PR info, changed files, diffs
- [x] LLM review with structured JSON output (via OpenRouter)
- [x] Severity levels (critical / warning / info) and categories
- [x] Review posted as a comment on the pull request

**Repo review mode (RAG)**
- [x] Line-based code chunker with overlap
- [x] Local embeddings (all-MiniLM-L6-v2 via ONNX)
- [x] In-memory vector similarity search
- [x] Context injection with "answer only from context" grounding
- [x] Chroma vector database (persistent, fast search)
- [ ] Hybrid search (vector + keyword) and reranking
- [x] Repo loader with file filters and size limits
- [x] Four review lenses (security, bugs, quality, strengths) plus a second-pass verification of findings
- [ ] Retrieval evaluation (recall@k)


**Product**
- [x] FastAPI backend with job queue, validation, and rate limiting
- [x] React frontend: paste a repo URL, get a report
- [x] Docker container, deployed live (Render + Vercel)
- [ ] Auto-review on every PR via webhook
- [ ] Automated tests


## Design goals

- **Reliable:** timeouts, retries with backoff, validated LLM output, graceful fallbacks
- **Secure:** strict input validation, public repos only, never clones or runs user code, repo content treated as untrusted data

## Design decisions

- **Async jobs:** `POST /reviews` returns `202` with a job id and the browser polls, so a slow LLM run never blocks an HTTP request. The UI shows the live stage (fetch, index, review, write).
- **Bounded concurrency:** at most 2 reviews run at once, so the app fits in 512 MB of RAM.
- **Cost protection:** per-IP rate limit (`429` + `Retry-After`) and a global daily review budget (`503` when used up).
- **Cache by commit:** reports are keyed by the repo's commit SHA, so an unchanged repo never costs another LLM call.
- **Memory tuning:** embeddings run in small batches (peak RAM 815 MB → ~340 MB) and use ONNX instead of PyTorch.
- **Trustworthy output:** LLM JSON is validated with pydantic and retried on failure, findings get a second verification pass, duplicates are merged, and answers must come from retrieved code only.
- **Security:** public repos only, code is never cloned or executed, URLs are validated, CORS is an allowlist, secrets live in environment variables, and the container runs as a non-root user.

**Known limits (free tier):** job history and the report cache live in memory/disk that is wiped on restart, and per-IP limits are approximate (shared IPs, VPNs).