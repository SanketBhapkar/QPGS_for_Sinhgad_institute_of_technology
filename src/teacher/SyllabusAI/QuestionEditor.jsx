import { useState } from "react";

const LEVEL_STYLE = {
  Easy:      { bg: "rgba(74,222,128,0.12)",  color: "#4ade80",  border: "rgba(74,222,128,0.3)"  },
  Medium:    { bg: "rgba(251,191,36,0.12)",  color: "#fbbf24",  border: "rgba(251,191,36,0.3)"  },
  Difficult: { bg: "rgba(248,113,113,0.12)", color: "#f87171",  border: "rgba(248,113,113,0.3)" },
};

const LEVELS   = ["Easy", "Medium", "Difficult"];
const MARKS_OPT = [1, 2, 3, 5, 7, 10];

/**
 * Step 3: Question Editor
 * Inline editable table — teacher can edit Question text, Level, Marks.
 * Supports row selection (individual + select all) for submit.
 * Emits: onDownload, onSubmitSelected(selectedIds)
 */
export default function QuestionEditor({ questions, setQuestions, onDownload, onSubmitSelected, submitting }) {
  const [selected, setSelected] = useState(new Set());

  const togSel = (id) => setSelected(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const allSelected = selected.size === questions.length && questions.length > 0;
  const toggleAll  = () => setSelected(allSelected ? new Set() : new Set(questions.map(q => q._id)));

  const updateQ = (id, field, value) => {
    setQuestions(prev => prev.map(q => q._id === id ? { ...q, [field]: value } : q));
  };

  const deleteQ = (id) => {
    setQuestions(prev => prev.filter(q => q._id !== id));
    setSelected(prev => { const n = new Set(prev); n.delete(id); return n; });
  };

  const addRow = () => {
    const newQ = {
      _id: `q_new_${Date.now()}`,
      Department: questions[0]?.Department || "",
      Semester:   questions[0]?.Semester   || "",
      Subject:    questions[0]?.Subject    || "",
      Unit:       questions[0]?.Unit       || "",
      Question:   "",
      "Level of que": "Medium",
      Marks:      5,
      "Teacher Name": questions[0]?.["Teacher Name"] || "",
    };
    setQuestions(prev => [...prev, newQ]);
  };

  const counts = {
    easy:      questions.filter(q => q["Level of que"] === "Easy").length,
    medium:    questions.filter(q => q["Level of que"] === "Medium").length,
    difficult: questions.filter(q => q["Level of que"] === "Difficult").length,
  };

  const selectedList = questions.filter(q => selected.has(q._id));

  return (
    <div>

      {/* Summary bar */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          {[
            { label: "Easy",      count: counts.easy,      color: "#4ade80" },
            { label: "Medium",    count: counts.medium,    color: "#fbbf24" },
            { label: "Difficult", count: counts.difficult, color: "#f87171" },
          ].map(({ label, count, color }) => (
            <span key={label} style={{ padding: "4px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: "700", background: `${color}15`, color, border: `1px solid ${color}35` }}>
              {count} {label}
            </span>
          ))}
        </div>
        <span style={{ fontSize: "13px", color: "#64748b", marginLeft: "auto" }}>
          {questions.length} total · {selected.size} selected
        </span>
      </div>

      {/* Table */}
      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: "14px", overflow: "hidden", marginBottom: "16px" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "rgba(99,102,241,0.15)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                <th style={{ padding: "11px 12px", width: "36px" }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    style={{ width: "15px", height: "15px", cursor: "pointer", accentColor: "#6366f1" }}
                  />
                </th>
                <th style={th}>#</th>
                <th style={{ ...th, minWidth: "380px", textAlign: "left" }}>Question</th>
                <th style={th}>Unit</th>
                <th style={th}>Level</th>
                <th style={th}>Marks</th>
                <th style={th}>Del</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q, idx) => {
                const ls  = LEVEL_STYLE[q["Level of que"]] || LEVEL_STYLE.Medium;
                const sel = selected.has(q._id);
                return (
                  <tr
                    key={q._id}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: sel ? "rgba(99,102,241,0.08)" : idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)", transition: "background 0.12s" }}
                  >
                    <td style={{ padding: "9px 12px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={sel}
                        onChange={() => togSel(q._id)}
                        style={{ width: "15px", height: "15px", cursor: "pointer", accentColor: "#6366f1" }}
                      />
                    </td>
                    <td style={{ padding: "9px 12px", color: "#475569", fontSize: "11px", textAlign: "center", whiteSpace: "nowrap" }}>{idx + 1}</td>

                    {/* Question text (editable) */}
                    <td style={{ padding: "6px 8px" }}>
                      <textarea
                        value={q.Question}
                        onChange={e => updateQ(q._id, "Question", e.target.value)}
                        rows={2}
                        style={{ width: "100%", padding: "7px 10px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "7px", color: "#e2e8f0", fontSize: "12.5px", outline: "none", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit", lineHeight: 1.55 }}
                      />
                    </td>

                    {/* Unit (editable) */}
                    <td style={{ padding: "6px 8px", minWidth: "120px" }}>
                      <input
                        value={q.Unit}
                        onChange={e => updateQ(q._id, "Unit", e.target.value)}
                        style={{ width: "100%", padding: "6px 8px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "7px", color: "#a5b4fc", fontSize: "12px", outline: "none", boxSizing: "border-box" }}
                      />
                    </td>

                    {/* Level dropdown */}
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      <select
                        value={q["Level of que"]}
                        onChange={e => updateQ(q._id, "Level of que", e.target.value)}
                        style={{ padding: "5px 8px", background: ls.bg, border: `1px solid ${ls.border}`, borderRadius: "7px", color: ls.color, fontSize: "12px", fontWeight: "700", outline: "none", cursor: "pointer" }}
                      >
                        {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </td>

                    {/* Marks dropdown */}
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      <select
                        value={q.Marks}
                        onChange={e => updateQ(q._id, "Marks", Number(e.target.value))}
                        style={{ padding: "5px 8px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "7px", color: "#e2e8f0", fontSize: "13px", fontWeight: "700", outline: "none", cursor: "pointer", textAlign: "center" }}
                      >
                        {MARKS_OPT.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </td>

                    {/* Delete */}
                    <td style={{ padding: "6px 8px", textAlign: "center" }}>
                      <button
                        onClick={() => deleteQ(q._id)}
                        style={{ width: "28px", height: "28px", borderRadius: "7px", border: "1px solid rgba(239,68,68,0.25)", background: "rgba(239,68,68,0.08)", color: "#f87171", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add row + actions */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>

        <button
          onClick={addRow}
          style={{ padding: "10px 18px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#94a3b8", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
        >
          + Add Row
        </button>

        <div style={{ marginLeft: "auto", display: "flex", gap: "10px", flexWrap: "wrap" }}>

          {/* Download Excel */}
          <button
            onClick={onDownload}
            style={{ padding: "11px 24px", background: "rgba(52,211,153,0.15)", border: "1px solid rgba(52,211,153,0.35)", borderRadius: "10px", color: "#34d399", fontSize: "13px", fontWeight: "700", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px" }}
          >
            ⬇ Download Excel
          </button>

          {/* Submit selected */}
          <button
            onClick={() => onSubmitSelected(selectedList)}
            disabled={selected.size === 0 || submitting}
            style={{
              padding: "11px 24px",
              background: selected.size === 0 || submitting ? "rgba(99,102,241,0.25)" : "linear-gradient(135deg,#4f46e5,#7c3aed)",
              border: "none", borderRadius: "10px",
              color: selected.size === 0 ? "#475569" : "#fff",
              fontSize: "13px", fontWeight: "700",
              cursor: selected.size === 0 || submitting ? "not-allowed" : "pointer",
              boxShadow: selected.size > 0 && !submitting ? "0 4px 18px rgba(99,102,241,0.4)" : "none",
              display: "flex", alignItems: "center", gap: "7px", transition: "all 0.15s",
            }}
          >
            {submitting ? (
              <>
                <span style={{ display: "inline-block", width: "14px", height: "14px", border: "2px solid rgba(255,255,255,0.3)", borderTop: "2px solid #fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                Submitting…
              </>
            ) : (
              `📤 Submit${selected.size > 0 ? ` (${selected.size})` : ""} for Review`
            )}
          </button>

        </div>
      </div>

      <p style={{ margin: "10px 0 0", fontSize: "12px", color: "#475569" }}>
        💡 Tick checkboxes to select which questions to submit. Download Excel exports all questions regardless of selection.
      </p>

      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        select option{background:#0d1b4b;color:#e2e8f0}
        textarea{transition:border-color 0.15s}
        textarea:focus{border-color:rgba(99,102,241,0.5) !important}
      `}</style>
    </div>
  );
}

const th = {
  padding: "11px 12px",
  textAlign: "center",
  color: "#94a3b8",
  fontSize: "10px",
  fontWeight: "700",
  textTransform: "uppercase",
  letterSpacing: "0.07em",
  whiteSpace: "nowrap",
};
