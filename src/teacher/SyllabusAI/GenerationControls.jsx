import { useState, useEffect } from "react";

const card = {
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
};

const inp = {
  padding: "10px 14px",
  background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "10px",
  color: "#e2e8f0",
  fontSize: "13.5px",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
  fontFamily: "inherit",
};

const DIFFICULTY_PRESETS = [
  { label: "Balanced",   easy: 33, medium: 34, difficult: 33 },
  { label: "Easy-heavy", easy: 50, medium: 30, difficult: 20 },
  { label: "Hard-heavy", easy: 20, medium: 30, difficult: 50 },
  { label: "Custom",     easy: null, medium: null, difficult: null },
];

const MARKS_OPTIONS = [2, 5, 10];

/**
 * Step 2: Generation Controls
 * Teacher fills in metadata + sets AI parameters.
 * Calls onGenerate(params) when ready.
 */
export default function GenerationControls({ me, onGenerate, generating }) {
  // Teacher details
  const [subject,     setSubject]     = useState("");
  const [semester,    setSemester]    = useState("");
  const [unit,        setUnit]        = useState("");
  const [teacherName, setTeacherName] = useState(me?.name || "");

  // AI params
  const [totalQ,      setTotalQ]      = useState(20);
  const [defaultMarks, setDefaultMarks] = useState(5);
  const [preset,      setPreset]      = useState(0);   // index into DIFFICULTY_PRESETS
  const [easy,        setEasy]        = useState(33);
  const [medium,      setMedium]      = useState(34);
  const [difficult,   setDifficult]   = useState(33);

  // Sync sliders when preset changes
  useEffect(() => {
    const p = DIFFICULTY_PRESETS[preset];
    if (p.easy !== null) {
      setEasy(p.easy);
      setMedium(p.medium);
      setDifficult(p.difficult);
    }
  }, [preset]);

  // Recalculate difficult when easy/medium sliders move (keeps sum = 100)
  const handleEasyChange = (v) => {
    const e = Number(v);
    const m = Math.min(medium, 100 - e);
    setEasy(e);
    setMedium(m);
    setDifficult(100 - e - m);
    setPreset(3); // custom
  };

  const handleMediumChange = (v) => {
    const m = Number(v);
    const e = Math.min(easy, 100 - m);
    setMedium(m);
    setEasy(e);
    setDifficult(100 - e - m);
    setPreset(3); // custom
  };

  // Counts
  const easyCount      = Math.round((easy / 100)      * totalQ);
  const mediumCount    = Math.round((medium / 100)     * totalQ);
  const difficultCount = totalQ - easyCount - mediumCount;

  const canGenerate = subject.trim() && semester.trim() && unit.trim() && teacherName.trim();

  const handleSubmit = () => {
    if (!canGenerate) return;
    onGenerate({
      subject: subject.trim(),
      semester: semester.trim(),
      unit: unit.trim(),
      teacherName: teacherName.trim(),
      department: me?.department || "",
      totalQuestions: totalQ,
      easyPct: easy,
      mediumPct: medium,
      difficultPct: difficult,
      defaultMarks,
    });
  };

  const Label = ({ children }) => (
    <p style={{ margin: "0 0 5px", fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em" }}>
      {children}
    </p>
  );

  return (
    <div style={{ ...card, padding: "28px" }}>

      <p style={{ margin: "0 0 22px", fontSize: "13px", color: "#94a3b8", lineHeight: 1.6 }}>
        Fill in the subject details and configure how many questions the AI should generate.
      </p>

      {/* ── Teacher Details ── */}
      <div style={{ padding: "18px 20px", background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.18)", borderRadius: "12px", marginBottom: "22px" }}>
        <p style={{ margin: "0 0 14px", fontSize: "11px", fontWeight: "700", color: "#818cf8", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          📋 Subject Details
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "14px" }}>
          <div>
            <Label>Subject Name *</Label>
            <input
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="e.g., Social Computing"
              style={inp}
            />
          </div>
          <div>
            <Label>Semester *</Label>
            <select value={semester} onChange={e => setSemester(e.target.value)} style={inp}>
              <option value="">Select semester</option>
              {["1","2","3","4","5","6","7","8"].map(s => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Unit / Topic *</Label>
            <input
              value={unit}
              onChange={e => setUnit(e.target.value)}
              placeholder="e.g., Unit 1 - Graph Theory"
              style={inp}
            />
          </div>
          <div>
            <Label>Teacher Name *</Label>
            <input
              value={teacherName}
              onChange={e => setTeacherName(e.target.value)}
              placeholder="e.g., Mrs. S.S. Kadam"
              style={inp}
            />
          </div>
        </div>
      </div>

      {/* ── AI Parameters ── */}
      <div style={{ padding: "18px 20px", background: "rgba(139,92,246,0.05)", border: "1px solid rgba(139,92,246,0.15)", borderRadius: "12px", marginBottom: "22px" }}>
        <p style={{ margin: "0 0 16px", fontSize: "11px", fontWeight: "700", color: "#a78bfa", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          🤖 AI Parameters
        </p>

        {/* Total questions */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <Label>Total Questions</Label>
            <span style={{ fontSize: "16px", fontWeight: "800", color: "#c4b5fd" }}>{totalQ}</span>
          </div>
          <input
            type="range" min={5} max={50} step={1}
            value={totalQ}
            onChange={e => setTotalQ(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#7c3aed", cursor: "pointer" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
            <span style={{ fontSize: "11px", color: "#475569" }}>5</span>
            <span style={{ fontSize: "11px", color: "#475569" }}>50</span>
          </div>
        </div>

        {/* Marks */}
        <div style={{ marginBottom: "18px" }}>
          <Label>Marks per Question (default)</Label>
          <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
            {MARKS_OPTIONS.map(m => (
              <button
                key={m}
                onClick={() => setDefaultMarks(m)}
                style={{ flex: 1, padding: "8px", borderRadius: "8px", border: `1px solid ${defaultMarks === m ? "rgba(124,58,237,0.6)" : "rgba(255,255,255,0.12)"}`, background: defaultMarks === m ? "rgba(124,58,237,0.25)" : "rgba(255,255,255,0.03)", color: defaultMarks === m ? "#c4b5fd" : "#64748b", fontWeight: "700", fontSize: "14px", cursor: "pointer", transition: "all 0.15s" }}
              >
                {m} marks
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty */}
        <div>
          <Label>Difficulty Distribution</Label>

          {/* Preset chips */}
          <div style={{ display: "flex", gap: "6px", marginTop: "6px", marginBottom: "14px", flexWrap: "wrap" }}>
            {DIFFICULTY_PRESETS.map((p, i) => (
              <button
                key={p.label}
                onClick={() => setPreset(i)}
                style={{ padding: "5px 14px", borderRadius: "20px", border: `1px solid ${preset === i ? "rgba(99,102,241,0.6)" : "rgba(255,255,255,0.1)"}`, background: preset === i ? "rgba(99,102,241,0.2)" : "transparent", color: preset === i ? "#a5b4fc" : "#64748b", fontSize: "12px", fontWeight: "600", cursor: "pointer", transition: "all 0.15s" }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Sliders */}
          {[
            { label: "Easy",      value: easy,      color: "#4ade80", onChange: handleEasyChange },
            { label: "Medium",    value: medium,    color: "#fbbf24", onChange: handleMediumChange },
            { label: "Difficult", value: difficult, color: "#f87171", onChange: null },
          ].map(({ label, value, color, onChange }) => (
            <div key={label} style={{ marginBottom: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                <span style={{ fontSize: "12px", fontWeight: "600", color }}>{label}</span>
                <span style={{ fontSize: "12px", fontWeight: "700", color }}>
                  {value}% <span style={{ color: "#475569", fontWeight: "400" }}>({label === "Easy" ? easyCount : label === "Medium" ? mediumCount : difficultCount} Q)</span>
                </span>
              </div>
              <input
                type="range" min={0} max={100} step={1}
                value={value}
                disabled={!onChange}
                onChange={onChange ? e => onChange(e.target.value) : undefined}
                style={{ width: "100%", accentColor: color, cursor: onChange ? "pointer" : "not-allowed", opacity: onChange ? 1 : 0.5 }}
              />
            </div>
          ))}

          <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#475569" }}>
            Difficult % is auto-calculated to keep total = 100%.
          </p>
        </div>
      </div>

      {/* Question breakdown preview */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "22px" }}>
        {[
          { label: "Easy",      count: easyCount,      color: "#4ade80", bg: "rgba(74,222,128,0.08)", border: "rgba(74,222,128,0.25)" },
          { label: "Medium",    count: mediumCount,    color: "#fbbf24", bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.25)" },
          { label: "Difficult", count: difficultCount, color: "#f87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)" },
        ].map(({ label, count, color, bg, border }) => (
          <div key={label} style={{ flex: 1, padding: "14px", background: bg, border: `1px solid ${border}`, borderRadius: "10px", textAlign: "center" }}>
            <div style={{ fontSize: "26px", fontWeight: "800", color, lineHeight: 1 }}>{count}</div>
            <div style={{ fontSize: "11px", color, fontWeight: "600", marginTop: "4px" }}>{label}</div>
          </div>
        ))}
      </div>

      {!canGenerate && (
        <div style={{ padding: "10px 14px", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: "9px", fontSize: "13px", color: "#fde68a", marginBottom: "14px" }}>
          ⚠ Please fill in Subject, Semester, Unit, and Teacher Name before generating.
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={!canGenerate || generating}
        style={{
          width: "100%", padding: "14px", borderRadius: "12px", border: "none",
          background: (!canGenerate || generating) ? "rgba(99,102,241,0.3)" : "linear-gradient(135deg,#4f46e5,#7c3aed)",
          color: "#fff", fontSize: "15px", fontWeight: "700",
          cursor: (!canGenerate || generating) ? "not-allowed" : "pointer",
          boxShadow: (!canGenerate || generating) ? "none" : "0 4px 20px rgba(99,102,241,0.45)",
          display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
          transition: "all 0.2s",
        }}
      >
        {generating ? (
          <>
            <span style={{ display: "inline-block", width: "16px", height: "16px", border: "2px solid rgba(255,255,255,0.3)", borderTop: "2px solid #fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
            Generating with Kimi AI…
          </>
        ) : (
          `🤖 Generate ${totalQ} Questions`
        )}
      </button>

      <style>{`@keyframes spin{to{transform:rotate(360deg)}} select option{background:#0d1b4b;color:#e2e8f0}`}</style>
    </div>
  );
}
