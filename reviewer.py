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
)
MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free"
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
    for _attempt in range(2):
        try:
            response = client.chat.completions.create(
                model=MODEL,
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