import hashlib

from app.services.chroma_index import ChromaIndex
from app.services.chunker import chunk_file
from app.services.embedder import embed_texts
from app.services.repo_loader import load_repo


def collection_name(owner: str, repo: str, tree_sha: str) -> str:
    key = hashlib.sha256(f"{owner}/{repo}".lower().encode()).hexdigest()[:10]
    return f"repo_{key}_{tree_sha[:12]}"


def index_repo(url: str) -> tuple[ChromaIndex, dict]:
    repo = load_repo(url)
    index = ChromaIndex(collection_name=collection_name(repo.owner, repo.repo, repo.tree_sha))

    base = {
        "repo": f"{repo.owner}/{repo.repo}",
        "tree_sha": repo.tree_sha[:12],
        "files": len(repo.files),
        "skipped": repo.skipped,
    }

    if index.count() > 0:
        return index, {**base, "cached": True, "chunks": index.count()}

    chunks = []
    for f in repo.files:
        chunks += chunk_file(f.path, f.content)

    index.add(chunks, embed_texts([c.text for c in chunks]))
    return index, {**base, "cached": False, "chunks": len(chunks)}