from dataclasses import dataclass


@dataclass
class Chunk:
    file_path: str
    start_line: int
    end_line: int
    text: str


def chunk_file(file_path: str, content: str, max_chars: int = 1500, overlap_lines: int = 3) -> list[Chunk]:
    if max_chars <= 0 or overlap_lines < 0:
        raise ValueError("max_chars must be > 0 and overlap_lines must be >= 0")
    if not content.strip():
        return []

    lines = content.splitlines()
    chunks = []
    start = 0

    while start < len(lines):
        end, size = start, 0
        while end < len(lines) and (end == start or size + len(lines[end]) + 1 <= max_chars):
            size += len(lines[end]) + 1
            end += 1

        chunks.append(Chunk(file_path, start + 1, end, "\n".join(lines[start:end])))

        if end >= len(lines):
            break
        start = max(end - overlap_lines, start + 1)

    return chunks