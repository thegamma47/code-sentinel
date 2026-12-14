from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.core.jobs import store
from app.services.repo_loader import RepoError, parse_repo_url
from app.workers.review_worker import run_review
from app.core.rate_limit import daily_budget, limit_per_client

router = APIRouter(prefix="/reviews", tags=["reviews"])


class ReviewRequest(BaseModel):
    url: str = Field(max_length=200)

    @field_validator("url")
    @classmethod
    def must_be_github_repo(cls, v):
        try:
            parse_repo_url(v)
        except RepoError as e:
            raise ValueError(str(e))
        return v.strip()


@router.post("", status_code=202, dependencies=[Depends(limit_per_client)])
def create_review(body: ReviewRequest, background: BackgroundTasks):
    if not daily_budget.try_take():
        raise HTTPException(
            status_code=503,
            detail="Daily review limit reached. Please try again tomorrow.",
        )
    owner, repo = parse_repo_url(body.url)
    job, is_new = store.create(body.url, f"{owner}/{repo}".lower())
    if is_new:
        background.add_task(run_review, job.id, body.url)
    else:
        daily_budget.refund()
    return {"id": job.id, "status": job.status}

@router.get("/{job_id}")
def get_review(job_id: str):
    job = store.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Review not found.")
    return {
        "id": job.id,
        "status": job.status,
        "stage": job.stage,
        "report": job.report,
        "error": job.error,
        "cached": job.cached,
    }