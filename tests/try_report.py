from pathlib import Path

from app.services.ingest import index_repo
from app.services.lens_review import review_repo
from app.services.report import build_markdown

index, stats = index_repo("https://github.com/thegamma47/code-sentinel")
review = review_repo(index)
markdown = build_markdown(stats, review)

Path("docs").mkdir(exist_ok=True)
Path("docs/sample-report.md").write_text(markdown)
print(markdown)