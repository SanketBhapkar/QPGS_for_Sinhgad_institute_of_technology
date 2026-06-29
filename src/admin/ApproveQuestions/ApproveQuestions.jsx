import { useEffect, useState } from "react";
import { collection, getDocs, doc, updateDoc, addDoc, query, orderBy } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import QuestionMedia from "../../components/QuestionMedia/QuestionMedia";

const card = {
  background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
  borderRadius:"16px", backdropFilter:"blur(16px)", boxShadow:"0 8px 32px rgba(0,0,0,0.3)",
};

const Toast = ({ msg, type }) => (
  <div style={{
    position:"fixed", bottom:"28px", right:"28px", zIndex:200,
    padding:"12px 20px", borderRadius:"12px", fontSize:"13px", fontWeight:"600",
    background: type==="success" ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
    border:`1px solid ${type==="success" ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)"}`,
    color: type==="success" ? "#6ee7b7" : "#fca5a5",
    boxShadow:"0 8px 32px rgba(0,0,0,0.4)", animation:"slideUp 0.25s ease",
    display:"flex", alignItems:"center", gap:"10px", maxWidth:"360px",
  }}>
    <span style={{ fontSize:"16px" }}>{type==="success" ? "✓" : "✕"}</span>
    {msg}
  </div>
);

// FIX: Firestore stores "Level of que" — helper reads it safely from a request object
const getLevel = (r) => r["Level of que"] || r.level || "";

const LEVEL_STYLE = {
  Easy:      { bg:"rgba(16,185,129,0.15)", color:"#6ee7b7" },
  Medium:    { bg:"rgba(245,158,11,0.15)", color:"#fde68a" },
  Difficult: { bg:"rgba(239,68,68,0.15)",  color:"#fca5a5" },
};

export default function ApproveQuestions() {
  const me = useAuth();

  const [requests,   setRequests]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [activeTab,  setActiveTab]  = useState("pending");
  const [selected,   setSelected]   = useState(new Set());
  const [processing, setProcessing] = useState(false);
  const [edited,     setEdited]     = useState({}); // { id: { Question, Marks, "Level of que" } }

  const handleEdit = (id, field, val) => {
    setEdited(p => ({
      ...p,
      [id]: { ...(p[id] || {}), [field]: val }
    }));
  };

  const [deptFilter,    setDeptFilter]    = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectNote,   setRejectNote]   = useState("");
  const [rejecting,    setRejecting]    = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!me.loading) fetchRequests(); }, [me.loading]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      let docs;
      try {
        const snap = await getDocs(query(collection(db, "questionRequests"), orderBy("submittedAt", "desc")));
        docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (indexErr) {
        console.warn("orderBy index missing — falling back:", indexErr.message);
        const snap = await getDocs(collection(db, "questionRequests"));
        docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        docs.sort((a, b) => (b.submittedAt?.seconds ?? 0) - (a.submittedAt?.seconds ?? 0));
      }
      setRequests(docs);
      setSelected(new Set());
    } catch(e) {
      console.error("fetchRequests failed:", e);
      showToast("Failed to load requests.", "error");
    } finally {
      setLoading(false);
    }
  };

  const approveSingle = async (req) => {
    setProcessing(true);
    // Use edited values from local state if they exist, otherwise use original
    const e = edited[req.id] || {};
    const finalQuestion = (e.Question ?? req.question) || "";
    const finalMarks    = Number(e.Marks ?? req.marks) || 0;
    const finalLevel    = e["Level of que"] || getLevel(req);

    try {
      await addDoc(collection(db, "questions"), {
        Department:     req.department   || "",
        Semester:       req.semester     || "",
        Subject:        req.subject      || "",
        Question:       finalQuestion,
        Marks:          finalMarks,
        "Level of que": finalLevel,
        CO:             req.co           || "",
        imageUrl:       req.imageUrl     || "",
      });
      await updateDoc(doc(db, "questionRequests", req.id), {
        status:"approved", 
        reviewedBy: me.uid, 
        reviewedAt: new Date(),
        // Also update the request itself with the final values used
        question: finalQuestion,
        marks:    finalMarks,
        "Level of que": finalLevel,
      });
      setRequests(prev => prev.map(r => r.id === req.id ? { 
        ...r, 
        status:"approved",
        question: finalQuestion,
        marks:    finalMarks,
        "Level of que": finalLevel
      } : r));
      setSelected(prev => { const n = new Set(prev); n.delete(req.id); return n; });
      showToast("Question approved and added to the bank.");
    } catch(e) {
      console.error("approveSingle failed:", e);
      showToast("Failed to approve. Try again.", "error");
    } finally { setProcessing(false); }
  };

  const approveBulk = async () => {
    if (selected.size === 0) return;
    setProcessing(true);
    try {
      const toApprove = requests.filter(r => selected.has(r.id) && r.status === "pending");
      for (const req of toApprove) {
        const e = edited[req.id] || {};
        const finalQuestion = (e.Question ?? req.question) || "";
        const finalMarks    = Number(e.Marks ?? req.marks) || 0;
        const finalLevel    = e["Level of que"] || getLevel(req);

        await addDoc(collection(db, "questions"), {
          Department:     req.department   || "",
          Semester:       req.semester     || "",
          Subject:        req.subject      || "",
          Question:       finalQuestion,
          Marks:          finalMarks,
          "Level of que": finalLevel,
          CO:             req.co           || "",
          imageUrl:       req.imageUrl     || "",
        });
        await updateDoc(doc(db, "questionRequests", req.id), {
          status:"approved", 
          reviewedBy: me.uid, 
          reviewedAt: new Date(),
          question: finalQuestion,
          marks:    finalMarks,
          "Level of que": finalLevel,
        });
      }
      setRequests(prev => prev.map(r => {
        if (!selected.has(r.id)) return r;
        const e = edited[r.id] || {};
        return { 
          ...r, 
          status:"approved",
          question: e.Question ?? r.question,
          marks:    e.Marks    ?? r.marks,
          "Level of que": e["Level of que"] || getLevel(r)
        };
      }));
      setSelected(new Set());
      showToast(`${toApprove.length} question${toApprove.length !== 1 ? "s" : ""} approved and added to the bank.`);
    } catch(e) {
      console.error("approveBulk failed:", e);
      showToast("Bulk approve failed.", "error");
    } finally { setProcessing(false); }
  };

  const confirmReject = async () => {
    if (!rejectNote.trim()) { alert("Please enter a rejection reason."); return; }
    setRejecting(true);
    try {
      const ids = rejectTarget === "bulk" ? [...selected] : [rejectTarget];
      for (const id of ids) {
        await updateDoc(doc(db, "questionRequests", id), {
          status:"rejected", reviewedBy: me.uid, reviewedAt: new Date(), reviewNote: rejectNote.trim(),
        });
      }
      setRequests(prev => prev.map(r => ids.includes(r.id) ? { ...r, status:"rejected", reviewNote:rejectNote.trim() } : r));
      setSelected(new Set());
      setRejectTarget(null);
      setRejectNote("");
      showToast(`${ids.length} question${ids.length !== 1 ? "s" : ""} rejected.`);
    } catch(e) {
      console.error("confirmReject failed:", e);
      showToast("Reject failed.", "error");
    } finally { setRejecting(false); }
  };

  const togSel = id => setSelected(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const uniqueDepts    = [...new Set(requests.map(r => r.department).filter(Boolean))].sort();
  const uniqueSubjects = [...new Set(requests.map(r => r.subject).filter(Boolean))].sort();
  const uniqueTeachers = [...new Set(requests.map(r => r.submittedByName).filter(Boolean))].sort();

  const filtered = requests.filter(r =>
    r.status === activeTab &&
    (!deptFilter    || r.department      === deptFilter)    &&
    (!subjectFilter || r.subject         === subjectFilter) &&
    (!teacherFilter || r.submittedByName === teacherFilter)
  );

  const pendingCount  = requests.filter(r => r.status === "pending").length;
  const approvedCount = requests.filter(r => r.status === "approved").length;
  const rejectedCount = requests.filter(r => r.status === "rejected").length;
  const pendingSel    = filtered.filter(r => selected.has(r.id) && r.status === "pending");

  const inp = {
    padding:"9px 14px", background:"rgba(255,255,255,0.07)",
    border:"1px solid rgba(255,255,255,0.15)", borderRadius:"10px",
    color:"#e2e8f0", fontSize:"13px", outline:"none",
  };

  // me.loading guard
  if (me.loading) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ width:"32px", height:"32px", border:"3px solid rgba(99,102,241,0.3)", borderTop:"3px solid #6366f1", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", padding:"36px 32px", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0", position:"relative" }}>
      <div style={{ position:"fixed", top:"-10%", left:"-5%", width:"400px", height:"400px",
        background:"radial-gradient(circle,rgba(99,102,241,0.12) 0%,transparent 70%)", pointerEvents:"none", zIndex:0 }} />

      <div style={{ position:"relative", zIndex:1, maxWidth:"1300px", margin:"0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom:"28px", display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div>
            <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:0 }}>✅ Approve Questions</h1>
            <p style={{ color:"#64748b", fontSize:"14px", marginTop:"6px" }}>Review faculty submissions before they enter the question bank.</p>
          </div>
          <button onClick={fetchRequests} style={{ ...inp, cursor:"pointer" }}>🔄 Refresh</button>
        </div>

        {/* Tabs */}
        <div style={{ display:"flex", gap:"4px", background:"rgba(255,255,255,0.04)", borderRadius:"12px", padding:"4px", width:"fit-content", marginBottom:"20px" }}>
          {[
            { key:"pending",  label:"Pending",  count:pendingCount,  color:"#fde68a" },
            { key:"approved", label:"Approved", count:approvedCount, color:"#6ee7b7" },
            { key:"rejected", label:"Rejected", count:rejectedCount, color:"#fca5a5" },
          ].map(({ key, label, count, color }) => (
            <button key={key} onClick={() => { setActiveTab(key); setSelected(new Set()); }}
              style={{ padding:"8px 20px", borderRadius:"9px", border:"none", cursor:"pointer", fontSize:"13px", fontWeight:"700",
                background:activeTab===key?"linear-gradient(135deg,#6366f1,#8b5cf6)":"transparent",
                color:activeTab===key?"#fff":"#64748b",
                boxShadow:activeTab===key?"0 4px 12px rgba(99,102,241,0.35)":"none",
                display:"flex", alignItems:"center", gap:"8px" }}>
              {label}
              <span style={{ padding:"1px 7px", borderRadius:"20px", fontSize:"11px",
                background:activeTab===key?"rgba(255,255,255,0.2)":"rgba(0,0,0,0.2)",
                color:activeTab===key?"#fff":color }}>
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* Filters + bulk actions */}
        <div style={{ display:"flex", gap:"10px", marginBottom:"14px", flexWrap:"wrap", alignItems:"center" }}>
          <select style={inp} value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
            <option value="">All Departments</option>
            {uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select style={inp} value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}>
            <option value="">All Subjects</option>
            {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select style={inp} value={teacherFilter} onChange={e => setTeacherFilter(e.target.value)}>
            <option value="">All Teachers</option>
            {uniqueTeachers.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span style={{ fontSize:"13px", color:"#64748b" }}>{filtered.length} question{filtered.length !== 1 ? "s" : ""}</span>

          {activeTab === "pending" && filtered.length > 0 && (
            <div style={{ marginLeft:"auto", display:"flex", gap:"8px", alignItems:"center" }}>
              {selected.size > 0 && <span style={{ fontSize:"12px", color:"#a5b4fc" }}>{selected.size} selected</span>}
              <button onClick={() => selected.size === filtered.length ? setSelected(new Set()) : setSelected(new Set(filtered.map(r => r.id)))}
                style={{ padding:"7px 14px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.15)", borderRadius:"8px", color:"#94a3b8", fontSize:"12px", cursor:"pointer" }}>
                {selected.size === filtered.length ? "Deselect All" : "Select All"}
              </button>
              {pendingSel.length > 0 && <>
                <button onClick={approveBulk} disabled={processing}
                  style={{ padding:"7px 16px", background:"rgba(16,185,129,0.2)", border:"1px solid rgba(16,185,129,0.4)", borderRadius:"8px", color:"#6ee7b7", fontSize:"12px", fontWeight:"700", cursor:processing?"not-allowed":"pointer" }}>
                  {processing ? "…" : `✓ Approve ${pendingSel.length}`}
                </button>
                <button onClick={() => setRejectTarget("bulk")}
                  style={{ padding:"7px 16px", background:"rgba(239,68,68,0.15)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"8px", color:"#fca5a5", fontSize:"12px", fontWeight:"700", cursor:"pointer" }}>
                  ✕ Reject {pendingSel.length}
                </button>
              </>}
            </div>
          )}
        </div>

        {/* Table */}
        <div style={{ ...card, overflow:"hidden" }}>
          {loading ? (
            <div style={{ padding:"60px", textAlign:"center", color:"#64748b" }}>⏳ Loading…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding:"60px", textAlign:"center" }}>
              <div style={{ fontSize:"36px", marginBottom:"12px" }}>{activeTab === "pending" ? "🎉" : "📭"}</div>
              <p style={{ color:"#64748b", fontSize:"14px", margin:0 }}>
                {activeTab === "pending" ? "All caught up! No pending questions." : `No ${activeTab} questions.`}
              </p>
            </div>
          ) : (
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"13px" }}>
              <thead>
                <tr style={{ background:"rgba(99,102,241,0.15)", borderBottom:"1px solid rgba(255,255,255,0.1)" }}>
                  {activeTab === "pending" && <th style={{ padding:"11px 14px", width:"36px" }}></th>}
                  {["Question","Subject","Dept","Sem","Marks","Level","CO","Submitted By", activeTab === "pending" ? "Actions" : "Review Note"].map(h => (
                    <th key={h} style={{ padding:"11px 14px", textAlign:"left", color:"#94a3b8", fontSize:"10px", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.07em", whiteSpace:"nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, idx) => {
                  // FIX: use getLevel() helper — was r.level which is always undefined
                  const level = getLevel(r);
                  const ls    = LEVEL_STYLE[level] || {};
                  const sel   = selected.has(r.id);
                  return (
                    <tr key={r.id}
                      style={{ borderBottom:"1px solid rgba(255,255,255,0.05)", background:sel?"rgba(99,102,241,0.1)":idx%2===0?"transparent":"rgba(255,255,255,0.02)" }}
                      onMouseEnter={e => { if (!sel) e.currentTarget.style.background = "rgba(99,102,241,0.06)"; }}
                      onMouseLeave={e => { if (!sel) e.currentTarget.style.background = idx%2===0?"transparent":"rgba(255,255,255,0.02)"; }}>

                      {activeTab === "pending" && (
                        <td style={{ padding:"11px 14px" }}>
                          <input type="checkbox" checked={sel} onChange={() => togSel(r.id)}
                            style={{ width:"16px", height:"16px", cursor:"pointer", accentColor:"#6366f1" }} />
                        </td>
                      )}
                      <td style={{ padding: "11px 14px", maxWidth: "350px" }}>
                        {activeTab === "pending" ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            <textarea
                              value={edited[r.id]?.Question ?? r.question}
                              onChange={(e) => handleEdit(r.id, "Question", e.target.value)}
                              rows={2}
                              style={{
                                width: "100%", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.1)",
                                borderRadius: "6px", color: "#e2e8f0", fontSize: "12px", padding: "6px 8px", outline: "none", resize: "vertical"
                              }}
                            />
                            {r.imageUrl && (
                              <img src={r.imageUrl} alt="q-diagram"
                                style={{ maxWidth: "100%", maxHeight: "80px", borderRadius: "4px", objectFit: "contain", border: "1px solid rgba(255,255,255,0.1)" }} />
                            )}
                          </div>
                        ) : (
                          <QuestionMedia
                            text={r.question}
                            imageUrl={r.imageUrl}
                            compact={true}
                            style={{ color: "#e2e8f0", fontSize: "13px" }}
                          />
                        )}
                      </td>
                      <td style={{ padding: "11px 14px", color: "#a5b4fc", fontWeight: "600", whiteSpace: "nowrap" }}>{r.subject || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", fontSize: "12px" }}>{r.department || "—"}</td>
                      <td style={{ padding: "11px 14px", color: "#94a3b8", textAlign: "center" }}>{r.semester || "—"}</td>
                      <td style={{ padding: "11px 14px", textAlign: "center" }}>
                        {activeTab === "pending" ? (
                          <input
                            type="number"
                            value={edited[r.id]?.Marks ?? r.marks}
                            onChange={(e) => handleEdit(r.id, "Marks", e.target.value)}
                            style={{
                              width: "50px", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "6px", color: "#e2e8f0", fontSize: "12px", padding: "4px 6px", textAlign: "center"
                            }}
                          />
                        ) : (
                          <span style={{ color: "#e2e8f0", fontWeight: "700" }}>{r.marks || "—"}</span>
                        )}
                      </td>
                      <td style={{ padding: "11px 14px" }}>
                        {activeTab === "pending" ? (
                          <select
                            value={edited[r.id]?.["Level of que"] || getLevel(r)}
                            onChange={(e) => handleEdit(r.id, "Level of que", e.target.value)}
                            style={{
                              background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "6px", color: "#e2e8f0", fontSize: "11px", padding: "4px"
                            }}
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Difficult">Difficult</option>
                          </select>
                        ) : (
                          level ? <span style={{ padding: "3px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: "600", background: ls.bg, color: ls.color }}>{level}</span> : "—"
                        )}
                      </td>
                      <td style={{ padding:"11px 14px", color:"#94a3b8", textAlign:"center" }}>{r.co || "—"}</td>
                      <td style={{ padding:"11px 14px" }}>
                        <div style={{ color:"#e2e8f0", fontSize:"12px", fontWeight:"600" }}>{r.submittedByName || "—"}</div>
                        <div style={{ color:"#64748b", fontSize:"11px" }}>
                          {r.submittedAt?.seconds ? new Date(r.submittedAt.seconds * 1000).toLocaleDateString("en-IN") : "—"}
                        </div>
                      </td>
                      {activeTab === "pending" ? (
                        <td style={{ padding:"11px 14px" }}>
                          <div style={{ display:"flex", gap:"6px" }}>
                            <button onClick={() => approveSingle(r)} disabled={processing}
                              style={{ padding:"5px 12px", background:"rgba(16,185,129,0.2)", border:"1px solid rgba(16,185,129,0.4)", borderRadius:"7px", color:"#6ee7b7", fontSize:"11px", fontWeight:"700", cursor:processing?"not-allowed":"pointer" }}>
                              ✓ Approve
                            </button>
                            <button onClick={() => { setRejectTarget(r.id); setRejectNote(""); }}
                              style={{ padding:"5px 12px", background:"rgba(239,68,68,0.12)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"7px", color:"#fca5a5", fontSize:"11px", fontWeight:"700", cursor:"pointer" }}>
                              ✕ Reject
                            </button>
                          </div>
                        </td>
                      ) : (
                        <td style={{ padding:"11px 14px", maxWidth:"180px" }}>
                          <span style={{ fontSize:"12px", color:"#94a3b8", fontStyle:"italic" }}>{r.reviewNote || "—"}</span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Reject Modal */}
      {rejectTarget && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.75)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px" }}
          onClick={() => setRejectTarget(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background:"#0d1b4b", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"16px", width:"100%", maxWidth:"480px", padding:"28px", boxShadow:"0 20px 60px rgba(0,0,0,0.6)" }}>
            <h3 style={{ margin:"0 0 8px", fontSize:"17px", fontWeight:"700", color:"#f1f5f9" }}>
              Reject {rejectTarget === "bulk" ? `${pendingSel.length} Questions` : "Question"}
            </h3>
            <p style={{ color:"#64748b", fontSize:"13px", margin:"0 0 16px" }}>The submitter will see this note. Be specific so they can fix and resubmit.</p>
            <textarea
              placeholder="e.g. Question is ambiguous — please rephrase. Marks should be 5 not 2."
              value={rejectNote} onChange={e => setRejectNote(e.target.value)} rows={4}
              style={{ width:"100%", padding:"12px 14px", background:"rgba(255,255,255,0.07)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"10px", color:"#e2e8f0", fontSize:"13px", outline:"none", resize:"vertical", boxSizing:"border-box", fontFamily:"inherit" }} />
            <div style={{ display:"flex", gap:"10px", marginTop:"16px" }}>
              <button onClick={() => setRejectTarget(null)}
                style={{ flex:1, padding:"11px", background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:"10px", color:"#94a3b8", fontSize:"14px", fontWeight:"600", cursor:"pointer" }}>
                Cancel
              </button>
              <button onClick={confirmReject} disabled={rejecting || !rejectNote.trim()}
                style={{ flex:2, padding:"11px", background:rejecting||!rejectNote.trim()?"rgba(239,68,68,0.3)":"linear-gradient(135deg,#ef4444,#dc2626)", border:"none", borderRadius:"10px", color:"#fff", fontSize:"14px", fontWeight:"700", cursor:rejecting||!rejectNote.trim()?"not-allowed":"pointer" }}>
                {rejecting ? "Rejecting…" : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        select option{background:#0d1b4b;color:#e2e8f0}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
        @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </div>
  );
}