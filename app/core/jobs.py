import threading
import time
import uuid
from dataclasses import dataclass, field

MAX_JOBS = 200


@dataclass
class Job:
    id: str
    repo_key: str
    url: str
    status: str = "queued"  # queued -> running -> done / failed
    report: str | None = None
    error: str | None = None
    cached: bool = False
    cached: bool = False
    stage: str = "Waiting in queue"
    created_at: float = field(default_factory=time.time)


class JobStore:
    def __init__(self):
        self._jobs: dict[str, Job] = {}
        self._lock = threading.Lock()

    def create(self, url: str, repo_key: str) -> tuple[Job, bool]:
        with self._lock:
            for job in self._jobs.values():
                if job.repo_key == repo_key and job.status in ("queued", "running"):
                    return job, False
            job = Job(id=uuid.uuid4().hex, repo_key=repo_key, url=url)
            self._jobs[job.id] = job
            self._trim()
            return job, True

    def get(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def update(self, job_id: str, **changes) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job:
                for key, value in changes.items():
                    setattr(job, key, value)

    def _trim(self) -> None:
        while len(self._jobs) > MAX_JOBS:
            finished = [j for j in self._jobs.values() if j.status in ("done", "failed")]
            if not finished:
                break
            oldest = min(finished, key=lambda j: j.created_at)
            del self._jobs[oldest.id]


store = JobStore()