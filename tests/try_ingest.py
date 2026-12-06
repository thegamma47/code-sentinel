import time

from app.services.ingest import index_repo
from app.services.rag_pipeline import answer_question

URL = "https://github.com/thegamma47/code-sentinel"

for run in (1, 2):
    start = time.time()
    index, stats = index_repo(URL)
    print(f"run {run}: {stats} in {time.time() - start:.1f}s")

print()
print(answer_question(index, "How does this project post review comments to a pull request?"))
