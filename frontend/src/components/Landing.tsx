import { useMemo, useState, type FormEvent, type RefObject } from "react";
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

export function Navbar({ onHome, onSection, onStart }: { onHome: () => void; onSection: (id: string) => void; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  const go = (id: string) => {
    setOpen(false);
    onSection(id);
  };
  return (
    <header className="nav">
      <div className="nav-inner container">
        <button className="brand" onClick={onHome} aria-label="CodeSentinel home">
          <Logo />
          <span>CodeSentinel</span>
        </button>
        <nav className={`nav-links ${open ? "open" : ""}`} aria-label="Main">
          <button onClick={() => go("features")}>Features</button>
          <button onClick={() => go("how-it-works")}>How it works</button>
          <a href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer">Documentation</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
          <button className="btn btn-primary nav-mobile-cta" onClick={() => { setOpen(false); onStart(); }}>
            Review repository
          </button>
        </nav>
        <div className="nav-actions">
          <a className="btn btn-ghost btn-sm" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Star on GitHub">
            <Icon name="github" /> <span>Star on GitHub</span>
          </a>
          <button className="btn btn-primary btn-sm" onClick={onStart}>Review repository</button>
        </div>
        <button className="nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? "x" : "menu"} size={20} />
        </button>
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

const HERO_CODE = [
  "def fetch_user(user_id):",
  "    url = f\"{API}/users/{user_id}\"",
  "    resp = requests.get(url)",
  "    data = resp.json()",
  "    return data[\"profile\"]",
  "",
  "def save(path, payload):",
  "    with open(path, \"w\") as fh:",
  "        json.dump(payload, fh)",
];

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hv-window">
        <div className="hv-bar">
          <span className="dot" /><span className="dot" /><span className="dot" />
          <span className="hv-path"><Icon name="file" size={12} /> app/services/client.py</span>
        </div>
        <div className="hv-code">
          <div className="hv-scan" />
          {HERO_CODE.map((line, i) => (
            <div key={i} className={`hv-line ${i === 2 ? "hl" : ""}`}>
              <span className="ln">{i + 12}</span>
              <code>{line || " "}</code>
            </div>
          ))}
        </div>
      </div>
      <div className="hv-card hv-card-a">
        <div className="hv-card-top"><span className="sev sev-warning">Warning</span><span className="muted">bugs · verified</span></div>
        <strong>Network call without timeout</strong>
        <p><code>requests.get</code> can hang forever if the API stops responding.</p>
        <div className="hv-fix"><Icon name="sparkle" size={12} /> Pass <code>timeout=10</code></div>
      </div>
      <div className="hv-card hv-card-b">
        <div className="hv-lenses">
          {["Security", "Bugs", "Quality", "Strengths"].map((l, i) => (
            <span key={l} style={{ animationDelay: `${i * 0.6}s` }}><Icon name="check" size={12} /> {l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Hero(props: Parameters<typeof RepositoryInput>[0] & { onSample: () => void }) {
  const { onSample, ...input } = props;
  return (
    <section className="hero">
      <div className="hero-glow" />
      <div className="container hero-grid">
        <div className="hero-copy">
          <a className="eyebrow" href={REPO_URL} target="_blank" rel="noreferrer">
            <span className="eyebrow-dot" /> Open source · RAG-powered repository reviews <Icon name="arrow" size={12} />
          </a>
          <h1>The new standard for AI&#8209;powered code reviews.</h1>
          <p className="lede">
            Analyze your GitHub repositories, uncover potential bugs, identify security risks, and improve
            code quality with intelligent AI-powered reviews.
          </p>
          <RepositoryInput {...input} />
          <div className="hero-meta">
            <button className="link-btn" onClick={onSample}>
              <Icon name="report" /> View sample report
            </button>
            <span><Icon name="check" /> No installation required</span>
            <span><Icon name="check" /> Public repositories</span>
          </div>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}

/* ───────── Product preview (real sample report data) ───────── */

export function ProductPreview({ onOpen }: { onOpen: () => void }) {
  const sample = useMemo(() => parseReport(sampleReport), []);
  if (!sample) return null;
  return (
    <section className="section preview-section">
      <div className="container">
        <div className="section-head center">
          <p className="kicker">Product</p>
          <h2>A review you can actually act on.</h2>
          <p>Below is a real report: CodeSentinel reviewing its own repository.</p>
        </div>
        <div className="browser">
          <div className="browser-bar">
            <span className="dot" /><span className="dot" /><span className="dot" />
            <span className="browser-url">codesentinel / review / {sample.repo}</span>
          </div>
          <div className="browser-body">
            <RepositoryHeader report={sample} label="Sample" />
            <StatisticsCards counts={sample.counts} />
            <FindingsSection findings={sample.findings} limit={3} />
            <div className="browser-fade">
              <button className="btn btn-secondary" onClick={onOpen}>Open full sample report <Icon name="arrow" /></button>
            </div>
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
        <div className="brand static"><Logo size={18} /> <span>CodeSentinel</span></div>
        <p className="muted">AI findings are a starting point for human review, not a guarantee.</p>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="muted footer-link"><Icon name="github" /> Source</a>
      </div>
    </footer>
  );
}
