import os

import httpx
from dotenv import load_dotenv

load_dotenv()

BASE_URL = "https://api.github.com"


def _headers(accept: str = "application/vnd.github+json") -> dict:
    token = os.getenv("GITHUB_TOKEN")
    if not token or token == "paste_later":
        raise RuntimeError("GITHUB_TOKEN is missing in .env")
    return {
        "Authorization": f"Bearer {token}",
        "Accept": accept,
        "X-GitHub-Api-Version": "2022-11-28",
    }


def get_pr_info(owner: str, repo: str, pr_number: int) -> dict:
    url = f"{BASE_URL}/repos/{owner}/{repo}/pulls/{pr_number}"
    r = httpx.get(url, headers=_headers(), timeout=30)
    r.raise_for_status()
    data = r.json()
    return {
        "title": data["title"],
        "author": data["user"]["login"],
        "state": data["state"],
        "description": data["body"] or "",
        "changed_files": data["changed_files"],
        "additions": data["additions"],
        "deletions": data["deletions"],
    }


def get_pr_diff(owner: str, repo: str, pr_number: int) -> str:
    url = f"{BASE_URL}/repos/{owner}/{repo}/pulls/{pr_number}"
    r = httpx.get(
        url, headers=_headers("application/vnd.github.v3.diff"), timeout=30
    )
    r.raise_for_status()
    return r.text


def list_pr_files(owner: str, repo: str, pr_number: int) -> list[dict]:
    """Returns every changed file, following pagination."""
    url = f"{BASE_URL}/repos/{owner}/{repo}/pulls/{pr_number}/files"
    files, page = [], 1
    while True:
        r = httpx.get(
            url,
            headers=_headers(),
            params={"per_page": 100, "page": page},
            timeout=30,
        )
        r.raise_for_status()
        batch = r.json()
        if not batch:
            break
        files += [
            {
                "filename": f["filename"],
                "status": f["status"],
                "additions": f["additions"],
                "deletions": f["deletions"],
            }
            for f in batch
        ]
        page += 1
    return files


def post_pr_comment(owner: str, repo: str, pr_number: int, body: str) -> str:
    """Posts a comment on a pull request. Returns the comment's URL."""
    url = f"{BASE_URL}/repos/{owner}/{repo}/issues/{pr_number}/comments"
    r = httpx.post(url, headers=_headers(), json={"body": body}, timeout=30)
    r.raise_for_status()
    return r.json()["html_url"]