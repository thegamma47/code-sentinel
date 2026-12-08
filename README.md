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
2. **Embed**: turn each chunk into a vector with a local sentence-transformers model
3. **Retrieve**: for each review question, find the most relevant chunks by cosine similarity
4. **Inject**: put those chunks into the prompt, so the LLM reviews real code and cites file and lines
5. **Report**: structured findings with severity, category, and a suggested fix

## Features

**PR review mode**
- [x] MCP server in Python exposing tools to AI clients
- [x] GitHub API integration: PR info, changed files, diffs
- [x] LLM review with structured JSON output (via OpenRouter)
- [x] Severity levels (critical / warning / info) and categories
- [x] Review posted as a comment on the pull request

**Repo review mode (RAG)**
- [x] Line-based code chunker with overlap
- [x] Local embeddings (sentence-transformers)
- [x] In-memory vector similarity search
- [x] Context injection with "answer only from context" grounding
- [x] Chroma vector database (persistent, fast search)
- [ ] Hybrid search (vector + keyword) and reranking
- [x] Repo loader with file filters and size limits
- [x] Review "lenses" (security, bugs, performance, architecture) and final report
- [ ] Retrieval evaluation (recall@k)


**Product**
- [x] FastAPI backend with job queue, validation, and rate limiting
- [x] React frontend: paste a repo URL, get a report
- [x] Docker container, deployed live (Render + Vercel)
- [ ] Auto-review on every PR via webhook
- [ ] Automated tests


## Design goals

- **Reliable:** timeouts, retries with backoff, validated LLM output, graceful fallbacks
- **Secure:** strict input validation, public repos only, never clones or runs user code, repo content treated as