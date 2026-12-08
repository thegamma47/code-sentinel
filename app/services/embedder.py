from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2

_ef = None


def _get_ef() -> ONNXMiniLM_L6_V2:
    global _ef
    if _ef is None:
        _ef = ONNXMiniLM_L6_V2()
    return _ef


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    vectors = _get_ef()(texts)
    return [[float(x) for x in v] for v in vectors]