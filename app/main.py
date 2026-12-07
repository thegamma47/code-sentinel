from fastapi import FastAPI

from app.api.reviews import router as reviews_router

app = FastAPI(title="CodeSentinel", version="0.1.0")
app.include_router(reviews_router)


@app.get("/health")
def health():
    return {"status": "ok"}