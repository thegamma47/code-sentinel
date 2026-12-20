import { useMemo, type CSSProperties, type FormEvent, type RefObject } from "react";
import { Icon, Logo, type IconName } from "./Icons";
import { parseReport } from "../report";
import { FindingsSection, RepositoryHeader, StatisticsCards } from "./Review";
import sampleReport from "../sample-report.md?raw";

const REPO_URL = "https://github.com/thegamma47/code-sentinel";

const EXAMPLES = [
  { label: "is-plain-obj", hint: "tiny, fast", url: "https://github.com/sindresorhus/is-plain-obj" },
  { label: "code-sentinel", hint: "slower", url: REPO_URL },
];

/* ───────── Navbar ───────── */

export function Navbar({ onHome, onStart }: { onHome: () => void; onStart: () => void }) {
  return (
    <header className="nav">
      <div className="nav-inner container">
        <button className="brand" onClick={onHome} aria-label="CodeSentinel home">
          <Logo />
          <span>CodeSentinel</span>
        </button>
        <div className="nav-actions">
          <a className="btn btn-secondary btn-sm" href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
          <button className="btn btn-primary btn-sm" onClick={onStart}>Review repo <Icon name="arrow" /></button>
        </div>
      </div>
    </header>
  );
}

/* ───────── Repository input ───────── */

export function RepositoryInput({
  url, setUrl, onSubmit, busy, submitting, error, inputRef, compact,
}: {
  url: string;
  setUrl: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  busy: boolean;
  submitting: boolean;
  error: string | null;
  inputRef?: RefObject<HTMLInputElement | null>;
  compact?: boolean;
}) {
  return (
    <div className={`repo-input ${compact ? "compact" : ""}`}>
      <form onSubmit={onSubmit} className="repo-form">
        <Icon name="github" size={18} className="repo-form-icon" />
        <input
          ref={inputRef}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/username/repository"
          aria-label="GitHub repository URL"
          disabled={busy}
          spellCheck={false}
        />
        <button type="submit" className="btn btn-primary" disabled={busy || !url.trim()}>
          {submitting ? <><Icon name="loader" className="spin" /> Starting…</> : <>Review repository <Icon name="arrow" /></>}
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert"><Icon name="alert" /> {error}</p>
      )}
      <div className="examples">
        <span>Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button key={ex.url} type="button" className="chip" onClick={() => setUrl(ex.url)} disabled={busy}>
            {ex.label} <span className="chip-hint">{ex.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────── Hero ───────── */

// Nested shield outlines (the logo shape) slowly turning, with a soft glow.
const SHIELD = "M100 18l62 25v44c0 39-26 72-62 87-36-15-62-48-62-87V43l62-25z";

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <svg viewBox="0 0 200 200" className="shields">
        <defs>
          <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g filter="url(#glow)" fill="none" stroke="#fff" strokeLinejoin="round">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={SHIELD}
              className="shield"
              strokeWidth={i === 0 ? 3.2 : 2.2 - i * 0.2}
              opacity={1 - i * 0.12}
              style={{ "--r": `${i * 9}deg`, "--s": 1 - i * 0.1, animationDelay: `${-i * 1.2}s` } as CSSProperties}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

const BUILT_ON = ["GitHub API", "OpenRouter", "ChromaDB", "ONNX Runtime", "FastAPI"];

export function Hero({ onStart, onSample }: { onStart: () => void; onSample: () => void }) {
  return (
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy">
          <h1>The AI code review platform for GitHub repositories</h1>
          <p className="lede">
            CodeSentinel reviews any public repository for bugs, security risks and code quality, and tells you
            exactly where and how to fix them.
          </p>
          <div className="hero-ctas">
            <button className="btn btn-primary btn-lg" onClick={onStart}>Review your repository <Icon name="arrow" /></button>
            <button className="btn btn-secondary btn-lg" onClick={onSample}>View sample report</button>
          </div>
          <p className="hero-note">Free and open source. No sign-up or installation required.</p>
        </div>
        <HeroVisual />
      </div>
      <div className="container built-on">
        <span>Built on proven<br />open infrastructure</span>
        <ul>{BUILT_ON.map((b) => <li key={b}>{b}</li>)}</ul>
      </div>
    </section>
  );
}

/* ───────── Product preview (real sample report data) ───────── */

export function ProductPreview({ onOpen }: { onOpen: () => void }) {
  const sample = useMemo(() => parseReport(sampleReport), []);
  if (!sample) return null;
  return (
    <section className="preview-section">
      <div className="container">
        <div className="showcase">
          <div className="browser">
            <div className="browser-bar">
              <span className="dot" /><span className="dot" /><span className="dot" />
              <span className="browser-url">review / {sample.repo}</span>
            </div>
            <div className="browser-body">
              <RepositoryHeader report={sample} label="Sample" />
              <StatisticsCards counts={sample.counts} />
              <FindingsSection findings={sample.findings} limit={3} />
              <div className="browser-fade" />
            </div>
          </div>
          <div className="showcase-copy">
            <article className="callout active">
              <h3>The AI reviewer that shows its work</h3>
              <p>Every finding cites a file and line range, explains the problem and suggests a fix. Serious findings are re-checked against the full file before you see them.</p>
            </article>
            <article className="callout">
              <h3>Honest about what it checked</h3>
              <p>Failed checks and skipped files are flagged, never hidden behind a clean-looking report.</p>
            </article>
            <button className="link-btn" onClick={onOpen}>Open the full sample report <Icon name="arrow" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── Features ───────── */

const FEATURES: { icon: IconName; title: string; body: string; soon?: boolean }[] = [
  { icon: "bug", title: "Intelligent code analysis", body: "A dedicated bugs lens looks for unhandled failures, missing validation and edge cases, citing exact file and line ranges." },
  { icon: "shield", title: "Security insights", body: "Finds hardcoded secrets, injection-prone input handling, weak crypto and risky defaults in the retrieved code." },
  { icon: "layers", title: "Code quality", body: "Highlights duplication, unclear design, magic numbers, global state and gaps in test coverage." },
  { icon: "check", title: "Second-pass verification", body: "Critical and warning findings are re-checked against the full file. Rejected claims are dropped before you see them." },
  { icon: "github", title: "GitHub integration", body: "Paste any public repository URL. CodeSentinel reads a snapshot through the GitHub API and never runs your code." },
  { icon: "report", title: "Detailed reports", body: "Every finding has a severity, file reference, explanation and suggested fix. Copy it or download it as Markdown." },
  { icon: "gauge", title: "Performance analysis", body: "A lens for inefficient operations and bottlenecks. Not part of the review engine yet.", soon: true },
];

export function Features() {
  return (
    <section className="section" id="features">
      <div className="container">
        <div className="section-head">
          <p className="kicker">Features</p>
          <h2>Four lenses. One honest report.</h2>
          <p>Each review runs independent security, bug, quality and strengths passes over the most relevant code.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article key={f.title} className={`feature ${f.soon ? "soon" : ""}`}>
              <div className="feature-icon"><Icon name={f.icon} size={18} /></div>
              <h3>{f.title} {f.soon && <span className="badge">Coming soon</span>}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── How it works ───────── */

const STEPS = [
  { title: "Fetch a snapshot", body: "Loads the default branch through the GitHub API, filtering lockfiles, secrets, binaries and oversized files." },
  { title: "Chunk & embed", body: "Splits code into overlapping, line-numbered chunks and embeds them locally with MiniLM." },
  { title: "Retrieve & review", body: "Each lens retrieves the most relevant chunks and asks the model for grounded, cited findings." },
  { title: "Verify & report", body: "Deduplicates, re-checks serious findings against full files, and writes the report." },
];

export function HowItWorks() {
  return (
    <section className="section" id="how-it-works">
      <div className="container">
        <div className="section-head">
          <p className="kicker">How it works</p>
          <h2>Retrieval-augmented review, end to end.</h2>
          <p>CodeSentinel reviews codebases far larger than a model's context window by only showing it the code that matters.</p>
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <span className="step-num">0{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────── Footer ───────── */

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <p>
          © 2026 CodeSentinel. Built by{" "}
          <a href="https://abhayrajpoot47.vercel.app" target="_blank" rel="noreferrer" className="footer-name">Abhay Rajpoot</a>.
        </p>
        <div className="footer-links">
          <a href="https://abhayrajpoot47.vercel.app" target="_blank" rel="noreferrer"><Icon name="globe" size={14} /> Portfolio</a>
          <a href="https://github.com/thegamma47" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </div>
    </footer>
  );
}
