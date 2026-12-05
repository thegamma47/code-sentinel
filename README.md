# CodeSentinel

An AI-powered code review agent built on the **Model Context Protocol (MCP)**. It fetches GitHub pull requests and uses Claude to review them for bugs, security issues, performance problems, and style.

#### Features

- [x] MCP server in Python exposing tools to AI clients
- [x] GitHub API integration: fetch PR info, changed files, and diffs
- [x] LLM-powered review with structured JSON output (via OpenRouter)
- [x] Severity levels (critical / warning / info) and categories
- [x] Review posted as a comment on the pull request
- [ ] Inline comments on exact lines of code
- [ ] Large-diff handling (chunking)
- [ ] RAG: repo-aware reviews using embeddings and a vector database
- [ ] Auto-review on every PR via webhook / GitHub Action
- [ ] React dashboard for review history
- [ ] Deployed live

## Tech Stack

Python, MCP SDK, GitHub REST API, Anthropic API (Claude), httpx

## How it works

```
GitHub PR  ->  MCP server (tools)  ->  Claude review  ->  structured feedback
```

## Setup

```bash
git clone https://github.com/thegamma47/code-sentinel.git
cd code-sentinel
python3.13 -m venv .venv
source .venv/bin/activate
pip install "mcp[cli]" anthropic httpx python-dotenv uv
```

Create a `.env` file:

```