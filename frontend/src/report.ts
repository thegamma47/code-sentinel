// Parses the Markdown report built by app/services/report.py into structured data.
// The backend only returns Markdown, so this mirrors that format; if parsing fails
// the UI falls back to rendering the raw Markdown.

export type Severity = "critical" | "warning" | "info" | "strength";
export type CheckState = "completed" | "failed" | "not_run";

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  lens: string; // security | bugs | quality | strengths (whatever the engine wrote)
  file: string;
  startLine: number;
  endLine: number;
  verified: boolean;
  explanation: string;
  fix: string;
}

export interface Check {
  lens: string;
  label: string;
  state: CheckState;
  error?: string;
}

export interface ParsedReport {
  repo: string;
  owner: string;
  name: string;
  files: number;
  chunks: number;
  snapshot: string;
  counts: { critical: number; warning: number; info: number; strengths: number };
  findings: Finding[];
  checks: Check[];
  skipped: { reason: string; count: number }[];
  errors: string[];
  disclaimer: string;
}

// The review lenses in app/services/lens_review.py, in run order.
export const LENSES = [
  { lens: "security", label: "Security checks" },
  { lens: "bugs", label: "Bug detection" },
  { lens: "quality", label: "Quality checks" },
  { lens: "strengths", label: "Strengths scan" },
];

const ICON_SEVERITY: Record<string, Severity> = { "🔴": "critical", "🟡": "warning", "🔵": "info" };

function parseLocation(loc: string) {
  const i = loc.lastIndexOf(":");
  if (i < 0) return { file: loc, startLine: 0, endLine: 0 };
  const [a, b] = loc.slice(i + 1).split("-").map(Number);
  return { file: loc.slice(0, i), startLine: a || 0, endLine: b || a || 0 };
}

function section(md: string, heading: string): string {
  const start = md.indexOf(`## ${heading}`);
  if (start < 0) return "";
  const rest = md.slice(start + heading.length + 3);
  const end = rest.search(/^(## |---$)/m);
  return end < 0 ? rest : rest.slice(0, end);
}

function parseIssues(text: string, prefix: string): Finding[] {
  return text
    .split(/^### /m)
    .slice(1)
    .map((block, i) => {
      const lines = block.split("\n");
      const head = lines[0].trim();
      const icon = [...head][0];
      const title = head.slice(icon.length).trim();
      const meta = (lines[1] ?? "").split(" · ").map((s) => s.trim());
      const body = lines.slice(2).join("\n").trim();
      const fixAt = body.lastIndexOf("**Fix:**");
      return {
        id: `${prefix}-${i}`,
        title,
        severity: ICON_SEVERITY[icon] ?? "info",
        lens: meta[1] ?? "",
        ...parseLocation(meta[0]?.replace(/`/g, "") ?? ""),
        verified: meta.some((m) => m.includes("verified")),
        explanation: (fixAt < 0 ? body : body.slice(0, fixAt)).trim(),
        fix: fixAt < 0 ? "" : body.slice(fixAt + 8).trim(),
      };
    });
}

function parseStrengths(text: string): Finding[] {
  const re = /^- \*\*(.+?)\*\* \(`([^`]+)`\): ([\s\S]*?)(?=\n- \*\*|\s*$)/gm;
  return [...text.matchAll(re)].map((m, i) => ({
    id: `s-${i}`,
    title: m[1],
    severity: "strength" as const,
    lens: "strengths",
    ...parseLocation(m[2]),
    verified: false,
    explanation: m[3].trim(),
    fix: "",
  }));
}

export function parseReport(raw: string): ParsedReport | null {
  const md = raw.replace(/\r\n/g, "\n");
  const header = md.match(/^# CodeSentinel review: (.+)$/m);
  if (!header) return null;
  const repo = header[1].trim();
  const [owner, name] = repo.split("/");

  const summary = md.match(/Reviewed (\d+) files \((\d+) code chunks\), snapshot `([^`]*)`/);
  const row = md.match(/^\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|$/m);

  const findings = [
    ...parseIssues(section(md, "Fix these first"), "f"),
    ...parseIssues(section(md, "Minor suggestions"), "m"),
    ...parseStrengths(section(md, "What is done well")),
  ];

  const about = section(md, "About this review");
  const errLine = about.match(/Some checks could not run: (.+?)\.?$/m);
  const errors = errLine ? errLine[1].split("; ").map((s) => s.trim()).filter(Boolean) : [];
  const skipLine = about.match(/Files not reviewed: (.+?)\.?$/m);
  const skipped = skipLine
    ? [...skipLine[1].matchAll(/(\d+) ([^,]+)/g)].map((m) => ({ reason: m[2].trim(), count: Number(m[1]) }))
    : [];
  const disclaimer = about.match(/^Findings are AI-generated.*$/m)?.[0] ?? "";

  const files = summary ? Number(summary[1]) : 0;
  const checks: Check[] = LENSES.map(({ lens, label }) => {
    const error = errors.find((e) => e.split(":")[0].trim() === lens);
    // With zero files the engine has nothing to send, so a lens "passing" means nothing.
    const state: CheckState = error ? "failed" : files === 0 ? "not_run" : "completed";
    return { lens, label, state, error };
  });

  return {
    repo,
    owner: owner ?? "",
    name: name ?? repo,
    files,
    chunks: summary ? Number(summary[2]) : 0,
    snapshot: summary?.[3] ?? "",
    counts: row
      ? { critical: +row[1], warning: +row[2], info: +row[3], strengths: +row[4] }
      : {
          critical: findings.filter((f) => f.severity === "critical").length,
          warning: findings.filter((f) => f.severity === "warning").length,
          info: findings.filter((f) => f.severity === "info").length,
          strengths: findings.filter((f) => f.severity === "strength").length,
        },
    findings,
    checks,
    skipped,
    errors,
    disclaimer,
  };
}
