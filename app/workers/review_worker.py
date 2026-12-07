import logging
import threading

from app.core.jobs import store
from app.services.ingest import index_repo
from app.services.lens_review import review_repo
from app.services.report import build_markdown
from app.services.repo_loader import RepoError

log = logging.getLogger(__name__)

_slots = threading.BoundedSemaphore(2)


def run_review(job_id: str, url: str) -> None:
    with _slots:
        store.update(job_id, status="running")
        try:
            index, stats = index_repo(url)
            review = review_repo(index)
            store.update(job_id, status="done", report=build_markdown(stats, review))
        except RepoError as e:
            store.update(job_id, status="failed", error=str(e))
        except Exception:
            log.exception("Review job %s crashed", job_id)
            store.update(
                job_id,
                status="failed",
                error="Something went wrong while reviewing this repository.",
            )
            