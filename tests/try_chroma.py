from pathlib import Path

from app.services.chunker import chunk_file
from app.services.embedder import embed_texts
from app.services.chroma_index import ChromaIndex

index = ChromaIndex(collection_name="test_run", path="data/chroma")
print("chunks already stored:", index.count())

chunks = []
for p in Path("app/services").glob("*.py"):
    chunks += chunk_file(str(p), p.read_text())

index.add(chunks, embed_texts([c.text for c in chunks]))
print("chunks after indexing:", index.count())

query = "how are code files split into pieces?"
for chunk, score in index.search(embed_texts([query])[0], k=3):
    print(f"{score:.2f}  {chunk.file_path}:{chunk.start_line}-{chunk.end_line}")
    