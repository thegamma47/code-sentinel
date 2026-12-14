import logging
import threading

from app.core import report_cache
from app.core.jobs import store
from app.core.rate_limit import daily_budget
from app.services.ingest import index_repo
from app.services.lens_review import review_repo
from app.services.report import build_markdown
from app.services.repo_loader import RepoError, get_snapshot

log = logging.getLogger(__name__)

_slots = threading.BoundedSemaphore(2)


def run_review(job_id: str, url: str) -> None:
    with _slots:
        store.update(job_id, status="running")
        try:
            store.update(job_id, stage="Fetching repository")
            owner, repo, sha = get_snapshot(url)

            cached = report_cache.get(owner, repo, sha)
            if cached:
                daily_budget.refund()
                store.update(job_id, status="done", report=cached, cached=True)
                return

            store.update(job_id, stage="Indexing code")
            index, stats = index_repo(url)

            store.update(job_id, stage="Reviewing code")
            review = review_repo(index)

            store.update(job_id, stage="Writing report")
            report = build_markdown(stats, review)

            if not review["errors"]:
                report_cache.put(owner, repo, sha, report)
            store.update(job_id, status="done", report=report)
        except RepoError as e:
            store.update(job_id, status="failed", error=str(e))
        except Exception:
            log.exception("Review job %s crashed", job_id)
            store.update(
                job_id,
                status="failed",
                error="Something went wrong while reviewing this repository.",
            )