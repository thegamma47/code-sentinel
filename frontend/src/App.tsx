import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useState, type SyntheticEvent } from "react";
import { getReview, startReview, type Review } from "./api";
import "./App.css";

const POLL_MS = 3000;

export default function App() {
  const [url, setUrl] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const jobId = review?.id;
  const status = review?.status;
  const inProgress = status === "queued" || status === "running";

  useEffect(() => {
    if (!jobId || !inProgress) return;
    const timer = setInterval(async () => {
      try {
        setReview(await getReview(jobId));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        setReview(null);
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [jobId, inProgress]);

 async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault();
    setError(null);
    setReview(null);
    setSubmitting(true);
    try {
      setReview(await startReview(url.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page">
      <h1>CodeSentinel</h1>
      <p className="tagline">
        Paste a public GitHub repository and get a senior-developer-style code review.
      </p>

      <form onSubmit={handleSubmit} className="form">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          aria-label="GitHub repository URL"
          disabled={submitting || inProgress}
        />
        <button type="submit" disabled={submitting || inProgress || !url.trim()}>
          {submitting ? "Starting…" : "Review"}
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {inProgress && (
        <p className="status">
          Reviewing… status: <strong>{status}</strong>. This can take a few minutes.
        </p>
      )}

      {status === "failed" && (
        <p className="error" role="alert">
          {review?.error ?? "The review failed."}
        </p>
      )}

      {status === "done" && review?.report && (
        <article className="report">
          {review.cached && <p className="note">Loaded from cache</p>}
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{review.report}</ReactMarkdown>
        </article>
      )}
    </main>
  );
}