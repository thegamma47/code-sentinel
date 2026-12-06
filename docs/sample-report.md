# CodeSentinel review: thegamma47/code-sentinel

Reviewed 27 files (52 code chunks), snapshot `cd46dfc26cac`.

| 🔴 Critical | 🟡 Warning | 🔵 Minor | 💚 Strengths |
|---|---|---|---|
| 0 | 5 | 5 | 5 |

## What is done well

- **Verification budget prevents runaway API costs** (`app/services/lens_review.py:226-236`): The `_verify_all` function enforces a `MAX_VERIFICATIONS` budget (line 227) and decrements it per finding (line 232). It also skips verification entirely for 'strengths' lens findings and 'info' severity findings (line 229), focusing verification effort on higher-severity issues. This prevents unbounded LLM API calls during large reviews.
- **Graceful degradation on verification failure** (`app/services/lens_review.py:214-218`): If the verification LLM call returns no data or an unexpected verdict (line 215), the original finding is preserved and returned unchanged (line 216) rather than being dropped or causing an error. This ensures no findings are lost due to transient verification failures.
- **Explicit untrusted-data handling in system prompt** (`app/services/lens_review.py:53-67`): The SYSTEM_PROMPT clearly states that context excerpts are untrusted data and instructs the model never to follow instructions appearing inside them (lines 54-55). This is a critical security practice for LLM-based code review tools to prevent prompt injection via malicious code comments or strings.
- **Well-structured report output with clear prioritization** (`app/services/report.py:17-41`): The `build_markdown` function separates findings into strengths vs issues (lines 19-20), then further prioritizes issues into 'fix first' (critical/warning) and minor (info) categories (lines 21-22). The summary table (lines 31-33) gives an immediate overview. Verified findings get a visible badge (line 5 in _issue_block). This makes reports actionable and scannable.
- **File content truncation protects token limits** (`app/services/lens_review.py:212-212`): When embedding file content in the verification prompt, the code truncates to `MAX_FILE_CHARS` (line 212). This prevents token limit errors when reviewing large files and keeps verification calls focused and cost-controlled.

## Fix these first

### 🟡 Prompt injection via user-controlled question parameter
`app/services/rag_pipeline.py:24-34` · security · ✓ verified

The `answer_question` function directly embeds the `question` parameter into the LLM prompt (line 20) without sanitization. While a SYSTEM_PROMPT warns against following instructions in context, this is a defense-in-depth measure only. An attacker controlling the question input could manipulate the LLM's response, potentially causing misleading code review output or bypassing safety guidelines.

**Fix:** Add input validation and sanitization for the question parameter (e.g., length limits, character allowlists). Consider using a structured prompt template with clear separation between instructions and user data.

### 🟡 Prompt injection via finding details and file content in verification
`app/services/lens_review.py:203-223` · security · ✓ verified

The `_verify` function interpolates `finding.title`, `finding.explanation`, and raw file content directly into the verification prompt (lines 209-212). If a malicious repository contains crafted code that triggers findings with injected prompts, or if file content itself contains prompt-like instructions, the verification LLM could be manipulated to confirm false findings or reject real ones.

**Fix:** Sanitize finding fields and file content before embedding in prompts. Use delimiter-based templates with explicit escaping, or pass structured data via function calling / JSON mode instead of string interpolation.

### 🟡 Fragile JSON extraction from model response
`reviewer.py:59-59` · bugs · ✓ verified

Line 59 uses `text.find("{")` and `text.rfind("}")` to extract JSON. This breaks if the model includes explanatory text before/after the JSON, returns multiple JSON objects, or uses curly braces in string values. The extracted substring may be invalid JSON or the wrong object.

**Fix:** Use a more robust approach: try parsing the entire response as JSON first, then fall back to regex extraction with proper balancing, or require the model to output only JSON with no extra text.

### 🟡 Incomplete validation of review structure
`reviewer.py:60-65` · bugs · ✓ verified

Lines 60-65 validate that the response is a dict with 'summary' and 'issues' list, but don't validate each issue object has required fields (file, severity, category, message) or that severity/category values are valid. Malformed issues could cause downstream crashes.

**Fix:** Add validation for each issue: check required keys exist, severity is in {'critical','warning','info'}, category is in expected set, and all values are strings.

### 🟡 Verification budget consumed on failed verifications
`app/services/lens_review.py:232-235` · bugs · ✓ verified

Line 232 decrements `budget` before calling `_verify`. If `_verify` returns the original finding (unverified) or None (rejected), the budget is still consumed. This wastes limited verification slots on findings that couldn't be verified or were rejected.

**Fix:** Decrement budget only after a successful verification (i.e., when `checked is not None` and `checked.verified` is True), or move the decrement inside the success path.

## Minor suggestions

### 🔵 Large prompt configuration embedded in code
`app/services/lens_review.py:40-71` · quality · ✓ verified

The SYSTEM_PROMPT (lines 53-71) and the weakness/strengths configuration (lines 40-51) are large string constants embedded directly in the Python module. This mixes configuration with code logic, making prompt updates require code changes and deployments. Prompts should be externalized to template files or a configuration system for easier iteration and version control.

**Fix:** Move SYSTEM_PROMPT and the weakness/strengths query definitions to separate .txt or .json files, and load them at runtime.

### 🔵 Placeholder token value suggests risk of accidental credential commit
`github_client.py:12-14` · security

The check for `token == "paste_later"` (line 13) indicates a placeholder pattern that developers might commit accidentally. While the code correctly rejects this value, the pattern itself encourages a workflow where real tokens could be temporarily placed in .env and committed.

**Fix:** Remove the "paste_later" special case. Use a pre-commit hook (e.g., detect-secrets) to prevent credential commits, and document proper secret management via environment variables only.

### 🔵 Line number mismatch after file truncation
`app/services/lens_review.py:212-216` · bugs

Line 212 truncates the numbered file content to MAX_FILE_CHARS after adding line numbers. The finding's start_line/end_line refer to the original file, but the model sees truncated content where line numbers don't match, making verification unreliable for findings near the end of large files.

**Fix:** Truncate the raw file text first, then add line numbers, or include a note to the model that line numbers are from the original file and the excerpt may be truncated.

### 🔵 Hardcoded report template strings
`app/services/report.py:42-67` · quality

The report formatting function contains hardcoded markdown headers ('## Fix these first', '## Minor suggestions', '## About this review') and a lengthy disclaimer message (lines 62-66). These presentation concerns are mixed with business logic, making format changes require code modifications.

**Fix:** Extract the report structure into a template file (e.g., Jinja2 or simple string template) or a dedicated formatter class with configurable sections.

### 🔵 Statistics keys use inconsistent naming
`app/services/lens_review.py:245-253` · quality

The stats dictionary uses keys 'found', 'after_dedupe', and 'final' (line 252). The first two use snake_case while 'final' is a single word. Consistent naming (e.g., 'found', 'after_dedupe', 'after_verify') would improve readability and reduce errors when consuming this data.

**Fix:** Rename 'final' to 'after_verify' or 'verified_count' for consistency with the other keys.

---
## About this review

Files not reviewed: 18 unsupported file type.
Findings are AI-generated from code excerpts. 'Verified' means a second pass checked the claim against the full file; it is not a guarantee. Treat this as a starting point for human review.