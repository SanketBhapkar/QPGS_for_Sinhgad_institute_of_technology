import { useEffect, useState, useCallback } from "react";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};

const STATUS = {
  pending:  { bg: "rgba(245,158,11,0.15)",  color: "#fde68a", border: "rgba(245,158,11,0.35)",  label: "Pending",  icon: "⏳" },
  approved: { bg: "rgba(16,185,129,0.15)",  color: "#6ee7b7", border: "rgba(16,185,129,0.35)", label: "Approved", icon: "✓" },
  rejected: { bg: "rgba(239,68,68,0.15)",   color: "#fca5a5", border: "rgba(239,68,68,0.35)",  label: "Rejected", icon: "✕" },
};

// FIX: Firestore stores "Level of que" field with values Easy/Medium/Difficult
const LEVEL_STYLE = {
  Easy:      { bg: "rgba(16,185,129,0.15)", color: "#6ee7b7" },
  Medium:    { bg: "rgba(245,158,11,0.15)", color: "#fde68a" },
  Difficult: { bg: "rgba(239,68,68,0.15)",  color: "#fca5a5" },
};

const Shimmer = ({ w = "100%", h = "14px", radius = "6px" }) => (
  <div style={{ width: w, height: h, borderRadius: radius, background: "linear-gradient(90deg,rgba(255,255,255,0.04) 25%,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.6s infinite", flexShrink: 0 }} />
);

const inp = {
  padding: "9px 14px", background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px",
  color: "#e2e8f0", fontSize: "13px", outline: "none",
};

export default function MySubmissions() {
  const me = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [activeTab,   setActiveTab]   = useState("all");
  const [search,      setSearch]      = useState("");
  const [expanded,    setExpanded]    = useState(null);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      let snap;
      try {
        snap = await getDocs(query(
          collection(db, "questionRequests"),
          where("submittedBy", "==", me.uid),
          orderBy("submittedAt", "desc")
        ));
      } catch {
        // Fallback if composite index not ready yet
        snap = await getDocs(query(
          collection(db, "questionRequests"),
          where("submittedBy", "==", me.uid)
        ));
      }
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => (b.submittedAt?.seconds ?? 0) - (a.submittedAt?.seconds ?? 0));
      setSubmissions(docs);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [me.uid]);

  useEffect(() => {
    if (!me.loading && me.uid) fetchSubmissions();
  }, [me.loading, me.uid, fetchSubmissions]);

  const counts = {
    all:      submissions.length,
    pending:  submissions.filter(s => s.status === "pending").length,
    approved: submissions.filter(s => s.status === "approved").length,
    rejected: submissions.filter(s => s.status === "rejected").length,
  };

  const filtered = submissions.filter(s => {
    const matchTab    = activeTab === "all" || s.status === activeTab;
    const matchSearch = !search.trim() ||
      s.question?.toLowerCase().includes(search.toLowerCase()) ||
      s.subject?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const formatDate = (ts) =>
    ts?.seconds ? new Date(ts.seconds * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

  // FIX: me.loading guard — prevents rendering before auth resolves
  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1100px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: "0 0 6px" }}>📋 My Submissions</h1>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>Track the review status of your uploaded questions.</p>
          </div>
          <button onClick={fetchSubmissions} style={{ ...inp, cursor: "pointer" }}>🔄 Refresh</button>
        </div>

        {/* Summary cards */}
        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap: "12px", marginBottom: "24px" }}>
          {[
            { key: "all",      label: "Total",    icon: "📋", color: "#a5b4fc" },
            { key: "pending",  label: "Pending",  icon: "⏳", color: "#fde68a" },
            { key: "approved", label: "Approved", icon: "✓",  color: "#6ee7b7" },
            { key: "rejected", label: "Rejected", icon: "✕",  color: "#fca5a5" },
          ].map(({ key, label, icon, color }) => (
            <div key={key} onClick={() => setActiveTab(key)}
              style={{ ...card, padding: "16px 20px", cursor: "pointer", display: "flex", alignItems: "center", gap: "12px",
                border: activeTab === key ? `1px solid ${color}55` : "1px solid rgba(255,255,255,0.1)",
                background: activeTab === key ? `${color}12` : "rgba(255,255,255,0.05)",
                transition: "all 0.15s" }}>
              <span style={{ fontSize: "20px" }}>{icon}</span>
              <div>
                <p style={{ margin: 0, fontSize: "10px", color: "#64748b", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</p>
                <p style={{ margin: "3px 0 0", fontSize: "24px", fontWeight: "800", color, lineHeight: 1 }}>
                  {loading ? <Shimmer w="32px" h="22px" radius="5px" /> : counts[key]}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Tab bar + search */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "4px", background: "rgba(255,255,255,0.04)", borderRadius: "12px", padding: "4px" }}>
            {["all", "pending", "approved", "rejected"].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                style={{ padding: "7px 18px", borderRadius: "9px", border: "none", cursor: "pointer", fontSize: "12px", fontWeight: "700",
                  background: activeTab === tab ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "transparent",
                  color: activeTab === tab ? "#fff" : "#64748b",
                  boxShadow: activeTab === tab ? "0 4px 12px rgba(99,102,241,0.35)" : "none",
                  textTransform: "capitalize" }}>
                {tab} {!loading && <span style={{ opacity: 0.7 }}>({counts[tab]})</span>}
              </button>
            ))}
          </div>
          <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
            <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#64748b", fontSize: "13px" }}>🔍</span>
            <input type="text" placeholder="Search questions or subjects…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inp, paddingLeft: "34px", width: "100%", boxSizing: "border-box" }} />
          </div>
          <span style={{ fontSize: "13px", color: "#64748b", whiteSpace: "nowrap" }}>
            {loading ? "…" : `${filtered.length} result${filtered.length !== 1 ? "s" : ""}`}
          </span>
        </div>

        {/* Rejected info banner */}
        {!loading && activeTab === "rejected" && counts.rejected > 0 && (
          <div style={{ padding: "12px 16px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "10px", fontSize: "13px", color: "#fca5a5", marginBottom: "14px", display: "flex", gap: "10px" }}>
            <span>💡</span>
            <span>Rejected questions can be fixed and re-uploaded via <strong>Upload Questions</strong>. Use the review notes below as guidance.</span>
          </div>
        )}

        {/* Table */}
        <div style={{ ...card, overflow: "hidden" }}>
          {loading ? (
            <div style={{ padding: "24px" }}>
              {Array(5).fill(0).map((_, i) => (
                <div key={i} style={{ padding: "14px 0", borderBottom: i < 4 ? "1px solid rgba(255,255,255,0.06)" : "none", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                    <Shimmer w="70%" h="13px" />
                    <Shimmer w="60px" h="22px" radius="20px" />
                  </div>
                  <Shimmer w="40%" h="10px" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "60px", textAlign: "center" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>
                {submissions.length === 0 ? "📤" : "🔍"}
              </div>
              <p style={{ color: "#64748b", fontSize: "14px", margin: "0 0 6px" }}>
                {submissions.length === 0 ? "No submissions yet." : "No questions match your filters."}
              </p>
              {submissions.length === 0 && (
                <p style={{ color: "#475569", fontSize: "12px", margin: 0 }}>
                  Use <strong style={{ color: "#a5b4fc" }}>Upload Questions</strong> to submit questions for review.
                </p>
              )}
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "rgba(99,102,241,0.15)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  {["#", "Question", "Subject", "Dept", "Sem", "Marks", "Level", "Submitted", "Status"].map(h => (
                    <th key={h} style={{ padding: "11px 14px", textAlign: "left", color: "#94a3b8", fontSize: "10px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, idx) => {
                  const st         = STATUS[s.status] || STATUS.pending;
                  // FIX: read "Level of que" field — that's what Firestore stores, not "level"
                  const levelValue = s["Level of que"] || s.level || "";
                  const ls         = LEVEL_STYLE[levelValue] || {};
                  const isExpanded = expanded === s.id;
                  const hasNote    = s.status === "rejected" && s.reviewNote;

                  return [
                    <tr key={s.id}
                      onClick={() => hasNote && setExpanded(isExpanded ? null : s.id)}
                      style={{ borderBottom: isExpanded ? "none" : "1px solid rgba(255,255,255,0.05)", background: isExpanded ? "rgba(239,68,68,0.06)" : idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)", cursor: hasNote ? "pointer" : "default", transition: "background 0.15s" }}
                      onMouseEnter={e => { if (!isExpanded) e.currentTarget.style.background = "rgba(99,102,241,0.06)"; }}
                      onMouseLeave={e => { if (!isExpanded) e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)"; }}>
                      <td style={{ padding: "11px 14px", color: "#475569", fontSize: "11px" }}>{idx + 1}</td>
                      <td style={{ padding: "11px 14px", maxWidth: "280px" }}>
                        <div style={{ color: "#e2e8f0", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {s.question}
                        </div>
                        {hasNote && (
                          <div style={{ marginTop: "4px", fontSize: "11px", color: "#f87171", fontWeight: "600" }}>
                            {isExpanded ? "▲ Hide review note" : "▼ View review note"}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#a5b4fc", fontWeight: "600", whiteSpace: "nowrap" }}>{s.subject || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", fontSize: "12px" }}>{s.department || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", textAlign: "center" }}>
                        {s.semester ? `Semester ${s.semester}` : "—"}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#e2e8f0", fontWeight: "700", textAlign: "center" }}>{s.marks ?? "—"}</td>
                      <td style={{ padding: "11px 14px" }}>
                        {/* FIX: use levelValue which reads "Level of que" from Firestore */}
                        {levelValue ? (
                          <span style={{ padding: "3px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: "600", background: ls.bg, color: ls.color }}>
                            {levelValue}
                          </span>
                        ) : "—"}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#64748b", fontSize: "11px", whiteSpace: "nowrap" }}>
                        {formatDate(s.submittedAt)}
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        <span style={{ padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", background: st.bg, color: st.color, border: `1px solid ${st.border}`, whiteSpace: "nowrap" }}>
                          {st.icon} {st.label}
                        </span>
                      </td>
                    </tr>,

                    isExpanded && hasNote && (
                      <tr key={`${s.id}-note`} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: "rgba(239,68,68,0.06)" }}>
                        <td />
                        <td colSpan={8} style={{ padding: "0 14px 14px" }}>
                          <div style={{ padding: "12px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "10px" }}>
                            <p style={{ margin: "0 0 4px", fontSize: "11px", fontWeight: "700", color: "#f87171", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                              Review Note from Admin
                            </p>
                            <p style={{ margin: 0, fontSize: "13px", color: "#fca5a5", lineHeight: 1.6 }}>{s.reviewNote}</p>
                            {s.reviewedAt?.seconds && (
                              <p style={{ margin: "6px 0 0", fontSize: "11px", color: "#64748b" }}>
                                Reviewed on {formatDate(s.reviewedAt)}
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  ];
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        @keyframes spin{to{transform:rotate(360deg)}}
        select option{background:#0d1b4b;color:#e2e8f0}
        input::placeholder{color:#475569}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
      `}</style>
    </div>
  );
}