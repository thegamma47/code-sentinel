# CodeSentinel

**Live demo:** https://code-sentinel-steel.vercel.app
> Runs on free hosting: the first request can take about a minute to wake up, and a small repository takes a few minutes to review. For an instant look, open the sample report on the home page. Daily review count is limited to protect the API budget.

An AI code review agent that reads a GitHub repository or pull request and reports bugs, security issues, and improvements like a senior developer would. It uses **RAG (Retrieval-Augmented Generation)** so it can review codebases far larger than an LLM's context window.

## Example output

CodeSentinel reviewed its own repository: [before fixes](docs/sample-report-before.md) · [after fixes](docs/sample-report.md)

![CodeSentinel screenshot](docs/screenshot.png)

A live review of a small public repository, with all four checks completed:

![Live review of is-plain-obj](docs/live-review.png)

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
    LENS -->|"in parallel"| LLM["Free LLMs via OpenRouter, with fallbacks"]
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
- [x] Four review lenses (security, bugs, quality, strengths), run in parallel, plus a second-pass verification of findings
- [x] Automatic fallback between three AI models
- [ ] Retrieval evaluation (recall@k)


**Product**
- [x] FastAPI backend with job queue, validation, and rate limiting
- [x] React frontend: paste a repo URL, get a report
- [x] Docker container, deployed live (Render + Vercel)
- [ ] Auto-review on every PR via webhook
- [ ] Automated tests


## Run it locally

Requirements: Python 3.13, Node 20+ and an [OpenRouter](https://openrouter.ai) API key.

```bash
# backend: put your settings in a .env file first (see below)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

```bash
# frontend, in a second terminal
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173.

| Setting | Needed | What it does |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | Key for the AI models |
| `OPENROUTER_MODELS` | No | Comma-separated models in order of preference, up to three. Models without `:free` in the name cost money |
| `GITHUB_TOKEN` | Yes | Reads repositories, and posts comments in PR review mode |
| `FRONTEND_ORIGINS` | In production | Websites allowed to call the API |
| `REVIEWS_PER_HOUR` | No | Reviews per visitor per hour (default 3) |
| `DAILY_REVIEW_BUDGET` | No | Reviews per day for everyone (default 30) |
| `VITE_API_URL` | In production | Set on the frontend: address of the API |

## Design goals

- **Reliable:** timeouts, retries with backoff, validated LLM output, graceful fallbacks
- **Secure:** strict input validation, public repos only, never clones or runs user code, repo content treated as untrusted data

## Design decisions

- **Async jobs:** `POST /reviews` returns `202` with a job id and the browser polls, so a slow LLM run never blocks an HTTP request. The UI shows the live stage (fetch, index, review, write).
- **Model fallbacks:** free models go down without warning, so each request lists three. OpenRouter moves to the next one if a model is down, and the app itself makes up to three attempts, each starting from a different model.
- **Parallel lenses:** the four lenses wait for the model at the same time instead of one after another, and each starts on a different model to stay under free rate limits.
- **Honest failures:** if a check can't run, the report is marked incomplete and says why (for example, the AI service was busy). Incomplete reports are never cached.
- **Bounded concurrency:** at most 2 reviews run at once, so the app fits in 512 MB of RAM.
- **Cost protection:** per-IP rate limit (`429` + `Retry-After`) and a global daily review budget (`503` when used up).
- **Cache by commit:** reports are keyed by the repo's commit SHA, so an unchanged repo never costs another LLM call.
- **Memory tuning:** embeddings run in small batches (peak RAM 815 MB → ~340 MB) and use ONNX instead of PyTorch.
- **Trustworthy output:** LLM JSON is validated with pydantic and retried on failure, findings get a second verification pass, duplicates are merged, and answers must come from retrieved code only.
- **Security:** public repos only, code is never cloned or executed, URLs are validated, CORS is an allowlist, secrets live in environment variables, and the container runs as a non-root user.

**Known limits (free tier):** job history and the report cache live in memory/disk that is wiped on restart, and per-IP limits are approximate (shared IPs, VPNs).