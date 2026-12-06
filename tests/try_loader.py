from app.services.repo_loader import RepoError, load_repo

bad_urls = [
    "http://github.com/a/b",
    "https://evil.com/a/b",
    "https://github.com/onlyowner",
    "https://github.com/a/b/../../c",
    "file:///etc/passwd",
    "https://github.com/a/b; rm -rf /",
]
for url in bad_urls:
    try:
        load_repo(url)
        print("NOT BLOCKED:", url)
    except RepoError as e:
        print("blocked:", url)

repo = load_repo("https://github.com/thegamma47/code-sentinel")
print()
print(f"{repo.owner}/{repo.repo}  branch={repo.branch}")
print("tree sha:", repo.tree_sha[:12])
print("files loaded:", len(repo.files))
print("characters:", sum(len(f.content) for f in repo.files))
print("skipped:", repo.skipped)
for f in repo.files[:8]:
    print(" ", f.path)