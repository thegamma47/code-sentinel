import json
import logging
import os

from dotenv import load_dotenv
from openai import OpenAI, OpenAIError

load_dotenv()

log = logging.getLogger(__name__)

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=os.getenv("OPENROUTER_API_KEY"),
    max_retries=0,  # callers retry themselves, starting from a different model
)
# Free models go down without warning, so every request lists backups. OpenRouter tries them
# in order. Keep this to three ":free" models: a paid one here would be billed when it is used.
DEFAULT_MODELS = "z-ai/glm-5.3:free,prime-intellect/intellect-4:free,google/gemma-4-31b-it:free"
MODELS = [m.strip() for m in (os.getenv("OPENROUTER_MODELS") or DEFAULT_MODELS).split(",") if m.strip()]


def model_args(attempt: int = 0) -> dict:
    """The model settings for one request. Each retry starts from the next model in the list."""
    start = attempt % len(MODELS)
    order = MODELS[start:] + MODELS[:start]
    return {"model": order[0], "extra_body": {"models": order, "reasoning": {"effort": "low"}}}


MAX_DIFF_CHARS = 60_000

SYSTEM_PROMPT = """You are a senior code reviewer.
Review the git diff you are given. Look for bugs, security problems,
performance issues, and readability problems.

Reply with ONLY valid JSON in exactly this shape:
{
  "summary": "one or two sentences",
  "issues": [
    {
      "file": "path/to/file",
      "severity": "critical | warning | info",
      "category": "bug | security | performance | style",
      "message": "what is wrong and how to fix it"
    }
  ]
}
If you find no problems, return an empty issues list."""


class ReviewError(Exception):
    """A review failed in a way that is safe to show to the user."""


def review_diff(diff: str) -> dict:
    if len(diff) > MAX_DIFF_CHARS:
        diff = diff[:MAX_DIFF_CHARS] + "\n...[diff truncated]"

    problem = "unknown error"
    for attempt in range(2):
        try:
            response = client.chat.completions.create(
                **model_args(attempt),
                max_tokens=2000,
                timeout=90,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"Review this diff:\n\n{diff}"},
                ],
            )
            text = response.choices[0].message.content or ""
            review = json.loads(text[text.find("{"): text.rfind("}") + 1])
            if (
                isinstance(review, dict)
                and "summary" in review
                and isinstance(review.get("issues"), list)
            ):
                return review
            problem = "the model returned an unexpected format"
        except OpenAIError as e:
            log.warning("OpenRouter call failed: %s", e)
            problem = "the AI service could not be reached"
        except (ValueError, TypeError, IndexError, AttributeError) as e:
            log.warning("Could not read the model's reply: %s", e)
            problem = "the model did not return valid JSON"

    raise ReviewError(f"Review failed: {problem}. Please try again.")


def format_review(review: dict) -> str:
    """Turns the review JSON into a markdown comment for GitHub."""
    icons = {"critical": "🔴", "warning": "🟡", "info": "🔵"}
    lines = ["## 🤖 CodeSentinel Review", "", review["summary"], ""]

    issues = review["issues"]
    if not issues:
        lines.append("✅ No issues found.")
        return "\n".join(lines)

    for issue in issues:
        severity = issue.get("severity", "info")
        icon = icons.get(severity, "⚪")
        lines.append(
            f"- {icon} **{severity}** ({issue.get('category', 'general')}) "
            f"in `{issue.get('file', 'unknown')}`: {issue.get('message', '')}"
        )
    return "\n".join(lines)