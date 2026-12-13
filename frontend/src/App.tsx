import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useState, type SyntheticEvent } from "react";
import { getReview, startReview, type Review } from "./api";
import "./App.css";

const POLL_MS = 3000;

const EXAMPLES = [
  { label: "is-plain-obj (tiny, fast)", url: "https://github.com/sindresorhus/is-plain-obj" },
  { label: "CodeSentinel (slower)", url: "https://github.com/thegamma47/code-sentinel" },
];

function sectionClass(children: React.ReactNode): string {
  const text = (Array.isArray(children) ? children.join("") : String(children)).toLowerCase();
  if (text.includes("fix")) return "sec sec-bad";
  if (text.includes("minor")) return "sec sec-minor";
  if (text.includes("well") || text.includes("strength")) return "sec sec-good";
  return "sec";
}

export default function App() {
  const [url, setUrl] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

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
 async function copyReport() {
    if (!review?.report) return;
    await navigator.clipboard.writeText(review.report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadReport() {
    if (!review?.report) return;
    const blob = new Blob([review.report], { type: "text/markdown" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "codesentinel-report.md";
    link.click();
    URL.revokeObjectURL(link.href);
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

      <div className="examples">
        <span>Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.url}
            type="button"
            className="chip"
            onClick={() => setUrl(ex.url)}
            disabled={submitting || inProgress}
          >
            {ex.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {inProgress && (
        <p className="status">
          Reviewing… status: <strong>{status}</strong>. Small repos take a few
          minutes, larger ones can take 10+ minutes on the free server. The
          first request may need up to a minute to wake the server. You can
          keep this tab open.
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
          <div className="actions">
            <button type="button" className="chip" onClick={copyReport}>
              {copied ? "Copied ✓" : "Copy report"}
            </button>
            <button type="button" className="chip" onClick={downloadReport}>
              Download .md
            </button>
          </div>
           <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h2: ({ children }) => <h2 className={sectionClass(children)}>{children}</h2>,
            }}
          >
            {review.report}
          </ReactMarkdown>
        </article>
      )}
    </main>
  );
}