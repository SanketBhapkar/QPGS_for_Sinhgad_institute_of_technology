/**
 * QuestionMedia — renders question text with inline LaTeX Math (KaTeX)
 * and an optional Firebase Storage image attached to the question.
 *
 * Usage:
 *   <QuestionMedia text={q.Question} imageUrl={q.imageUrl} />
 *
 * LaTeX inline:  $x^2 + 5x + 6 = 0$
 * LaTeX block:   $$\int_0^\infty e^{-x} dx = 1$$
 */

import { useEffect, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/* ─── tiny helper: split text into runs of LaTeX vs plain text ─────────── */
function parseSegments(text) {
  // Match $$...$$ (block) first, then $...$ (inline)
  const segments = [];
  const re = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let last = 0;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) segments.push({ type: "text", value: text.slice(last, match.index) });
    const raw = match[0];
    if (raw.startsWith("$$")) {
      segments.push({ type: "block", value: raw.slice(2, -2).trim() });
    } else {
      segments.push({ type: "inline", value: raw.slice(1, -1).trim() });
    }
    last = match.index + raw.length;
  }
  if (last < text.length) segments.push({ type: "text", value: text.slice(last) });
  return segments;
}

/* ─── KaTeX span ────────────────────────────────────────────────────────── */
function KatexSpan({ latex, displayMode }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    // Validate LaTeX input length to prevent performance issues
    if (!latex || latex.length > 2000) {
      if (ref.current) ref.current.textContent = latex || '';
      return;
    }
    try {
      katex.render(latex, ref.current, {
        throwOnError: false,
        displayMode,
        trust: false,
      });
    } catch {
      if (ref.current) ref.current.textContent = latex;
    }
  }, [latex, displayMode]);
  return (
    <span
      ref={ref}
      style={{
        display: displayMode ? "block" : "inline",
        margin: displayMode ? "4px 0" : "0",
        textAlign: displayMode ? "center" : "inherit",
      }}
    />
  );
}

/* ─── Main export ───────────────────────────────────────────────────────── */
export default function QuestionMedia({
  text = "",
  imageUrl = "",
  compact = false,   // true → smaller image, no caption label
  style = {},
}) {
  const hasImage = !!imageUrl;
  const hasMath  = /\$/.test(text);
  const segments = hasMath ? parseSegments(text) : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px", ...style }}>
      {/* ── Text / LaTeX ───────────────────────────────────────────────── */}
      <div style={{ lineHeight: 1.6 }}>
        {hasMath ? (
          segments.map((seg, i) => {
            if (seg.type === "text")   return <span key={i}>{seg.value}</span>;
            if (seg.type === "inline") return <KatexSpan key={i} latex={seg.value} displayMode={false} />;
            if (seg.type === "block")  return <KatexSpan key={i} latex={seg.value} displayMode={true}  />;
            return null;
          })
        ) : (
          <span>{text}</span>
        )}
      </div>

      {/* ── Image ──────────────────────────────────────────────────────── */}
      {hasImage && (
        <div style={{ marginTop: "6px" }}>
          {!compact && (
            <div style={{
              fontSize: "10px", fontWeight: "700", color: "#64748b",
              textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "4px",
            }}>
              📷 Figure
            </div>
          )}
          <img
            src={imageUrl}
            alt="Question diagram"
            onError={e => { e.target.style.display = "none"; }}
            style={{
              maxWidth: compact ? "200px" : "100%",
              maxHeight: compact ? "120px" : "320px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.04)",
              objectFit: "contain",
              display: "block",
            }}
          />
        </div>
      )}
    </div>
  );
}
