import logging
import re
from pathlib import Path

log = logging.getLogger(__name__)

CACHE_DIR = Path("data/reports")
PIPELINE_VERSION = "1"  # bump this whenever prompts or review logic change
_SAFE = re.compile(r"^[A-Za-z0-9_.-]+$")


def _path(owner: str, repo: str, sha: str) -> Path:
    for part in (owner, repo, sha):
        if not _SAFE.match(part):
            raise ValueError("unsafe cache key")
    return CACHE_DIR / f"v{PIPELINE_VERSION}__{owner}__{repo}__{sha[:12]}.md"


def get(owner: str, repo: str, sha: str) -> str | None:
    try:
        path = _path(owner, repo, sha)
        return path.read_text(encoding="utf-8") if path.exists() else None
    except (OSError, ValueError) as e:
        log.warning("Cache read failed: %s", e)
        return None


def put(owner: str, repo: str, sha: str, report: str) -> None:
    try:
        path = _path(owner, repo, sha)
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(report, encoding="utf-8")
        tmp.replace(path)
    except (OSError, ValueError) as e:
        log.warning("Cache write failed: %s", e)