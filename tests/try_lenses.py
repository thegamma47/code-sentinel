from app.services.ingest import index_repo
from app.services.lens_review import review_repo

index, stats = index_repo("https://github.com/thegamma47/code-sentinel")
print("indexed:", stats)
print("--- rebuilt server.py (first 5 lines) ---")
print("\n".join(index.file_text("server.py").split("\n")[:5]))

report = review_repo(index)
print("\nstats:", report["stats"])

for f in report["findings"]:
    tag = "verified" if f.verified else "unverified"
    print(f"\n[{f.lens}] {f.severity.upper()} ({tag})  {f.file}:{f.start_line}-{f.end_line}")
    print(" ", f.title)

print("\nerrors:", report["errors"])