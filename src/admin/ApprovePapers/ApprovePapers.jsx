import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc, query, orderBy } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};

const inp = {
  padding: "9px 14px", background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px",
  color: "#e2e8f0", fontSize: "13px", outline: "none",
};

const semLabel    = (s) => s ? `Semester ${s}` : s;
const toTitleCase = (s) => s ? s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1)) : s;
const formatDate  = (ts) => ts?.seconds ? new Date(ts.seconds * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const isGrouped = (paper) =>
  Array.isArray(paper.questions) &&
  paper.questions.length > 0 &&
  paper.questions[0].sideA !== undefined;

const STATUS_STYLE = {
  Generated: { bg: "rgba(99,102,241,0.15)",  color: "#a5b4fc", border: "rgba(99,102,241,0.3)"  },
  Approved:  { bg: "rgba(16,185,129,0.15)",  color: "#6ee7b7", border: "rgba(16,185,129,0.3)"  },
  Rejected:  { bg: "rgba(239,68,68,0.15)",   color: "#fca5a5", border: "rgba(239,68,68,0.3)"   },
};

const levelColor = (l) => {
  if (l === "Easy")      return { background: "rgba(16,185,129,0.15)",  color: "#6ee7b7",  border: "1px solid rgba(16,185,129,0.3)"  };
  if (l === "Medium")    return { background: "rgba(245,158,11,0.15)",  color: "#fde047",  border: "1px solid rgba(245,158,11,0.3)"  };
  if (l === "Difficult") return { background: "rgba(239,68,68,0.15)",   color: "#fca5a5",  border: "1px solid rgba(239,68,68,0.3)"   };
  return                        { background: "rgba(99,102,241,0.15)",  color: "#a5b4fc",  border: "1px solid rgba(99,102,241,0.3)"  };
};

const Toast = ({ msg, type }) => (
  <div style={{
    position: "fixed", bottom: "28px", right: "28px", zIndex: 200,
    padding: "12px 20px", borderRadius: "12px", fontSize: "13px", fontWeight: "600",
    background: type === "success" ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
    border: `1px solid ${type === "success" ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)"}`,
    color: type === "success" ? "#6ee7b7" : "#fca5a5",
    boxShadow: "0 8px 32px rgba(0,0,0,0.4)", display: "flex", alignItems: "center", gap: "10px",
    animation: "slideUp 0.25s ease",
  }}>
    {type === "success" ? "✓" : "✕"} {msg}
  </div>
);

export default function ApprovePapers() {
  const me = useAuth();

  const [papers,      setPapers]      = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [activeTab,   setActiveTab]   = useState("Generated");
  const [deptFilter,  setDeptFilter]  = useState("");
  const [subFilter,   setSubFilter]   = useState("");
  const [examFilter,  setExamFilter]  = useState("");
  const [viewPaper,   setViewPaper]   = useState(null);
  const [processing,  setProcessing]  = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectNote,   setRejectNote]   = useState("");
  const [rejecting,    setRejecting]    = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (!me.loading) fetchPapers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading]);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") setViewPaper(null); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const fetchPapers = async () => {
    setLoading(true);
    try {
      let snap;
      try {
        snap = await getDocs(query(collection(db, "papers"), orderBy("createdAt", "desc")));
      } catch {
        snap = await getDocs(collection(db, "papers"));
      }
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setPapers(data);
    } catch (e) {
      console.error(e);
      showToast("Failed to load papers.", "error");
    } finally {
      setLoading(false);
    }
  };

  const approvePaper = async (paper) => {
    setProcessing(true);
    try {
      await updateDoc(doc(db, "papers", paper.id), {
        status:     "Approved",
        reviewedBy: me.uid,
        reviewedAt: new Date(),
      });
      setPapers(prev => prev.map(p => p.id === paper.id ? { ...p, status: "Approved" } : p));
      if (viewPaper?.id === paper.id) setViewPaper(prev => ({ ...prev, status: "Approved" }));
      showToast("Paper approved successfully.");
    } catch (e) {
      console.error(e);
      showToast("Failed to approve. Try again.", "error");
    } finally {
      setProcessing(false); }
  };

  const confirmReject = async () => {
    if (!rejectNote.trim()) { alert("Please enter a rejection reason."); return; }
    setRejecting(true);
    try {
      await updateDoc(doc(db, "papers", rejectTarget.id), {
        status:     "Rejected",
        reviewedBy: me.uid,
        reviewedAt: new Date(),
        reviewNote: rejectNote.trim(),
      });
      setPapers(prev => prev.map(p => p.id === rejectTarget.id ? { ...p, status: "Rejected", reviewNote: rejectNote.trim() } : p));
      if (viewPaper?.id === rejectTarget.id) setViewPaper(prev => ({ ...prev, status: "Rejected", reviewNote: rejectNote.trim() }));
      setRejectTarget(null);
      setRejectNote("");
      showToast("Paper rejected.");
    } catch (e) {
      console.error(e);
      showToast("Failed to reject. Try again.", "error");
    } finally {
      setRejecting(false);
    }
  };

  // Derived
  const uniqueDepts = [...new Set(papers.map(p => p.department).filter(Boolean))].sort();
  const uniqueSubs  = [...new Set(papers.map(p => p.subject).filter(Boolean))].sort();
  const uniqueExams = [...new Set(papers.map(p => p.examType).filter(Boolean))].sort();

  const filtered = papers.filter(p =>
    p.status === activeTab &&
    (!deptFilter || p.department === deptFilter) &&
    (!subFilter  || p.subject    === subFilter)  &&
    (!examFilter || p.examType   === examFilter)
  );

  const counts = {
    Generated: papers.filter(p => p.status === "Generated").length,
    Approved:  papers.filter(p => p.status === "Approved").length,
    Rejected:  papers.filter(p => p.status === "Rejected").length,
  };

  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1300px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: 0 }}>📋 Approve Papers</h1>
            <p style={{ color: "#64748b", fontSize: "14px", marginTop: "6px" }}>
              Review generated question papers before they are finalised.
            </p>
          </div>
          <button onClick={fetchPapers} style={{ ...inp, cursor: "pointer" }}>🔄 Refresh</button>
        </div>

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, repeat(3,1fr))", gap: "12px", marginBottom: "24px" }}>
          {[
            { key: "Generated", label: "Pending Review", icon: "⏳", color: "#a5b4fc" },
            { key: "Approved",  label: "Approved",       icon: "✅", color: "#6ee7b7" },
            { key: "Rejected",  label: "Rejected",       icon: "❌", color: "#fca5a5" },
          ].map(({ key, label, icon, color }) => (
            <div key={key} onClick={() => setActiveTab(key)}
              style={{ ...card, padding: "18px 22px", display: "flex", alignItems: "center", gap: "14px", cursor: "pointer", transition: "all 0.15s",
                border: activeTab === key ? `1px solid ${color}55` : "1px solid rgba(255,255,255,0.1)",
                background: activeTab === key ? `${color}12` : "rgba(255,255,255,0.05)" }}>
              <span style={{ fontSize: "24px" }}>{icon}</span>
              <div>
                <p style={{ margin: 0, fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</p>
                <p style={{ margin: "4px 0 0", fontSize: "28px", fontWeight: "800", color, lineHeight: 1 }}>
                  {loading ? "…" : counts[key]}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: "4px", background: "rgba(255,255,255,0.04)", borderRadius: "12px", padding: "4px", width: "fit-content", marginBottom: "18px" }}>
          {["Generated", "Approved", "Rejected"].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ padding: "8px 20px", borderRadius: "9px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: "700",
                background: activeTab === tab ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "transparent",
                color: activeTab === tab ? "#fff" : "#64748b",
                boxShadow: activeTab === tab ? "0 4px 12px rgba(99,102,241,0.35)" : "none",
                display: "flex", alignItems: "center", gap: "8px" }}>
              {tab}
              <span style={{ padding: "1px 7px", borderRadius: "20px", fontSize: "11px",
                background: activeTab === tab ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)",
                color: activeTab === tab ? "#fff" : "#64748b" }}>
                {counts[tab]}
              </span>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap", alignItems: "center" }}>
          <select style={inp} value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
            <option value="">All Departments</option>
            {uniqueDepts.map(d => <option key={d} value={d}>{toTitleCase(d)}</option>)}
          </select>
          <select style={inp} value={subFilter} onChange={e => setSubFilter(e.target.value)}>
            <option value="">All Subjects</option>
            {uniqueSubs.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select style={inp} value={examFilter} onChange={e => setExamFilter(e.target.value)}>
            <option value="">All Exam Types</option>
            {uniqueExams.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
          <span style={{ fontSize: "13px", color: "#64748b" }}>{filtered.length} paper{filtered.length !== 1 ? "s" : ""}</span>
          {(deptFilter || subFilter || examFilter) && (
            <button onClick={() => { setDeptFilter(""); setSubFilter(""); setExamFilter(""); }}
              style={{ padding: "9px 14px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>
              ✕ Clear
            </button>
          )}
        </div>

        {/* Table */}
        <div style={{ ...card, overflow: "hidden" }}>
          {loading ? (
            <div style={{ padding: "60px", textAlign: "center", color: "#64748b" }}>⏳ Loading papers…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px", textAlign: "center" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>{activeTab === "Generated" ? "🎉" : "📭"}</div>
              <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
                {activeTab === "Generated" ? "All caught up! No papers waiting for review." : `No ${activeTab.toLowerCase()} papers.`}
              </p>
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "rgba(99,102,241,0.15)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  {["Paper ID", "Subject", "Department", "Semester", "Exam Type", "Marks", "Created By", "Date", "Status", "Actions"].map(h => (
                    <th key={h} style={{ padding: "11px 14px", textAlign: "left", color: "#94a3b8", fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((paper, idx) => {
                  const ss = STATUS_STYLE[paper.status] || STATUS_STYLE.Generated;
                  return (
                    <tr key={paper.id}
                      style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)", transition: "background 0.15s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(99,102,241,0.07)"}
                      onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)"}>
                      <td style={{ padding: "11px 14px", color: "#a5b4fc", fontWeight: "600", fontFamily: "monospace", fontSize: "12px", whiteSpace: "nowrap" }}>
                        {paper.paperId || "—"}
                        {isGrouped(paper) && <span style={{ marginLeft: "5px", fontSize: "9px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "4px", padding: "1px 5px", color: "#a5b4fc" }}>OR</span>}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#e2e8f0", fontWeight: "600" }}>{paper.subject || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", fontSize: "12px" }}>{toTitleCase(paper.department) || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", textAlign: "center" }}>{paper.semester || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8" }}>{paper.examType || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#e2e8f0", fontWeight: "700", textAlign: "center" }}>{paper.totalMarks ?? "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#64748b", fontSize: "12px" }}>{paper.createdByName || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#64748b", fontSize: "12px", whiteSpace: "nowrap" }}>{formatDate(paper.createdAt)}</td>
                      <td style={{ padding: "11px 14px" }}>
                        <span style={{ padding: "3px 10px", borderRadius: "20px", fontSize: "10px", fontWeight: "700", background: ss.bg, color: ss.color, border: `1px solid ${ss.border}` }}>
                          {paper.status}
                        </span>
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button onClick={() => setViewPaper(paper)}
                            style={{ padding: "5px 11px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "7px", color: "#a5b4fc", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                            👁 View
                          </button>
                          {paper.status === "Generated" && <>
                            <button onClick={() => approvePaper(paper)} disabled={processing}
                              style={{ padding: "5px 11px", background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)", borderRadius: "7px", color: "#6ee7b7", fontSize: "11px", fontWeight: "700", cursor: processing ? "not-allowed" : "pointer" }}>
                              ✓
                            </button>
                            <button onClick={() => { setRejectTarget(paper); setRejectNote(""); }}
                              style={{ padding: "5px 11px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "7px", color: "#fca5a5", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>
                              ✕
                            </button>
                          </>}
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

      {/* ── View Modal ── */}
      {viewPaper && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => setViewPaper(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "16px", width: "100%", maxWidth: "860px", maxHeight: "88vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>

            {/* Modal header */}
            <div style={{ padding: "20px 24px", borderBottom: "1px solid rgba(255,255,255,0.1)", position: "sticky", top: 0, background: "#0d1b4b", zIndex: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#f1f5f9" }}>{viewPaper.paperTitle || "Question Paper"}</h2>
                <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: "12px" }}>ID: {viewPaper.paperId} · By {viewPaper.createdByName || "—"}</p>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                {viewPaper.status === "Generated" && <>
                  <button onClick={() => { approvePaper(viewPaper); }} disabled={processing}
                    style={{ padding: "8px 16px", background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)", borderRadius: "8px", color: "#6ee7b7", fontSize: "13px", fontWeight: "700", cursor: processing ? "not-allowed" : "pointer" }}>
                    ✓ Approve
                  </button>
                  <button onClick={() => { setRejectTarget(viewPaper); setRejectNote(""); }}
                    style={{ padding: "8px 16px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", borderRadius: "8px", color: "#fca5a5", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}>
                    ✕ Reject
                  </button>
                </>}
                <button onClick={() => setViewPaper(null)}
                  style={{ padding: "8px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: "#94a3b8", fontSize: "14px", cursor: "pointer" }}>✕</button>
              </div>
            </div>

            {/* Meta */}
            <div style={{ padding: "14px 24px", display: "flex", gap: "24px", flexWrap: "wrap", background: "rgba(99,102,241,0.08)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              {[
                ["Department", toTitleCase(viewPaper.department)],
                ["Semester",   semLabel(viewPaper.semester)],
                ["Subject",    viewPaper.subject],
                ["Exam Type",  viewPaper.examType],
                ["Date",       viewPaper.examDate],
                ["Time",       viewPaper.examTime],
                ["Total Marks",viewPaper.totalMarks],
                ["Status",     viewPaper.status],
              ].map(([label, value]) => (
                <div key={label}>
                  <div style={{ color: "#64748b", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
                  <div style={{ color: label === "Status" ? (STATUS_STYLE[value]?.color || "#e2e8f0") : "#e2e8f0", fontSize: "13px", fontWeight: "600", marginTop: "2px" }}>{value || "—"}</div>
                </div>
              ))}
            </div>

            {/* Rejection note if any */}
            {viewPaper.reviewNote && (
              <div style={{ margin: "16px 24px 0", padding: "12px 16px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "10px" }}>
                <p style={{ margin: "0 0 4px", fontSize: "11px", fontWeight: "700", color: "#f87171", textTransform: "uppercase", letterSpacing: "0.06em" }}>Rejection Note</p>
                <p style={{ margin: 0, fontSize: "13px", color: "#fca5a5" }}>{viewPaper.reviewNote}</p>
              </div>
            )}

            {/* Questions */}
            <div style={{ padding: "20px 24px" }}>
              {!viewPaper.questions || viewPaper.questions.length === 0 ? (
                <p style={{ color: "#64748b", fontSize: "14px" }}>No questions found for this paper.</p>
              ) : isGrouped(viewPaper) ? (
                viewPaper.questions.map((g, gi) => (
                  <div key={gi} style={{ marginBottom: "24px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "12px", overflow: "hidden" }}>
                    <div style={{ padding: "10px 16px", background: "rgba(99,102,241,0.12)", borderBottom: "1px solid rgba(99,102,241,0.2)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ padding: "3px 12px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: "6px", color: "#fff", fontSize: "12px", fontWeight: "700" }}>{g.groupLabel}</span>
                      <span style={{ color: "#94a3b8", fontSize: "12px" }}>{g.eachMarks} marks per sub-question</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: 0 }}>
                      <div style={{ padding: "14px", borderRight: "1px solid rgba(255,255,255,0.07)" }}>
                        <div style={{ color: "#a5b4fc", fontWeight: "700", fontSize: "13px", marginBottom: "8px" }}>{g.questionNoA})</div>
                        {g.sideA.map((sq, si) => (
                          <div key={si} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "6px 0", borderBottom: si < g.sideA.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                            <span style={{ fontSize: "12px", color: "#e2e8f0", lineHeight: 1.5 }}>
                              <strong style={{ color: "#94a3b8", marginRight: "5px" }}>{sq.subLabel}</strong>{sq.question}
                            </span>
                            <span style={{ ...levelColor(sq.level), padding: "2px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: "600", whiteSpace: "nowrap", marginLeft: "8px", flexShrink: 0 }}>{sq.level || "—"}</span>
                          </div>
                        ))}
                      </div>
                      <div style={{ position: "relative" }}>
                        <div style={{ position: "absolute", left: "-18px", top: "50%", transform: "translateY(-50%)", background: "#0d1b4b", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "20px", padding: "4px 8px", color: "#6366f1", fontSize: "11px", fontWeight: "800", zIndex: 2 }}>OR</div>
                        <div style={{ padding: "14px" }}>
                          <div style={{ color: "#a5b4fc", fontWeight: "700", fontSize: "13px", marginBottom: "8px" }}>{g.questionNoB})</div>
                          {g.sideB.map((sq, si) => (
                            <div key={si} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "6px 0", borderBottom: si < g.sideB.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                              <span style={{ fontSize: "12px", color: "#e2e8f0", lineHeight: 1.5 }}>
                                <strong style={{ color: "#94a3b8", marginRight: "5px" }}>{sq.subLabel}</strong>{sq.question}
                              </span>
                              <span style={{ ...levelColor(sq.level), padding: "2px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: "600", whiteSpace: "nowrap", marginLeft: "8px", flexShrink: 0 }}>{sq.level || "—"}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                // Legacy flat format
                (() => {
                  const bySection = {};
                  (viewPaper.questions || []).forEach(q => { if (!bySection[q.section]) bySection[q.section] = []; bySection[q.section].push(q); });
                  return Object.entries(bySection).map(([sec, qs], sIdx) => (
                    <div key={sec} style={{ marginBottom: "20px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                        <div style={{ padding: "4px 12px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: "8px", color: "#fff", fontSize: "13px", fontWeight: "700" }}>Section {sec}</div>
                      </div>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                        <thead>
                          <tr style={{ background: "rgba(255,255,255,0.05)" }}>
                            {["Q.No", "Question", "Marks", "CO", "Level"].map(h => (
                              <th key={h} style={{ padding: "8px 12px", textAlign: h === "Question" ? "left" : "center", color: "#94a3b8", fontSize: "11px", fontWeight: "700", textTransform: "uppercase", border: "1px solid rgba(255,255,255,0.07)" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {qs.map((q, i) => (
                            <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)" }}>
                              <td style={{ padding: "8px 12px", textAlign: "center", color: "#a5b4fc", fontWeight: "600", border: "1px solid rgba(255,255,255,0.07)" }}>Q{sIdx + 1}{String.fromCharCode(97 + i)}</td>
                              <td style={{ padding: "8px 12px", color: "#e2e8f0", border: "1px solid rgba(255,255,255,0.07)" }}>{q.question}</td>
                              <td style={{ padding: "8px 12px", textAlign: "center", color: "#a5b4fc", fontWeight: "700", border: "1px solid rgba(255,255,255,0.07)" }}>{q.marks}</td>
                              <td style={{ padding: "8px 12px", textAlign: "center", color: "#94a3b8", border: "1px solid rgba(255,255,255,0.07)" }}>{q.co || "—"}</td>
                              <td style={{ padding: "8px 12px", textAlign: "center", border: "1px solid rgba(255,255,255,0.07)" }}>
                                <span style={{ ...levelColor(q.level), padding: "2px 8px", borderRadius: "20px", fontSize: "11px", fontWeight: "600" }}>{q.level || "—"}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Reject Modal ── */}
      {rejectTarget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => !rejecting && setRejectTarget(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "16px", width: "100%", maxWidth: "480px", padding: "28px", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: "17px", fontWeight: "700", color: "#f1f5f9" }}>Reject Paper</h3>
            <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 6px" }}>
              <strong style={{ color: "#e2e8f0" }}>{rejectTarget.paperTitle || rejectTarget.paperId}</strong>
            </p>
            <p style={{ color: "#64748b", fontSize: "12px", margin: "0 0 16px" }}>The staff member will see this note. Be specific about what needs to change.</p>
            <textarea
              placeholder="e.g. Question bank is too small for Difficult level — please add more questions and regenerate."
              value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={4}
              style={{ width: "100%", padding: "12px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", color: "#e2e8f0", fontSize: "13px", outline: "none", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit" }} />
            <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
              <button onClick={() => setRejectTarget(null)} disabled={rejecting}
                style={{ flex: 1, padding: "11px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={confirmReject} disabled={rejecting || !rejectNote.trim()}
                style={{ flex: 2, padding: "11px", background: rejecting || !rejectNote.trim() ? "rgba(239,68,68,0.3)" : "linear-gradient(135deg,#ef4444,#dc2626)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: rejecting || !rejectNote.trim() ? "not-allowed" : "pointer" }}>
                {rejecting ? "Rejecting…" : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        select option{background:#0d1b4b;color:#e2e8f0}
        input::placeholder,textarea::placeholder{color:#475569}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
        @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </div>
  );
}