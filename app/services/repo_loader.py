import re
from dataclasses import dataclass, field
from pathlib import PurePosixPath

import httpx

from github_client import BASE_URL, _headers

URL_PATTERN = re.compile(
    r"^https://github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$"
)

MAX_FILES = 150
MAX_FILE_BYTES = 100_000
MAX_TOTAL_BYTES = 2_000_000

ALLOWED_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".go", ".rb", ".php",
    ".c", ".cpp", ".h", ".cs", ".rs", ".html", ".css", ".sql", ".sh",
    ".md", ".json", ".yml", ".yaml", ".toml",
}
SKIP_DIRS = {
    "node_modules", ".git", "dist", "build", "venv", ".venv",
    "__pycache__", "vendor", "target", ".next", "coverage",
}
SKIP_FILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    "poetry.lock", "Pipfile.lock",
}


class RepoError(Exception):
    """An error that is safe to show to the user."""


@dataclass
class RepoFile:
    path: str
    content: str


@dataclass
class LoadedRepo:
    owner: str
    repo: str
    branch: str
    tree_sha: str
    files: list[RepoFile] = field(default_factory=list)
    skipped: dict[str, int] = field(default_factory=dict)


def parse_repo_url(url: str) -> tuple[str, str]:
    match = URL_PATTERN.match(url.strip())
    if not match:
        raise RepoError("Enter a URL like https://github.com/owner/repo")
    owner, repo = match.group(1), match.group(2)
    if owner in {".", ".."} or repo in {".", ".."}:
        raise RepoError("Enter a URL like https://github.com/owner/repo")
    return owner, repo


def _get(path: str, accept: str | None = None, params: dict | None = None) -> httpx.Response:
    headers = dict(_headers())
    if accept:
        headers["Accept"] = accept
    try:
        r = httpx.get(f"{BASE_URL}{path}", headers=headers, params=params, timeout=20)
    except httpx.HTTPError:
        raise RepoError("Could not reach GitHub. Please try again later.")
    if r.status_code == 404:
        raise RepoError("Repository not found, or it is private.")
    if r.status_code in (403, 429):
        raise RepoError("GitHub rate limit reached. Please try again later.")
    if r.status_code >= 400:
        raise RepoError(f"GitHub returned an error ({r.status_code}).")
    return r


def _skip_reason(path: str, size: int) -> str | None:
    parts = path.split("/")
    name = parts[-1]
    if any(p in SKIP_DIRS for p in parts[:-1]):
        return "ignored folder"
    if name in SKIP_FILES:
        return "lockfile"
    if name.startswith(".env") or name.endswith((".pem", ".key")):
        return "possible secret"
    if PurePosixPath(name).suffix.lower() not in ALLOWED_EXTENSIONS:
        return "unsupported file type"
    if size > MAX_FILE_BYTES:
        return "file too large"
    return None


def load_repo(url: str) -> LoadedRepo:
    owner, repo = parse_repo_url(url)

    info = _get(f"/repos/{owner}/{repo}").json()
    if info.get("private"):
        raise RepoError("Only public repositories are supported.")
    branch = info["default_branch"]

    tree = _get(
        f"/repos/{owner}/{repo}/git/trees/{branch}", params={"recursive": "1"}
    ).json()

    loaded = LoadedRepo(owner=owner, repo=repo, branch=branch, tree_sha=tree["sha"])

    def skip(reason: str) -> None:
        loaded.skipped[reason] = loaded.skipped.get(reason, 0) + 1

    candidates = []
    for item in tree["tree"]:
        if item["type"] != "blob":
            continue
        reason = _skip_reason(item["path"], item.get("size", 0))
        if reason:
            skip(reason)
        else:
            candidates.append(item)

    candidates.sort(key=lambda i: (i["path"].count("/"), i["size"]))
    for _ in candidates[MAX_FILES:]:
        skip("over file limit")
    candidates = candidates[:MAX_FILES]

    total = 0
    for item in candidates:
        if total + item["size"] > MAX_TOTAL_BYTES:
            skip("over size budget")
            continue
        r = _get(
            f"/repos/{owner}/{repo}/git/blobs/{item['sha']}",
            accept="application/vnd.github.raw+json",
        )
        raw = r.content
        if b"\x00" in raw:
            skip("binary file")
            continue
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            skip("not utf-8 text")
            continue
        total += len(raw)
        loaded.files.append(RepoFile(path=item["path"], content=text))

    return loaded


def get_snapshot(url: str) -> tuple[str, str, str]:
    """Cheap check of which repo and which version this is: no file downloads."""
    owner, repo = parse_repo_url(url)
    info = _get(f"/repos/{owner}/{repo}").json()
    if info.get("private"):
        raise RepoError("Only public repositories are supported.")
    branch = info.get("default_branch")
    if not branch:
        raise RepoError("Could not read this repository.")
    tree = _get(f"/repos/{owner}/{repo}/git/trees/{branch}").json()
    sha = tree.get("sha")
    if not sha:
        raise RepoError("Could not read this repository.")
    return owner, repo, sha