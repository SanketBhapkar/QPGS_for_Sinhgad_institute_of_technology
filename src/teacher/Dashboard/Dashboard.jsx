import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../../firebase/config";
import { FaFileAlt, FaBook, FaPlus, FaUpload, FaClock } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from "recharts";

// ── Constants outside component — not recreated on every render ──────────
const card = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

const diffColor = {
  Easy:      { bg: "rgba(16,185,129,0.15)",  color: "#6ee7b7", border: "rgba(16,185,129,0.3)"  },
  Medium:    { bg: "rgba(245,158,11,0.15)",  color: "#fde68a", border: "rgba(245,158,11,0.3)"  },
  Difficult: { bg: "rgba(239,68,68,0.15)",   color: "#fca5a5", border: "rgba(239,68,68,0.3)"   },
  Mixed:     { bg: "rgba(99,102,241,0.15)",  color: "#a5b4fc", border: "rgba(99,102,241,0.3)"  },
};

const PIE_COLORS = ["#6ee7b7","#fde047","#fca5a5","#a5b4fc","#67e8f9","#f9a8d4"];

// ✅ Fixed: defined outside component — not recreated on every render
const BarTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#1e293b", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", padding:"8px 14px", fontSize:"13px", color:"#e2e8f0" }}>
      <b>{payload[0].payload.month}</b>: {payload[0].value} paper{payload[0].value !== 1 ? "s" : ""}
    </div>
  );
};

function getLast6Months() {
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }));
  }
  return months;
}

const formatDate = (ts) => {
  if (!ts) return "—";
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  return d.toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });
};

// ── Skeleton pulse for loading states ────────────────────────────────────
const Skeleton = ({ w = "100%", h = "18px", radius = "6px" }) => (
  <div style={{ width: w, height: h, borderRadius: radius, background: "rgba(255,255,255,0.08)", animation: "pulse 1.4s ease-in-out infinite" }} />
);

// ─────────────────────────────────────────────────────────────────────────
function Dashboard() {
  const me           = useAuth();
  const isPrivileged = me.role === "admin" || me.role === "hod";

  const [papersCount,    setPapersCount]    = useState(null);
  const [questionsCount, setQuestionsCount] = useState(null);
  const [recentPapers,   setRecentPapers]   = useState([]);
  const [barData,        setBarData]        = useState([]);
  const [pieData,        setPieData]        = useState([]);
  const [subjectStats,   setSubjectStats]   = useState([]);
  const [loading,        setLoading]        = useState(true);

  // ✅ Fixed: deps include me.uid + me.role so dashboard re-fetches if auth updates
  useEffect(() => {
    if (me.loading) return;

    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);

        // ✅ Fixed: parallel fetches with Promise.all — ~2× faster
        let papersSnap, qSnap;
        try {
          [papersSnap, qSnap] = await Promise.all([
            getDocs(query(collection(db, "papers"), orderBy("createdAt", "desc"))),
            getDocs(collection(db, "questions")),
          ]);
        } catch {
          // ✅ Fixed: fallback without orderBy if Firestore composite index missing
          [papersSnap, qSnap] = await Promise.all([
            getDocs(collection(db, "papers")),
            getDocs(collection(db, "questions")),
          ]);
        }

        if (cancelled) return;

        // ── Papers ──
        const allPapers = papersSnap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

        const myPapers = isPrivileged
          ? allPapers
          : allPapers.filter(p => p.createdBy === me.uid);

        setPapersCount(myPapers.length);
        setRecentPapers(myPapers.slice(0, 5));

        const labels = getLast6Months();
        const now    = new Date();
        setBarData(labels.map((label, i) => {
          const target = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
          const count  = myPapers.filter(p => {
            const d = p.createdAt?.seconds ? new Date(p.createdAt.seconds * 1000) : null;
            return d && d.getFullYear() === target.getFullYear() && d.getMonth() === target.getMonth();
          }).length;
          return { month: label, count };
        }));

        // ── Questions ──
        const allQs = qSnap.docs.map(d => d.data());
        const myQs  = mySubjects
          ? allQs.filter(q => mySubjects.includes(q.Subject))
          : allQs;

        setQuestionsCount(myQs.length);

        const subMap = {};
        myQs.forEach(q => {
          const s = q.Subject || "Unknown";
          if (!subMap[s]) subMap[s] = { total: 0, Easy: 0, Medium: 0, Difficult: 0 };
          subMap[s].total++;
          if (q["Level of que"]) subMap[s][q["Level of que"]] = (subMap[s][q["Level of que"]] || 0) + 1;
        });
        setSubjectStats(Object.entries(subMap).map(([name, v]) => ({ name, ...v })));

        setPieData(
          Object.entries(subMap)
            .sort((a, b) => b[1].total - a[1].total)
            .slice(0, 6)
            .map(([name, v]) => ({ name, value: v.total }))
        );

      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [me.loading, me.uid, me.role]); // eslint-disable-line react-hooks/exhaustive-deps

  const quickActions = [
    { label:"Generate Paper",   to:"/generate-paper",   icon:<FaPlus />,    color:"#6366f1", bg:"rgba(99,102,241,0.15)",  border:"rgba(99,102,241,0.3)"  },
    { label:"View Questions",   to:"/view-questions",   icon:<FaBook />,    color:"#10b981", bg:"rgba(16,185,129,0.12)",  border:"rgba(16,185,129,0.3)"  },
    { label:"My Papers",        to:"/my-papers",        icon:<FaFileAlt />, color:"#f59e0b", bg:"rgba(245,158,11,0.12)",  border:"rgba(245,158,11,0.3)"  },
    { label:"Upload Questions", to:"/upload-questions", icon:<FaUpload />,  color:"#8b5cf6", bg:"rgba(139,92,246,0.12)",  border:"rgba(139,92,246,0.3)"  },
  ];

  const noSubjects = !isPrivileged && !me.loading && (me.assignedSubjects || []).length === 0;

  // ✅ Fixed: render guard — don't show staff UI to admins during auth load
  if (me.loading) {
    return (
      <div style={{ height:"100%", padding:"28px 32px", display:"flex", flexDirection:"column", gap:"18px", fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
        <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} } @keyframes spin { to{transform:rotate(360deg)} }`}</style>
        <Skeleton h="32px" w="260px" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
          {[1,2,3].map(i => <div key={i} style={{ ...card, padding:"18px 22px" }}><Skeleton h="60px" /></div>)}
        </div>
        <div style={{ ...card, padding:"18px 22px" }}><Skeleton h="120px" /></div>
      </div>
    );
  }

  return (
      <div style={{ height:"100%", padding:"28px 32px", display:"flex", flexDirection:"column", gap:"18px", overflowY:"auto", boxSizing:"border-box", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0" }}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @media (max-width: 767px) {
          .dash-root { padding: 16px !important; gap: 14px !important; }
          .dash-header { padding-right: 0 !important; }
          .dash-stats { grid-template-columns: 1fr !important; }
          .dash-mid-row { grid-template-columns: 1fr !important; }
          .dash-recent-table { grid-template-columns: 1fr !important; }
          .dash-recent-table-head { grid-template-columns: 1fr 1fr !important; }
          .dash-recent-row { grid-template-columns: 1fr 1fr !important; }
          .dash-charts { grid-template-columns: 1fr !important; }
        }
        @media (min-width: 768px) and (max-width: 1024px) {
          .dash-stats { grid-template-columns: 1fr 1fr !important; }
          .dash-charts { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {/* ── Header ── */}
      <div className="flex flex-col gap-[14px] items-start pr-0 md:pr-[140px]">
        <div>
          <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:0, letterSpacing:"-0.02em" }}>
            Welcome back,{" "}
            <span style={{ background:"linear-gradient(135deg,#818cf8,#a78bfa)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
              {me.name ? `Prof. ${me.name.split(" ")[0]}` : "Prof."}
            </span>
          </h1>
          <p style={{ color:"#64748b", fontSize:"14px", margin:"4px 0 0" }}>
            {isPrivileged ? "System-wide overview" : "Your personal question bank overview"}
          </p>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:"8px", background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:"10px", padding:"8px 14px", fontSize:"13px", color:"#94a3b8" }}>
          <FaClock size={12} />
          {new Date().toLocaleDateString("en-IN", { weekday:"long", day:"numeric", month:"long", year:"numeric" })}
        </div>
      </div>

      {/* ── No subjects warning ── */}
      {noSubjects && (
        <div style={{ background:"rgba(245,158,11,0.1)", border:"1px solid rgba(245,158,11,0.3)", borderRadius:"12px", padding:"12px 18px", fontSize:"13px", color:"#fde047", display:"flex", alignItems:"center", gap:"10px" }}>
          ⚠️ No subjects assigned to your account yet. Contact your admin to get started.
        </div>
      )}

      {/* ── Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {[
          { label: isPrivileged ? "Total Papers"    : "My Papers",    value: papersCount,    icon:"📄", color:"#a5b4fc" },
          { label: isPrivileged ? "Total Questions" : "My Questions", value: questionsCount, icon:"❓", color:"#6ee7b7" },
          { label: "My Subjects", value: isPrivileged ? subjectStats.length : (me.assignedSubjects?.length ?? 0), icon:"📚", color:"#fde047" },
        ].map(({ label, value, icon, color }) => (
          <div key={label} style={{ ...card, padding:"18px 22px", display:"flex", alignItems:"center", gap:"16px" }}>
            <div style={{ fontSize:"28px", lineHeight:1 }}>{icon}</div>
            <div style={{ flex:1 }}>
              <p style={{ margin:0, fontSize:"11px", color:"#64748b", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
              {/* ✅ Fixed: skeleton pulse instead of raw "…" string */}
              {loading
                ? <div style={{ marginTop:"6px" }}><Skeleton h="28px" w="60px" radius="8px" /></div>
                : <p style={{ margin:"4px 0 0", fontSize:"28px", fontWeight:"800", color, lineHeight:1 }}>{value ?? 0}</p>
              }
            </div>
          </div>
        ))}
      </div>

      {/* ── My Subjects ── */}
      {!noSubjects && (
        <div style={{ ...card, padding:"18px 22px" }}>
          <h2 style={{ margin:"0 0 14px", fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em" }}>
            📚 {isPrivileged ? "All Subjects in Bank" : "My Assigned Subjects"}
          </h2>
          {loading ? (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:"10px" }}>
              {[1,2,3,4].map(i => <Skeleton key={i} h="80px" radius="12px" />)}
            </div>
          ) : subjectStats.length === 0 ? (
            <div style={{ color:"#475569", fontSize:"13px" }}>No questions in bank yet.</div>
          ) : (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:"10px" }}>
              {subjectStats.map(s => (
                <div key={s.name}
                  style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:"12px", padding:"14px 16px", transition:"all 0.2s", cursor:"default" }}
                  onMouseEnter={e => { e.currentTarget.style.background="rgba(99,102,241,0.1)"; e.currentTarget.style.borderColor="rgba(99,102,241,0.3)"; e.currentTarget.style.transform="translateY(-2px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background="rgba(255,255,255,0.04)"; e.currentTarget.style.borderColor="rgba(255,255,255,0.08)"; e.currentTarget.style.transform="translateY(0)"; }}>
                  <p style={{ margin:"0 0 10px", fontSize:"13px", fontWeight:"700", color:"#e2e8f0", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }} title={s.name}>{s.name}</p>
                  <div style={{ display:"flex", gap:"6px", flexWrap:"wrap" }}>
                    {[["Easy","#6ee7b7","rgba(16,185,129,0.15)"],["Medium","#fde047","rgba(245,158,11,0.15)"],["Difficult","#fca5a5","rgba(239,68,68,0.15)"]].map(([lvl,color,bg]) => (
                      <span key={lvl} style={{ fontSize:"11px", fontWeight:"600", color, background:bg, borderRadius:"6px", padding:"2px 7px" }}>
                        {lvl[0]}: {s[lvl] || 0}
                      </span>
                    ))}
                  </div>
                  <p style={{ margin:"8px 0 0", fontSize:"12px", color:"#64748b" }}>Total: <b style={{ color:"#a5b4fc" }}>{s.total}</b></p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Mid Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-[14px]">

        {/* Quick Actions */}
        <div style={{ ...card, padding:"16px", display:"flex", flexDirection:"column", gap:"8px" }}>
          <h2 style={{ margin:"0 0 4px", fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em" }}>Quick Actions</h2>
          {quickActions.map(({ label, to, icon, color, bg, border }) => (
            <Link key={to} to={to} style={{ textDecoration:"none" }}>
              <div style={{ display:"flex", alignItems:"center", gap:"10px", padding:"10px 12px", borderRadius:"10px", background:bg, border:`1px solid ${border}`, transition:"transform 0.15s", cursor:"pointer" }}
                onMouseEnter={e => e.currentTarget.style.transform="translateX(4px)"}
                onMouseLeave={e => e.currentTarget.style.transform="translateX(0)"}>
                <span style={{ color, fontSize:"13px" }}>{icon}</span>
                <span style={{ color:"#e2e8f0", fontSize:"13px", fontWeight:"600" }}>{label}</span>
                <span style={{ marginLeft:"auto", color, fontSize:"11px" }}>→</span>
              </div>
            </Link>
          ))}
        </div>

        {/* Recent Papers */}
        <div style={{ ...card, padding:"16px 20px", display:"flex", flexDirection:"column", minHeight:0, overflow:"hidden" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"12px" }}>
            <h2 style={{ margin:0, fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em" }}>
              Recent Papers {!isPrivileged && <span style={{ color:"#6366f1" }}>· Yours only</span>}
            </h2>
            <Link to="/my-papers" style={{ fontSize:"11px", color:"#6366f1", textDecoration:"none", fontWeight:"600" }}>View all →</Link>
          </div>

          {loading ? (
            <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
              {[1,2,3].map(i => <Skeleton key={i} h="44px" radius="8px" />)}
            </div>
          ) : recentPapers.length === 0 ? (
            <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"10px" }}>
              <div style={{ fontSize:"28px" }}>📋</div>
              <p style={{ color:"#475569", fontSize:"13px", margin:0 }}>No papers yet.</p>
              <Link to="/generate-paper" style={{ padding:"6px 16px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius:"8px", color:"#fff", fontSize:"12px", fontWeight:"700", textDecoration:"none" }}>+ Generate Paper</Link>
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:"8px", overflowY:"auto" }}>
              <div className="grid grid-cols-2 md:grid-cols-[1fr_90px_80px_80px] gap-2 px-2 pb-1.5 border-b border-white/10">
                {["Subject / Exam","Date","Marks","Difficulty"].map((h, i) => (
                  <span key={h} className={i === 1 || i === 2 ? "hidden md:block" : ""} style={{ fontSize:"10px", fontWeight:"700", color:"#475569", textTransform:"uppercase", letterSpacing:"0.06em" }}>{h}</span>
                ))}
              </div>
              {recentPapers.map((p, i) => {
                const dc = diffColor[p.difficulty] || diffColor.Mixed;
                return (
                  <div key={p.id} className="grid grid-cols-2 md:grid-cols-[1fr_90px_80px_80px] gap-2 items-center p-2 rounded-lg transition hover:bg-indigo-500/10" style={{ background:i%2===0?"rgba(255,255,255,0.03)":"transparent" }}
                    onMouseEnter={e => e.currentTarget.style.background="rgba(99,102,241,0.1)"}
                    onMouseLeave={e => e.currentTarget.style.background=i%2===0?"rgba(255,255,255,0.03)":"transparent"}>
                    <div>
                      <p style={{ margin:0, fontSize:"13px", fontWeight:"600", color:"#e2e8f0", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.subject||"—"}</p>
                      <p style={{ margin:"2px 0 0", fontSize:"11px", color:"#64748b" }}>{p.examType||"—"}</p>
                    </div>
                    <span className="hidden md:block" style={{ fontSize:"12px", color:"#94a3b8" }}>{formatDate(p.createdAt)}</span>
                    <span className="hidden md:block" style={{ fontSize:"13px", fontWeight:"700", color:"#a5b4fc" }}>{p.totalMarks??"—"}</span>
                    <span style={{ fontSize:"11px", fontWeight:"600", color:dc.color, background:dc.bg, border:`1px solid ${dc.border}`, borderRadius:"6px", padding:"2px 8px", textAlign:"center", marginLeft:"auto" }}>
                      {p.difficulty||"—"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px]">

        <div style={{ ...card, padding:"16px 20px" }}>
          <h3 style={{ margin:"0 0 16px", fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em" }}>
            📈 {isPrivileged ? "All Papers" : "My Papers"} (Last 6 Months)
          </h3>
          {loading ? (
            <Skeleton h="120px" radius="8px" />
          ) : (
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={barData} margin={{ top:4, right:8, left:-20, bottom:0 }}>
                <XAxis dataKey="month" tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<BarTooltip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                <Bar dataKey="count" radius={[4,4,0,0]}>
                  {barData.map((_,i) => <Cell key={i} fill={i===barData.length-1?"#6366f1":"rgba(99,102,241,0.35)"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div style={{ ...card, padding:"16px 20px" }}>
          <h3 style={{ margin:"0 0 4px", fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em" }}>
            🥧 {isPrivileged ? "All Questions" : "My Questions"} by Subject
          </h3>
          {loading ? (
            <Skeleton h="130px" radius="8px" />
          ) : pieData.length === 0 ? (
            <div style={{ height:"130px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"12px" }}>No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={130}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="40%" cy="50%" outerRadius={50} innerRadius={28}>
                  {pieData.map((_,i) => <Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip
                  formatter={(v, n) => [`${v} questions`, n]}
                  contentStyle={{ background:"#1e293b", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", fontSize:"12px", color:"#e2e8f0" }}
                />
                <Legend
                  layout="vertical" align="right" verticalAlign="middle" iconType="circle" iconSize={8}
                  formatter={v => <span style={{ color:"#94a3b8", fontSize:"11px" }}>{v.length>18?v.slice(0,18)+"…":v}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

    </div>
  );
}

export default Dashboard;