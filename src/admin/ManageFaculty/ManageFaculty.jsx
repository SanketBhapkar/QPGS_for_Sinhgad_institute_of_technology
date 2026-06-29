import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { getAllSubjects } from "../../utils/subjectService";

const card = {
  background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
  borderRadius:"16px", backdropFilter:"blur(16px)", boxShadow:"0 8px 32px rgba(0,0,0,0.3)",
};

const ROLE_STYLE = {
  staff: { bg:"rgba(99,102,241,0.15)",  color:"#a5b4fc", border:"rgba(99,102,241,0.3)"  },
  hod:   { bg:"rgba(245,158,11,0.15)",  color:"#fde68a", border:"rgba(245,158,11,0.3)"  },
  admin: { bg:"rgba(239,68,68,0.15)",   color:"#fca5a5", border:"rgba(239,68,68,0.3)"   },
};

export default function ManageFaculty() {
  const me = useAuth();

  const [users,            setUsers]            = useState([]);
  const [allQuestions,     setAllQuestions]     = useState([]);   // raw question docs for dept filtering
  const [allSemesters,     setAllSemesters]     = useState([]);
  const [filteredSubjects, setFilteredSubjects] = useState([]);   // subjects scoped to editing user's dept
  const [loading,          setLoading]          = useState(true);
  const [deptFilter,       setDeptFilter]       = useState("");
  const [roleFilter,       setRoleFilter]       = useState("");
  const [search,           setSearch]           = useState("");

  // modal
  const [editing,       setEditing]       = useState(null);
  const [editRole,      setEditRole]      = useState("staff");
  const [editSubjects,  setEditSubjects]  = useState([]);
  const [editSemesters, setEditSemesters] = useState([]);
  const [editActive,    setEditActive]    = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [subSearch,     setSubSearch]     = useState("");

  useEffect(() => {
    if (!me.loading) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [uSnap, qSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "questions")),
      ]);
      setUsers(uSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // Store raw question data so we can filter by dept at modal-open time
      const questionData = qSnap.docs.map(d => d.data());
      setAllQuestions(questionData);

      const sems = [...new Set(questionData.map(q => String(q.Semester)).filter(Boolean))].sort((a,b)=>Number(a)-Number(b));
      setAllSemesters(sems);
    } catch(e){ console.error(e); }
    finally { setLoading(false); }
  };

  const openEdit = async (u) => {
    setEditing(u);
    setEditRole(u.role || "staff");
    setEditSubjects(u.assignedSubjects || []);
    setEditSemesters(u.assignedSemesters || []);
    setEditActive(u.isActive !== false);
    setSubSearch("");

    // Filter subjects to only those belonging to this user's department using hybrid approach
    try {
      const deptSubjects = await getAllSubjects(u.department);
      const subjectNames = deptSubjects.map(s => s.name).sort();
      setFilteredSubjects(subjectNames);
    } catch (error) {
      console.error("Error loading subjects for department:", error);
      // Fallback to question-derived subjects
      const deptSubjects = [...new Set(
        allQuestions
          .filter(q => q.Department === u.department)
          .map(q => q.Subject)
          .filter(Boolean)
      )].sort();
      setFilteredSubjects(deptSubjects);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const priv = editRole === "admin" || editRole === "hod";
      await updateDoc(doc(db, "users", editing.id), {
        role:              editRole,
        assignedSubjects:  priv ? [] : editSubjects,
        assignedSemesters: priv ? [] : editSemesters,
        isActive:          editActive,
      });
      setUsers(prev => prev.map(u => u.id === editing.id
        ? { ...u, role:editRole, assignedSubjects: priv?[]:editSubjects, assignedSemesters: priv?[]:editSemesters, isActive:editActive }
        : u));
      setEditing(null);
    } catch { alert("Save failed. Try again."); }
    finally { setSaving(false); }
  };

  const togSub = s => setEditSubjects(p => p.includes(s) ? p.filter(x=>x!==s) : [...p,s]);
  const togSem = s => setEditSemesters(p => p.includes(s) ? p.filter(x=>x!==s) : [...p,s]);

  const depts    = [...new Set(users.map(u=>u.department).filter(Boolean))].sort();
  const filtered = users.filter(u => {
    // 🔒 SECURITY FIX: Sanitize search input to prevent ReDoS attacks
    let sanitizedSearch = "";
    if (search) {
      sanitizedSearch = search
        .toLowerCase()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape regex special characters
        .slice(0, 100) // Limit search length
        .trim();
    }

    return (
      (!deptFilter || u.department === deptFilter) &&
      (!roleFilter || u.role === roleFilter) &&
      (!sanitizedSearch ||
       u.name?.toLowerCase().includes(sanitizedSearch) ||
       u.email?.toLowerCase().includes(sanitizedSearch))
    );
  });

  const unassigned = users.filter(u => u.role==="staff" && (!u.assignedSubjects || u.assignedSubjects.length===0)).length;

  const inp = { padding:"9px 14px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"10px", color:"#e2e8f0", fontSize:"13px", outline:"none" };
  const lbl = { fontSize:"11px", fontWeight:"700", color:"#64748b", textTransform:"uppercase", letterSpacing:"0.07em", display:"block", marginBottom:"6px" };

  return (
    <div style={{ minHeight:"100vh", padding:"36px 32px", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0", position:"relative" }}>
      <div style={{ position:"fixed", top:"-10%", left:"-5%", width:"400px", height:"400px",
        background:"radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)", pointerEvents:"none", zIndex:0 }} />

      <div style={{ position:"relative", zIndex:1, maxWidth:"1200px", margin:"0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom:"28px", display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div>
            <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:0 }}>👥 Manage Faculty</h1>
            <p style={{ color:"#64748b", fontSize:"14px", marginTop:"6px" }}>Assign subjects, semesters and roles to staff members.</p>
          </div>
          <button onClick={fetchData} style={{ ...inp, cursor:"pointer" }}>🔄 Refresh</button>
        </div>

        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns: "var(--grid-4, repeat(4,1fr))", gap:"12px", marginBottom:"22px" }}>
          {[
            { label:"Total Staff",  value:users.filter(u=>u.role==="staff").length, color:"#a5b4fc", icon:"👨‍🏫" },
            { label:"HODs",         value:users.filter(u=>u.role==="hod").length,   color:"#fde047", icon:"🎓"   },
            { label:"Admins",       value:users.filter(u=>u.role==="admin").length, color:"#fca5a5", icon:"🔐"   },
            { label:"Unassigned ⚠", value:unassigned,                              color:"#f97316", icon:"⚠️"   },
          ].map(({ label, value, color, icon }) => (
            <div key={label} style={{ ...card, padding:"16px 20px", display:"flex", alignItems:"center", gap:"12px" }}>
              <span style={{ fontSize:"22px" }}>{icon}</span>
              <div>
                <p style={{ margin:0, fontSize:"10px", color:"#64748b", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em" }}>{label}</p>
                <p style={{ margin:"3px 0 0", fontSize:"24px", fontWeight:"800", color, lineHeight:1 }}>{loading ? "…" : value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div style={{ display:"flex", gap:"10px", marginBottom:"14px", flexWrap:"wrap", alignItems:"center" }}>
          <select style={inp} value={deptFilter} onChange={e=>setDeptFilter(e.target.value)}>
            <option value="">All Departments</option>
            {depts.map(d=><option key={d} value={d}>{d}</option>)}
          </select>
          <select style={inp} value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            <option value="staff">Staff</option>
            <option value="hod">HOD</option>
            <option value="admin">Admin</option>
          </select>
          <input type="text" placeholder="Search name or email…" value={search} onChange={e=>setSearch(e.target.value)}
            style={{ ...inp, flexGrow:1, minWidth:"200px" }} />
          <span style={{ fontSize:"13px", color:"#64748b" }}>{filtered.length} user{filtered.length!==1?"s":""}</span>
        </div>

        {/* Table */}
        <div style={{ ...card, overflow:"hidden" }}>
          {loading ? <div style={{ padding:"60px", textAlign:"center", color:"#64748b" }}>⏳ Loading…</div>
          : filtered.length === 0 ? <div style={{ padding:"60px", textAlign:"center", color:"#64748b" }}>No users found.</div>
          : (
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"13px" }}>
              <thead>
                <tr style={{ background:"rgba(99,102,241,0.15)", borderBottom:"1px solid rgba(255,255,255,0.1)" }}>
                  {["Faculty Member","Department","Role","Semesters","Assigned Subjects","Status","Action"].map(h=>(
                    <th key={h} style={{ padding:"11px 14px", textAlign:"left", color:"#94a3b8", fontSize:"10px", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em", whiteSpace:"nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u, idx) => {
                  const rs     = ROLE_STYLE[u.role] || ROLE_STYLE.staff;
                  const subs   = u.assignedSubjects  || [];
                  const sems   = u.assignedSemesters || [];
                  const priv   = u.role==="admin" || u.role==="hod";
                  const active = u.isActive !== false;
                  return (
                    <tr key={u.id}
                      style={{ borderBottom:"1px solid rgba(255,255,255,0.05)", background:idx%2===0?"transparent":"rgba(255,255,255,0.02)", opacity:active?1:0.5 }}
                      onMouseEnter={e=>e.currentTarget.style.background="rgba(99,102,241,0.07)"}
                      onMouseLeave={e=>e.currentTarget.style.background=idx%2===0?"transparent":"rgba(255,255,255,0.02)"}
                    >
                      <td style={{ padding:"11px 14px" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                          <div style={{ width:"30px", height:"30px", borderRadius:"50%", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"12px", fontWeight:"700", flexShrink:0 }}>
                            {u.name?.charAt(0)?.toUpperCase()||"?"}
                          </div>
                          <div>
                            <div style={{ color:"#e2e8f0", fontWeight:"600" }}>{u.name||"—"}</div>
                            <div style={{ color:"#64748b", fontSize:"11px" }}>{u.email||"—"}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding:"11px 14px", color:"#cbd5e1", fontSize:"12px" }}>{u.department||"—"}</td>
                      <td style={{ padding:"11px 14px" }}>
                        <span style={{ padding:"3px 10px", borderRadius:"20px", fontSize:"10px", fontWeight:"700", background:rs.bg, color:rs.color, border:`1px solid ${rs.border}`, textTransform:"uppercase" }}>
                          {u.role||"staff"}
                        </span>
                      </td>
                      <td style={{ padding:"11px 14px" }}>
                        {priv ? <span style={{ color:"#6ee7b7", fontSize:"11px", fontStyle:"italic" }}>All</span>
                          : sems.length===0 ? <span style={{ color:"#f59e0b", fontSize:"11px" }}>None</span>
                          : <span style={{ color:"#a5b4fc", fontSize:"11px" }}>Sem {sems.join(", ")}</span>}
                      </td>
                      <td style={{ padding:"11px 14px", maxWidth:"200px" }}>
                        {priv ? <span style={{ color:"#6ee7b7", fontSize:"11px", fontStyle:"italic" }}>All subjects</span>
                          : subs.length===0 ? <span style={{ color:"#f59e0b", fontSize:"11px" }}>⚠ None assigned</span>
                          : <div style={{ display:"flex", flexWrap:"wrap", gap:"3px" }}>
                              {subs.slice(0,2).map(s=>(
                                <span key={s} style={{ padding:"2px 7px", borderRadius:"20px", fontSize:"10px", background:"rgba(99,102,241,0.15)", color:"#a5b4fc", border:"1px solid rgba(99,102,241,0.3)" }}>
                                  {s.length>16?s.slice(0,16)+"…":s}
                                </span>
                              ))}
                              {subs.length>2 && <span style={{ fontSize:"10px", color:"#64748b" }}>+{subs.length-2}</span>}
                            </div>
                        }
                      </td>
                      <td style={{ padding:"11px 14px" }}>
                        <span style={{ padding:"3px 10px", borderRadius:"20px", fontSize:"10px", fontWeight:"700",
                          background:active?"rgba(16,185,129,0.15)":"rgba(239,68,68,0.15)",
                          color:active?"#6ee7b7":"#fca5a5",
                          border:active?"1px solid rgba(16,185,129,0.3)":"1px solid rgba(239,68,68,0.3)" }}>
                          {active?"Active":"Inactive"}
                        </span>
                      </td>
                      <td style={{ padding:"11px 14px" }}>
                        {u.id !== me.uid && (
                          <button onClick={()=>openEdit(u)}
                            style={{ padding:"6px 14px", background:"rgba(99,102,241,0.2)", border:"1px solid rgba(99,102,241,0.4)", borderRadius:"8px", color:"#a5b4fc", fontSize:"12px", fontWeight:"600", cursor:"pointer" }}>
                            ✏ Manage
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {editing && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.75)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px" }}
          onClick={()=>setEditing(null)}>
          <div onClick={e=>e.stopPropagation()}
            style={{ background:"#0d1b4b", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"20px", width:"100%", maxWidth:"620px", maxHeight:"88vh", overflowY:"auto", boxShadow:"0 20px 60px rgba(0,0,0,0.6)" }}>

            <div style={{ padding:"20px 24px", borderBottom:"1px solid rgba(255,255,255,0.1)", position:"sticky", top:0, background:"#0d1b4b", zIndex:10, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div>
                <h2 style={{ margin:0, fontSize:"17px", fontWeight:"700", color:"#f1f5f9" }}>Manage: {editing.name}</h2>
                <p style={{ margin:"3px 0 0", color:"#64748b", fontSize:"12px" }}>{editing.email} · {editing.department}</p>
              </div>
              <button onClick={()=>setEditing(null)} style={{ padding:"6px 12px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"8px", color:"#94a3b8", cursor:"pointer" }}>✕</button>
            </div>

            <div style={{ padding:"22px 24px", display:"flex", flexDirection:"column", gap:"20px" }}>

              {/* Role */}
              <div>
                <span style={lbl}>Role</span>
                <div style={{ display:"flex", gap:"8px" }}>
                  {[["staff","👨‍🏫 Staff"],["hod","🎓 HOD"],["admin","🔐 Admin"]].map(([r,l])=>(
                    <button key={r} onClick={()=>setEditRole(r)}
                      style={{ flex:1, padding:"10px", borderRadius:"10px", border:"none", cursor:"pointer", fontSize:"13px", fontWeight:"700",
                        background:editRole===r?"linear-gradient(135deg,#6366f1,#8b5cf6)":"rgba(255,255,255,0.06)",
                        color:editRole===r?"#fff":"#64748b",
                        boxShadow:editRole===r?"0 4px 12px rgba(99,102,241,0.35)":"none" }}>
                      {l}
                    </button>
                  ))}
                </div>
                {(editRole==="admin"||editRole==="hod") && (
                  <div style={{ marginTop:"10px", padding:"10px 14px", background:"rgba(16,185,129,0.1)", border:"1px solid rgba(16,185,129,0.25)", borderRadius:"8px", fontSize:"12px", color:"#6ee7b7" }}>
                    ✓ {editRole==="hod"?"HOD":"Admin"} gets full access — subject assignment not required.
                  </div>
                )}
              </div>

              {/* Active toggle */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 18px", background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:"12px" }}>
                <div>
                  <p style={{ margin:0, fontSize:"14px", fontWeight:"600", color:"#e2e8f0" }}>Account Active</p>
                  <p style={{ margin:"3px 0 0", fontSize:"12px", color:"#64748b" }}>Inactive users cannot log in</p>
                </div>
                <div onClick={()=>setEditActive(!editActive)}
                  style={{ width:"44px", height:"24px", borderRadius:"12px", background:editActive?"#6366f1":"rgba(255,255,255,0.15)", position:"relative", cursor:"pointer", transition:"background 0.2s" }}>
                  <div style={{ position:"absolute", top:"3px", left:editActive?"23px":"3px", width:"18px", height:"18px", borderRadius:"50%", background:"#fff", transition:"left 0.2s", boxShadow:"0 1px 4px rgba(0,0,0,0.3)" }} />
                </div>
              </div>

              {/* Semesters — staff only */}
              {editRole==="staff" && (
                <div>
                  <span style={lbl}>Semesters Access ({editSemesters.length} selected)</span>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:"8px" }}>
                    {allSemesters.map(s=>{
                      const sel=editSemesters.includes(s);
                      return (
                        <button key={s} onClick={()=>togSem(s)}
                          style={{ padding:"6px 16px", borderRadius:"20px", border:"none", cursor:"pointer", fontSize:"13px", fontWeight:"600",
                            background:sel?"linear-gradient(135deg,#6366f1,#8b5cf6)":"rgba(255,255,255,0.07)",
                            color:sel?"#fff":"#94a3b8" }}>
                          {sel?"✓ ":""}Sem {s}
                        </button>
                      );
                    })}
                    {allSemesters.length===0 && <p style={{ color:"#475569", fontSize:"13px" }}>No semesters in question bank yet.</p>}
                  </div>
                </div>
              )}

              {/* Subjects — staff only, filtered to user's department */}
              {editRole==="staff" && (
                <div>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"10px" }}>
                    <span style={{ ...lbl, marginBottom:0 }}>
                      Assign Subjects <span style={{ color:"#6366f1" }}>({editSubjects.length} selected)</span>
                      {editing?.department && (
                        <span style={{ color:"#475569", fontWeight:"400", textTransform:"none", fontSize:"10px", marginLeft:"6px" }}>
                          — {editing.department} only
                        </span>
                      )}
                    </span>
                    <div style={{ display:"flex", gap:"6px" }}>
                      <button onClick={()=>setEditSubjects(filteredSubjects)} style={{ padding:"3px 10px", background:"rgba(99,102,241,0.15)", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"6px", color:"#a5b4fc", fontSize:"11px", cursor:"pointer" }}>All</button>
                      <button onClick={()=>setEditSubjects([])} style={{ padding:"3px 10px", background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.25)", borderRadius:"6px", color:"#fca5a5", fontSize:"11px", cursor:"pointer" }}>Clear</button>
                    </div>
                  </div>
                  <input type="text" placeholder="Search subjects…" value={subSearch} onChange={e=>setSubSearch(e.target.value)}
                    style={{ ...inp, width:"100%", boxSizing:"border-box", marginBottom:"10px" }} />
                  <div style={{ display:"flex", flexWrap:"wrap", gap:"7px", maxHeight:"180px", overflowY:"auto", padding:"2px" }}>
                    {filteredSubjects.filter(s=>s.toLowerCase().includes(subSearch.toLowerCase())).map(s=>{
                      const sel=editSubjects.includes(s);
                      return (
                        <button key={s} onClick={()=>togSub(s)}
                          style={{ padding:"6px 14px", borderRadius:"20px", border:"none", cursor:"pointer", fontSize:"12px", fontWeight:"600",
                            background:sel?"linear-gradient(135deg,#6366f1,#8b5cf6)":"rgba(255,255,255,0.07)",
                            color:sel?"#fff":"#94a3b8",
                            boxShadow:sel?"0 2px 8px rgba(99,102,241,0.3)":"none" }}>
                          {sel?"✓ ":""}{s}
                        </button>
                      );
                    })}
                    {filteredSubjects.filter(s=>s.toLowerCase().includes(subSearch.toLowerCase())).length===0 && (
                      <p style={{ color:"#475569", fontSize:"13px" }}>
                        {filteredSubjects.length===0 ? "No subjects found for this department." : "No subjects match."}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Save */}
              <div style={{ display:"flex", gap:"10px", paddingTop:"8px", borderTop:"1px solid rgba(255,255,255,0.08)" }}>
                <button onClick={()=>setEditing(null)}
                  style={{ flex:1, padding:"12px", background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:"10px", color:"#94a3b8", fontSize:"14px", fontWeight:"600", cursor:"pointer" }}>
                  Cancel
                </button>
                <button onClick={saveEdit} disabled={saving}
                  style={{ flex:2, padding:"12px", background:saving?"rgba(99,102,241,0.4)":"linear-gradient(135deg,#6366f1,#8b5cf6)", border:"none", borderRadius:"10px", color:"#fff", fontSize:"14px", fontWeight:"700", cursor:saving?"not-allowed":"pointer", boxShadow:saving?"none":"0 4px 16px rgba(99,102,241,0.4)" }}>
                  {saving?"Saving…":"Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`select option{background:#0d1b4b;color:#e2e8f0} input::placeholder{color:#475569} ::-webkit-scrollbar{width:5px} ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}`}</style>
    </div>
  );
}