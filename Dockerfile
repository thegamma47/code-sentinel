FROM python:3.13-slim

# Run as a normal user, not root (safer; Hugging Face expects this too)
RUN useradd -m -u 1000 user
USER user
ENV PATH=/home/user/.local/bin:$PATH
WORKDIR /home/user/app

# 1. Small CPU-only PyTorch (the default one is ~2 GB of GPU stuff we don't need)
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu

# 2. Everything else
COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 3. Download the embedding model now, so the first user doesn't wait for it
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')"

# 4. Your code
COPY --chown=user app ./app
COPY --chown=user github_client.py reviewer.py ./
RUN mkdir -p data

EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]