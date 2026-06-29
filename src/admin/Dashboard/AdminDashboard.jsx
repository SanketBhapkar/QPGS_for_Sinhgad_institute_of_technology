import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, limit, getCountFromServer } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";

const card = {
  background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
  borderRadius:"16px", backdropFilter:"blur(16px)", boxShadow:"0 8px 32px rgba(0,0,0,0.3)",
};

const Shimmer = ({ w = "100%", h = "14px", radius = "6px", style = {} }) => (
  <div style={{
    width: w, height: h, borderRadius: radius,
    background: "linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.04) 75%)",
    backgroundSize: "200% 100%",
    animation: "shimmer 1.6s infinite",
    flexShrink: 0,
    ...style,
  }} />
);

const StatCardSkeleton = () => (
  <div style={{ ...card, padding:"22px", background:"rgba(255,255,255,0.03)" }}>
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
      <div style={{ display:"flex", flexDirection:"column", gap:"10px", flex:1 }}>
        <Shimmer w="55%" h="10px" />
        <Shimmer w="40%" h="28px" radius="8px" />
      </div>
      <Shimmer w="36px" h="36px" radius="10px" style={{ marginLeft:"12px" }} />
    </div>
  </div>
);

const RowSkeleton = ({ last = false }) => (
  <div style={{ padding:"12px 0", borderBottom: last ? "none" : "1px solid rgba(255,255,255,0.06)" }}>
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:"12px" }}>
      <div style={{ flex:1, display:"flex", flexDirection:"column", gap:"7px" }}>
        <Shimmer w="75%" h="12px" />
        <Shimmer w="45%" h="10px" />
      </div>
      <Shimmer w="54px" h="22px" radius="20px" />
    </div>
  </div>
);

export default function AdminDashboard() {
  const me = useAuth();
  const [stats,   setStats]   = useState(null);
  const [pending, setPending] = useState([]);
  const [papers,  setPapers]  = useState([]);
  const [loading, setLoading] = useState(true);

  // ✅ Fix 1 — me.loading guard per handoff rule: every page waits for auth
  useEffect(() => {
    if (!me.loading) fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [uSnap, qSnap, rSnap, pRecentSnap, pCountSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "questions")),
        getDocs(collection(db, "questionRequests")),
        // Recent 5 papers for the list panel
        getDocs(query(collection(db, "papers"), orderBy("createdAt", "desc"), limit(5))),
        // ✅ Fix 2 — get true total paper count separately; pSnap.size was capped at 5 by limit()
        getCountFromServer(collection(db, "papers")),
      ]);

      const users    = uSnap.docs.map(d => d.data());
      const requests = rSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      setStats({
        staff:      users.filter(u => u.role === "staff").length,
        hods:       users.filter(u => u.role === "hod").length,
        questions:  qSnap.size,
        papers:     pCountSnap.data().count,   // ✅ Fix 2 — true total, not capped at 5
        pending:    requests.filter(r => r.status === "pending").length,
        unassigned: users.filter(u => u.role === "staff" && (!u.assignedSubjects || u.assignedSubjects.length === 0)).length,
      });
      setPending(requests.filter(r => r.status === "pending").slice(0, 5));
      setPapers(pRecentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const STAT_CARDS = stats ? [
    { label:"Total Staff",       value:stats.staff,      icon:"👨‍🏫", color:"#a5b4fc", accent:"rgba(99,102,241,0.15)"  },
    { label:"HODs",              value:stats.hods,       icon:"🎓",  color:"#fde68a", accent:"rgba(245,158,11,0.15)" },
    { label:"Questions in Bank", value:stats.questions,  icon:"📚",  color:"#6ee7b7", accent:"rgba(16,185,129,0.15)" },
    { label:"Papers Generated",  value:stats.papers,     icon:"📄",  color:"#c4b5fd", accent:"rgba(139,92,246,0.15)" },
    { label:"Pending Approval",  value:stats.pending,    icon:"⏳",  color:"#fde047", accent:"rgba(245,158,11,0.15)", urgent: stats.pending > 0 },
    { label:"Unassigned Staff",  value:stats.unassigned, icon:"⚠️",  color:"#f97316", accent:"rgba(249,115,22,0.15)", urgent: stats.unassigned > 0 },
  ] : [];

  // ✅ Fix 1 — early return spinner while auth resolves
  if (me.loading) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b", fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
      <div style={{ width:"32px", height:"32px", border:"3px solid rgba(99,102,241,0.3)", borderTop:"3px solid #6366f1", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", padding:"36px 32px", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0", position:"relative" }}>
      <div style={{ position:"fixed", top:"-10%", left:"-5%", width:"400px", height:"400px",
        background:"radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)", pointerEvents:"none", zIndex:0 }} />

      <div style={{ position:"relative", zIndex:1, maxWidth:"1200px", margin:"0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom:"32px" }}>
          <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:"0 0 6px", letterSpacing:"-0.02em" }}>
            👋 Welcome back, {me.name || "Admin"}
          </h1>
          <p style={{ color:"#64748b", fontSize:"14px", margin:0 }}>
            Here's what's happening across your institution today.
          </p>
        </div>

        {/* Stats grid */}
        <div style={{ display:"grid", gridTemplateColumns: "var(--grid-3, repeat(3,1fr))", gap:"14px", marginBottom:"28px" }}>
          {loading
            ? Array(6).fill(0).map((_, i) => <StatCardSkeleton key={i} />)
            : STAT_CARDS.map(({ label, value, icon, color, accent, urgent }) => (
              <div key={label} style={{ ...card, padding:"22px",
                border: urgent ? `1px solid ${color}44` : "1px solid rgba(255,255,255,0.1)",
                background: urgent ? accent : "rgba(255,255,255,0.05)" }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  <div>
                    <p style={{ margin:"0 0 6px", fontSize:"11px", color:"#64748b", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
                    <p style={{ margin:0, fontSize:"30px", fontWeight:"800", color, lineHeight:1 }}>{value}</p>
                  </div>
                  <span style={{ fontSize:"28px" }}>{icon}</span>
                </div>
              </div>
            ))
          }
        </div>

        <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>

          {/* Pending approvals */}
          <div style={{ ...card, padding:"22px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"16px" }}>
              <h2 style={{ margin:0, fontSize:"15px", fontWeight:"700", color:"#f1f5f9" }}>⏳ Pending Approvals</h2>
              <Link to="/admin/approve-questions" style={{ fontSize:"12px", color:"#a5b4fc", textDecoration:"none", fontWeight:"600" }}>View all →</Link>
            </div>
            {loading
              ? Array(3).fill(0).map((_, i) => <RowSkeleton key={i} last={i === 2} />)
              : pending.length === 0
                ? (
                  <div style={{ textAlign:"center", padding:"24px 0" }}>
                    <div style={{ fontSize:"32px", marginBottom:"8px" }}>🎉</div>
                    <p style={{ color:"#64748b", fontSize:"13px", margin:0 }}>All caught up! No pending questions.</p>
                  </div>
                )
                : pending.map((r, i) => (
                  <div key={r.id} style={{ padding:"10px 0", borderBottom: i < pending.length-1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:"10px" }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ margin:"0 0 3px", fontSize:"13px", color:"#e2e8f0", fontWeight:"600", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                          {r.question}
                        </p>
                        <p style={{ margin:0, fontSize:"11px", color:"#64748b" }}>
                          {r.subject} · {r.submittedByName}
                        </p>
                      </div>
                      <span style={{ padding:"3px 9px", borderRadius:"20px", fontSize:"10px", fontWeight:"700", flexShrink:0,
                        background:"rgba(245,158,11,0.15)", color:"#fde68a", border:"1px solid rgba(245,158,11,0.3)" }}>
                        Pending
                      </span>
                    </div>
                  </div>
                ))
            }
          </div>

          {/* Recent papers */}
          <div style={{ ...card, padding:"22px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"16px" }}>
              <h2 style={{ margin:0, fontSize:"15px", fontWeight:"700", color:"#f1f5f9" }}>📄 Recent Papers</h2>
            </div>
            {loading
              ? Array(3).fill(0).map((_, i) => <RowSkeleton key={i} last={i === 2} />)
              : papers.length === 0
                ? (
                  <div style={{ textAlign:"center", padding:"24px 0" }}>
                    <div style={{ fontSize:"32px", marginBottom:"8px" }}>📭</div>
                    <p style={{ color:"#64748b", fontSize:"13px", margin:0 }}>No papers generated yet.</p>
                  </div>
                )
                : papers.map((p, i) => (
                  <div key={p.id} style={{ padding:"10px 0", borderBottom: i < papers.length-1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:"10px" }}>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ margin:"0 0 3px", fontSize:"13px", color:"#e2e8f0", fontWeight:"600", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                          {p.paperTitle || p.subject || "Untitled Paper"}
                        </p>
                        <p style={{ margin:0, fontSize:"11px", color:"#64748b" }}>
                          {p.department} · Sem {p.semester}
                        </p>
                      </div>
                      <span style={{ fontSize:"11px", color:"#64748b", flexShrink:0 }}>
                        {p.createdAt?.seconds ? new Date(p.createdAt.seconds*1000).toLocaleDateString("en-IN") : "—"}
                      </span>
                    </div>
                  </div>
                ))
            }
          </div>

          {/* Quick actions */}
          <div style={{ ...card, padding:"22px", gridColumn:"1 / -1" }}>
            <h2 style={{ margin:"0 0 16px", fontSize:"15px", fontWeight:"700", color:"#f1f5f9" }}>⚡ Quick Actions</h2>
            <div style={{ display:"flex", gap:"12px", flexWrap:"wrap" }}>
              {[
                { to:"/admin/manage-faculty",    label:"Assign Subjects to Staff",  icon:"👥", color:"#6366f1" },
                { to:"/admin/approve-questions", label:"Review Pending Questions",  icon:"✅", color:"#10b981" },
                { to:"/generate-paper",          label:"Generate Paper (as Admin)", icon:"📝", color:"#8b5cf6" },
                { to:"/admin/analytics",         label:"View Analytics",            icon:"📊", color:"#f59e0b" },
              ].map(({ to, label, icon, color }) => (
                <Link key={to} to={to} style={{
                  display:"flex", alignItems:"center", gap:"10px",
                  padding:"12px 20px", borderRadius:"10px", textDecoration:"none",
                  background:`${color}22`, border:`1px solid ${color}44`,
                  color:"#e2e8f0", fontSize:"13px", fontWeight:"600", transition:"all 0.15s",
                }}>
                  <span>{icon}</span>{label}
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>

      <style>{`
        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-thumb { background:rgba(99,102,241,0.4); border-radius:3px; }
      `}</style>
    </div>
  );
}