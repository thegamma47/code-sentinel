import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { getReview, startReview, type Review } from "./api";
import { parseReport } from "./report";
import { Features, Footer, Hero, HowItWorks, Navbar, ProductPreview, RepositoryInput } from "./components/Landing";
import {
  AnalysisStatus, FindingsSection, RepositoryHeader, ReviewMetadata, ReviewProgress, StatisticsCards, StatusBanner,
} from "./components/Review";
import { Icon } from "./components/Icons";
import "./App.css";
import sampleReport from "./sample-report.md?raw";

const POLL_MS = 3000;

export default function App() {
  const [url, setUrl] = useState("");
  const [submittedUrl, setSubmittedUrl] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [view, setView] = useState<"home" | "review">("home");
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const heroInput = useRef<HTMLInputElement>(null);

  const jobId = review?.id;
  const status = review?.status;
  const inProgress = status === "queued" || status === "running";
  const busy = submitting || inProgress;
  const reportText = showSample ? sampleReport : status === "done" ? (review?.report ?? null) : null;
  const parsed = useMemo(() => (reportText ? parseReport(reportText) : null), [reportText]);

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

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  function openView(next: "home" | "review", anchor?: string) {
    setView(next);
    requestAnimationFrame(() => {
      const el = anchor && document.getElementById(anchor);
      if (el) el.scrollIntoView({ behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  async function handleSubmit(e: SyntheticEvent) {
    e.preventDefault();
    setError(null);
    setShowSample(false);
    setReview(null);
    setSubmitting(true);
    const target = url.trim();
    try {
      setReview(await startReview(target));
      setSubmittedUrl(target);
      openView("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  function openSample() {
    setShowSample(true);
    openView("review");
  }

  function startCta() {
    if (view === "review") {
      openView("review");
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    heroInput.current?.focus({ preventScroll: true });
  }

  async function copyReport() {
    if (!reportText) return;
    try {
      await navigator.clipboard.writeText(reportText);
      setToast({ text: "Report copied to clipboard", ok: true });
    } catch {
      setToast({ text: "Could not access the clipboard", ok: false });
    }
  }

  function downloadReport() {
    if (!reportText) return;
    const blob = new Blob([reportText], { type: "text/markdown" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "codesentinel-report.md";
    link.click();
    URL.revokeObjectURL(link.href);
    setToast({ text: "Markdown report downloaded", ok: true });
  }

  const inputProps = { url, setUrl, onSubmit: handleSubmit, busy, submitting, error };
  const actions = reportText && (
    <>
      <button className="btn btn-secondary btn-sm" onClick={copyReport}><Icon name="copy" /> Copy report</button>
      <button className="btn btn-secondary btn-sm" onClick={downloadReport}><Icon name="download" /> Download .md</button>
    </>
  );

  return (
    <>
      <Navbar onHome={() => openView("home")} onSection={(id) => openView("home", id)} onStart={startCta} />

      {view === "home" ? (
        <main>
          <Hero {...inputProps} inputRef={heroInput} onSample={openSample} />
          <ProductPreview onOpen={openSample} />
          <Features />
          <HowItWorks />
        </main>
      ) : (
        <main className="review-page container">
          <div className="review-top">
            <button className="link-btn back" onClick={() => openView("home")}>
              <Icon name="arrow" style={{ transform: "rotate(180deg)" }} /> Home
            </button>
            <RepositoryInput {...inputProps} compact />
          </div>

          {inProgress && <ReviewProgress key={jobId} url={submittedUrl} stage={review?.stage} queued={status === "queued"} />}

          {status === "failed" && !showSample && (
            <div className="banner error" role="alert">
              <Icon name="x" size={18} />
              <div><strong>The review failed.</strong> {review?.error ?? "Something went wrong while reviewing this repository."}</div>
            </div>
          )}

          {!reportText && !inProgress && status !== "failed" && (
            <div className="empty big">
              <Icon name="report" size={22} />
              <p>No review yet. Paste a public GitHub repository URL above to start one.</p>
              <button className="btn btn-secondary btn-sm" onClick={openSample}>View sample report</button>
            </div>
          )}

          {reportText && (
            <div className="dashboard">
              {showSample && (
                <div className="banner info">
                  <Icon name="info" size={18} />
                  <div><strong>Sample report</strong>, not a live review: CodeSentinel reviewing its own repository.</div>
                  <button className="btn btn-ghost btn-sm" onClick={() => setShowSample(false)}>Close sample</button>
                </div>
              )}
              {!showSample && review?.cached && (
                <div className="banner info"><Icon name="info" size={18} /><div>Loaded from cache: this snapshot was already reviewed.</div></div>
              )}

              {parsed ? (
                <>
                  <RepositoryHeader report={parsed} label={showSample ? "Sample" : undefined} actions={actions} />
                  <StatusBanner report={parsed} />
                  <StatisticsCards counts={parsed.counts} />
                  <AnalysisStatus report={parsed} />
                  <section className="panel">
                    <div className="panel-head"><h3>Findings</h3><span className="muted small">Click a finding to expand it</span></div>
                    <FindingsSection findings={parsed.findings} checks={parsed.checks} />
                  </section>
                  <ReviewMetadata report={parsed} />
                </>
              ) : (
                <article className="panel markdown-body">
                  <div className="repo-actions">{actions}</div>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{reportText}</ReactMarkdown>
                </article>
              )}
            </div>
          )}
        </main>
      )}

      <Footer />

      {toast && (
        <div className={`toast ${toast.ok ? "" : "bad"}`} role="status">
          <Icon name={toast.ok ? "check" : "alert"} /> {toast.text}
        </div>
      )}
    </>
  );
}
