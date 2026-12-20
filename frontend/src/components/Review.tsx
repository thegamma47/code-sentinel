import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icons";
import { LENSES, type Check, type CheckState, type Finding, type ParsedReport, type Severity } from "../report";

const SEV_LABEL: Record<Severity, string> = { critical: "Critical", warning: "Warning", info: "Minor", strength: "Strength" };
const LENS_LABEL: Record<string, string> = { security: "Security", bugs: "Bugs", quality: "Code quality", strengths: "Strengths" };
const STATE_LABEL: Record<CheckState, string> = { completed: "Completed", failed: "Failed", not_run: "Not run" };
const STATE_ICON: Record<CheckState, IconName> = { completed: "check", failed: "x", not_run: "minus" };

// Renders `inline code` spans from the model's plain-text output.
function Inline({ text }: { text: string }) {
  return <>{text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;
}

function lines(f: Finding) {
  if (!f.startLine) return "";
  return f.endLine && f.endLine !== f.startLine ? `${f.startLine}–${f.endLine}` : `${f.startLine}`;
}

/* ───────── Repository header ───────── */

export function RepositoryHeader({ report, label, actions }: { report: ParsedReport; label?: string; actions?: ReactNode }) {
  const failed = report.checks.filter((c) => c.state === "failed").length;
  const status = report.files === 0 ? ["warn", "Nothing reviewed"] : failed ? ["warn", "Incomplete"] : ["ok", "Complete"];
  return (
    <div className="repo-header">
      <div className="repo-title">
        <div className="repo-avatar"><Icon name="git" size={18} /></div>
        <div className="repo-title-text">
          <div className="repo-owner">
            {report.owner}
            {label && <span className="badge">{label}</span>}
            <span className={`status-pill ${status[0]}`}><span className="status-dot" />{status[1]}</span>
          </div>
          <h2>{report.name}</h2>
          <a className="repo-url" href={`https://github.com/${report.repo}`} target="_blank" rel="noreferrer">
            github.com/{report.repo}
          </a>
        </div>
        {actions && <div className="repo-actions">{actions}</div>}
      </div>
      <dl className="repo-facts">
        <div><dt>Files reviewed</dt><dd>{report.files}</dd></div>
        <div><dt>Code chunks</dt><dd>{report.chunks}</dd></div>
        <div><dt>Snapshot</dt><dd><code>{report.snapshot || "—"}</code></dd></div>
        <div><dt>Checks passed</dt><dd>{report.checks.filter((c) => c.state === "completed").length} / {report.checks.length}</dd></div>
      </dl>
    </div>
  );
}

/* ───────── Honest summary banner ───────── */

export function StatusBanner({ report }: { report: ParsedReport }) {
  const failed = report.checks.filter((c) => c.state === "failed");
  const issues = report.counts.critical + report.counts.warning + report.counts.info;

  if (report.files === 0)
    return (
      <div className="banner warn" role="status">
        <Icon name="alert" size={18} />
        <div><strong>No files were reviewed.</strong> The repository had no supported files within the processing limits, so no checks ran. This is not a clean result.</div>
      </div>
    );
  if (failed.length)
    return (
      <div className="banner warn" role="status">
        <Icon name="alert" size={18} />
        <div>
          <strong>Review incomplete: {failed.length} of {report.checks.length} checks failed</strong> ({failed.map((c) => LENS_LABEL[c.lens] ?? c.lens).join(", ")}).
          {" "}Findings below come only from checks that completed. A failed check found nothing because it did not run, not because the code is clean.
        </div>
      </div>
    );
  if (issues === 0)
    return (
      <div className="banner ok" role="status">
        <Icon name="check" size={18} />
        <div><strong>No issues detected in completed checks.</strong> All {report.checks.length} checks ran on {report.files} files. AI reviews can miss things, so keep a human in the loop.</div>
      </div>
    );
  return null;
}

/* ───────── Statistics ───────── */

export function StatisticsCards({ counts }: { counts: ParsedReport["counts"] }) {
  const cards: { key: string; label: string; value: number; icon: IconName; hint: string }[] = [
    { key: "critical", label: "Critical issues", value: counts.critical, icon: "alert", hint: "Exploitable or data loss" },
    { key: "warning", label: "Warnings", value: counts.warning, icon: "zap", hint: "Real risk, realistic conditions" },
    { key: "info", label: "Minor issues", value: counts.info, icon: "info", hint: "Small improvements" },
    { key: "strength", label: "Strengths", value: counts.strengths, icon: "heart", hint: "Things done well" },
  ];
  return (
    <div className="stats">
      {cards.map((c) => (
        <div key={c.key} className={`stat stat-${c.key}`}>
          <div className="stat-top">
            <span>{c.label}</span>
            <span className="stat-icon"><Icon name={c.icon} /></span>
          </div>
          <div className="stat-value">{c.value}</div>
          <div className="stat-hint">{c.hint}</div>
        </div>
      ))}
    </div>
  );
}

/* ───────── Analysis status ───────── */

export function AnalysisStatus({ report }: { report: ParsedReport }) {
  const failed = report.checks.filter((c) => c.state === "failed").length;
  const ai: CheckState = report.files === 0 ? "not_run" : failed ? "failed" : "completed";
  const rows: { label: string; state: CheckState; detail: string }[] = [
    { label: "Repository fetched", state: "completed", detail: report.snapshot ? `Snapshot ${report.snapshot}` : "Snapshot loaded" },
    {
      label: "Files processed",
      state: report.files ? "completed" : "not_run",
      detail: report.files ? `${report.files} files · ${report.chunks} chunks` : "No reviewable files",
    },
    {
      label: "AI analysis",
      state: ai,
      detail: ai === "completed" ? "All lenses returned valid output" : ai === "not_run" ? "Nothing to analyze" : `${report.checks.length - failed} of ${report.checks.length} lenses returned valid output`,
    },
    ...report.checks.map((c: Check) => ({
      label: c.label,
      state: c.state,
      detail: c.state === "failed" ? (c.error?.split(":").slice(1).join(":").trim() || "Did not return valid output") : c.state === "not_run" ? "Skipped" : `${report.findings.filter((f) => f.lens === c.lens).length} findings`,
    })),
  ];
  return (
    <div className="panel">
      <div className="panel-head">
        <h3>Analysis status</h3>
        <div className="legend">
          {(["completed", "failed", "not_run"] as CheckState[]).map((s) => (
            <span key={s} className={`legend-item st-${s}`}><span className="st-dot" />{STATE_LABEL[s]}</span>
          ))}
        </div>
      </div>
      <ul className="checks">
        {rows.map((r) => (
          <li key={r.label} className={`check st-${r.state}`}>
            <span className="check-icon"><Icon name={STATE_ICON[r.state]} size={14} /></span>
            <span className="check-label">{r.label}</span>
            <span className="check-detail">{r.detail}</span>
            <span className="check-state">{STATE_LABEL[r.state]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────── Findings ───────── */

export function FindingCard({ finding, defaultOpen }: { finding: Finding; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const loc = lines(finding);
  return (
    <article className={`finding sev-border-${finding.severity} ${open ? "open" : ""}`}>
      <button className="finding-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`sev sev-${finding.severity}`}>{SEV_LABEL[finding.severity]}</span>
        <span className="finding-title"><Inline text={finding.title} /></span>
        <span className="finding-meta">
          <code className="path">{finding.file}{loc && `:${loc}`}</code>
          {finding.lens && finding.lens !== "strengths" && <span className="tag">{LENS_LABEL[finding.lens] ?? finding.lens}</span>}
          {finding.verified && <span className="tag tag-verified"><Icon name="check" size={12} /> Verified</span>}
        </span>
        <Icon name="chevron" className="chev" />
      </button>
      {open && (
        <div className="finding-body">
          <dl className="finding-loc">
            <div><dt>File</dt><dd><code>{finding.file}</code></dd></div>
            <div><dt>Lines</dt><dd>{loc || "Not given"}</dd></div>
            <div><dt>Severity</dt><dd>{SEV_LABEL[finding.severity]}</dd></div>
            {finding.lens !== "strengths" && <div><dt>Verification</dt><dd>{finding.verified ? "Confirmed against full file" : "Not verified"}</dd></div>}
          </dl>
          <h4>{finding.severity === "strength" ? "Why it's good" : "Problem"}</h4>
          <p><Inline text={finding.explanation} /></p>
          {finding.fix && (
            <div className="fix">
              <h4><Icon name="sparkle" size={14} /> Suggested fix</h4>
              <p><Inline text={finding.fix} /></p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function FindingsSection({ findings, checks, limit }: { findings: Finding[]; checks?: Check[]; limit?: number }) {
  const tabs = [{ id: "all", label: "All findings" }, ...LENSES.map((l) => ({ id: l.lens, label: LENS_LABEL[l.lens] }))];
  const [tab, setTab] = useState("all");
  const shown = (tab === "all" ? findings : findings.filter((f) => f.lens === tab)).slice(0, limit);
  const check = checks?.find((c) => c.lens === tab);

  const anyFailed = tab === "all" && checks?.some((c) => c.state === "failed");
  let empty = "No findings in this review.";
  if (anyFailed) empty = "No findings in the checks that completed. Some checks failed, so this is not a clean result.";
  else if (check?.state === "failed") empty = `The ${LENS_LABEL[tab].toLowerCase()} check failed, so there are no results for it. This does not mean the code is clean.`;
  else if (check?.state === "not_run") empty = `The ${LENS_LABEL[tab].toLowerCase()} check did not run.`;
  else if (tab === "strengths") empty = "No strengths were reported.";
  else if (tab !== "all") empty = `No ${LENS_LABEL[tab].toLowerCase()} issues detected in this completed check.`;

  return (
    <div className="findings">
      <div className="tabs" role="tablist" aria-label="Finding categories">
        {tabs.map((t) => {
          const n = t.id === "all" ? findings.length : findings.filter((f) => f.lens === t.id).length;
          const failed = checks?.find((c) => c.lens === t.id)?.state === "failed";
          return (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
              <span className={`tab-count ${failed ? "failed" : ""}`}>{failed ? "!" : n}</span>
            </button>
          );
        })}
      </div>
      {shown.length ? (
        <div className="finding-list">
          {shown.map((f, i) => <FindingCard key={f.id} finding={f} defaultOpen={!limit && i === 0} />)}
        </div>
      ) : (
        <div className={`empty ${check?.state === "failed" || anyFailed ? "warn" : ""}`}>
          <Icon name={check?.state === "failed" || anyFailed ? "alert" : "info"} size={18} />
          <p>{empty}</p>
        </div>
      )}
    </div>
  );
}

/* ───────── About this review ───────── */

const SKIP_LABEL: Record<string, string> = {
  "unsupported file type": "Unsupported file types",
  "file too large": "Large files (over 100 KB)",
  "over file limit": "Over the 150-file limit",
  "over size budget": "Over the 2 MB total budget",
  "binary file": "Binary files",
  "ignored folder": "Ignored folders (vendor, build, …)",
  lockfile: "Lockfiles",
  "possible secret": "Possible secrets (.env, keys)",
};

export function ReviewMetadata({ report }: { report: ParsedReport }) {
  const skippedTotal = report.skipped.reduce((s, x) => s + x.count, 0);
  const failed = report.checks.filter((c) => c.state === "failed");
  return (
    <details className="panel about">
      <summary>
        <h3>About this review</h3>
        <span className="muted about-summary">
          {report.files} reviewed · {skippedTotal} skipped · {failed.length} failed checks
        </span>
        <Icon name="chevron" className="chev" />
      </summary>
      <div className="about-grid">
        <div>
          <h4>Coverage</h4>
          <dl className="kv">
            <div><dt>Files reviewed</dt><dd>{report.files}</dd></div>
            <div><dt>Code chunks indexed</dt><dd>{report.chunks}</dd></div>
            <div><dt>Files skipped</dt><dd>{skippedTotal}</dd></div>
            {report.skipped.map((s) => (
              <div key={s.reason} className="kv-sub"><dt>{SKIP_LABEL[s.reason] ?? s.reason}</dt><dd>{s.count}</dd></div>
            ))}
            <div><dt>Snapshot</dt><dd><code>{report.snapshot || "—"}</code></dd></div>
          </dl>
        </div>
        <div>
          <h4>AI checks that failed</h4>
          {failed.length ? (
            <ul className="plain">{failed.map((c) => <li key={c.lens}><Icon name="x" size={12} /> {c.error}</li>)}</ul>
          ) : (
            <p className="muted">None. Every check returned valid output.</p>
          )}
          <h4>Limitations</h4>
          <ul className="plain">
            <li>Each lens sees up to 10 retrieved code chunks, not the whole repository.</li>
            <li>At most 5 findings are reported per lens.</li>
            <li>Files under <code>tests/</code> and Markdown files are indexed but not reviewed.</li>
            <li>Minor findings and strengths are not re-verified.</li>
          </ul>
        </div>
      </div>
      {report.disclaimer && <p className="disclaimer">{report.disclaimer}</p>}
    </details>
  );
}

/* ───────── In-progress ───────── */

const STAGES = ["Fetching repository", "Indexing code", "Reviewing code", "Writing report"];

export function ReviewProgress({ url, stage, queued }: { url: string; stage?: string; queued: boolean }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const idx = stage ? STAGES.indexOf(stage) : -1;
  const secs = Math.floor((now - start) / 1000);
  const repo = url.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\/$/, "");

  return (
    <div className="panel progress">
      <div className="progress-head">
        <div className="pulse"><Icon name="loader" size={18} className="spin" /></div>
        <div>
          <h3>Reviewing {repo}</h3>
          <p className="muted">
            {queued || idx < 0 ? "Waiting for the server…" : `Step ${idx + 1} of ${STAGES.length}: ${stage}…`} · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} elapsed
          </p>
        </div>
      </div>
      <ol className="stepper">
        {STAGES.map((s, i) => {
          const state = i < idx ? "done" : i === idx ? "active" : "pending";
          return (
            <li key={s} className={`stepper-item ${state}`}>
              <span className="stepper-dot">{state === "done" ? <Icon name="check" size={12} /> : i + 1}</span>
              <span>{s}</span>
            </li>
          );
        })}
      </ol>
      <p className="muted small">
        Small repos take a few minutes, larger ones can take 10+ minutes on the free server. The first request may need up to a
        minute to wake the server. You can keep this tab open.
      </p>
    </div>
  );
}
