import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/config";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend, LineChart, Line, CartesianGrid, AreaChart, Area,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from "recharts";

// ── Design tokens ────────────────────────────────────────────────────────
const glass = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

const DIFF_COLORS  = { Easy: "#6ee7b7", Medium: "#fde047", Difficult: "#fca5a5" };
const DEPT_PALETTE = ["#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444","#ec4899","#14b8a6"];
const labelSt      = { fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.08em", margin:"0 0 14px" };

// ── Helpers ───────────────────────────────────────────────────────────────
function getLast12Months() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
    return { label: d.toLocaleDateString("en-IN",{ month:"short", year:"2-digit" }), year: d.getFullYear(), month: d.getMonth() };
  });
}

const Skeleton = ({ h = "100px", radius = "10px" }) => (
  <div style={{ height: h, borderRadius: radius, background: "rgba(255,255,255,0.06)", animation: "pulse 1.4s ease-in-out infinite" }} />
);

// ── Custom tooltips ───────────────────────────────────────────────────────
const Tip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#1e293b", border:"1px solid rgba(99,102,241,0.35)", borderRadius:"10px", padding:"10px 14px", fontSize:"12px", color:"#e2e8f0", boxShadow:"0 4px 20px rgba(0,0,0,0.4)" }}>
      {label && <p style={{ margin:"0 0 6px", fontWeight:"700", color:"#a5b4fc" }}>{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ margin:"2px 0", color: p.color || "#e2e8f0" }}>
          <span style={{ fontWeight:"600" }}>{p.name || p.dataKey}</span>: {p.value}
        </p>
      ))}
    </div>
  );
};

// ── Stat card ─────────────────────────────────────────────────────────────
const StatCard = ({ icon, label, value, sub, color, loading, trend }) => (
  <div style={{ ...glass, padding:"20px 22px", display:"flex", alignItems:"center", gap:"16px" }}>
    <div style={{ width:"48px", height:"48px", borderRadius:"14px", background:`${color}22`, border:`1px solid ${color}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"22px", flexShrink:0 }}>
      {icon}
    </div>
    <div style={{ flex:1 }}>
      <p style={{ margin:0, fontSize:"11px", color:"#64748b", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
      {loading
        ? <div style={{ height:"28px", width:"60px", marginTop:"5px", borderRadius:"6px", background:"rgba(255,255,255,0.08)", animation:"pulse 1.4s ease-in-out infinite" }} />
        : <p style={{ margin:"4px 0 0", fontSize:"26px", fontWeight:"800", color, lineHeight:1 }}>{value ?? 0}</p>
      }
      {sub && !loading && <p style={{ margin:"3px 0 0", fontSize:"11px", color:"#475569" }}>{sub}</p>}
    </div>
    {trend !== undefined && !loading && (
      <div style={{ fontSize:"12px", fontWeight:"700", color: trend >= 0 ? "#6ee7b7" : "#fca5a5", background: trend >= 0 ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)", border: trend >= 0 ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(239,68,68,0.3)", borderRadius:"8px", padding:"4px 8px", flexShrink:0 }}>
        {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}
      </div>
    )}
  </div>
);

// ─────────────────────────────────────────────────────────────────────────
export default function Analytics() {
  const [loading,      setLoading]      = useState(true);
  const [kpi,          setKpi]          = useState({});
  const [areaData,     setAreaData]     = useState([]);
  const [diffPapers,   setDiffPapers]   = useState([]);
  const [diffQs,       setDiffQs]       = useState([]);
  const [deptData,     setDeptData]     = useState([]);
  const [examData,     setExamData]     = useState([]);
  const [subjectData,  setSubjectData]  = useState([]);
  const [radarData,    setRadarData]    = useState([]);
  const [approvalData, setApprovalData] = useState([]);
  const [activeTab,    setActiveTab]    = useState("overview");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [papersSnap, qSnap, usersSnap, reqSnap] = await Promise.all([
          getDocs(collection(db, "papers")),
          getDocs(collection(db, "questions")),
          getDocs(collection(db, "users")),
          getDocs(collection(db, "questionRequests")).catch(() => ({ docs: [] })),
        ]);
        if (cancelled) return;

        const papers    = papersSnap.docs.map(d => ({ id:d.id, ...d.data() }));
        const questions = qSnap.docs.map(d => d.data());
        const users     = usersSnap.docs.map(d => d.data());
        const requests  = reqSnap.docs.map(d => d.data());

        const staff = users.filter(u => u.role === "staff").length;

        // ── KPI ──
        const thisMonth = new Date(); thisMonth.setDate(1); thisMonth.setHours(0,0,0,0);
        const lastMonth = new Date(thisMonth); lastMonth.setMonth(lastMonth.getMonth()-1);

        const papersThisMonth = papers.filter(p => p.createdAt?.seconds && new Date(p.createdAt.seconds*1000) >= thisMonth).length;
        const papersLastMonth = papers.filter(p => { const d = p.createdAt?.seconds ? new Date(p.createdAt.seconds*1000) : null; return d && d >= lastMonth && d < thisMonth; }).length;
        const papersTrend     = papersThisMonth - papersLastMonth;

        const avgMarks = papers.length ? Math.round(papers.reduce((s,p)=>s+(p.totalMarks||0),0)/papers.length) : 0;

        setKpi({ papers: papers.length, questions: questions.length, staff, avgMarks, papersThisMonth, papersTrend,
          depts:    [...new Set(questions.map(q=>q.Department).filter(Boolean))].length,
          subjects: [...new Set(questions.map(q=>q.Subject).filter(Boolean))].length,
        });

        // ── Area chart: monthly papers + approvals ──
        const months12 = getLast12Months();
        const reqs = requests.filter(r => r.status === "approved");
        setAreaData(months12.map(m => ({
          label: m.label,
          papers: papers.filter(p => {
            const d = p.createdAt?.seconds ? new Date(p.createdAt.seconds*1000) : null;
            return d && d.getFullYear()===m.year && d.getMonth()===m.month;
          }).length,
          approved: reqs.filter(r => {
            const d = r.reviewedAt?.seconds ? new Date(r.reviewedAt.seconds*1000) : null;
            return d && d.getFullYear()===m.year && d.getMonth()===m.month;
          }).length,
        })));

        // ── Paper difficulty pie ──
        const pm = {};
        papers.forEach(p => { const k = p.difficulty||"Mixed"; pm[k]=(pm[k]||0)+1; });
        setDiffPapers(Object.entries(pm).map(([name,value])=>({name,value})));

        // ── Question difficulty pie ──
        const qm = { Easy:0, Medium:0, Difficult:0 };
        questions.forEach(q => { if (q["Level of que"]) qm[q["Level of que"]] = (qm[q["Level of que"]]||0)+1; });
        setDiffQs(Object.entries(qm).filter(([,v])=>v>0).map(([name,value])=>({name,value})));

        // ── Questions per dept bar ──
        const dm = {};
        questions.forEach(q => { const d=q.Department||"Unknown"; dm[d]=(dm[d]||0)+1; });
        setDeptData(Object.entries(dm).map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value));

        // ── Papers per exam type ──
        const em = {};
        papers.forEach(p => { if(p.examType) em[p.examType]=(em[p.examType]||0)+1; });
        setExamData(Object.entries(em).map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value));

        // ── Top 8 subjects ──
        const sm = {};
        questions.forEach(q => { if(q.Subject) sm[q.Subject]=(sm[q.Subject]||0)+1; });
        setSubjectData(Object.entries(sm).map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value).slice(0,8));

        // ── Radar: per-dept difficulty profile ──
        const deptLevels = {};
        questions.forEach(q => {
          const d = q.Department||"Unknown";
          if (!deptLevels[d]) deptLevels[d] = { dept:d, Easy:0, Medium:0, Difficult:0 };
          if (q["Level of que"]) deptLevels[d][q["Level of que"]] = (deptLevels[d][q["Level of que"]]||0)+1;
        });
        const topDepts = Object.values(deptLevels).slice(0,6);
        // radarKeys and radarRows removed — not used in the render
        setRadarData(topDepts.map(d => ({
          dept:      d.dept.length > 12 ? d.dept.slice(0,12)+"…" : d.dept,
          Easy:      d.Easy,
          Medium:    d.Medium,
          Difficult: d.Difficult,
        })));

        // ── Approval funnel ──
        const pending  = requests.filter(r=>r.status==="pending").length;
        const approved = requests.filter(r=>r.status==="approved").length;
        const rejected = requests.filter(r=>r.status==="rejected").length;
        const total    = pending + approved + rejected;
        setApprovalData([
          { label:"Submitted", value: total,    color:"#6366f1" },
          { label:"Approved",  value: approved, color:"#6ee7b7" },
          { label:"Rejected",  value: rejected, color:"#fca5a5" },
          { label:"Pending",   value: pending,  color:"#fde047" },
        ]);

      } catch(err) {
        console.error("Analytics error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const tabs = [
    { id:"overview",  label:"Overview"      },
    { id:"questions", label:"Question Bank" },
    { id:"papers",    label:"Papers"        },
    { id:"approval",  label:"Approvals"     },
  ];

  const PieSection = ({ data, title, colorMap }) => (
    <div style={{ ...glass, padding:"20px 24px" }}>
      <p style={labelSt}>{title}</p>
      {loading ? <Skeleton h="180px" /> : data.length === 0 ? (
        <div style={{ height:"180px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"13px" }}>No data yet</div>
      ) : (
        <div style={{ display:"flex", alignItems:"center", gap:"20px" }}>
          <ResponsiveContainer width="55%" height={170}>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={68} innerRadius={36}>
                {data.map(e => <Cell key={e.name} fill={colorMap?.[e.name] || DEPT_PALETTE[data.indexOf(e) % DEPT_PALETTE.length]} />)}
              </Pie>
              <Tooltip content={<Tip />} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display:"flex", flexDirection:"column", gap:"8px", flex:1 }}>
            {data.map((e, i) => {
              const total = data.reduce((s,d)=>s+d.value,0);
              const pct   = total ? Math.round((e.value/total)*100) : 0;
              const col   = colorMap?.[e.name] || DEPT_PALETTE[i % DEPT_PALETTE.length];
              return (
                <div key={e.name} style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                  <div style={{ width:"8px", height:"8px", borderRadius:"50%", background:col, flexShrink:0 }} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:"flex", justifyContent:"space-between" }}>
                      <span style={{ fontSize:"12px", color:"#e2e8f0", fontWeight:"600", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{e.name}</span>
                      <span style={{ fontSize:"12px", color:"#64748b", marginLeft:"8px", flexShrink:0 }}>{e.value} ({pct}%)</span>
                    </div>
                    <div style={{ height:"4px", background:"rgba(255,255,255,0.07)", borderRadius:"2px", marginTop:"3px" }}>
                      <div style={{ height:"4px", width:`${pct}%`, background:col, borderRadius:"2px", transition:"width 0.8s ease" }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", padding:"32px", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0", boxSizing:"border-box" }}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:rgba(99,102,241,0.3); border-radius:4px; }
      `}</style>

      {/* ── Header ── */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"24px" }}>
        <div>
          <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:"0 0 4px", letterSpacing:"-0.02em" }}>
            📈 Analytics
          </h1>
          <p style={{ color:"#64748b", fontSize:"14px", margin:0 }}>Detailed breakdown of question bank, papers, and system usage</p>
        </div>
        {!loading && (
          <div style={{ padding:"8px 16px", background:"rgba(99,102,241,0.1)", border:"1px solid rgba(99,102,241,0.25)", borderRadius:"10px", fontSize:"12px", color:"#a5b4fc", fontWeight:"600" }}>
            Last updated: {new Date().toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" })}
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div style={{ display:"flex", gap:"4px", marginBottom:"24px", background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:"12px", padding:"4px", width:"fit-content" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{ padding:"8px 18px", borderRadius:"8px", fontSize:"13px", fontWeight:"600", border:"none", cursor:"pointer", transition:"all 0.15s",
              background: activeTab===t.id ? "rgba(99,102,241,0.6)" : "transparent",
              color:       activeTab===t.id ? "#fff" : "#64748b",
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ══════════════════════ OVERVIEW ══════════════════════ */}
      {activeTab === "overview" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap:"14px" }}>
            <StatCard icon="📄" label="Total Papers"     value={kpi.papers}    color="#a5b4fc" loading={loading} trend={kpi.papersTrend} sub={`${kpi.papersThisMonth||0} this month`} />
            <StatCard icon="❓" label="Total Questions"  value={kpi.questions} color="#6ee7b7" loading={loading} />
            <StatCard icon="👨‍🏫" label="Staff Teachers"  value={kpi.staff}     color="#fde047" loading={loading} />
            <StatCard icon="📚" label="Subjects Covered" value={kpi.subjects}  color="#f9a8d4" loading={loading} sub={`${kpi.depts||0} departments`} />
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>📈 12-Month Activity Trend — Papers Generated vs Questions Approved</p>
            {loading ? <Skeleton h="180px" /> : (
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={areaData} margin={{ top:4, right:12, left:-20, bottom:0 }}>
                  <defs>
                    <linearGradient id="gPapers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gApproved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#6ee7b7" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6ee7b7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label"    tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} />
                  <YAxis                    tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<Tip />} cursor={{ stroke:"rgba(99,102,241,0.2)", strokeWidth:1 }} />
                  <Legend wrapperStyle={{ fontSize:"12px", color:"#94a3b8", paddingTop:"8px" }} />
                  <Area type="monotone" dataKey="papers"   name="Papers Generated"   stroke="#6366f1" strokeWidth={2} fill="url(#gPapers)"   dot={false} />
                  <Area type="monotone" dataKey="approved" name="Questions Approved"  stroke="#6ee7b7" strokeWidth={2} fill="url(#gApproved)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>
            <PieSection data={diffPapers} title="📄 Paper Difficulty Distribution" colorMap={DIFF_COLORS} />
            <PieSection data={diffQs}     title="❓ Question Bank Difficulty Mix"   colorMap={DIFF_COLORS} />
          </div>
        </div>
      )}

      {/* ══════════════════════ QUESTION BANK ══════════════════════ */}
      {activeTab === "questions" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-3, repeat(3,1fr))", gap:"14px" }}>
            <StatCard icon="❓" label="Total Questions" value={kpi.questions} color="#6ee7b7" loading={loading} />
            <StatCard icon="📚" label="Subjects"        value={kpi.subjects}  color="#a5b4fc" loading={loading} />
            <StatCard icon="🏛" label="Departments"     value={kpi.depts}     color="#f9a8d4" loading={loading} />
          </div>

          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelSt}>🏛 Questions per Department</p>
              {loading ? <Skeleton h="200px" /> : deptData.length === 0 ? (
                <div style={{ height:"200px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={deptData} margin={{ top:4, right:8, left:-20, bottom:0 }}>
                    <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:9 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<Tip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="value" name="Questions" radius={[6,6,0,0]}>
                      {deptData.map((_,i) => <Cell key={i} fill={DEPT_PALETTE[i % DEPT_PALETTE.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <PieSection data={diffQs} title="🎯 Difficulty Distribution" colorMap={DIFF_COLORS} />
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>📚 Top 8 Subjects by Question Count</p>
            {loading ? <Skeleton h="220px" /> : subjectData.length === 0 ? (
              <div style={{ height:"220px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={subjectData} layout="vertical" margin={{ top:0, right:16, left:0, bottom:0 }}>
                  <XAxis type="number" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="label" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} width={160} />
                  <Tooltip content={<Tip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                  <Bar dataKey="value" name="Questions" radius={[0,6,6,0]}>
                    {subjectData.map((_,i) => <Cell key={i} fill={DEPT_PALETTE[i % DEPT_PALETTE.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>🕸 Difficulty Profile by Department</p>
            {loading ? <Skeleton h="240px" /> : radarData.length === 0 ? (
              <div style={{ height:"240px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <RadarChart data={radarData} margin={{ top:10, right:20, left:20, bottom:10 }}>
                  <PolarGrid stroke="rgba(255,255,255,0.08)" />
                  <PolarAngleAxis dataKey="dept" tick={{ fill:"#94a3b8", fontSize:11 }} />
                  <Radar name="Easy"      dataKey="Easy"      stroke="#6ee7b7" fill="#6ee7b7" fillOpacity={0.2} />
                  <Radar name="Medium"    dataKey="Medium"    stroke="#fde047" fill="#fde047" fillOpacity={0.2} />
                  <Radar name="Difficult" dataKey="Difficult" stroke="#fca5a5" fill="#fca5a5" fillOpacity={0.2} />
                  <Legend wrapperStyle={{ fontSize:"12px", color:"#94a3b8" }} />
                  <Tooltip content={<Tip />} />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════ PAPERS ══════════════════════ */}
      {activeTab === "papers" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-3, repeat(3,1fr))", gap:"14px" }}>
            <StatCard icon="📄" label="Total Papers"    value={kpi.papers}          color="#a5b4fc" loading={loading} />
            <StatCard icon="📅" label="This Month"      value={kpi.papersThisMonth} color="#6ee7b7" loading={loading} trend={kpi.papersTrend} />
            <StatCard icon="⚖️" label="Avg Total Marks" value={kpi.avgMarks}        color="#fde047" loading={loading} />
          </div>

          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelSt}>📝 Papers by Exam Type</p>
              {loading ? <Skeleton h="200px" /> : examData.length === 0 ? (
                <div style={{ height:"200px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={examData} layout="vertical" margin={{ top:0, right:12, left:0, bottom:0 }}>
                    <XAxis type="number" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="label" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} width={120} />
                    <Tooltip content={<Tip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="value" name="Papers" radius={[0,6,6,0]}>
                      {examData.map((_,i) => <Cell key={i} fill={DEPT_PALETTE[i % DEPT_PALETTE.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <PieSection data={diffPapers} title="⚖️ Paper Difficulty Split" colorMap={DIFF_COLORS} />
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>📅 Papers Generated — Last 6 Months</p>
            {loading ? <Skeleton h="160px" /> : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={areaData.slice(-6)} margin={{ top:4, right:12, left:-20, bottom:0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<Tip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                  <Bar dataKey="papers" name="Papers" radius={[6,6,0,0]}>
                    {areaData.slice(-6).map((_,i) => <Cell key={i} fill={i===5?"#6366f1":"rgba(99,102,241,0.35)"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════ APPROVALS ══════════════════════ */}
      {activeTab === "approval" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap:"14px" }}>
            {approvalData.map(({ label, value, color }) => (
              <div key={label} style={{ ...glass, padding:"20px 22px" }}>
                <p style={{ margin:0, fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
                {loading
                  ? <div style={{ height:"28px", width:"50px", marginTop:"5px", borderRadius:"6px", background:"rgba(255,255,255,0.08)", animation:"pulse 1.4s ease-in-out infinite" }} />
                  : <p style={{ margin:"6px 0 0", fontSize:"32px", fontWeight:"800", color, lineHeight:1 }}>{value}</p>
                }
              </div>
            ))}
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>✅ Approval Pipeline</p>
            {loading ? <Skeleton h="100px" /> : (() => {
              const total = approvalData.find(d=>d.label==="Submitted")?.value || 0;
              if (!total) return <div style={{ height:"80px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"13px" }}>No submissions yet</div>;
              return (
                <div style={{ display:"flex", flexDirection:"column", gap:"14px" }}>
                  {approvalData.slice(1).map(({ label, value, color }) => {
                    const pct = total ? Math.round((value/total)*100) : 0;
                    return (
                      <div key={label}>
                        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"5px" }}>
                          <span style={{ fontSize:"13px", fontWeight:"600", color:"#e2e8f0" }}>{label}</span>
                          <span style={{ fontSize:"12px", color:"#64748b" }}>{value} / {total} ({pct}%)</span>
                        </div>
                        <div style={{ height:"10px", background:"rgba(255,255,255,0.07)", borderRadius:"6px", overflow:"hidden" }}>
                          <div style={{ height:"10px", width:`${pct}%`, background:color, borderRadius:"6px", transition:"width 1s ease" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelSt}>📈 Question Approvals — Last 12 Months</p>
            {loading ? <Skeleton h="160px" /> : (
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={areaData} margin={{ top:4, right:12, left:-20, bottom:0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<Tip />} cursor={{ stroke:"rgba(99,102,241,0.2)", strokeWidth:1 }} />
                  <Line type="monotone" dataKey="approved" name="Approved" stroke="#6ee7b7" strokeWidth={2.5} dot={{ fill:"#6ee7b7", r:3 }} activeDot={{ r:5 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}
    </div>
  );
}