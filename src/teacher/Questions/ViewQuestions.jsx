import { useEffect, useState } from "react";
import { db } from "../../firebase/config";
import { collection, getDocs, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { FaSearch, FaTrash, FaDatabase, FaCheck, FaTimes, FaPen } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { getAllSubjects } from "../../utils/subjectService";
import QuestionMedia from "../../components/QuestionMedia/QuestionMedia";
import { useImageUpload } from "../../hooks/useImageUpload";

const ROWS_PER_PAGE = 10;

function ViewQuestions() {
  const me = useAuth();

  const [questions, setQuestions] = useState([]);
  const [allSubjects, setAllSubjects] = useState([]); // Hybrid subjects from service
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [editData,  setEditData]  = useState({});
  const [saving,    setSaving]    = useState(false);
  const { uploadImage, uploading: imgUploading, progress: imgProgress } = useImageUpload();

  const isPrivileged = me.role === "admin" || me.role === "hod";

  const loadQuestions = async () => {
    setLoading(true);
    try {
      // Load questions
      const snapshot = await getDocs(collection(db, "questions"));
      const list = [];
      snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));
      const scoped = isPrivileged
        ? list
        : list.filter(q => (me.assignedSubjects || []).includes(q.Subject));
      setQuestions(scoped);

      // Load all subjects using hybrid approach
      const subjects = await getAllSubjects();
      setAllSubjects(subjects);
    } catch (err) {
      alert("Failed to load questions and subjects. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!me.loading) loadQuestions();
  }, [me.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = (q) => {
    setEditingId(q.id);
    setEditData({
      Question:       q.Question       || "",
      Subject:        q.Subject        || "",
      Department:     q.Department     || "",
      Semester:       q.Semester       || "",
      Marks:          q.Marks          ?? "",
      CO:             q.CO             || "",
      "Level of que": q["Level of que"] || "",
      imageUrl:       q.imageUrl       || "",
    });
  };

  const cancelEdit = () => { setEditingId(null); setEditData({}); };

  const saveEdit = async (id) => {
    if (!editData.Question?.trim())    { alert("Question text cannot be empty."); return; }
    if (!editData.Subject?.trim())     { alert("Subject cannot be empty."); return; }
    if (!editData["Level of que"])     { alert("Please select a difficulty level."); return; }
    setSaving(true);
    try {
      const dataToSave = {
        ...editData,
        Marks: editData.Marks !== "" ? Number(editData.Marks) : editData.Marks,
        imageUrl: editData.imageUrl || "",
      };
      await updateDoc(doc(db, "questions", id), dataToSave);
      setQuestions(prev => prev.map(q => q.id === id ? { ...q, ...dataToSave } : q));
      setEditingId(null);
      setEditData({});
    } catch {
      alert("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const deleteQuestion = async (id) => {
    if (!window.confirm("Are you sure you want to delete this question?")) return;
    cancelEdit();
    try {
      await deleteDoc(doc(db, "questions", id));
      setQuestions(prev => prev.filter(q => q.id !== id));
    } catch {
      alert("Failed to delete question. Please try again.");
    }
  };

  // Use hybrid subjects from service, filtered by user access
  const uniqueSubjects = isPrivileged
    ? allSubjects.map(s => s.name).filter(Boolean)
    : allSubjects.filter(s => (me.assignedSubjects || []).includes(s.name)).map(s => s.name);
  const uniqueDifficulties = [...new Set(questions.map(q => q["Level of que"]).filter(Boolean))];
  const uniqueDepts        = [...new Set(questions.map(q => q.Department).filter(Boolean))];

  const filtered = questions.filter(q => {
    // 🔒 SECURITY FIX: Sanitize search input to prevent ReDoS attacks
    let sanitizedSearch = "";
    if (search) {
      sanitizedSearch = search
        .toLowerCase()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape regex special characters
        .slice(0, 100) // Limit search length
        .trim();
    }

    const matchSearch = !sanitizedSearch || (
      q.Question?.toLowerCase().includes(sanitizedSearch) ||
      q.Subject?.toLowerCase().includes(sanitizedSearch)
    );
    const matchSubject = filterSubject    ? q.Subject         === filterSubject    : true;
    const matchDiff    = filterDifficulty ? q["Level of que"] === filterDifficulty : true;
    const matchDept    = filterDept       ? q.Department      === filterDept       : true;
    return matchSearch && matchSubject && matchDiff && matchDept;
  });

  const totalPages = Math.ceil(filtered.length / ROWS_PER_PAGE);
  const paginated  = filtered.slice((currentPage - 1) * ROWS_PER_PAGE, currentPage * ROWS_PER_PAGE);

  const difficultyStyle = (d) => {
    if (d === "Easy")      return { background:"rgba(34,197,94,0.15)",  color:"#86efac", border:"1px solid rgba(34,197,94,0.3)" };
    if (d === "Difficult") return { background:"rgba(239,68,68,0.15)",  color:"#fca5a5", border:"1px solid rgba(239,68,68,0.3)" };
    if (d === "Medium")    return { background:"rgba(234,179,8,0.15)",  color:"#fde047", border:"1px solid rgba(234,179,8,0.3)" };
    return                        { background:"rgba(255,255,255,0.07)", color:"#94a3b8", border:"1px solid rgba(255,255,255,0.1)" };
  };

  const glassCard = {
    background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
    borderRadius:"16px", backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)",
    boxShadow:"0 8px 32px rgba(0,0,0,0.3)",
  };
  const filterSelect = {
    padding:"9px 14px", background:"rgba(255,255,255,0.07)",
    border:"1px solid rgba(255,255,255,0.15)", borderRadius:"10px",
    color:"#e2e8f0", fontSize:"13px", outline:"none", cursor:"pointer",
  };

  const noSubjectsAssigned = !isPrivileged && (me.assignedSubjects || []).length === 0 && !me.loading;

  return (
    <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#0a0f2e 0%,#0d1b4b 50%,#0a1628 100%)", padding:"48px 40px", fontFamily:"'Segoe UI',system-ui,sans-serif", position:"relative", color:"#e2e8f0" }}>
      <div style={{ position:"fixed", top:"-10%", left:"-5%", width:"400px", height:"400px", background:"radial-gradient(circle,rgba(99,102,241,0.18) 0%,transparent 70%)", pointerEvents:"none", zIndex:0 }} />
      <div style={{ position:"fixed", bottom:0, right:"-5%", width:"500px", height:"400px", background:"radial-gradient(circle,rgba(139,92,246,0.14) 0%,transparent 70%)", pointerEvents:"none", zIndex:0 }} />

      <div style={{ position:"relative", zIndex:1, maxWidth:"1200px", margin:"0 auto" }}>

        {/* Header */}
        <div className="vq-header" style={{ marginBottom:"28px", display:"flex", flexWrap:"wrap", gap:"14px", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:"14px", marginBottom:"8px" }}>
              <div style={{ width:"44px", height:"44px", borderRadius:"12px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 4px 18px rgba(99,102,241,0.45)" }}>
                <FaDatabase color="#fff" size={18} />
              </div>
              <h1 style={{ fontSize:"28px", fontWeight:"800", color:"#f1f5f9", margin:0, letterSpacing:"-0.02em" }}>Question Bank</h1>
            </div>
            <p style={{ color:"#64748b", fontSize:"14px", marginLeft:"58px" }}>
              {loading ? "Loading..." : `${filtered.length} of ${questions.length} questions`}
              {!isPrivileged && !me.loading && (
                <span style={{ marginLeft:"8px", color:"#6366f1", fontSize:"12px", fontWeight:"600" }}>
                  · Your assigned subjects only
                </span>
              )}
            </p>
          </div>

          {/* Difficulty stats */}
          <div className="vq-diff-stats" style={{ display:"flex", gap:"10px" }}>
            {[
              { label:"Easy",      color:"#86efac", bg:"rgba(34,197,94,0.12)",  border:"rgba(34,197,94,0.3)"  },
              { label:"Medium",    color:"#fde047", bg:"rgba(234,179,8,0.12)",  border:"rgba(234,179,8,0.3)"  },
              { label:"Difficult", color:"#fca5a5", bg:"rgba(239,68,68,0.12)",  border:"rgba(239,68,68,0.3)"  },
            ].map(({ label, color, bg, border }) => (
              <div key={label} style={{ padding:"6px 14px", background:bg, border:`1px solid ${border}`, borderRadius:"20px", color, fontSize:"12px", fontWeight:"700" }}>
                {label}: {questions.filter(q => q["Level of que"] === label).length}
              </div>
            ))}
          </div>
        </div>

        {/* No subjects assigned notice */}
        {noSubjectsAssigned && (
          <div style={{ background:"rgba(245,158,11,0.1)", border:"1px solid rgba(245,158,11,0.3)", borderRadius:"12px", padding:"14px 18px", marginBottom:"20px", fontSize:"13px", color:"#fde047", display:"flex", alignItems:"center", gap:"10px" }}>
            ⚠️ No subjects have been assigned to your account yet. Contact your admin to get access to your question bank.
          </div>
        )}

        {/* Filters */}
        <div style={{ display:"flex", gap:"10px", flexWrap:"wrap", marginBottom:"18px" }}>
          <select style={filterSelect} value={filterDept} onChange={e => { setFilterDept(e.target.value); setCurrentPage(1); cancelEdit(); }}>
            <option value="">All Departments</option>
            {uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select style={filterSelect} value={filterSubject} onChange={e => { setFilterSubject(e.target.value); setCurrentPage(1); cancelEdit(); }}>
            <option value="">All Subjects</option>
            {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select style={filterSelect} value={filterDifficulty} onChange={e => { setFilterDifficulty(e.target.value); setCurrentPage(1); cancelEdit(); }}>
            <option value="">All Difficulties</option>
            {uniqueDifficulties.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <div style={{ position:"relative", flexGrow:1, minWidth:"240px" }}>
            <FaSearch style={{ position:"absolute", left:"12px", top:"50%", transform:"translateY(-50%)", color:"#64748b", fontSize:"13px" }} />
            <input type="text" placeholder="Search by question or subject..." value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); cancelEdit(); }}
              style={{ ...filterSelect, paddingLeft:"36px", width:"100%", boxSizing:"border-box" }} />
          </div>
        </div>

        {/* Table */}
        <div className="vq-table-wrap" style={{ ...glassCard, overflow:"hidden" }}>
          {loading ? (
            <div style={{ padding:"60px", textAlign:"center", color:"#64748b", fontSize:"15px" }}>⏳ Loading questions...</div>
          ) : paginated.length === 0 ? (
            <div style={{ padding:"60px", textAlign:"center", color:"#64748b", fontSize:"15px" }}>
              No questions found. Try adjusting your filters.
            </div>
          ) : (
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"14px" }}>
              <thead>
                <tr style={{ background:"rgba(99,102,241,0.15)", borderBottom:"1px solid rgba(255,255,255,0.1)" }}>
                  {["#","Question","Subject","Department","Semester","Marks","CO","Difficulty", ...(isPrivileged ? ["Action"] : [])].map(h => (
                    <th key={h} style={{ padding:"12px 16px", textAlign:"left", color:"#94a3b8", fontSize:"11px", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em", whiteSpace:"nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((q, idx) => {
                  const isEditing = editingId === q.id;
                  const inStyle = {
                    background:"transparent", border:"1px solid rgba(99,102,241,0.5)",
                    borderRadius:"6px", color:"#f1f5f9", fontSize:"13px",
                    padding:"5px 8px", outline:"none", width:"100%", boxSizing:"border-box",
                  };
                  return (
                    <tr key={q.id}
                      style={{ borderBottom:"1px solid rgba(255,255,255,0.05)", background:isEditing?"rgba(99,102,241,0.1)":idx%2===0?"transparent":"rgba(255,255,255,0.02)", transition:"background 0.15s", outline:isEditing?"1px solid rgba(99,102,241,0.4)":"none" }}
                      onMouseEnter={e => { if (!isEditing) e.currentTarget.style.background="rgba(99,102,241,0.08)"; }}
                      onMouseLeave={e => { if (!isEditing) e.currentTarget.style.background=idx%2===0?"transparent":"rgba(255,255,255,0.02)"; }}>

                      <td style={{ padding:"10px 16px", color:"#475569", fontSize:"12px" }}>
                        {(currentPage-1)*ROWS_PER_PAGE+idx+1}
                      </td>

                      <td style={{ padding: "10px 16px", maxWidth: "300px" }}>
                        {isEditing ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            <textarea value={editData.Question} onChange={e => setEditData(p=>({...p,Question:e.target.value}))} rows={2} style={{...inStyle,resize:"vertical"}} />
                            <p style={{ margin: 0, fontSize: "10px", color: "#475569" }}>
                              💡 <code style={{ color: "#a5b4fc" }}>$math$</code> inline · <code style={{ color: "#a5b4fc" }}>$$math$$</code> block
                            </p>
                            {/* Inline image upload */}
                            {editData.imageUrl ? (
                              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                <img src={editData.imageUrl} alt="q-img" style={{ height: "48px", borderRadius: "4px", objectFit: "contain", border: "1px solid rgba(255,255,255,0.1)" }} />
                                <button type="button" onClick={() => setEditData(p=>({...p,imageUrl:""}))} style={{ padding: "3px 8px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "5px", color: "#fca5a5", fontSize: "10px", cursor: "pointer" }}>✕ Remove</button>
                              </div>
                            ) : (
                              <label htmlFor={`imgInput-${q.id}`} style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 10px", background: "rgba(255,255,255,0.05)", border: "1px dashed rgba(255,255,255,0.2)", borderRadius: "6px", cursor: imgUploading ? "not-allowed" : "pointer", fontSize: "11px", color: "#94a3b8" }}>
                                {imgUploading ? `⏳ ${imgProgress}%` : "📷 Add Image"}
                                <input id={`imgInput-${q.id}`} type="file" accept="image/*" style={{ display: "none" }} disabled={imgUploading}
                                  onChange={async (ev) => {
                                    const f = ev.target.files[0]; if (!f) return;
                                    try { const url = await uploadImage(f); setEditData(p=>({...p,imageUrl:url})); }
                                    catch (err) { alert("Upload failed: " + err.message); }
                                  }} />
                              </label>
                            )}
                          </div>
                        ) : (
                          <QuestionMedia
                            text={q.Question}
                            imageUrl={q.imageUrl}
                            compact={true}
                            style={{ color: "#e2e8f0", fontSize: "13px", cursor: isPrivileged ? "pointer" : "default" }}
                          />
                        )}
                      </td>

                      <td style={{ padding:"10px 16px" }}>
                        {isEditing ? (
                          <input value={editData.Subject} onChange={e => setEditData(p=>({...p,Subject:e.target.value}))} style={inStyle} />
                        ) : (
                          <span style={{ color:"#a5b4fc", fontWeight:"600", cursor: isPrivileged ? "pointer" : "default" }} onClick={isPrivileged ? () => startEdit(q) : undefined}>{q.Subject||"—"}</span>
                        )}
                      </td>

                      <td style={{ padding:"10px 16px" }}>
                        {isEditing ? (
                          <input value={editData.Department} onChange={e => setEditData(p=>({...p,Department:e.target.value}))} style={inStyle} />
                        ) : (
                          <span style={{ color:"#94a3b8", cursor: isPrivileged ? "pointer" : "default" }} onClick={isPrivileged ? () => startEdit(q) : undefined}>{q.Department||"—"}</span>
                        )}
                      </td>

                      <td style={{ padding:"10px 16px", textAlign:"center" }}>
                        {isEditing ? (
                          <input value={editData.Semester} onChange={e => setEditData(p=>({...p,Semester:e.target.value}))} style={{...inStyle,width:"60px",textAlign:"center"}} />
                        ) : (
                          <span style={{ color:"#94a3b8", cursor: isPrivileged ? "pointer" : "default" }} onClick={isPrivileged ? () => startEdit(q) : undefined}>{q.Semester||"—"}</span>
                        )}
                      </td>

                      <td style={{ padding:"10px 16px", textAlign:"center" }}>
                        {isEditing ? (
                          <input value={editData.Marks} onChange={e => setEditData(p=>({...p,Marks:e.target.value}))} style={{...inStyle,width:"60px",textAlign:"center"}} />
                        ) : (
                          <span style={{ color:"#e2e8f0", fontWeight:"700", cursor: isPrivileged ? "pointer" : "default" }} onClick={isPrivileged ? () => startEdit(q) : undefined}>{q.Marks||"—"}</span>
                        )}
                      </td>

                      <td style={{ padding:"10px 16px", textAlign:"center" }}>
                        {isEditing ? (
                          <input value={editData.CO} onChange={e => setEditData(p=>({...p,CO:e.target.value}))} style={{...inStyle,width:"60px",textAlign:"center"}} />
                        ) : (
                          <span style={{ color:"#94a3b8", cursor: isPrivileged ? "pointer" : "default" }} onClick={isPrivileged ? () => startEdit(q) : undefined}>{q.CO||"—"}</span>
                        )}
                      </td>

                      <td style={{ padding:"10px 16px" }}>
                        {isEditing ? (
                          <select value={editData["Level of que"]} onChange={e => setEditData(p=>({...p,"Level of que":e.target.value}))} style={{...inStyle,width:"100px"}}>
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Difficult">Difficult</option>
                          </select>
                        ) : (
                          <span style={{...difficultyStyle(q["Level of que"]),padding:"3px 10px",borderRadius:"20px",fontSize:"12px",fontWeight:"600",cursor: isPrivileged ? "pointer" : "default"}}
                            onClick={isPrivileged ? () => startEdit(q) : undefined}>
                            {q["Level of que"]||"—"}
                          </span>
                        )}
                      </td>

                      {isPrivileged && (
                        <td style={{ padding:"10px 16px" }}>
                          {isEditing ? (
                            <div style={{ display:"flex", gap:"6px" }}>
                              <button onClick={() => saveEdit(q.id)} disabled={saving}
                                style={{ padding:"5px 10px", background:"rgba(34,197,94,0.15)", border:"1px solid rgba(34,197,94,0.4)", borderRadius:"7px", color:"#86efac", fontSize:"12px", fontWeight:"600", cursor:"pointer", display:"flex", alignItems:"center", gap:"4px" }}>
                                <FaCheck size={10} /> {saving?"...":"Save"}
                              </button>
                              <button onClick={cancelEdit}
                                style={{ padding:"5px 10px", background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"7px", color:"#fca5a5", fontSize:"12px", fontWeight:"600", cursor:"pointer", display:"flex", alignItems:"center", gap:"4px" }}>
                                <FaTimes size={10} /> Cancel
                              </button>
                            </div>
                          ) : (
                            <div style={{ display:"flex", gap:"6px" }}>
                              <button onClick={() => startEdit(q)}
                                style={{ padding:"5px 10px", background:"rgba(99,102,241,0.12)", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"7px", color:"#a5b4fc", fontSize:"12px", fontWeight:"600", cursor:"pointer", display:"flex", alignItems:"center", gap:"4px" }}>
                                <FaPen size={9} /> Edit
                              </button>
                              <button onClick={() => deleteQuestion(q.id)}
                                style={{ padding:"5px 10px", background:"rgba(239,68,68,0.12)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"7px", color:"#fca5a5", fontSize:"12px", fontWeight:"600", cursor:"pointer", display:"flex", alignItems:"center", gap:"4px" }}>
                                <FaTrash size={9} /> Delete
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:"16px", color:"#64748b", fontSize:"13px" }}>
            <span>Showing {(currentPage-1)*ROWS_PER_PAGE+1}–{Math.min(currentPage*ROWS_PER_PAGE,filtered.length)} of {filtered.length} questions</span>
            <div style={{ display:"flex", gap:"8px" }}>
              <button disabled={currentPage===1} onClick={() => { setCurrentPage(p=>p-1); cancelEdit(); }}
                style={{ padding:"7px 14px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"8px", color:currentPage===1?"#334155":"#e2e8f0", cursor:currentPage===1?"not-allowed":"pointer", fontSize:"13px" }}>
                ← Prev
              </button>
              {Array.from({length:totalPages},(_,i)=>i+1).map(p => (
                <button key={p} onClick={() => { setCurrentPage(p); cancelEdit(); }}
                  style={{ padding:"7px 12px", background:p===currentPage?"linear-gradient(135deg,#6366f1,#8b5cf6)":"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"8px", color:"#e2e8f0", cursor:"pointer", fontSize:"13px", fontWeight:p===currentPage?"700":"400" }}>
                  {p}
                </button>
              ))}
              <button disabled={currentPage===totalPages} onClick={() => { setCurrentPage(p=>p+1); cancelEdit(); }}
                style={{ padding:"7px 14px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"8px", color:currentPage===totalPages?"#334155":"#e2e8f0", cursor:currentPage===totalPages?"not-allowed":"pointer", fontSize:"13px" }}>
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        select option { background:#0d1b4b; color:#e2e8f0; }
        input::placeholder { color:#475569; }
        ::-webkit-scrollbar { width:6px; height:6px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:rgba(99,102,241,0.4); border-radius:3px; }
        @media (max-width: 768px) {
          .vq-header { flex-direction: column; align-items: flex-start !important; }
          .vq-diff-stats { flex-wrap: wrap; }
          .vq-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        }
      `}</style>
    </div>
  );
}

export default ViewQuestions;