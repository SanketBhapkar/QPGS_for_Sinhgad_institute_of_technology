import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/config";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
  LineChart, Line, CartesianGrid,
} from "recharts";
// ── Design tokens ────────────────────────────────────────────────────────
const glass = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

const BAR_COLORS  = ["#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444"];
const DIFF_COLORS = { Easy:"#6ee7b7", Medium:"#fde047", Difficult:"#fca5a5" };

const labelStyle = {
  fontSize: "11px", fontWeight: "700", color: "#64748b",
  textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 12px",
};

const Skeleton = ({ h = "100px", radius = "8px" }) => (
  <div style={{ height: h, borderRadius: radius, background: "rgba(255,255,255,0.06)", animation: "pulse 1.4s ease-in-out infinite" }} />
);

// ── Custom tooltips (outside component — stable references) ──────────────
const BarTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#1e293b", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", padding:"8px 14px", fontSize:"12px", color:"#e2e8f0" }}>
      <b>{payload[0].payload.label || payload[0].name}</b>: {payload[0].value}
    </div>
  );
};

const PieTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#1e293b", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", padding:"8px 14px", fontSize:"12px", color:"#e2e8f0" }}>
      <b>{payload[0].name}</b>: {payload[0].value}
    </div>
  );
};

function getLast12Months() {
  const months = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      year:  d.getFullYear(),
      month: d.getMonth(),
    });
  }
  return months;
}

// ── Export CSV helper ────────────────────────────────────────────────────
function exportCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(","), ...rows.map(r => headers.map(h => `"${r[h] ?? ""}"`).join(","))].join("\n");
  // Fixed: removed unused `blob` variable — only the anchor approach is needed
  const a = document.createElement("a");
  a.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
  a.download = filename;
  a.click();
}

// ────────────────────────────────────────────────────────────────────────
export default function Reports() {
  const [loading,        setLoading]        = useState(true);
  const [stats,          setStats]          = useState({});
  const [monthlyPapers,  setMonthlyPapers]  = useState([]);
  const [byDept,         setByDept]         = useState([]);
  const [byDifficulty,   setByDifficulty]   = useState([]);
  const [byExamType,     setByExamType]     = useState([]);
  const [bySubject,      setBySubject]      = useState([]);
  const [teachers,       setTeachers]       = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [activeTab,      setActiveTab]      = useState("overview");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [papersSnap, questionsSnap, usersSnap, reqSnap] = await Promise.all([
          getDocs(collection(db, "papers")),
          getDocs(collection(db, "questions")),
          getDocs(collection(db, "users")),
          getDocs(collection(db, "questionRequests")).catch(() => ({ docs: [] })),
        ]);

        if (cancelled) return;

        const papers    = papersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const questions = questionsSnap.docs.map(d => d.data());
        const users     = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const requests  = reqSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const staff    = users.filter(u => u.role === "staff");
        const admins   = users.filter(u => u.role === "admin" || u.role === "hod");
        const pending  = requests.filter(r => r.status === "pending").length;
        const approved = requests.filter(r => r.status === "approved").length;
        const rejected = requests.filter(r => r.status === "rejected").length;

        setStats({
          totalPapers:    papers.length,
          totalQuestions: questions.length,
          totalStaff:     staff.length,
          totalAdmins:    admins.length,
          pending, approved, rejected,
          depts:    [...new Set(questions.map(q => q.Department).filter(Boolean))].length,
          subjects: [...new Set(questions.map(q => q.Subject).filter(Boolean))].length,
        });

        // Monthly papers trend (last 12 months)
        const months = getLast12Months();
        setMonthlyPapers(months.map(m => ({
          label: m.label,
          count: papers.filter(p => {
            const d = p.createdAt?.seconds ? new Date(p.createdAt.seconds * 1000) : null;
            return d && d.getFullYear() === m.year && d.getMonth() === m.month;
          }).length,
        })));

        // By department
        const deptMap = {};
        questions.forEach(q => {
          const d = q.Department || "Unknown";
          deptMap[d] = (deptMap[d] || 0) + 1;
        });
        setByDept(Object.entries(deptMap).map(([label, value]) => ({ label, value })).sort((a,b)=>b.value-a.value));

        // By difficulty
        const diffMap = { Easy: 0, Medium: 0, Difficult: 0 };
        questions.forEach(q => { if (q["Level of que"]) diffMap[q["Level of que"]] = (diffMap[q["Level of que"]] || 0) + 1; });
        setByDifficulty(Object.entries(diffMap).filter(([,v])=>v>0).map(([name, value]) => ({ name, value })));

        // By exam type
        const examMap = {};
        papers.forEach(p => { if (p.examType) examMap[p.examType] = (examMap[p.examType] || 0) + 1; });
        setByExamType(Object.entries(examMap).map(([label, value]) => ({ label, value })).sort((a,b)=>b.value-a.value));

        // By subject (top 10)
        const subMap = {};
        questions.forEach(q => { if (q.Subject) subMap[q.Subject] = (subMap[q.Subject] || 0) + 1; });
        setBySubject(Object.entries(subMap).map(([label, value]) => ({ label, value })).sort((a,b)=>b.value-a.value).slice(0, 10));

        // Teacher leaderboard
        const papersByTeacher = {};
        papers.forEach(p => {
          if (!p.createdBy) return;
          if (!papersByTeacher[p.createdBy]) {
            const u = users.find(u => u.id === p.createdBy);
            papersByTeacher[p.createdBy] = { name: u?.name || "Unknown", dept: u?.department || "—", count: 0 };
          }
          papersByTeacher[p.createdBy].count++;
        });
        setTeachers(Object.values(papersByTeacher).sort((a,b) => b.count - a.count));

        // Recent activity (last 10 papers)
        const sorted = [...papers].sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0)).slice(0, 10);
        setRecentActivity(sorted.map(p => {
          const u = users.find(u => u.id === p.createdBy);
          return {
            paperId:    p.paperId || p.id,
            subject:    p.subject || "—",
            examType:   p.examType || "—",
            teacher:    u?.name || p.createdByName || "Unknown",
            totalMarks: p.totalMarks ?? "—",
            date:       p.createdAt?.seconds ? new Date(p.createdAt.seconds * 1000).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" }) : "—",
          };
        }));

      } catch (err) {
        console.error("Reports fetch error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const tabs = [
    { id:"overview",  label:"Overview"       },
    { id:"questions", label:"Question Bank"  },
    { id:"papers",    label:"Papers"         },
    { id:"activity",  label:"Recent Activity"},
  ];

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
            📊 Reports & Analytics
          </h1>
          <p style={{ color:"#64748b", fontSize:"14px", margin:0 }}>System-wide data overview for the institution</p>
        </div>
        <button
          onClick={() => exportCSV(recentActivity, "qpgs-activity-report.csv")}
          style={{ padding:"10px 20px", background:"rgba(99,102,241,0.15)", border:"1px solid rgba(99,102,241,0.35)", borderRadius:"10px", color:"#a5b4fc", fontSize:"13px", fontWeight:"600", cursor:"pointer", display:"flex", alignItems:"center", gap:"8px" }}>
          ⬇ Export CSV
        </button>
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

      {/* ══════════════════════ OVERVIEW TAB ══════════════════════ */}
      {activeTab === "overview" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          {/* Stat cards */}
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap:"14px" }}>
            {[
              { icon:"📄", label:"Total Papers",   value: stats.totalPapers,    color:"#a5b4fc" },
              { icon:"❓", label:"Total Questions", value: stats.totalQuestions, color:"#6ee7b7" },
              { icon:"👨‍🏫",label:"Staff Members",  value: stats.totalStaff,     color:"#fde047" },
              { icon:"🏛", label:"Departments",     value: stats.depts,          color:"#f9a8d4" },
            ].map(({ icon, label, value, color }) => (
              <div key={label} style={{ ...glass, padding:"20px 22px", display:"flex", alignItems:"center", gap:"16px" }}>
                <span style={{ fontSize:"30px" }}>{icon}</span>
                <div>
                  <p style={{ margin:0, fontSize:"11px", color:"#64748b", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
                  {loading
                    ? <div style={{ height:"28px", width:"50px", marginTop:"6px", borderRadius:"6px", background:"rgba(255,255,255,0.08)", animation:"pulse 1.4s ease-in-out infinite" }} />
                    : <p style={{ margin:"4px 0 0", fontSize:"28px", fontWeight:"800", color, lineHeight:1 }}>{value ?? 0}</p>
                  }
                </div>
              </div>
            ))}
          </div>

          {/* Approval stats row */}
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-3, repeat(3,1fr))", gap:"14px" }}>
            {[
              { label:"Pending Review", value: stats.pending,  color:"#fde047", bg:"rgba(245,158,11,0.1)",  border:"rgba(245,158,11,0.3)",  icon:"⏳" },
              { label:"Approved",       value: stats.approved, color:"#6ee7b7", bg:"rgba(16,185,129,0.1)",  border:"rgba(16,185,129,0.3)",  icon:"✅" },
              { label:"Rejected",       value: stats.rejected, color:"#fca5a5", bg:"rgba(239,68,68,0.1)",   border:"rgba(239,68,68,0.3)",   icon:"❌" },
            ].map(({ label, value, color, bg, border, icon }) => (
              <div key={label} style={{ background:bg, border:`1px solid ${border}`, borderRadius:"12px", padding:"16px 20px", display:"flex", alignItems:"center", gap:"12px" }}>
                <span style={{ fontSize:"22px" }}>{icon}</span>
                <div>
                  <p style={{ margin:0, fontSize:"11px", fontWeight:"700", color, textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
                  {loading
                    ? <div style={{ height:"22px", width:"40px", marginTop:"4px", borderRadius:"4px", background:"rgba(255,255,255,0.08)", animation:"pulse 1.4s ease-in-out infinite" }} />
                    : <p style={{ margin:"2px 0 0", fontSize:"22px", fontWeight:"800", color, lineHeight:1 }}>{value ?? 0}</p>
                  }
                </div>
              </div>
            ))}
          </div>

          {/* Monthly trend line */}
          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelStyle}>📈 Papers Generated — Last 12 Months</p>
            {loading ? <Skeleton h="160px" /> : (
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={monthlyPapers} margin={{ top:4, right:12, left:-20, bottom:0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<BarTip />} cursor={{ stroke:"rgba(99,102,241,0.2)", strokeWidth:1 }} />
                  <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2.5} dot={{ fill:"#6366f1", r:3 }} activeDot={{ r:5 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Bottom row: exam types + teacher leaderboard */}
          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>

            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>📝 Papers by Exam Type</p>
              {loading ? <Skeleton h="180px" /> : byExamType.length === 0 ? (
                <div style={{ height:"180px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"13px" }}>No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={byExamType} layout="vertical" margin={{ top:0, right:12, left:0, bottom:0 }}>
                    <XAxis type="number" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="label" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<BarTip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="value" radius={[0,6,6,0]}>
                      {byExamType.map((_,i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>🏆 Top Teachers by Papers Generated</p>
              {loading ? <Skeleton h="180px" /> : teachers.length === 0 ? (
                <div style={{ height:"180px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"13px" }}>No papers yet</div>
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:"8px", maxHeight:"190px", overflowY:"auto" }}>
                  {teachers.slice(0,6).map((t, i) => (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:"10px", padding:"8px 12px", borderRadius:"10px", background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.06)" }}>
                      <span style={{ width:"22px", height:"22px", borderRadius:"50%", background: i===0?"rgba(253,224,71,0.2)":i===1?"rgba(148,163,184,0.2)":"rgba(99,102,241,0.15)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"12px", fontWeight:"700", color: i===0?"#fde047":i===1?"#94a3b8":"#a5b4fc", flexShrink:0 }}>
                        {i+1}
                      </span>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ margin:0, fontSize:"13px", fontWeight:"600", color:"#e2e8f0", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{t.name}</p>
                        <p style={{ margin:"1px 0 0", fontSize:"11px", color:"#64748b" }}>{t.dept}</p>
                      </div>
                      <span style={{ fontSize:"13px", fontWeight:"700", color:"#a5b4fc", background:"rgba(99,102,241,0.15)", borderRadius:"6px", padding:"3px 10px", flexShrink:0 }}>
                        {t.count} paper{t.count !== 1 ? "s" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════ QUESTION BANK TAB ══════════════════════ */}
      {activeTab === "questions" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>

            {/* Questions by difficulty pie */}
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>🎯 Questions by Difficulty</p>
              {loading ? <Skeleton h="200px" /> : (
                <div style={{ display:"flex", alignItems:"center", gap:"24px" }}>
                  <ResponsiveContainer width="55%" height={180}>
                    <PieChart>
                      <Pie data={byDifficulty} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                        {byDifficulty.map((entry) => <Cell key={entry.name} fill={DIFF_COLORS[entry.name] || "#a5b4fc"} />)}
                      </Pie>
                      <Tooltip content={<PieTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ display:"flex", flexDirection:"column", gap:"10px" }}>
                    {byDifficulty.map(({ name, value }) => {
                      const total = byDifficulty.reduce((s,d)=>s+d.value,0);
                      const pct   = total ? Math.round((value/total)*100) : 0;
                      return (
                        <div key={name} style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                          <div style={{ width:"10px", height:"10px", borderRadius:"50%", background:DIFF_COLORS[name]||"#a5b4fc", flexShrink:0 }} />
                          <div>
                            <p style={{ margin:0, fontSize:"13px", fontWeight:"600", color:"#e2e8f0" }}>{name}</p>
                            <p style={{ margin:0, fontSize:"11px", color:"#64748b" }}>{value} ({pct}%)</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Questions by department */}
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>🏛 Questions by Department</p>
              {loading ? <Skeleton h="200px" /> : byDept.length === 0 ? (
                <div style={{ height:"200px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={byDept} margin={{ top:4, right:8, left:-20, bottom:0 }}>
                    <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<BarTip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="value" radius={[6,6,0,0]}>
                      {byDept.map((_,i) => <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Top subjects bar */}
          <div style={{ ...glass, padding:"20px 24px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"12px" }}>
              <p style={{ ...labelStyle, margin:0 }}>📚 Top 10 Subjects by Question Count</p>
              <button onClick={() => exportCSV(bySubject.map(s => ({ Subject:s.label, Questions:s.value })), "subjects-report.csv")}
                style={{ padding:"6px 14px", background:"rgba(99,102,241,0.12)", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", color:"#a5b4fc", fontSize:"12px", fontWeight:"600", cursor:"pointer" }}>
                ⬇ CSV
              </button>
            </div>
            {loading ? <Skeleton h="200px" /> : bySubject.length === 0 ? (
              <div style={{ height:"200px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155" }}>No data</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={bySubject} layout="vertical" margin={{ top:0, right:16, left:0, bottom:0 }}>
                  <XAxis type="number" tick={{ fill:"#64748b", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="label" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} width={160} />
                  <Tooltip content={<BarTip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                  <Bar dataKey="value" radius={[0,6,6,0]} fill="#6366f1" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════ PAPERS TAB ══════════════════════ */}
      {activeTab === "papers" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"20px" }}>

            {/* Question difficulty distribution */}
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>📊 Question Difficulty Distribution</p>
              {loading ? <Skeleton h="180px" /> : byDifficulty.length === 0 ? (
                <div style={{ height:"180px", display:"flex", alignItems:"center", justifyContent:"center", color:"#334155", fontSize:"13px" }}>No data</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={byDifficulty} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={36}>
                      {byDifficulty.map((entry) => <Cell key={entry.name} fill={DIFF_COLORS[entry.name] || "#a5b4fc"} />)}
                    </Pie>
                    <Tooltip content={<PieTip />} />
                    <Legend wrapperStyle={{ fontSize:"12px", color:"#94a3b8" }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Monthly bar */}
            <div style={{ ...glass, padding:"20px 24px" }}>
              <p style={labelStyle}>📅 Monthly Paper Volume</p>
              {loading ? <Skeleton h="180px" /> : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={monthlyPapers.slice(-6)} margin={{ top:4, right:8, left:-20, bottom:0 }}>
                    <XAxis dataKey="label" tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill:"#64748b", fontSize:11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<BarTip />} cursor={{ fill:"rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="count" radius={[6,6,0,0]}>
                      {monthlyPapers.slice(-6).map((_,i) => <Cell key={i} fill={i===5?"#6366f1":"rgba(99,102,241,0.35)"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Exam type breakdown */}
          <div style={{ ...glass, padding:"20px 24px" }}>
            <p style={labelStyle}>📝 Exam Type Breakdown</p>
            {loading ? <Skeleton h="60px" /> : (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:"12px" }}>
                {byExamType.map(({ label, value }, i) => (
                  <div key={label} style={{ background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:"12px", padding:"14px 16px" }}>
                    <p style={{ margin:"0 0 6px", fontSize:"12px", fontWeight:"600", color:"#94a3b8" }}>{label}</p>
                    <p style={{ margin:0, fontSize:"24px", fontWeight:"800", color: BAR_COLORS[i % BAR_COLORS.length] }}>{value}</p>
                  </div>
                ))}
                {byExamType.length === 0 && <p style={{ color:"#475569", fontSize:"13px" }}>No papers generated yet.</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════ ACTIVITY TAB ══════════════════════ */}
      {activeTab === "activity" && (
        <div style={{ ...glass, padding:"20px 24px" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"16px" }}>
            <p style={{ ...labelStyle, margin:0 }}>🕐 Recent Paper Activity (Last 10)</p>
            <button onClick={() => exportCSV(recentActivity, "qpgs-activity-report.csv")}
              style={{ padding:"7px 16px", background:"rgba(99,102,241,0.12)", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px", color:"#a5b4fc", fontSize:"12px", fontWeight:"600", cursor:"pointer" }}>
              ⬇ Export CSV
            </button>
          </div>

          {loading ? (
            <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
              {[1,2,3,4,5].map(i => <div key={i} style={{ height:"44px", borderRadius:"8px", background:"rgba(255,255,255,0.05)", animation:"pulse 1.4s ease-in-out infinite" }} />)}
            </div>
          ) : recentActivity.length === 0 ? (
            <div style={{ textAlign:"center", padding:"40px", color:"#475569" }}>No activity yet.</div>
          ) : (
            <div style={{ overflowX:"auto" }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"13px" }}>
                <thead>
                  <tr style={{ borderBottom:"1px solid rgba(255,255,255,0.08)" }}>
                    {["Paper ID","Subject","Exam Type","Teacher","Marks","Date"].map(h => (
                      <th key={h} style={{ padding:"8px 12px", textAlign:"left", fontSize:"10px", fontWeight:"700", color:"#475569", textTransform:"uppercase", letterSpacing:"0.06em", whiteSpace:"nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentActivity.map((r, i) => (
                    <tr key={i} style={{ borderBottom:"1px solid rgba(255,255,255,0.04)", background: i%2===0?"transparent":"rgba(255,255,255,0.02)" }}
                      onMouseEnter={e => e.currentTarget.style.background="rgba(99,102,241,0.08)"}
                      onMouseLeave={e => e.currentTarget.style.background= i%2===0?"transparent":"rgba(255,255,255,0.02)"}>
                      <td style={{ padding:"10px 12px", color:"#6366f1", fontWeight:"600", fontFamily:"monospace", fontSize:"12px", whiteSpace:"nowrap" }}>{r.paperId}</td>
                      <td style={{ padding:"10px 12px", color:"#e2e8f0", fontWeight:"600" }}>{r.subject}</td>
                      <td style={{ padding:"10px 12px", color:"#94a3b8" }}>{r.examType}</td>
                      <td style={{ padding:"10px 12px", color:"#cbd5e1" }}>{r.teacher}</td>
                      <td style={{ padding:"10px 12px", color:"#a5b4fc", fontWeight:"700", textAlign:"center" }}>{r.totalMarks}</td>
                      <td style={{ padding:"10px 12px", color:"#64748b", fontSize:"12px", whiteSpace:"nowrap" }}>{r.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}