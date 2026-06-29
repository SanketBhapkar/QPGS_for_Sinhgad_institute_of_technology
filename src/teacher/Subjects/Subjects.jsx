import { useEffect, useState, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};

const LEVEL_COLORS = {
  Easy:      { bg: "rgba(16,185,129,0.15)", color: "#6ee7b7" },
  Medium:    { bg: "rgba(245,158,11,0.15)", color: "#fde68a" },
  Difficult: { bg: "rgba(239,68,68,0.15)",  color: "#fca5a5" },
};

const Shimmer = ({ w = "100%", h = "14px", radius = "6px" }) => (
  <div style={{ width: w, height: h, borderRadius: radius, background: "linear-gradient(90deg,rgba(255,255,255,0.04) 25%,rgba(255,255,255,0.1) 50%,rgba(255,255,255,0.04) 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.6s infinite", flexShrink: 0 }} />
);

const SubjectCardSkeleton = () => (
  <div style={{ ...card, padding: "22px", display: "flex", flexDirection: "column", gap: "14px" }}>
    <div style={{ display: "flex", justifyContent: "space-between" }}>
      <Shimmer w="45%" h="16px" />
      <Shimmer w="50px" h="22px" radius="20px" />
    </div>
    <Shimmer w="30%" h="10px" />
    <div style={{ display: "flex", gap: "8px" }}>
      {["Easy","Medium","Difficult"].map(l => <Shimmer key={l} w="100%" h="48px" radius="10px" />)}
    </div>
    <Shimmer w="100%" h="6px" radius="3px" />
    <div style={{ display: "flex", gap: "8px" }}>
      <Shimmer w="80px" h="22px" radius="6px" />
      <Shimmer w="80px" h="22px" radius="6px" />
    </div>
  </div>
);

export default function Subjects() {
  const me       = useAuth();
  const navigate = useNavigate();

  const [subjectData, setSubjectData] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const isPrivileged = me.role === "admin" || me.role === "hod";
      const snap = await getDocs(collection(db, "questions"));
      const all  = snap.docs.map(d => d.data());

      const subjects = isPrivileged
        ? [...new Set(all.map(q => q.Subject).filter(Boolean))]
        : (me.assignedSubjects || []);

      const data = subjects.map(subject => {
        const qs = all.filter(q => q.Subject === subject);

        // FIX: use "Level of que" — that's the actual Firestore field name
        const easy      = qs.filter(q => q["Level of que"] === "Easy").length;
        const medium    = qs.filter(q => q["Level of que"] === "Medium").length;
        const difficult = qs.filter(q => q["Level of que"] === "Difficult").length;
        const total     = qs.length;

        const cos  = [...new Set(qs.map(q => q.CO).filter(Boolean))].sort();
        // FIX: sort semesters numerically — Firestore stores "5" not "V"
        const sems = [...new Set(qs.map(q => String(q.Semester)).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
        const dept = qs[0]?.Department || "";

        return { subject, total, easy, medium, difficult, cos, sems, dept };
      });

      data.sort((a, b) => b.total - a.total);
      setSubjectData(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [me.role, me.assignedSubjects]);

  useEffect(() => {
    if (!me.loading && me.uid) fetchData();
  }, [me.loading, me.uid, fetchData]);

  const filtered = subjectData.filter(s =>
    !search.trim() ||
    s.subject.toLowerCase().includes(search.toLowerCase()) ||
    s.dept.toLowerCase().includes(search.toLowerCase())
  );

  const totalQuestions = subjectData.reduce((sum, s) => sum + s.total, 0);
  const noSubjects     = (me.assignedSubjects || []).length === 0 && me.role === "staff";

  // FIX: me.loading guard — prevents rendering before auth resolves
  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(16,185,129,0.08) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1100px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: "0 0 6px" }}>📘 My Subjects</h1>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
              {loading ? "Loading…" : `${subjectData.length} subject${subjectData.length !== 1 ? "s" : ""} · ${totalQuestions} questions in bank`}
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ position: "relative" }}>
              <span style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "#64748b", fontSize: "13px" }}>🔍</span>
              <input type="text" placeholder="Search subjects…" value={search} onChange={e => setSearch(e.target.value)}
                style={{ padding: "9px 14px 9px 34px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#e2e8f0", fontSize: "13px", outline: "none", width: "200px" }} />
            </div>
            <button onClick={fetchData}
              style={{ padding: "9px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#e2e8f0", fontSize: "13px", cursor: "pointer", outline: "none" }}>
              🔄
            </button>
          </div>
        </div>

        {/* No subjects banner */}
        {noSubjects && (
          <div style={{ padding: "14px 18px", background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: "12px", fontSize: "13px", color: "#fde068", marginBottom: "24px", display: "flex", gap: "10px" }}>
            ⚠️ No subjects have been assigned to your account yet. Contact your admin to get access.
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: "18px" }}>
            {Array(6).fill(0).map((_, i) => <SubjectCardSkeleton key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ ...card, padding: "60px", textAlign: "center" }}>
            <div style={{ fontSize: "40px", marginBottom: "14px" }}>📭</div>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>
              {subjectData.length === 0 ? "No subjects found." : "No subjects match your search."}
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))", gap: "18px" }}>
            {filtered.map(s => {
              const pctEasy      = s.total ? Math.round((s.easy      / s.total) * 100) : 0;
              const pctMedium    = s.total ? Math.round((s.medium    / s.total) * 100) : 0;
              const pctDifficult = s.total ? Math.round((s.difficult / s.total) * 100) : 0;
              const hasCoverage  = s.total > 0;

              return (
                <div key={s.subject} style={{ ...card, padding: "22px", display: "flex", flexDirection: "column", gap: "14px", transition: "border-color 0.15s, transform 0.15s" }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(99,102,241,0.35)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.transform = "translateY(0)"; }}>

                  {/* Subject name + total badge */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                    <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "#f1f5f9", lineHeight: 1.4 }}>{s.subject}</h3>
                    <span style={{ padding: "3px 10px", background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "20px", fontSize: "11px", color: "#a5b4fc", fontWeight: "700", flexShrink: 0 }}>
                      {s.total} Q
                    </span>
                  </div>

                  {/* Dept + sem tags */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                    {s.dept && (
                      <span style={{ padding: "2px 9px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "20px", fontSize: "10px", color: "#64748b", fontWeight: "600" }}>
                        {s.dept.split(" ")[0]}
                      </span>
                    )}
                    {/* FIX: "Semester 5" format — consistent with rest of app */}
                    {s.sems.map(sem => (
                      <span key={sem} style={{ padding: "2px 9px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "20px", fontSize: "10px", color: "#64748b", fontWeight: "600" }}>
                        Semester {sem}
                      </span>
                    ))}
                  </div>

                  {/* Difficulty tiles */}
                  <div style={{ display: "grid", gridTemplateColumns: "var(--grid-3, 1fr 1fr 1fr)", gap: "8px" }}>
                    {[["Easy", s.easy, pctEasy], ["Medium", s.medium, pctMedium], ["Difficult", s.difficult, pctDifficult]].map(([lvl, count, pct]) => {
                      const lc = LEVEL_COLORS[lvl];
                      return (
                        <div key={lvl} style={{ background: lc.bg, border: `1px solid ${lc.color}33`, borderRadius: "10px", padding: "10px", textAlign: "center" }}>
                          <p style={{ margin: "0 0 3px", fontSize: "18px", fontWeight: "800", color: lc.color, lineHeight: 1 }}>{count}</p>
                          <p style={{ margin: "0 0 5px", fontSize: "10px", color: lc.color, fontWeight: "600", opacity: 0.8 }}>{lvl}</p>
                          <p style={{ margin: 0, fontSize: "10px", color: lc.color, opacity: 0.6 }}>{pct}%</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Stacked progress bar */}
                  {hasCoverage && (
                    <div style={{ height: "5px", borderRadius: "3px", overflow: "hidden", display: "flex", gap: "1px" }}>
                      {pctEasy      > 0 && <div style={{ flex: pctEasy,      background: "#6ee7b7" }} />}
                      {pctMedium    > 0 && <div style={{ flex: pctMedium,    background: "#fde68a" }} />}
                      {pctDifficult > 0 && <div style={{ flex: pctDifficult, background: "#fca5a5" }} />}
                    </div>
                  )}

                  {/* CO tags */}
                  {s.cos.length > 0 && (
                    <div>
                      <p style={{ margin: "0 0 6px", fontSize: "10px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>CO Coverage</p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                        {s.cos.slice(0, 8).map(co => (
                          <span key={co} style={{ padding: "2px 8px", background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.22)", borderRadius: "5px", fontSize: "11px", color: "#818cf8", fontWeight: "600" }}>{co}</span>
                        ))}
                        {s.cos.length > 8 && (
                          <span style={{ padding: "2px 8px", background: "rgba(255,255,255,0.05)", borderRadius: "5px", fontSize: "11px", color: "#475569" }}>+{s.cos.length - 8} more</span>
                        )}
                      </div>
                    </div>
                  )}

                  {!hasCoverage && (
                    <p style={{ margin: 0, fontSize: "12px", color: "#475569", fontStyle: "italic" }}>
                      No questions in bank yet. Upload some to get started.
                    </p>
                  )}

                  {/* FIX: Added Generate Paper button — was in the plan but missing from original */}
                  <div style={{ display: "flex", gap: "8px", paddingTop: "4px", borderTop: "1px solid rgba(255,255,255,0.06)", marginTop: "2px" }}>
                    <button
                      onClick={() => navigate("/generate-paper", { state: { template: { subject: s.subject, department: s.dept, semester: s.sems[0] || "" } } })}
                      style={{ flex: 1, padding: "8px", background: "linear-gradient(135deg,rgba(99,102,241,0.3),rgba(139,92,246,0.25))", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "8px", color: "#c4b5fd", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>
                      ⚡ Generate Paper
                    </button>
                    <button onClick={() => navigate("/view-questions", { state: { subject: s.subject } })}
                      style={{ flex: 1, padding: "8px", background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.25)", borderRadius: "8px", color: "#a5b4fc", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                      📋 View
                    </button>
                    <button onClick={() => navigate("/upload-questions")}
                      style={{ padding: "8px 12px", background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "8px", color: "#6ee7b7", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                      📤
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
        @keyframes spin{to{transform:rotate(360deg)}}
        input::placeholder{color:#475569}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
      `}</style>
    </div>
  );
}