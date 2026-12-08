from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2

_ef = None


def _get_ef() -> ONNXMiniLM_L6_V2:
    global _ef
    if _ef is None:
        _ef = ONNXMiniLM_L6_V2()
    return _ef

BATCH_SIZE = 4

def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    ef = _get_ef()
    vectors: list[list[float]] = []
    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        vectors.extend([float(x) for x in v] for v in ef(batch))
    return vectors