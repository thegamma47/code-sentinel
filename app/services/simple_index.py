import numpy as np

from app.services.chunker import Chunk


class SimpleIndex:
    def __init__(self):
        self._chunks: list[Chunk] = []
        self._matrix = None

    def add(self, chunks: list[Chunk], vectors: list[list[float]]) -> None:
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors must be the same length")
        if not chunks:
            return
        new = np.array(vectors, dtype=np.float32)
        self._chunks.extend(chunks)
        self._matrix = new if self._matrix is None else np.vstack([self._matrix, new])

    def search(self, query_vector: list[float], k: int = 5) -> list[tuple[Chunk, float]]:
        if self._matrix is None:
            return []
        scores = self._matrix @ np.array(query_vector, dtype=np.float32)
        k = min(k, len(self._chunks))
        top = np.argsort(scores)[::-1][:k]
        return [(self._chunks[i], float(scores[i])) for i in top]