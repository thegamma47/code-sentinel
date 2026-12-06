import chromadb

from app.services.chunker import Chunk


class ChromaIndex:
    def __init__(self, collection_name: str = "codesentinel", path: str = "data/chroma"):
        self._client = chromadb.PersistentClient(path=path)
        self._collection = self._client.get_or_create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def add(self, chunks: list[Chunk], vectors: list[list[float]]) -> None:
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors must be the same length")
        if not chunks:
            return

        self._collection.upsert(
            ids=[f"{c.file_path}:{c.start_line}-{c.end_line}" for c in chunks],
            embeddings=vectors,
            documents=[c.text for c in chunks],
            metadatas=[
                {
                    "file_path": c.file_path,
                    "start_line": c.start_line,
                    "end_line": c.end_line,
                }
                for c in chunks
            ],
        )

    def search(self, query_vector: list[float], k: int = 5) -> list[tuple[Chunk, float]]:
        total = self._collection.count()
        if total == 0:
            return []

        result = self._collection.query(
            query_embeddings=[query_vector],
            n_results=min(k, total),
        )

        pairs = []
        for text, meta, distance in zip(
            result["documents"][0],
            result["metadatas"][0],
            result["distances"][0],
        ):
            chunk = Chunk(
                file_path=meta["file_path"],
                start_line=meta["start_line"],
                end_line=meta["end_line"],
                text=text,
            )
            pairs.append((chunk, 1 - distance))
        return pairs

    def count(self) -> int:
        return self._collection.count()

    def file_text(self, file_path: str) -> str:
        result = self._collection.get(where={"file_path": file_path})
        lines = {}
        for text, meta in zip(result["documents"], result["metadatas"]):
            for offset, line in enumerate(text.split("\n")):
                lines[meta["start_line"] + offset] = line
        return "\n".join(lines[n] for n in sorted(lines))