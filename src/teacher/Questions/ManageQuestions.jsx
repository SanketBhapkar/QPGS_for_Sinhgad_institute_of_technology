import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import QuestionMedia from "../../components/QuestionMedia/QuestionMedia";
import { useImageUpload } from "../../hooks/useImageUpload";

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

const Shimmer = ({ w = "100%", h = "14px", r = "6px" }) => (
  <div style={{ width: w, height: h, borderRadius: r, background: "linear-gradient(90deg,rgba(255,255,255,0.04) 25%,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.6s infinite" }} />
);

export default function ManageQuestions() {
  const me           = useAuth();
  const navigate     = useNavigate();
  const isPrivileged = me.role === "admin" || me.role === "hod";

  const [questions,  setQuestions]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [deptFilter, setDeptFilter] = useState("");
  const [semFilter,  setSemFilter]  = useState("");
  const [subFilter,  setSubFilter]  = useState("");
  const [search,     setSearch]     = useState("");

  const [editing,  setEditing]  = useState(null);
  const [editData, setEditData] = useState({});
  const [saving,   setSaving]   = useState(false);
  const { uploadImage, uploading: imgUploading, progress: imgProgress } = useImageUpload();

  // delete confirm
  const [delTarget, setDelTarget] = useState(null);
  const [deleting,  setDeleting]  = useState(false);

  useEffect(() => { if (!me.loading) fetchQuestions(); }, [me.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "questions"));
      const all  = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);
      setQuestions(mySubjects ? all.filter(q => mySubjects.includes(q.Subject)) : all);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  // ── Edit ──────────────────────────────────────────────────────────────
  const openEdit = (q) => {
    setEditing(q);
    setEditData({
      Question:       q.Question        || "",
      Subject:        q.Subject         || "",
      Department:     q.Department      || "",
      Semester:       String(q.Semester || ""),
      Marks:          q.Marks           ?? "",
      "Level of que": q["Level of que"] || "",
      CO:             q.CO              || "",
      imageUrl:       q.imageUrl        || "",
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "questions", editing.id), {
        Question:       editData.Question,
        Subject:        editData.Subject,
        Department:     editData.Department,
        Semester:       editData.Semester,
        Marks:          Number(editData.Marks) || editData.Marks,
        "Level of que": editData["Level of que"],
        CO:             editData.CO,
        imageUrl:       editData.imageUrl || "",
      });
      setQuestions(prev => prev.map(q => q.id === editing.id ? { ...q, ...editData } : q));
      setEditing(null);
    } catch { alert("Save failed. Try again."); }
    finally { setSaving(false); }
  };

  // ── Delete single ─────────────────────────────────────────────────────
  const deleteSingle = async () => {
    if (!delTarget || delTarget === "all") return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "questions", delTarget));
      setQuestions(prev => prev.filter(q => q.id !== delTarget));
      setDelTarget(null);
    } catch { alert("Delete failed. Try again."); }
    finally { setDeleting(false); }
  };

  // ── Derived ───────────────────────────────────────────────────────────
  const uniqueDepts = [...new Set(questions.map(q => q.Department).filter(Boolean))].sort();
  const uniqueSems  = [...new Set(questions.map(q => String(q.Semester)).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  const uniqueSubs  = [...new Set(
    questions
      .filter(q => !deptFilter || q.Department === deptFilter)
      .filter(q => !semFilter  || String(q.Semester) === semFilter)
      .map(q => q.Subject).filter(Boolean)
  )].sort();

  const filtered = questions.filter(q => {
    const s = search.toLowerCase();
    return (
      (!deptFilter || q.Department       === deptFilter) &&
      (!semFilter  || String(q.Semester) === semFilter)  &&
      (!subFilter  || q.Subject          === subFilter)  &&
      (!s || q.Question?.toLowerCase().includes(s) || q.Subject?.toLowerCase().includes(s))
    );
  });

  const isFiltered      = !!(deptFilter || semFilter || subFilter || search.trim());
  const deleteAllTarget = isFiltered ? filtered : questions;

  const deleteAll = async () => {
    setDeleting(true);
    try {
      for (let i = 0; i < deleteAllTarget.length; i += 490) {
        const batch = writeBatch(db);
        deleteAllTarget.slice(i, i + 490).forEach(q => batch.delete(doc(db, "questions", q.id)));
        await batch.commit();
      }
      const deletedIds = new Set(deleteAllTarget.map(q => q.id));
      setQuestions(prev => prev.filter(q => !deletedIds.has(q.id)));
      setDelTarget(null);
    } catch { alert("Remove all failed. Try again."); }
    finally { setDeleting(false); }
  };

  // ── Loading skeleton ──────────────────────────────────────────────────
  if (me.loading) {
    return (
      <div style={{ padding: "36px 32px", maxWidth: "1300px", margin: "0 auto" }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[12px] mb-[22px]">
          {Array(4).fill(0).map((_, i) => <div key={i} style={{ ...card, padding: "20px" }}><Shimmer h="40px" /></div>)}
        </div>
        <div style={{ ...card, padding: "40px" }}><Shimmer h="16px" w="30%" /></div>
        <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
      </div>
    );
  }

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
              {isPrivileged
                ? "View, edit or delete questions from the question bank."
                : "View and edit questions for your assigned subjects."}
              {!loading && (
                <span style={{ color: "#a5b4fc", fontWeight: "600" }}> ({questions.length} total)</span>
              )}
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button onClick={fetchQuestions} style={{ ...inp, cursor: "pointer" }}>🔄 Refresh</button>

            <button
              onClick={() => navigate("/upload-questions")}
              style={{
                padding: "9px 16px",
                background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                border: "none", borderRadius: "10px",
                color: "#fff", fontSize: "13px", fontWeight: "700",
                cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
                boxShadow: "0 4px 14px rgba(99,102,241,0.4)",
              }}>
              ⬆ Upload Questions
            </button>

            {isPrivileged && (
              <button onClick={() => setDelTarget("all")} disabled={deleteAllTarget.length === 0}
                style={{ padding: "9px 18px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "10px", color: "#fca5a5", fontSize: "13px", fontWeight: "700", cursor: deleteAllTarget.length === 0 ? "not-allowed" : "pointer", opacity: deleteAllTarget.length === 0 ? 0.5 : 1 }}>
                🗑 {isFiltered ? `Remove Filtered (${deleteAllTarget.length})` : "Remove All"}
              </button>
            )}
          </div>
        </div>

        {/* Staff scope notice */}
        {!isPrivileged && (
          <div style={{ marginBottom: "20px", padding: "10px 18px", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: "12px", fontSize: "13px", color: "#fde047", display: "flex", gap: "8px", alignItems: "center" }}>
            <span>🔒</span>
            <span>
              Showing questions for your assigned subjects only:
              <strong style={{ color: "#fbbf24", marginLeft: "6px" }}>
                {(me.assignedSubjects || []).join(", ") || "None assigned"}
              </strong>
            </span>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[12px] mb-[22px]">
          {[
            { label: "Total Questions", value: questions.length,                                                color: "#a5b4fc", icon: "📚" },
            { label: "Easy",            value: questions.filter(q => q["Level of que"] === "Easy").length,      color: "#6ee7b7", icon: "🟢" },
            { label: "Medium",          value: questions.filter(q => q["Level of que"] === "Medium").length,    color: "#fde68a", icon: "🟡" },
            { label: "Difficult",       value: questions.filter(q => q["Level of que"] === "Difficult").length, color: "#fca5a5", icon: "🔴" },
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
          {isFiltered && (
            <button onClick={() => { setDeptFilter(""); setSemFilter(""); setSubFilter(""); setSearch(""); }}
              style={{ padding: "9px 14px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>
              ✕ Clear Filters
            </button>
          )}
        </div>

        {/* Table */}
        <div style={{ ...card, overflow: "hidden" }}>
          {loading ? (
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
              {Array(6).fill(0).map((_, i) => <Shimmer key={i} h="40px" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px", textAlign: "center" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>📭</div>
              <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
                {questions.length === 0
                  ? !isPrivileged && (me.assignedSubjects || []).length === 0
                    ? "No subjects have been assigned to your account yet."
                    : "No questions found for your assigned subjects."
                  : "No questions match your filters."}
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
                      onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)"}>
                      <td style={{ padding: "11px 14px", color: "#475569", fontSize: "11px" }}>{idx + 1}</td>
                      <td style={{ padding: "11px 14px", maxWidth: "300px" }}>
                        <QuestionMedia
                          text={q.Question}
                          imageUrl={q.imageUrl}
                          compact={true}
                          style={{ color: "#e2e8f0", fontSize: "13px" }}
                        />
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
                          {isPrivileged && (
                            <button onClick={() => setDelTarget(q.id)}
                              style={{ padding: "5px 12px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "7px", color: "#fca5a5", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                              🗑
                            </button>
                          )}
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
                <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>Question</label>
                <textarea value={editData.Question} onChange={e => setEditData(p => ({ ...p, Question: e.target.value }))} rows={3}
                  style={{ ...inp, width: "100%", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }} />
                <p style={{ margin: "3px 0 0", fontSize: "11px", color: "#475569" }}>
                  💡 Use <code style={{ color: "#a5b4fc" }}>$x^2$</code> for inline math, <code style={{ color: "#a5b4fc" }}>$$\\int f dx$$</code> for block math.
                </p>
              </div>

              {/* Image upload */}
              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>
                  📷 Question Image <span style={{ color: "#475569", textTransform: "none", fontWeight: "400" }}>(optional — JPEG/PNG/GIF/WebP, max 2 MB)</span>
                </label>

                {editData.imageUrl ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <img src={editData.imageUrl} alt="Question diagram" style={{ maxWidth: "100%", maxHeight: "180px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.12)", objectFit: "contain", background: "rgba(255,255,255,0.03)" }} />
                    <button
                      type="button"
                      onClick={() => setEditData(p => ({ ...p, imageUrl: "" }))}
                      style={{ padding: "5px 12px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "7px", color: "#fca5a5", fontSize: "11px", fontWeight: "700", cursor: "pointer", alignSelf: "flex-start" }}>
                      🗑 Remove Image
                    </button>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="editImgInput"
                      style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", background: "rgba(255,255,255,0.05)", border: `1px dashed ${imgUploading ? "rgba(99,102,241,0.8)" : "rgba(255,255,255,0.18)"}`, borderRadius: "10px", cursor: imgUploading ? "not-allowed" : "pointer", fontSize: "13px", color: "#94a3b8" }}>
                      {imgUploading ? (
                        <><span>⏳</span><span>Uploading… {imgProgress}%</span></>
                      ) : (
                        <><span>📁</span><span>Click to pick an image file</span></>
                      )}
                    </label>
                    <input
                      id="editImgInput"
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      disabled={imgUploading}
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        try {
                          const url = await uploadImage(file);
                          setEditData(p => ({ ...p, imageUrl: url }));
                        } catch (err) {
                          alert("Image upload failed: " + err.message);
                        }
                      }}
                    />
                  </div>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "14px" }}>
                {[{ key: "Subject", label: "Subject" }, { key: "Department", label: "Department" }].map(({ key, label }) => (
                  <div key={key}>
                    <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>{label}</label>
                    <input value={editData[key]} onChange={e => setEditData(p => ({ ...p, [key]: e.target.value }))}
                      style={{ ...inp, width: "100%", boxSizing: "border-box" }} />
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, 1fr 1fr 1fr)", gap: "14px" }}>
                {[{ key: "Semester", label: "Semester", type: "text" }, { key: "Marks", label: "Marks", type: "number" }, { key: "CO", label: "CO", type: "text" }].map(({ key, label, type }) => (
                  <div key={key}>
                    <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px" }}>{label}</label>
                    <input type={type} value={editData[key]} onChange={e => setEditData(p => ({ ...p, [key]: e.target.value }))}
                      style={{ ...inp, width: "100%", boxSizing: "border-box" }} />
                  </div>
                ))}
              </div>

              <div>
                <label style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "8px" }}>Level</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {["Easy", "Medium", "Difficult"].map(l => {
                    const ls  = LEVEL_STYLE[l] || {};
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
                <button onClick={saveEdit} disabled={saving}
                  style={{ flex: 2, padding: "12px", background: saving ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: saving ? "not-allowed" : "pointer", boxShadow: saving ? "none" : "0 4px 16px rgba(99,102,241,0.4)" }}>
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {delTarget && isPrivileged && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => !deleting && setDelTarget(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "20px", width: "100%", maxWidth: "440px", padding: "32px", boxShadow: "0 20px 60px rgba(0,0,0,0.7)", textAlign: "center" }}>

            <div style={{ fontSize: "48px", marginBottom: "16px" }}>{delTarget === "all" ? "⚠️" : "🗑️"}</div>
            <h2 style={{ margin: "0 0 10px", fontSize: "20px", fontWeight: "800", color: "#f1f5f9" }}>
              {delTarget === "all"
                ? isFiltered ? "Remove Filtered Questions?" : "Remove ALL Questions?"
                : "Delete Question?"}
            </h2>
            <p style={{ color: "#94a3b8", fontSize: "14px", margin: "0 0 16px", lineHeight: 1.6 }}>
              {delTarget === "all"
                ? isFiltered
                  ? `This will permanently delete ${deleteAllTarget.length} filtered question${deleteAllTarget.length !== 1 ? "s" : ""}. Questions outside the current filter will not be affected.`
                  : `This will permanently delete all ${deleteAllTarget.length} questions from the question bank.`
                : "This question will be permanently deleted from the question bank."}
            </p>
            <div style={{ padding: "10px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "8px", marginBottom: "24px" }}>
              <p style={{ color: "#fca5a5", fontSize: "13px", margin: 0, fontWeight: "600" }}>⚠ This action cannot be undone.</p>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setDelTarget(null)} disabled={deleting}
                style={{ flex: 1, padding: "12px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={delTarget === "all" ? deleteAll : deleteSingle} disabled={deleting}
                style={{ flex: 2, padding: "12px", background: deleting ? "rgba(239,68,68,0.3)" : "linear-gradient(135deg,#ef4444,#dc2626)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: deleting ? "not-allowed" : "pointer", boxShadow: deleting ? "none" : "0 4px 16px rgba(239,68,68,0.4)" }}>
                {deleting
                  ? "Deleting…"
                  : delTarget === "all"
                    ? `Delete ${deleteAllTarget.length} Question${deleteAllTarget.length !== 1 ? "s" : ""}`
                    : "Delete Question"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
        select option{background:#0d1b4b;color:#e2e8f0}
        input::placeholder{color:#475569}
        textarea::placeholder{color:#475569}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
      `}</style>
    </div>
  );
}