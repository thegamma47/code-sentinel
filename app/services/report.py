ICONS = {"critical": "🔴", "warning": "🟡", "info": "🔵"}


def _issue_block(f) -> str:
    badge = " · ✓ verified" if f.verified else ""
    parts = [
        f"### {ICONS[f.severity]} {f.title}",
        f"`{f.file}:{f.start_line}-{f.end_line}` · {f.lens}{badge}",
        "",
        f.explanation,
    ]
    if f.fix:
        parts += ["", f"**Fix:** {f.fix}"]
    return "\n".join(parts)


def build_markdown(stats: dict, review: dict) -> str:
    findings = review["findings"]
    strengths = [f for f in findings if f.lens == "strengths"]
    issues = [f for f in findings if f.lens != "strengths"]
    fix_first = [f for f in issues if f.severity in ("critical", "warning")]
    minor = [f for f in issues if f.severity == "info"]
    count = lambda sev: sum(1 for f in issues if f.severity == sev)

    out = [
        f"# CodeSentinel review: {stats['repo']}",
        "",
        f"Reviewed {stats['files']} files ({stats['chunks']} code chunks), "
        f"snapshot `{stats['tree_sha']}`.",
        "",
        "| 🔴 Critical | 🟡 Warning | 🔵 Minor | 💚 Strengths |",
        "|---|---|---|---|",
        f"| {count('critical')} | {count('warning')} | {count('info')} | {len(strengths)} |",
        "",
    ]

    if strengths:
        out += ["## What is done well", ""]
        for f in strengths:
            out.append(f"- **{f.title}** (`{f.file}:{f.start_line}-{f.end_line}`): {f.explanation}")
        out.append("")

    if fix_first:
        out += ["## Fix these first", ""]
        for f in fix_first:
            out += [_issue_block(f), ""]

    if minor:
        out += ["## Minor suggestions", ""]
        for f in minor:
            out += [_issue_block(f), ""]

    if not issues and review["errors"]:
        out += ["No issues were found in the checks that completed, but some checks failed (see below).", ""]
    elif not issues:
        out += ["No issues were found in the reviewed code.", ""]

    out += ["---", "## About this review", ""]
    if review["errors"]:
        out.append("Some checks could not run: " + "; ".join(review["errors"]) + ".")
    if stats.get("skipped"):
        skipped = ", ".join(f"{n} {reason}" for reason, n in stats["skipped"].items())
        out.append(f"Files not reviewed: {skipped}.")
    out.append(
        "Findings are AI-generated from code excerpts. 'Verified' means a second "
        "pass checked the claim against the full file; it is not a guarantee. "
        "Treat this as a starting point for human review."
    )
    return "\n".join(out)