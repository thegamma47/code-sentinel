from pathlib import Path

from app.services.chunker import chunk_file
from app.services.embedder import embed_texts
from app.services.chroma_index import ChromaIndex
from app.services.rag_pipeline import answer_question

index = ChromaIndex(collection_name="test_run", path="data/chroma")

if index.count() == 0:
    chunks = []
    for p in Path("app/services").glob("*.py"):
        chunks += chunk_file(str(p), p.read_text())
    index.add(chunks, embed_texts([c.text for c in chunks]))

print(answer_question(index, "How does the chunker decide where to split?"))
print("-----")
print(answer_question(index, "What database does this project use for users?"))
