import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext"; // ✅ Fix 1 — import added

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};

const LEVEL_STYLE = {
  Easy:      { bg: "rgba(16,185,129,0.15)",  color: "#6ee7b7" },
  Medium:    { bg: "rgba(245,158,11,0.15)",  color: "#fde68a" },
  Difficult: { bg: "rgba(239,68,68,0.15)",   color: "#fca5a5" },
};

const inp = {
  padding: "9px 14px", background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px",
  color: "#e2e8f0", fontSize: "13px", outline: "none",
};

export default function ManageQuestions() {
  const me = useAuth(); // ✅ Fix 1 — hook added

  const [questions,   setQuestions]   = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [deptFilter,  setDeptFilter]  = useState("");
  const [semFilter,   setSemFilter]   = useState("");
  const [subFilter,   setSubFilter]   = useState("");
  const [search,      setSearch]      = useState("");

  // edit modal
  const [editing,     setEditing]     = useState(null);
  const [editData,    setEditData]    = useState({});
  const [saving,      setSaving]      = useState(false);

  // 🔒 SECURITY: Input validation for edit forms
  const [editErrors,  setEditErrors]  = useState({});

  // delete confirm — "filtered", "all", or a doc id string
  const [delTarget,   setDelTarget]   = useState(null);
  const [deleting,    setDeleting]    = useState(false);

  // 🔒 SECURITY: Mass deletion protection
  const [confirmText, setConfirmText] = useState("");
  const [timeRemaining, setTimeRemaining] = useState(10);
  const [timerActive, setTimerActive] = useState(false);

  // ✅ Fix 1 — me.loading guard: don't fetch until auth is ready
  useEffect(() => {
    if (!me.loading) fetchQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading]);

  // 🔒 SECURITY: Confirmation timer for mass deletion
  useEffect(() => {
    let interval = null;
    if (timerActive && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(time => time - 1);
      }, 1000);
    } else if (timeRemaining === 0) {
      setTimerActive(false);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerActive, timeRemaining]);

  // 🔒 SECURITY: Reset confirmation when dialog opens for mass deletion
  useEffect(() => {
    if (delTarget === "all" || delTarget === "filtered") {
      setConfirmText("");
      setTimeRemaining(10);
      setTimerActive(true);
    } else {
      setTimerActive(false);
    }
  }, [delTarget]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "questions"));
      setQuestions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  };

  // ── Edit ──────────────────────────────────────────────────────────────
  const openEdit = (q) => {
    setEditing(q);
    setEditData({
      Question:       q.Question       || "",
      Subject:        q.Subject        || "",
      Department:     q.Department     || "",
      Semester:       String(q.Semester || ""),
      Marks:          q.Marks          ?? "",
      "Level of que": q["Level of que"]|| "",
      CO:             q.CO             || "",
    });
    setEditErrors({}); // Clear any previous validation errors
  };

  // 🔒 SECURITY: Comprehensive input validation for edit forms
  const validateEditData = (data) => {
    const errors = {};

    // Question text validation
    if (!data.Question?.trim()) {
      errors.Question = "Question text is required";
    } else if (data.Question.trim().length < 10) {
      errors.Question = "Question must be at least 10 characters long";
    } else if (data.Question.trim().length > 2000) {
      errors.Question = "Question must be less than 2000 characters";
    }

    // Subject validation
    if (!data.Subject?.trim()) {
      errors.Subject = "Subject is required";
    } else if (data.Subject.trim().length < 2) {
      errors.Subject = "Subject must be at least 2 characters long";
    } else if (data.Subject.trim().length > 100) {
      errors.Subject = "Subject must be less than 100 characters";
    }

    // Department validation
    if (!data.Department?.trim()) {
      errors.Department = "Department is required";
    } else if (data.Department.trim().length < 2) {
      errors.Department = "Department must be at least 2 characters long";
    } else if (data.Department.trim().length > 100) {
      errors.Department = "Department must be less than 100 characters";
    }

    // Semester validation
    const semester = String(data.Semester || "").trim();
    if (!semester) {
      errors.Semester = "Semester is required";
    } else if (!/^[1-8]$/.test(semester)) {
      errors.Semester = "Semester must be a number from 1 to 8";
    }

    // Marks validation
    const marks = Number(data.Marks);
    if (data.Marks === undefined || data.Marks === "" || data.Marks === null) {
      errors.Marks = "Marks is required";
    } else if (isNaN(marks)) {
      errors.Marks = "Marks must be a valid number";
    } else if (marks <= 0) {
      errors.Marks = "Marks must be greater than 0";
    } else if (marks > 100) {
      errors.Marks = "Marks cannot exceed 100";
    } else if (!Number.isInteger(marks)) {
      errors.Marks = "Marks must be a whole number";
    }

    // Level validation
    const validLevels = ["Easy", "Medium", "Difficult"];
    if (!data["Level of que"]) {
      errors["Level of que"] = "Difficulty level is required";
    } else if (!validLevels.includes(data["Level of que"])) {
      errors["Level of que"] = "Level must be Easy, Medium, or Difficult";
    }

    // CO validation (optional but if provided, validate)
    if (data.CO && data.CO.trim()) {
      if (data.CO.trim().length > 50) {
        errors.CO = "CO must be less than 50 characters";
      }
    }

    return errors;
  };

  const saveEdit = async () => {
    if (!editing) return;

    // 🔒 SECURITY: Validate all input before saving
    const validationErrors = validateEditData(editData);
    setEditErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      // Errors are already shown inline with red borders and messages
      // No need for blocking alert
      return;
    }

    setSaving(true);
    try {
      // Additional runtime checks before saving
      const processedData = {
        Question:       editData.Question.trim(),
        Subject:        editData.Subject.trim(),
        Department:     editData.Department.trim(),
        Semester:       editData.Semester.trim(),
        Marks:          Number(editData.Marks),
        "Level of que": editData["Level of que"],
        CO:             editData.CO?.trim() || "",
      };

      await updateDoc(doc(db, "questions", editing.id), processedData);
      setQuestions(prev => prev.map(q => q.id === editing.id ? { ...q, ...processedData } : q));
      setEditing(null);
      setEditErrors({});
    } catch(error) {
      console.error('Edit save error:', error);
      // TODO: Send to error tracking service (Sentry, etc.)
      // if (window.Sentry) {
      //   Sentry.captureException(error, { tags: { component: 'ManageQuestions', action: 'saveEdit' } });
      // }
      alert("❌ Save failed. Please try again.");
    }
    finally { setSaving(false); }
  };

  // ── Delete single ─────────────────────────────────────────────────────
  const deleteSingle = async () => {
    if (!delTarget || delTarget === "all" || delTarget === "filtered") return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "questions", delTarget));
      setQuestions(prev => prev.filter(q => q.id !== delTarget));
      setDelTarget(null);
    } catch { alert("Delete failed. Try again."); }
    finally { setDeleting(false); }
  };

  // ✅ Fix 2 — deleteMany operates on whatever list is passed in (filtered OR all)
  const deleteMany = async (toDelete) => {
    setDeleting(true);
    try {
      const ids = toDelete.map(q => q.id);
      for (let i = 0; i < ids.length; i += 490) {
        const batch = writeBatch(db);
        ids.slice(i, i + 490).forEach(id => batch.delete(doc(db, "questions", id)));
        await batch.commit();
      }
      setQuestions(prev => prev.filter(q => !ids.includes(q.id)));
      setDelTarget(null);
    } catch { alert("Delete failed. Try again."); }
    finally { setDeleting(false); }
  };

  // ── Derived ───────────────────────────────────────────────────────────
  const uniqueDepts = [...new Set(questions.map(q => q.Department).filter(Boolean))].sort();
  const uniqueSems  = [...new Set(questions.map(q => String(q.Semester)).filter(Boolean))].sort((a,b)=>Number(a)-Number(b));
  const uniqueSubs  = [...new Set(
    questions
      .filter(q => !deptFilter || q.Department === deptFilter)
      .filter(q => !semFilter  || String(q.Semester) === semFilter)
      .map(q => q.Subject).filter(Boolean)
  )].sort();

  const filtered = questions.filter(q => {
    // 🔒 SECURITY FIX: Sanitize search input to prevent ReDoS attacks
    let sanitizedSearch = "";
    if (search) {
      sanitizedSearch = search
        .toLowerCase()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape regex special characters
        .slice(0, 100) // Limit search length to prevent excessive processing
        .trim();
    }

    return (
      (!deptFilter || q.Department        === deptFilter) &&
      (!semFilter  || String(q.Semester)  === semFilter)  &&
      (!subFilter  || q.Subject           === subFilter)  &&
      (!sanitizedSearch ||
       q.Question?.toLowerCase().includes(sanitizedSearch) ||
       q.Subject?.toLowerCase().includes(sanitizedSearch))
    );
  });

  // ✅ Fix 2 — scope of "Remove" button respects active filters
  const filtersActive    = !!(deptFilter || semFilter || subFilter || search);
  const deleteScope      = filtersActive ? filtered : questions;

  // ✅ Fix 1 — me.loading guard per handoff doc rule
  if (me.loading) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b", fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
      ⏳ Loading…
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px",
        background: "radial-gradient(circle,rgba(239,68,68,0.1) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1300px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: 0 }}>📚 Manage Questions</h1>
            <p style={{ color: "#64748b", fontSize: "14px", marginTop: "6px" }}>
              View, edit or delete questions from the question bank.
              {!loading && <span style={{ color: "#a5b4fc", fontWeight: "600" }}> ({questions.length} total)</span>}
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={fetchQuestions} style={{ ...inp, cursor: "pointer" }}>🔄 Refresh</button>
            {/* ✅ Fix 2 — label updates to reflect scope */}
            <button
              onClick={() => setDelTarget(filtersActive ? "filtered" : "all")}
              disabled={deleteScope.length === 0}
              style={{ padding: "9px 18px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "10px", color: "#fca5a5", fontSize: "13px", fontWeight: "700", cursor: deleteScope.length === 0 ? "not-allowed" : "pointer", opacity: deleteScope.length === 0 ? 0.5 : 1 }}>
              🗑 {filtersActive ? `Remove Filtered (${filtered.length})` : "Remove All"}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap: "12px", marginBottom: "22px" }}>
          {[
            { label: "Total Questions", value: questions.length,                                              color: "#a5b4fc", icon: "📚" },
            { label: "Easy",            value: questions.filter(q=>q["Level of que"]==="Easy").length,       color: "#6ee7b7", icon: "🟢" },
            { label: "Medium",          value: questions.filter(q=>q["Level of que"]==="Medium").length,     color: "#fde68a", icon: "🟡" },
            { label: "Difficult",       value: questions.filter(q=>q["Level of que"]==="Difficult").length,  color: "#fca5a5", icon: "🔴" },
          ].map(({ label, value, color, icon }) => (
            <div key={label} style={{ ...card, padding: "16px 20px", display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ fontSize: "22px" }}>{icon}</span>
              <div>
                <p style={{ margin: 0, fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</p>
                <p style={{ margin: "3px 0 0", fontSize: "24px", fontWeight: "800", color, lineHeight: 1 }}>{loading ? "…" : value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap", alignItems: "center" }}>
          <select style={inp} value={deptFilter} onChange={e => { setDeptFilter(e.target.value); setSubFilter(""); }}>
            <option value="">All Departments</option>
            {uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select style={inp} value={semFilter} onChange={e => { setSemFilter(e.target.value); setSubFilter(""); }}>
            <option value="">All Semesters</option>
            {uniqueSems.map(s => <option key={s} value={s}>Semester {s}</option>)}
          </select>
          <select style={inp} value={subFilter} onChange={e => setSubFilter(e.target.value)}>
            <option value="">All Subjects</option>
            {uniqueSubs.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <div style={{ position: "relative", flexGrow: 1, minWidth: "200px" }}>
            <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#64748b" }}>🔍</span>
            <input type="text" placeholder="Search questions…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inp, paddingLeft: "34px", width: "100%", boxSizing: "border-box" }} />
          </div>
          <span style={{ fontSize: "13px", color: "#64748b", whiteSpace: "nowrap" }}>
            {filtered.length} of {questions.length}
          </span>
          {filtersActive && (
            <button onClick={() => { setDeptFilter(""); setSemFilter(""); setSubFilter(""); setSearch(""); }}
              style={{ padding: "9px 14px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>
              ✕ Clear Filters
            </button>
          )}
        </div>

        {/* Table */}
        <div style={{ ...card, overflow: "hidden" }}>
          {loading ? (
            <div style={{ padding: "60px", textAlign: "center", color: "#64748b" }}>⏳ Loading question bank…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px", textAlign: "center" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>📭</div>
              <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
                {questions.length === 0 ? "Question bank is empty." : "No questions match your filters."}
              </p>
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "rgba(99,102,241,0.15)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  {["#", "Question", "Subject", "Dept", "Sem", "Marks", "Level", "CO", "Actions"].map(h => (
                    <th key={h} style={{ padding: "11px 14px", textAlign: "left", color: "#94a3b8", fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((q, idx) => {
                  const ls = LEVEL_STYLE[q["Level of que"]] || {};
                  return (
                    <tr key={q.id}
                      style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)", transition: "background 0.15s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(99,102,241,0.07)"}
                      onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)"}
                    >
                      <td style={{ padding: "11px 14px", color: "#475569", fontSize: "11px" }}>{idx + 1}</td>
                      <td style={{ padding: "11px 14px", maxWidth: "300px" }}>
                        <div style={{ color: "#e2e8f0", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {q.Question}
                        </div>
                      </td>
                      <td style={{ padding: "11px 14px", color: "#a5b4fc", fontWeight: "600", whiteSpace: "nowrap" }}>{q.Subject || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", fontSize: "12px" }}>{q.Department || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", textAlign: "center" }}>{q.Semester || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#e2e8f0", fontWeight: "700", textAlign: "center" }}>{q.Marks ?? "—"}</td>
                      <td style={{ padding: "11px 14px" }}>
                        {q["Level of que"] ? (
                          <span style={{ padding: "3px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: "600", background: ls.bg, color: ls.color }}>
                            {q["Level of que"]}
                          </span>
                        ) : "—"}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", textAlign: "center" }}>{q.CO || "—"}</td>
                      <td style={{ padding: "11px 14px" }}>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button onClick={() => openEdit(q)}
                            style={{ padding: "5px 12px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "7px", color: "#a5b4fc", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                            ✏ Edit
                          </button>
                          <button onClick={() => setDelTarget(q.id)}
                            style={{ padding: "5px 12px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "7px", color: "#fca5a5", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                            🗑
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Edit Modal ── */}
      {editing && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => setEditing(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "20px", width: "100%", maxWidth: "600px", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>

            <div style={{ padding: "20px 24px", borderBottom: "1px solid rgba(255,255,255,0.1)", position: "sticky", top: 0, background: "#0d1b4b", zIndex: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#f1f5f9" }}>✏ Edit Question</h2>
              <button onClick={() => setEditing(null)} style={{ padding: "6px 12px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: "#94a3b8", cursor: "pointer" }}>✕</button>
            </div>

            <div style={{ padding: "22px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>

              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>
                  Question {editErrors.Question && <span style={{ color: "#fca5a5", fontSize: "10px", fontWeight: "500", textTransform: "none" }}>• {editErrors.Question}</span>}
                </label>
                <textarea
                  value={editData.Question}
                  onChange={e => {
                    const value = e.target.value;
                    setEditData(p => ({ ...p, Question: value }));
                    // Real-time validation for Question
                    if (!value.trim()) {
                      setEditErrors(p => ({ ...p, Question: "Question text is required" }));
                    } else if (value.trim().length < 10) {
                      setEditErrors(p => ({ ...p, Question: "Question must be at least 10 characters long" }));
                    } else if (value.trim().length > 2000) {
                      setEditErrors(p => ({ ...p, Question: "Question must be less than 2000 characters" }));
                    } else {
                      setEditErrors(p => ({ ...p, Question: undefined }));
                    }
                  }}
                  rows={3}
                  style={{
                    ...inp,
                    width: "100%",
                    boxSizing: "border-box",
                    resize: "vertical",
                    fontFamily: "inherit",
                    lineHeight: 1.5,
                    border: editErrors.Question ? "1px solid rgba(239,68,68,0.5)" : "1px solid rgba(255,255,255,0.15)"
                  }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "14px" }}>
                {[{ key: "Subject", label: "Subject" }, { key: "Department", label: "Department" }].map(({ key, label }) => (
                  <div key={key}>
                    <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>
                      {label} {editErrors[key] && <span style={{ color: "#fca5a5", fontSize: "10px", fontWeight: "500", textTransform: "none" }}>• {editErrors[key]}</span>}
                    </label>
                    <input
                      value={editData[key]}
                      onChange={e => {
                        const value = e.target.value;
                        setEditData(p => ({ ...p, [key]: value }));
                        // Real-time validation
                        if (!value.trim()) {
                          setEditErrors(p => ({ ...p, [key]: `${label} is required` }));
                        } else if (value.trim().length < 2) {
                          setEditErrors(p => ({ ...p, [key]: `${label} must be at least 2 characters long` }));
                        } else if (value.trim().length > 100) {
                          setEditErrors(p => ({ ...p, [key]: `${label} must be less than 100 characters` }));
                        } else {
                          setEditErrors(p => ({ ...p, [key]: undefined }));
                        }
                      }}
                      style={{
                        ...inp,
                        width: "100%",
                        boxSizing: "border-box",
                        border: editErrors[key] ? "1px solid rgba(239,68,68,0.5)" : "1px solid rgba(255,255,255,0.15)"
                      }}
                    />
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, 1fr 1fr 1fr)", gap: "14px" }}>
                {[
                  { key: "Semester", label: "Semester", type: "text" },
                  { key: "Marks", label: "Marks", type: "number" },
                  { key: "CO", label: "CO", type: "text" }
                ].map(({ key, label, type }) => (
                  <div key={key}>
                    <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>
                      {label} {editErrors[key] && <span style={{ color: "#fca5a5", fontSize: "10px", fontWeight: "500", textTransform: "none" }}>• {editErrors[key]}</span>}
                    </label>
                    <input
                      type={type}
                      value={editData[key]}
                      onChange={e => {
                        const value = e.target.value;
                        setEditData(p => ({ ...p, [key]: value }));

                        // Real-time validation based on field
                        if (key === "Semester") {
                          if (!value.trim()) {
                            setEditErrors(p => ({ ...p, Semester: "Semester is required" }));
                          } else if (!/^[1-8]$/.test(value.trim())) {
                            setEditErrors(p => ({ ...p, Semester: "Semester must be a number from 1 to 8" }));
                          } else {
                            setEditErrors(p => ({ ...p, Semester: undefined }));
                          }
                        } else if (key === "Marks") {
                          const marks = Number(value);
                          if (!value || value === "") {
                            setEditErrors(p => ({ ...p, Marks: "Marks is required" }));
                          } else if (isNaN(marks)) {
                            setEditErrors(p => ({ ...p, Marks: "Marks must be a valid number" }));
                          } else if (marks <= 0) {
                            setEditErrors(p => ({ ...p, Marks: "Marks must be greater than 0" }));
                          } else if (marks > 100) {
                            setEditErrors(p => ({ ...p, Marks: "Marks cannot exceed 100" }));
                          } else if (!Number.isInteger(marks)) {
                            setEditErrors(p => ({ ...p, Marks: "Marks must be a whole number" }));
                          } else {
                            setEditErrors(p => ({ ...p, Marks: undefined }));
                          }
                        } else if (key === "CO") {
                          if (value && value.trim() && value.trim().length > 50) {
                            setEditErrors(p => ({ ...p, CO: "CO must be less than 50 characters" }));
                          } else {
                            setEditErrors(p => ({ ...p, CO: undefined }));
                          }
                        }
                      }}
                      style={{
                        ...inp,
                        width: "100%",
                        boxSizing: "border-box",
                        border: editErrors[key] ? "1px solid rgba(239,68,68,0.5)" : "1px solid rgba(255,255,255,0.15)"
                      }}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "8px" }}>Level</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {["Easy", "Medium", "Difficult"].map(l => {
                    const ls = LEVEL_STYLE[l] || {};
                    const sel = editData["Level of que"] === l;
                    return (
                      <button key={l} onClick={() => setEditData(p => ({ ...p, "Level of que": l }))}
                        style={{ flex: 1, padding: "9px", borderRadius: "10px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: "700",
                          background: sel ? ls.bg : "rgba(255,255,255,0.06)",
                          color: sel ? ls.color : "#64748b",
                          boxShadow: sel ? `0 0 0 1px ${ls.color}44` : "none" }}>
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <button onClick={() => setEditing(null)}
                  style={{ flex: 1, padding: "12px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                  Cancel
                </button>
                <button
                  onClick={saveEdit}
                  disabled={saving || Object.values(editErrors).some(error => !!error)}
                  style={{
                    flex: 2, padding: "12px",
                    background: (saving || Object.values(editErrors).some(error => !!error))
                      ? "rgba(99,102,241,0.4)"
                      : "linear-gradient(135deg,#6366f1,#8b5cf6)",
                    border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700",
                    cursor: (saving || Object.values(editErrors).some(error => !!error))
                      ? "not-allowed"
                      : "pointer",
                    boxShadow: (saving || Object.values(editErrors).some(error => !!error))
                      ? "none"
                      : "0 4px 16px rgba(99,102,241,0.4)"
                  }}>
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {delTarget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => !deleting && setDelTarget(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "20px", width: "100%", maxWidth: "440px", padding: "32px", boxShadow: "0 20px 60px rgba(0,0,0,0.7)", textAlign: "center" }}>

            <div style={{ fontSize: "48px", marginBottom: "16px" }}>
              {delTarget === "all" || delTarget === "filtered" ? "⚠️" : "🗑️"}
            </div>

            <h2 style={{ margin: "0 0 10px", fontSize: "20px", fontWeight: "800", color: "#f1f5f9" }}>
              {delTarget === "all"       ? "Remove ALL Questions?"      :
               delTarget === "filtered"  ? "Remove Filtered Questions?" :
               "Delete Question?"}
            </h2>

            <p style={{ color: "#94a3b8", fontSize: "14px", margin: "0 0 16px", lineHeight: 1.6 }}>
              {delTarget === "all"
                ? `This will permanently delete all ${questions.length} questions from the question bank.`
                : delTarget === "filtered"
                ? `This will permanently delete ${filtered.length} questions matching your current filters.`
                : "This question will be permanently deleted from the question bank."}
            </p>

            {/* ✅ Fix 3 — "cannot be undone" shown once, inside warning box only */}
            {(delTarget === "all" || delTarget === "filtered") && (
              <div style={{ padding: "10px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "8px", marginBottom: "20px" }}>
                <p style={{ color: "#fca5a5", fontSize: "13px", margin: 0, fontWeight: "600" }}>
                  ⚠ This action cannot be undone.
                </p>
              </div>
            )}

            {/* 🔒 SECURITY: Enhanced confirmation for mass deletion */}
            {(delTarget === "all" || delTarget === "filtered") && (
              <div style={{ marginBottom: "20px" }}>
                {/* Timer Display */}
                <div style={{
                  padding: "12px 16px",
                  background: timeRemaining > 0 ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)",
                  border: `1px solid ${timeRemaining > 0 ? "rgba(239,68,68,0.25)" : "rgba(34,197,94,0.25)"}`,
                  borderRadius: "8px",
                  marginBottom: "16px",
                  textAlign: "center"
                }}>
                  {timeRemaining > 0 ? (
                    <>
                      <div style={{ fontSize: "24px", fontWeight: "800", color: "#fca5a5" }}>
                        {timeRemaining}
                      </div>
                      <div style={{ fontSize: "12px", color: "#fca5a5" }}>
                        seconds remaining
                      </div>
                    </>
                  ) : (
                    <div style={{ color: "#6ee7b7", fontSize: "13px", fontWeight: "600" }}>
                      ✅ Timer complete. You may now proceed.
                    </div>
                  )}
                </div>

                {/* Typed Confirmation */}
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#94a3b8", marginBottom: "6px" }}>
                    Type <strong style={{ color: "#fca5a5" }}>"DELETE ALL QUESTIONS"</strong> to confirm:
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    disabled={timeRemaining > 0}
                    placeholder={timeRemaining > 0 ? "Wait for timer..." : "DELETE ALL QUESTIONS"}
                    style={{
                      ...inp,
                      width: "100%",
                      textAlign: "center",
                      background: timeRemaining > 0 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.07)",
                      border: confirmText === "DELETE ALL QUESTIONS" ? "1px solid rgba(34,197,94,0.5)" : "1px solid rgba(239,68,68,0.3)",
                      color: timeRemaining > 0 ? "#64748b" : "#e2e8f0"
                    }}
                  />
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setDelTarget(null)} disabled={deleting}
                style={{ flex: 1, padding: "12px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                Cancel
              </button>
              <button
                onClick={() => {
                  if (delTarget === "all")       deleteMany(questions);
                  else if (delTarget === "filtered") deleteMany(filtered);
                  else deleteSingle();
                }}
                disabled={
                  deleting ||
                  ((delTarget === "all" || delTarget === "filtered") &&
                   (timeRemaining > 0 || confirmText !== "DELETE ALL QUESTIONS"))
                }
                style={{
                  flex: 2, padding: "12px",
                  background: (
                    deleting ||
                    ((delTarget === "all" || delTarget === "filtered") &&
                     (timeRemaining > 0 || confirmText !== "DELETE ALL QUESTIONS"))
                  ) ? "rgba(239,68,68,0.3)" : "linear-gradient(135deg,#ef4444,#dc2626)",
                  border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700",
                  cursor: (
                    deleting ||
                    ((delTarget === "all" || delTarget === "filtered") &&
                     (timeRemaining > 0 || confirmText !== "DELETE ALL QUESTIONS"))
                  ) ? "not-allowed" : "pointer",
                  boxShadow: (
                    deleting ||
                    ((delTarget === "all" || delTarget === "filtered") &&
                     (timeRemaining > 0 || confirmText !== "DELETE ALL QUESTIONS"))
                  ) ? "none" : "0 4px 16px rgba(239,68,68,0.4)"
                }}>
                {deleting ? "Deleting…" :
                  delTarget === "all"      ? `Delete All ${questions.length} Questions` :
                  delTarget === "filtered" ? `Delete ${filtered.length} Questions`      :
                  "Delete Question"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`select option{background:#0d1b4b;color:#e2e8f0} input::placeholder{color:#475569} textarea::placeholder{color:#475569} ::-webkit-scrollbar{width:5px} ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}`}</style>
    </div>
  );
}