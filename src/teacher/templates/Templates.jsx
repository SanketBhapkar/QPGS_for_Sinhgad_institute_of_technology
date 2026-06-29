import { useEffect, useState } from "react";
import { collection, addDoc, getDocs, deleteDoc, updateDoc, doc, query, where, Timestamp } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};
const inp = {
  padding: "9px 14px", background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px",
  color: "#e2e8f0", fontSize: "13px", outline: "none", width: "100%", boxSizing: "border-box",
};
const lbl = {
  fontSize: "11px", fontWeight: "700", color: "#64748b",
  textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px",
};

const SEM_LIST   = ["1","2","3","4","5","6","7","8"];
const EXAM_TYPES = ["Unit Test 1","Unit Test 2","Class Test","Practice Test","Semester End Exam"];

const toTitleCase = (s) => s ? s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1)) : s;
const semLabel    = (s) => s ? `Semester ${s}` : s;

// Auto-generate Q labels: group 0 → Q1/Q2, group 1 → Q3/Q4, etc.
const qLabels = (index) => ({
  questionNoA: `Q${index * 2 + 1}`,
  questionNoB: `Q${index * 2 + 2}`,
  groupLabel:  `Q${index * 2 + 1} or Q${index * 2 + 2}`,
});

const makeEmptyGroup = (index) => ({
  ...qLabels(index),
  subQuestions: "",   // number of a/b/c parts
  eachMarks:    "",   // marks per sub-question
  easy:         "",
  medium:       "",
  hard:         "",
});

const EMPTY_CONFIG = {
  templateName: "", department: "", semester: "",
  subject: "", examType: "", totalMarks: "",
  groups: [makeEmptyGroup(0)],
};

const Shimmer = ({ w = "100%", h = "14px", radius = "6px" }) => (
  <div style={{ width: w, height: h, borderRadius: radius, background: "linear-gradient(90deg,rgba(255,255,255,0.04) 25%,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.6s infinite", flexShrink: 0 }} />
);

const formatDate = (ts) =>
  ts?.seconds ? new Date(ts.seconds * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function Templates() {
  const me           = useAuth();
  const navigate     = useNavigate();
  const isPrivileged = me.role === "admin" || me.role === "hod";

  const [templates, setTemplates] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [depts,     setDepts]     = useState([]);
  const [showForm,  setShowForm]  = useState(false);
  const [config,    setConfig]    = useState(EMPTY_CONFIG);
  const [saving,    setSaving]    = useState(false);
  const [renameId,  setRenameId]  = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [delId,     setDelId]     = useState(null);
  const [deleting,  setDeleting]  = useState(false);

  useEffect(() => {
    if (me.loading || !me.uid) return;
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading, me.uid]);

  const fetchAll = async () => {
  setLoading(true);
  try {
    // Parallel fetch — faster than sequential awaits
    const [tSnap, qSnap] = await Promise.all([
      getDocs(query(collection(db, "templates"), where("createdBy", "==", me.uid))),
      getDocs(collection(db, "questions")),
    ]);

    const tDocs = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    tDocs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    setTemplates(tDocs);

    const allDepts = [...new Set(qSnap.docs.map(d => d.data().Department).filter(Boolean))].sort();
    setDepts(allDepts);
  } catch (e) { console.error(e); }
  finally { setLoading(false); }
};

  // ── Save ──────────────────────────────────────────────────────────────
  const saveTemplate = async () => {
    if (!config.templateName.trim()) { alert("Give this template a name."); return; }
    if (!config.subject.trim())      { alert("Subject is required."); return; }
    if (config.groups.length === 0)  { alert("Add at least one OR group."); return; }

    const builtGroups = [];
    for (let i = 0; i < config.groups.length; i++) {
      const g    = config.groups[i];
      const subs = Number(g.subQuestions);
      const each = Number(g.eachMarks);
      const ez   = Number(g.easy   || 0);
      const med  = Number(g.medium || 0);
      const hrd  = Number(g.hard   || 0);
      const total = ez + med + hrd;

      if (!subs || !each) {
        alert(`${g.groupLabel}: fill in Sub-questions and Marks per Sub-question.`); return;
      }
      if (subs > 0 && total !== subs) {
        alert(`${g.groupLabel}: Easy + Medium + Difficult (${total}) must equal Sub-questions (${subs}).`); return;
      }

      builtGroups.push({
        groupLabel:   g.groupLabel,
        questionNoA:  g.questionNoA,
        questionNoB:  g.questionNoB,
        subQuestions: subs,
        eachMarks:    each,
        groupMarks:   subs * each,   // marks per question (both sides same)
        easy:         ez,
        medium:       med,
        hard:         hrd,
      });
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "templates"), {
        templateName:  config.templateName.trim(),
        department:    config.department,
        semester:      config.semester,
        subject:       config.subject.trim(),
        examType:      config.examType,
        totalMarks:    Number(config.totalMarks) || 0,
        groups:        builtGroups,
        createdBy:     me.uid,
        createdByName: me.name || "",
        isGlobal:      false,
        createdAt:     Timestamp.now(),
      });
      setShowForm(false);
      setConfig(EMPTY_CONFIG);
      await fetchAll();
    } catch (e) { console.error(e); alert("Save failed. Try again."); }
    finally { setSaving(false); }
  };

  // ── Delete ────────────────────────────────────────────────────────────
  const deleteTemplate = async () => {
    if (!delId) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "templates", delId));
      setTemplates(prev => prev.filter(t => t.id !== delId));
      setDelId(null);
    } catch { alert("Delete failed."); }
    finally { setDeleting(false); }
  };

  // ── Rename ────────────────────────────────────────────────────────────
  const saveRename = async () => {
    if (!renameVal.trim() || !renameId) return;
    try {
      await updateDoc(doc(db, "templates", renameId), { templateName: renameVal.trim() });
      setTemplates(prev => prev.map(t => t.id === renameId ? { ...t, templateName: renameVal.trim() } : t));
      setRenameId(null); setRenameVal("");
    } catch { alert("Rename failed."); }
  };

  const loadTemplate = (t) => navigate("/generate-paper", { state: { template: t } });

  // ── Group helpers ─────────────────────────────────────────────────────
  const setGroupField = (i, key, val) =>
    setConfig(prev => {
      const groups = [...prev.groups];
      groups[i] = { ...groups[i], [key]: val };
      // keep groupLabel in sync when questionNoA/B change
      if (key === "questionNoA" || key === "questionNoB") {
        const a = key === "questionNoA" ? val : groups[i].questionNoA;
        const b = key === "questionNoB" ? val : groups[i].questionNoB;
        groups[i].groupLabel = `${a} or ${b}`;
      }
      return { ...prev, groups };
    });

  const addGroup = () =>
    setConfig(prev => ({
      ...prev,
      groups: [...prev.groups, makeEmptyGroup(prev.groups.length)],
    }));

  const removeGroup = (i) =>
    setConfig(prev => ({
      ...prev,
      groups: prev.groups.filter((_, idx) => idx !== i),
    }));

  // ── Loading guard ─────────────────────────────────────────────────────
  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", color: "#64748b" }}>
        <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p style={{ margin: 0 }}>Loading…</p>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", right: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.1) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1000px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: "0 0 6px" }}>📑 My Templates</h1>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>Save paper configurations and load them straight into Generate Paper.</p>
          </div>
          <button onClick={() => { setShowForm(true); setConfig(EMPTY_CONFIG); }}
            style={{ padding: "10px 20px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: "pointer", boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}>
            + New Template
          </button>
        </div>

        {/* ── Form ── */}
        {showForm && (
          <div style={{ ...card, padding: "28px", marginBottom: "24px", border: "1px solid rgba(99,102,241,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px" }}>
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: "#f1f5f9" }}>New Template</h2>
              <button onClick={() => setShowForm(false)} style={{ padding: "5px 12px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>✕ Cancel</button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>

              {/* Template name */}
              <div>
                <label style={lbl}>Template Name <span style={{ color: "#f87171" }}>*</span></label>
                <input value={config.templateName} onChange={e => setConfig(p => ({ ...p, templateName: e.target.value }))}
                  placeholder="e.g. IT Sem 8 Distributed Systems Insem" style={inp} />
              </div>

              {/* Dept / Sem / Exam type */}
              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, 1fr 1fr 1fr)", gap: "14px" }}>
                <div>
                  <label style={lbl}>Department</label>
                  <select value={config.department} onChange={e => setConfig(p => ({ ...p, department: e.target.value }))} style={inp}>
                    <option value="">Select…</option>
                    {depts.map(d => <option key={d} value={d}>{toTitleCase(d)}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lbl}>Semester</label>
                  <select value={config.semester} onChange={e => setConfig(p => ({ ...p, semester: e.target.value }))} style={inp}>
                    <option value="">Select…</option>
                    {SEM_LIST.map(s => <option key={s} value={s}>{semLabel(s)}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lbl}>Exam Type</label>
                  <select value={config.examType} onChange={e => setConfig(p => ({ ...p, examType: e.target.value }))} style={inp}>
                    <option value="">Select…</option>
                    {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {/* Subject / Total marks */}
              <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "14px" }}>
                <div>
                  <label style={lbl}>Subject <span style={{ color: "#f87171" }}>*</span></label>
                  {isPrivileged ? (
                    <input value={config.subject} onChange={e => setConfig(p => ({ ...p, subject: e.target.value }))}
                      placeholder="e.g. Distributed Systems" style={inp} />
                  ) : (
                    <select value={config.subject} onChange={e => setConfig(p => ({ ...p, subject: e.target.value }))} style={inp}>
                      <option value="">Select…</option>
                      {(me.assignedSubjects || []).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label style={lbl}>Total Marks</label>
                  <input type="number" value={config.totalMarks} onChange={e => setConfig(p => ({ ...p, totalMarks: e.target.value }))}
                    placeholder="e.g. 30" style={inp} />
                </div>
              </div>

              {/* ── OR Groups ── */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <label style={{ ...lbl, marginBottom: 0 }}>OR Groups</label>
                  <button onClick={addGroup}
                    style={{ padding: "5px 12px", background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "7px", color: "#a5b4fc", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                    + Add OR Group
                  </button>
                </div>

                {/* Format explanation */}
                <div style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "10px", padding: "10px 14px", marginBottom: "12px", fontSize: "12px", color: "#94a3b8", lineHeight: "1.6" }}>
                  Each OR group = one question pair (e.g. Q1 or Q2). Both sides have the same structure. Student attempts <strong style={{ color: "#a5b4fc" }}>either Q1 or Q2</strong> — all sub-parts.
                  <br />Easy + Medium + Difficult must equal Sub-questions count.
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {config.groups.map((g, i) => {
                    const subs  = Number(g.subQuestions || 0);
                    const each  = Number(g.eachMarks    || 0);
                    const ez    = Number(g.easy         || 0);
                    const med   = Number(g.medium       || 0);
                    const hrd   = Number(g.hard         || 0);
                    const total = ez + med + hrd;
                    const splitOk    = subs === 0 || total === subs;
                    const groupMarks = subs && each ? subs * each : 0;

                    return (
                      <div key={i} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "16px" }}>

                        {/* Group header */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span style={{ background: "linear-gradient(135deg,rgba(99,102,241,0.3),rgba(139,92,246,0.25))", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "8px", padding: "3px 12px", fontSize: "12px", fontWeight: "700", color: "#c4b5fd" }}>
                              OR Group {i + 1}
                            </span>
                            {groupMarks > 0 && (
                              <span style={{ fontSize: "11px", color: "#6ee7b7", fontWeight: "600" }}>
                                {groupMarks} marks per question
                              </span>
                            )}
                          </div>
                          {config.groups.length > 1 && (
                            <button onClick={() => removeGroup(i)}
                              style={{ padding: "3px 8px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "6px", color: "#fca5a5", fontSize: "11px", cursor: "pointer" }}>
                              ✕ Remove
                            </button>
                          )}
                        </div>

                        {/* Q labels row */}
                        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "8px", marginBottom: "10px" }}>
                          <div>
                            <label style={{ ...lbl, fontSize: "10px", marginBottom: "3px" }}>Question A Label</label>
                            <input value={g.questionNoA} onChange={e => setGroupField(i, "questionNoA", e.target.value)}
                              placeholder="e.g. Q1" style={{ ...inp, fontSize: "12px", padding: "7px 10px" }} />
                          </div>
                          <div>
                            <label style={{ ...lbl, fontSize: "10px", marginBottom: "3px" }}>Question B Label</label>
                            <input value={g.questionNoB} onChange={e => setGroupField(i, "questionNoB", e.target.value)}
                              placeholder="e.g. Q2" style={{ ...inp, fontSize: "12px", padding: "7px 10px" }} />
                          </div>
                        </div>

                        {/* Sub-questions + marks row */}
                        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "8px", marginBottom: "10px" }}>
                          <div>
                            <label style={{ ...lbl, fontSize: "10px", marginBottom: "3px" }}>Sub-questions (a, b, c…)</label>
                            <input type="number" min="1" value={g.subQuestions}
                              onChange={e => setGroupField(i, "subQuestions", e.target.value)}
                              placeholder="e.g. 3" style={{ ...inp, fontSize: "12px", padding: "7px 10px" }} />
                          </div>
                          <div>
                            <label style={{ ...lbl, fontSize: "10px", marginBottom: "3px" }}>Marks per Sub-question</label>
                            <input type="number" min="1" value={g.eachMarks}
                              onChange={e => setGroupField(i, "eachMarks", e.target.value)}
                              placeholder="e.g. 5" style={{ ...inp, fontSize: "12px", padding: "7px 10px" }} />
                          </div>
                        </div>

                        {/* Difficulty split */}
                        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, 1fr 1fr 1fr)", gap: "8px" }}>
                          {[["easy","🟢 Easy"],["medium","🟡 Medium"],["hard","🔴 Difficult"]].map(([key, label]) => (
                            <div key={key}>
                              <label style={{ ...lbl, fontSize: "10px", marginBottom: "3px" }}>{label}</label>
                              <input type="number" min="0" value={g[key]}
                                onChange={e => setGroupField(i, key, e.target.value)}
                                placeholder="0" style={{ ...inp, fontSize: "12px", padding: "7px 10px" }} />
                            </div>
                          ))}
                        </div>

                        {/* Split feedback */}
                        {subs > 0 && (
                          <p style={{ margin: "8px 0 0", fontSize: "11px", fontWeight: "600", color: splitOk ? "#6ee7b7" : "#fca5a5" }}>
                            {splitOk
                              ? `✓ Split OK — ${total} of ${subs} allocated`
                              : `✗ Split (${total}) must equal Sub-questions (${subs})`}
                          </p>
                        )}

                        {/* Preview of how this group looks in paper */}
                        {subs > 0 && each > 0 && (
                          <div style={{ marginTop: "12px", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "8px", padding: "10px 14px", fontSize: "11px", color: "#64748b", fontFamily: "monospace" }}>
                            <span style={{ color: "#a5b4fc", fontWeight: "700" }}>{g.questionNoA || "Q?"}</span>
                            {Array.from({ length: subs }, (_, j) => (
                              <span key={j} style={{ display: "block", paddingLeft: "20px", color: "#94a3b8" }}>
                                {String.fromCharCode(97 + j)}) _______________________ [{each}]
                              </span>
                            ))}
                            <div style={{ textAlign: "center", color: "#6366f1", fontWeight: "700", margin: "4px 0" }}>— OR —</div>
                            <span style={{ color: "#a5b4fc", fontWeight: "700" }}>{g.questionNoB || "Q?"}</span>
                            {Array.from({ length: subs }, (_, j) => (
                              <span key={j} style={{ display: "block", paddingLeft: "20px", color: "#94a3b8" }}>
                                {String.fromCharCode(97 + j)}) _______________________ [{each}]
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Save / Cancel */}
              <div style={{ display: "flex", gap: "10px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                <button onClick={() => setShowForm(false)}
                  style={{ flex: 1, padding: "11px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                  Cancel
                </button>
                <button onClick={saveTemplate} disabled={saving}
                  style={{ flex: 2, padding: "11px", background: saving ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: saving ? "not-allowed" : "pointer" }}>
                  {saving ? "Saving…" : "Save Template"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Template list ── */}
        {loading ? (
          <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "16px" }}>
            {Array(4).fill(0).map((_, i) => (
              <div key={i} style={{ ...card, padding: "22px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <Shimmer w="55%" h="14px" /><Shimmer w="75%" h="10px" /><Shimmer w="40%" h="10px" />
                <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
                  <Shimmer w="80px" h="30px" radius="8px" /><Shimmer w="60px" h="30px" radius="8px" /><Shimmer w="60px" h="30px" radius="8px" />
                </div>
              </div>
            ))}
          </div>
        ) : templates.length === 0 ? (
          <div style={{ ...card, padding: "60px", textAlign: "center" }}>
            <div style={{ fontSize: "40px", marginBottom: "14px" }}>📑</div>
            <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 6px" }}>No templates yet.</p>
            <p style={{ color: "#475569", fontSize: "12px", margin: 0 }}>Click <strong style={{ color: "#a5b4fc" }}>+ New Template</strong> to save a paper configuration.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "16px" }}>
            {templates.map(t => (
              <div key={t.id} style={{ ...card, padding: "22px", display: "flex", flexDirection: "column", gap: "12px", transition: "border-color 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "rgba(99,102,241,0.35)"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"}>

                {/* Name + date */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                  {renameId === t.id ? (
                    <input autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") saveRename(); if (e.key === "Escape") { setRenameId(null); setRenameVal(""); } }}
                      style={{ ...inp, fontSize: "14px", fontWeight: "700", padding: "6px 10px", flex: 1 }} />
                  ) : (
                    <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "#f1f5f9", flex: 1 }}>{t.templateName}</h3>
                  )}
                  <span style={{ fontSize: "11px", color: "#475569", whiteSpace: "nowrap", flexShrink: 0 }}>{formatDate(t.createdAt)}</span>
                </div>

                {/* Tags */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {[
                    t.subject,
                    t.department && toTitleCase(t.department.split(" ")[0]),
                    t.semester && semLabel(t.semester),
                    t.examType,
                    t.totalMarks && `${t.totalMarks} marks`,
                  ].filter(Boolean).map(tag => (
                    <span key={tag} style={{ padding: "3px 10px", background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)", borderRadius: "20px", fontSize: "11px", color: "#a5b4fc", fontWeight: "600" }}>{tag}</span>
                  ))}
                </div>

                {/* OR group summary */}
                {t.groups?.length > 0 && (
                  <div style={{ fontSize: "11px", color: "#64748b", display: "flex", flexDirection: "column", gap: "3px" }}>
                    {t.groups.map((g, i) => (
                      <span key={i}>
                        <span style={{ color: "#a5b4fc", fontWeight: "600" }}>{g.groupLabel}</span>
                        {" — "}
                        {g.subQuestions} sub-Q × {g.eachMarks}M
                        <span style={{ color: "#6ee7b7", marginLeft: "4px" }}>({g.groupMarks} pts each side)</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: "flex", gap: "8px", paddingTop: "4px", borderTop: "1px solid rgba(255,255,255,0.06)", marginTop: "2px" }}>
                  <button onClick={() => loadTemplate(t)}
                    style={{ flex: 2, padding: "8px", background: "linear-gradient(135deg,rgba(99,102,241,0.3),rgba(139,92,246,0.25))", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "8px", color: "#c4b5fd", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>
                    ▶ Load
                  </button>
                  {renameId === t.id ? (
                    <button onClick={saveRename}
                      style={{ flex: 1, padding: "8px", background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "8px", color: "#6ee7b7", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>✓ Save</button>
                  ) : (
                    <button onClick={() => { setRenameId(t.id); setRenameVal(t.templateName); }}
                      style={{ flex: 1, padding: "8px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", color: "#94a3b8", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>✏ Rename</button>
                  )}
                  <button onClick={() => setDelId(t.id)}
                    style={{ padding: "8px 10px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "8px", color: "#fca5a5", fontSize: "12px", cursor: "pointer" }}>🗑</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Delete modal ── */}
      {delId && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => !deleting && setDelId(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(239,68,68,0.35)", borderRadius: "16px", maxWidth: "400px", width: "100%", padding: "28px", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>
            <div style={{ fontSize: "40px", marginBottom: "14px" }}>🗑️</div>
            <h3 style={{ margin: "0 0 8px", fontSize: "18px", fontWeight: "800", color: "#f1f5f9" }}>Delete Template?</h3>
            <p style={{ color: "#94a3b8", fontSize: "13px", margin: "0 0 22px" }}>
              "<strong style={{ color: "#e2e8f0" }}>{templates.find(t => t.id === delId)?.templateName}</strong>" will be permanently removed.
            </p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setDelId(null)} disabled={deleting}
                style={{ flex: 1, padding: "11px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>Cancel</button>
              <button onClick={deleteTemplate} disabled={deleting}
                style={{ flex: 2, padding: "11px", background: deleting ? "rgba(239,68,68,0.3)" : "linear-gradient(135deg,#ef4444,#dc2626)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: deleting ? "not-allowed" : "pointer" }}>
                {deleting ? "Deleting…" : "Delete Template"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
        @keyframes spin{to{transform:rotate(360deg)}}
        select option{background:#0d1b4b;color:#e2e8f0}
        input::placeholder,textarea::placeholder{color:#475569}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
      `}</style>
    </div>
  );
}