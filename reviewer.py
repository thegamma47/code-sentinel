import json
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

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


def review_diff(diff: str) -> dict:
    if len(diff) > MAX_DIFF_CHARS:
        diff = diff[:MAX_DIFF_CHARS] + "\n...[diff truncated]"

    response = client.chat.completions.create(
        model=MODEL,
        max_tokens=2000,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"Review this diff:\n\n{diff}"},
        ],
    )

    text = response.choices[0].message.content
    start, end = text.find("{"), text.rfind("}")
    return json.loads(text[start : end + 1])

def format_review(review: dict) -> str:
    """Turns the review JSON into a markdown comment for GitHub."""
    icons = {"critical": "🔴", "warning": "🟡", "info": "🔵"}
    lines = ["## 🤖 CodeSentinel Review", "", review["summary"], ""]

    issues = review["issues"]
    if not issues:
        lines.append("✅ No issues found.")
        return "\n".join(lines)

    for issue in issues:
        icon = icons.get(issue["severity"], "⚪")
        lines.append(
            f"- {icon} **{issue['severity']}** ({issue['category']}) "
            f"in `{issue['file']}`: {issue['message']}"
        )
    return "\n".join(lines)