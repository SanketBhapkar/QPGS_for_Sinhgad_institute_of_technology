import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { getOfflineCacheStats, cacheUserData } from "../../utils/offlineCacheManager";

// ── Design tokens ────────────────────────────────────────────────────────
const glass = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  padding: "24px 28px",
};

const inputStyle = {
  width: "100%", padding: "10px 14px",
  background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "10px", color: "#e2e8f0",
  fontSize: "14px", outline: "none",
  boxSizing: "border-box", transition: "border-color 0.2s",
};

const labelStyle = {
  display: "block", fontSize: "12px", fontWeight: "600",
  color: "#94a3b8", marginBottom: "6px",
  textTransform: "uppercase", letterSpacing: "0.06em",
};

const sectionTitle = {
  fontSize: "15px", fontWeight: "700", color: "#e2e8f0",
  margin: "0 0 20px", paddingBottom: "12px",
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  display: "flex", alignItems: "center", gap: "8px",
};

const Tag = ({ label, onRemove, color = "#6366f1" }) => (
  <div style={{ display:"flex", alignItems:"center", gap:"6px", padding:"5px 10px 5px 12px", background:`${color}22`, border:`1px solid ${color}55`, borderRadius:"8px", fontSize:"13px", color:"#e2e8f0", fontWeight:"500" }}>
    {label}
    {onRemove && (
      <button onClick={onRemove} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"14px", lineHeight:1, padding:"0 0 0 2px" }}>×</button>
    )}
  </div>
);

// ── Toast notification ───────────────────────────────────────────────────
function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3000);
    return () => clearTimeout(t);
  }, [onClose]);
  const colors = { success:["rgba(16,185,129,0.15)","rgba(16,185,129,0.4)","#6ee7b7"], error:["rgba(239,68,68,0.15)","rgba(239,68,68,0.4)","#fca5a5"] };
  const [bg, border, color] = colors[type] || colors.success;
  return (
    <div style={{ position:"fixed", bottom:"28px", right:"28px", zIndex:1000, padding:"12px 20px", background:bg, border:`1px solid ${border}`, borderRadius:"12px", color, fontSize:"14px", fontWeight:"600", display:"flex", alignItems:"center", gap:"10px", boxShadow:"0 8px 32px rgba(0,0,0,0.3)", animation:"slideUp 0.3s ease" }}>
      {type==="success" ? "✅" : "❌"} {message}
      <button onClick={onClose} style={{ background:"none", border:"none", color, cursor:"pointer", fontSize:"16px", marginLeft:"4px" }}>×</button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  institutionName:    "Sinhgad Institute of Technology",
  shortName:          "SIT",
  affiliation:        "Savitribai Phule Pune University",
  address:            "Lonavala, Pune",
  examInstructions:   "Attempt all sections. Read each question carefully. All questions are compulsory unless stated otherwise.",
  departments:        ["Computer Engineering","Mechanical Engineering","Civil Engineering","Electronics & Telecommunication"],
  examTypes:          ["Unit Test 1","Unit Test 2","Class Test","Practice Test","Semester End Exam"],
  coLabels:           ["CO1","CO2","CO3","CO4","CO5","CO6"],
  allowSelfRegister:  true,
  requireApproval:    true,
  maxQuestionsPerPaper: 50,
};

export default function Settings() {
  const me = useAuth();

  const [activeTab,    setActiveTab]    = useState("institution");
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [toast,        setToast]        = useState(null);
  const [cacheStats,   setCacheStats]   = useState({ questions: { cached: 0, total: 0 }, papers: { cached: 0, total: 0 }, templates: { cached: 0, total: 0 }, subjects: { cached: 0, total: 0 } });
  const [cachingInProgress, setCachingInProgress] = useState(false);

  // Institution fields
  const [institutionName,    setInstitutionName]    = useState("");
  const [shortName,          setShortName]          = useState("");
  const [affiliation,        setAffiliation]        = useState("");
  const [address,            setAddress]            = useState("");
  const [examInstructions,   setExamInstructions]   = useState("");

  // Lists
  const [departments, setDepartments] = useState([]);
  const [examTypes,   setExamTypes]   = useState([]);
  const [coLabels,    setCoLabels]    = useState([]);

  // New item inputs
  const [newDept,    setNewDept]    = useState("");
  const [newExam,    setNewExam]    = useState("");
  const [newCO,      setNewCO]      = useState("");

  // Preferences
  const [allowSelfRegister,    setAllowSelfRegister]    = useState(true);
  const [requireApproval,      setRequireApproval]      = useState(true);
  const [maxQuestionsPerPaper, setMaxQuestionsPerPaper] = useState(50);

  // ── Load settings from Firestore ────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDoc(doc(db, "config", "settings"));
        const d    = snap.exists() ? snap.data() : DEFAULT_SETTINGS;

        setInstitutionName(d.institutionName    || DEFAULT_SETTINGS.institutionName);
        setShortName(d.shortName                || DEFAULT_SETTINGS.shortName);
        setAffiliation(d.affiliation            || DEFAULT_SETTINGS.affiliation);
        setAddress(d.address                    || DEFAULT_SETTINGS.address);
        setExamInstructions(d.examInstructions  || DEFAULT_SETTINGS.examInstructions);
        setDepartments(d.departments            || DEFAULT_SETTINGS.departments);
        setExamTypes(d.examTypes                || DEFAULT_SETTINGS.examTypes);
        setCoLabels(d.coLabels                  || DEFAULT_SETTINGS.coLabels);
        setAllowSelfRegister(d.allowSelfRegister !== false);
        setRequireApproval(d.requireApproval    !== false);
        setMaxQuestionsPerPaper(d.maxQuestionsPerPaper || 50);
      } catch (err) {
        console.error("Settings load error:", err);
        showToast("Failed to load settings.", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Load cache stats
  useEffect(() => {
    const loadCacheStats = async () => {
      try {
        const stats = await getOfflineCacheStats(me);
        setCacheStats(stats);
      } catch (e) {
        console.error("Failed to load cache stats", e);
      }
    };
    loadCacheStats();
  }, [me]);

  const showToast = (message, type = "success") => setToast({ message, type });

  // Refresh offline cache
  const refreshOfflineCache = async () => {
    setCachingInProgress(true);
    try {
      // Request persistent storage permission on mobile
      if (navigator.storage && navigator.storage.persist) {
        const persistent = await navigator.storage.persist();
        if (persistent) showToast("Storage permission granted.", "success");
      }

      // Trigger data caching
      await cacheUserData(me);

      // Update stats
      const stats = await getOfflineCacheStats(me);
      setCacheStats(stats);
      showToast(`Cache refreshed! ${stats.questions.cached}/${stats.questions.total} questions, ${stats.subjects.cached} subjects cached.`, "success");
    } catch (e) {
      console.error("Cache refresh failed:", e);
      showToast("Failed to refresh cache.", "error");
    } finally {
      setCachingInProgress(false);
    }
  };

  // ── Save to Firestore ────────────────────────────────────────────────
  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, "config", "settings"), {
        institutionName, shortName, affiliation, address, examInstructions,
        departments, examTypes, coLabels,
        allowSelfRegister, requireApproval, maxQuestionsPerPaper,
        updatedBy:   me.uid || "",
        updatedAt:   serverTimestamp(),
      });
      showToast("Settings saved successfully!", "success");
    } catch (err) {
      console.error("Settings save error:", err);
      showToast("Failed to save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  // ── List helpers ─────────────────────────────────────────────────────
  const addToList = (list, setList, value, reset, label) => {
    const v = value.trim();
    if (!v) return;
    if (list.includes(v)) { showToast(`"${v}" already exists.`, "error"); return; }
    setList([...list, v]);
    reset("");
  };

  const removeFromList = (list, setList, item) => setList(list.filter(i => i !== item));

  const moveUp   = (list, setList, idx) => { if (idx===0) return; const n=[...list]; [n[idx-1],n[idx]]=[n[idx],n[idx-1]]; setList(n); };
  const moveDown = (list, setList, idx) => { if (idx===list.length-1) return; const n=[...list]; [n[idx],n[idx+1]]=[n[idx+1],n[idx]]; setList(n); };

  // ── Reset to defaults ────────────────────────────────────────────────
  const resetToDefaults = () => {
    if (!window.confirm("Reset all settings to default values? This cannot be undone.")) return;
    const d = DEFAULT_SETTINGS;
    setInstitutionName(d.institutionName); setShortName(d.shortName);
    setAffiliation(d.affiliation); setAddress(d.address);
    setExamInstructions(d.examInstructions); setDepartments([...d.departments]);
    setExamTypes([...d.examTypes]); setCoLabels([...d.coLabels]);
    setAllowSelfRegister(d.allowSelfRegister); setRequireApproval(d.requireApproval);
    setMaxQuestionsPerPaper(d.maxQuestionsPerPaper);
    showToast("Reset to defaults — click Save to persist.", "success");
  };

  const tabs = [
    { id:"institution", label:"🏛 Institution",   },
    { id:"paper",       label:"📋 Paper Config",  },
    { id:"preferences", label:"⚙️ Preferences",   },
  ];

  const Toggle = ({ checked, onChange, label, description }) => (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 0", borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
      <div>
        <p style={{ margin:0, fontSize:"14px", fontWeight:"600", color:"#e2e8f0" }}>{label}</p>
        {description && <p style={{ margin:"2px 0 0", fontSize:"12px", color:"#64748b" }}>{description}</p>}
      </div>
      <button onClick={() => onChange(!checked)}
        style={{ width:"44px", height:"24px", borderRadius:"12px", border:"none", cursor:"pointer", transition:"background 0.2s", position:"relative", background: checked?"#6366f1":"rgba(255,255,255,0.12)", flexShrink:0 }}>
        <div style={{ position:"absolute", top:"3px", left: checked?"22px":"3px", width:"18px", height:"18px", borderRadius:"50%", background:"#fff", transition:"left 0.2s", boxShadow:"0 1px 4px rgba(0,0,0,0.3)" }} />
      </button>
    </div>
  );

  const Spinner = () => (
    <div style={{ display:"inline-block", width:"14px", height:"14px", border:"2px solid rgba(255,255,255,0.3)", borderTop:"2px solid #fff", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
  );

  if (loading) {
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ textAlign:"center", color:"#64748b" }}>
          <Spinner />
          <p style={{ marginTop:"12px" }}>Loading settings…</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight:"100vh", padding:"32px", fontFamily:"'Segoe UI',system-ui,sans-serif", color:"#e2e8f0", boxSizing:"border-box", maxWidth:"900px" }}>
      <style>{`
        @keyframes spin { to { transform:rotate(360deg) } }
        @keyframes slideUp { from { transform:translateY(20px); opacity:0 } to { transform:translateY(0); opacity:1 } }
        input:focus, textarea:focus, select:focus { border-color:rgba(99,102,241,0.6)!important; box-shadow:0 0 0 3px rgba(99,102,241,0.15); }
        select option { background:#0d1b4b; color:#e2e8f0; }
        input::placeholder, textarea::placeholder { color:#475569; }
      `}</style>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* ── Header ── */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"24px" }}>
        <div>
          <h1 style={{ fontSize:"26px", fontWeight:"800", color:"#f1f5f9", margin:"0 0 4px", letterSpacing:"-0.02em" }}>
            ⚙️ Settings
          </h1>
          <p style={{ color:"#64748b", fontSize:"14px", margin:0 }}>Configure institution details and system preferences</p>
        </div>
        <div style={{ display:"flex", gap:"10px" }}>
          <button onClick={resetToDefaults}
            style={{ padding:"10px 18px", background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"10px", color:"#fca5a5", fontSize:"13px", fontWeight:"600", cursor:"pointer" }}>
            ↺ Reset
          </button>
          <button onClick={save} disabled={saving}
            style={{ padding:"10px 22px", background: saving?"rgba(99,102,241,0.4)":"linear-gradient(135deg,#6366f1,#8b5cf6)", border:"none", borderRadius:"10px", color:"#fff", fontSize:"13px", fontWeight:"700", cursor: saving?"not-allowed":"pointer", display:"flex", alignItems:"center", gap:"8px", boxShadow:"0 4px 18px rgba(99,102,241,0.4)" }}>
            {saving ? <><Spinner /> Saving…</> : "💾 Save Settings"}
          </button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div style={{ display:"flex", gap:"4px", marginBottom:"24px", background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)", borderRadius:"12px", padding:"4px", width:"fit-content" }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            style={{ padding:"8px 18px", borderRadius:"8px", fontSize:"13px", fontWeight:"600", border:"none", cursor:"pointer", transition:"all 0.15s", whiteSpace:"nowrap",
              background: activeTab===t.id ? "rgba(99,102,241,0.6)" : "transparent",
              color:       activeTab===t.id ? "#fff" : "#64748b",
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ══════════════════════ INSTITUTION TAB ══════════════════════ */}
      {activeTab === "institution" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          {/* Basic info */}
          <div style={glass}>
            <p style={sectionTitle}>🏛 Institution Details</p>

            <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"16px" }}>
              <div>
                <label style={labelStyle}>Institution Full Name</label>
                <input value={institutionName} onChange={e=>setInstitutionName(e.target.value)} style={inputStyle} placeholder="e.g. Sinhgad Institute of Technology" />
              </div>
              <div>
                <label style={labelStyle}>Short Name / Acronym</label>
                <input value={shortName} onChange={e=>setShortName(e.target.value)} style={inputStyle} placeholder="e.g. SIT" />
              </div>
            </div>

            <div style={{ marginTop:"14px" }}>
              <label style={labelStyle}>University / Affiliation</label>
              <input value={affiliation} onChange={e=>setAffiliation(e.target.value)} style={inputStyle} placeholder="e.g. Savitribai Phule Pune University" />
            </div>

            <div style={{ marginTop:"14px" }}>
              <label style={labelStyle}>Address</label>
              <input value={address} onChange={e=>setAddress(e.target.value)} style={inputStyle} placeholder="e.g. Lonavala, Pune" />
            </div>

            <div style={{ marginTop:"14px" }}>
              <label style={labelStyle}>Default Exam Instructions</label>
              <textarea
                value={examInstructions}
                onChange={e=>setExamInstructions(e.target.value)}
                rows={3}
                style={{ ...inputStyle, resize:"vertical", lineHeight:"1.6" }}
                placeholder="Instructions printed on every question paper…"
              />
              <p style={{ fontSize:"11px", color:"#475569", marginTop:"4px" }}>These instructions appear on every generated question paper.</p>
            </div>
          </div>

          {/* Departments */}
          <div style={glass}>
            <p style={sectionTitle}>🏛 Departments
              <span style={{ marginLeft:"auto", fontSize:"12px", fontWeight:"400", color:"#64748b" }}>{departments.length} departments</span>
            </p>

            <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", marginBottom:"16px", minHeight:"36px" }}>
              {departments.map((d, i) => (
                <div key={d} style={{ display:"flex", alignItems:"center", gap:"6px", padding:"5px 8px 5px 12px", background:"rgba(99,102,241,0.12)", border:"1px solid rgba(99,102,241,0.3)", borderRadius:"8px" }}>
                  <div style={{ display:"flex", flexDirection:"column", gap:"1px", marginRight:"4px" }}>
                    <button onClick={()=>moveUp(departments,setDepartments,i)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"8px", lineHeight:1, padding:0 }}>▲</button>
                    <button onClick={()=>moveDown(departments,setDepartments,i)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"8px", lineHeight:1, padding:0 }}>▼</button>
                  </div>
                  <span style={{ fontSize:"13px", color:"#e2e8f0", fontWeight:"500" }}>{d}</span>
                  <button onClick={()=>removeFromList(departments,setDepartments,d)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"15px", lineHeight:1, padding:"0 0 0 4px" }}>×</button>
                </div>
              ))}
              {departments.length === 0 && <p style={{ fontSize:"13px", color:"#475569", margin:0 }}>No departments added yet.</p>}
            </div>

            <div style={{ display:"flex", gap:"10px" }}>
              <input
                value={newDept}
                onChange={e=>setNewDept(e.target.value)}
                onKeyDown={e=>{ if(e.key==="Enter") addToList(departments,setDepartments,newDept,setNewDept,"Department"); }}
                style={{ ...inputStyle, marginBottom:0 }}
                placeholder="New department name…"
              />
              <button
                onClick={()=>addToList(departments,setDepartments,newDept,setNewDept,"Department")}
                style={{ padding:"10px 18px", background:"rgba(99,102,241,0.2)", border:"1px solid rgba(99,102,241,0.35)", borderRadius:"10px", color:"#a5b4fc", fontSize:"14px", fontWeight:"700", cursor:"pointer", whiteSpace:"nowrap", flexShrink:0 }}>
                + Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════ PAPER CONFIG TAB ══════════════════════ */}
      {activeTab === "paper" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          {/* Exam Types */}
          <div style={glass}>
            <p style={sectionTitle}>📝 Exam Types
              <span style={{ marginLeft:"auto", fontSize:"12px", fontWeight:"400", color:"#64748b" }}>{examTypes.length} types</span>
            </p>

            <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", marginBottom:"16px", minHeight:"36px" }}>
              {examTypes.map((e, i) => (
                <div key={e} style={{ display:"flex", alignItems:"center", gap:"6px", padding:"5px 8px 5px 12px", background:"rgba(16,185,129,0.1)", border:"1px solid rgba(16,185,129,0.3)", borderRadius:"8px" }}>
                  <div style={{ display:"flex", flexDirection:"column", gap:"1px", marginRight:"4px" }}>
                    <button onClick={()=>moveUp(examTypes,setExamTypes,i)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"8px", lineHeight:1, padding:0 }}>▲</button>
                    <button onClick={()=>moveDown(examTypes,setExamTypes,i)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"8px", lineHeight:1, padding:0 }}>▼</button>
                  </div>
                  <span style={{ fontSize:"13px", color:"#e2e8f0", fontWeight:"500" }}>{e}</span>
                  <button onClick={()=>removeFromList(examTypes,setExamTypes,e)} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:"15px", lineHeight:1, padding:"0 0 0 4px" }}>×</button>
                </div>
              ))}
              {examTypes.length === 0 && <p style={{ fontSize:"13px", color:"#475569", margin:0 }}>No exam types added.</p>}
            </div>

            <div style={{ display:"flex", gap:"10px" }}>
              <input
                value={newExam}
                onChange={e=>setNewExam(e.target.value)}
                onKeyDown={e=>{ if(e.key==="Enter") addToList(examTypes,setExamTypes,newExam,setNewExam,"Exam Type"); }}
                style={{ ...inputStyle, marginBottom:0 }}
                placeholder="e.g. Mid Semester Exam…"
              />
              <button
                onClick={()=>addToList(examTypes,setExamTypes,newExam,setNewExam,"Exam Type")}
                style={{ padding:"10px 18px", background:"rgba(16,185,129,0.15)", border:"1px solid rgba(16,185,129,0.3)", borderRadius:"10px", color:"#6ee7b7", fontSize:"14px", fontWeight:"700", cursor:"pointer", whiteSpace:"nowrap", flexShrink:0 }}>
                + Add
              </button>
            </div>
          </div>

          {/* CO Labels */}
          <div style={glass}>
            <p style={sectionTitle}>🎯 Course Outcome Labels (CO)
              <span style={{ marginLeft:"auto", fontSize:"12px", fontWeight:"400", color:"#64748b" }}>{coLabels.length} outcomes</span>
            </p>
            <p style={{ fontSize:"12px", color:"#64748b", margin:"-12px 0 16px" }}>These are the CO labels shown in question paper tables and question bank.</p>

            <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", marginBottom:"16px" }}>
              {coLabels.map(co => (
                <Tag key={co} label={co} color="#f59e0b" onRemove={()=>removeFromList(coLabels,setCoLabels,co)} />
              ))}
            </div>

            <div style={{ display:"flex", gap:"10px" }}>
              <input
                value={newCO}
                onChange={e=>setNewCO(e.target.value)}
                onKeyDown={e=>{ if(e.key==="Enter") addToList(coLabels,setCoLabels,newCO,setNewCO,"CO"); }}
                style={{ ...inputStyle, marginBottom:0 }}
                placeholder="e.g. CO7…"
              />
              <button
                onClick={()=>addToList(coLabels,setCoLabels,newCO,setNewCO,"CO")}
                style={{ padding:"10px 18px", background:"rgba(245,158,11,0.15)", border:"1px solid rgba(245,158,11,0.3)", borderRadius:"10px", color:"#fde047", fontSize:"14px", fontWeight:"700", cursor:"pointer", whiteSpace:"nowrap", flexShrink:0 }}>
                + Add
              </button>
            </div>
          </div>

          {/* Max questions per paper */}
          <div style={glass}>
            <p style={sectionTitle}>📊 Paper Limits</p>
            <label style={labelStyle}>Maximum Questions Per Paper</label>
            <div style={{ display:"flex", alignItems:"center", gap:"16px" }}>
              <input
                type="number" min="5" max="200"
                value={maxQuestionsPerPaper}
                onChange={e=>setMaxQuestionsPerPaper(Number(e.target.value))}
                style={{ ...inputStyle, marginBottom:0, width:"120px" }}
              />
              <p style={{ fontSize:"13px", color:"#64748b", margin:0 }}>Questions beyond this limit will be flagged during paper generation.</p>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════ PREFERENCES TAB ══════════════════════ */}
      {activeTab === "preferences" && (
        <div style={{ display:"flex", flexDirection:"column", gap:"20px" }}>

          {/* Access control */}
          <div style={glass}>
            <p style={sectionTitle}>🔐 Access Control</p>
            <Toggle
              checked={allowSelfRegister}
              onChange={setAllowSelfRegister}
              label="Allow Self-Registration"
              description="Teachers can create their own accounts. Disable to prevent new registrations."
            />
            <Toggle
              checked={requireApproval}
              onChange={setRequireApproval}
              label="Require Question Approval"
              description="All uploaded questions go through admin approval before entering the question bank."
            />
          </div>

          {/* System info */}
          <div style={glass}>
            <p style={sectionTitle}>ℹ️ System Information</p>
            <div style={{ display:"grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap:"12px" }}>
              {[
                { label:"Platform",     value:"QPGS v1.0" },
                { label:"Database",     value:"Firebase Firestore" },
                { label:"Auth",         value:"Firebase Auth" },
                { label:"Frontend",     value:"React (CRA)" },
                { label:"Developer",    value:"Harsh Murkewar" },
                { label:"Contact",      value:"harshmurkewar20@gmail.com" },
              ].map(({ label, value }) => (
                <div key={label} style={{ padding:"12px 16px", background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.06)", borderRadius:"10px" }}>
                  <p style={{ margin:"0 0 3px", fontSize:"11px", fontWeight:"700", color:"#475569", textTransform:"uppercase", letterSpacing:"0.06em" }}>{label}</p>
                  <p style={{ margin:0, fontSize:"13px", color:"#e2e8f0", fontWeight:"500" }}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Offline Cache Status */}
          <div style={glass}>
            <p style={sectionTitle}>💾 Offline Storage</p>
            <p style={{ fontSize:"12px", color:"#64748b", margin:"-8px 0 16px" }}>Data cached for offline use.</p>
            <div>
              {/* Questions cache */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <p style={{ margin: 0, fontSize: "13px", color: "#e2e8f0" }}>Questions: {cacheStats.questions.cached}/{cacheStats.questions.total}</p>
                <p style={{ margin: 0, fontSize: "13px", fontWeight: "600", color: "#6366f1" }}>{cacheStats.questions.total > 0 ? Math.round((cacheStats.questions.cached / cacheStats.questions.total) * 100) : 0}%</p>
              </div>
              <div style={{ width: "100%", height: "8px", background: "rgba(255,255,255,0.08)", borderRadius: "4px", overflow: "hidden", marginBottom: "12px" }}>
                <div style={{
                  height: "100%",
                  width: `${cacheStats.questions.total > 0 ? (cacheStats.questions.cached / cacheStats.questions.total) * 100 : 0}%`,
                  background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
                  transition: "width 0.3s ease"
                }} />
              </div>
              {/* Other collections summary */}
              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "12px" }}>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  📄 {cacheStats.papers.cached} papers
                </span>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  📋 {cacheStats.templates.cached} templates
                </span>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  📚 {cacheStats.subjects.cached} subjects
                </span>
              </div>
              <p style={{ margin: "8px 0 0", fontSize: "11px", color: "#64748b" }}>Available offline when you don't have internet connection.</p>
              <button onClick={refreshOfflineCache} disabled={cachingInProgress}
                style={{ marginTop: "16px", padding: "10px 24px", background: cachingInProgress ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: cachingInProgress ? "not-allowed" : "pointer" }}>
                {cachingInProgress ? "Refreshing…" : "🔄 Refresh Cache"}
              </button>
            </div>
          </div>

          {/* Danger zone */}
          <div style={{ ...glass, border:"1px solid rgba(239,68,68,0.25)", background:"rgba(239,68,68,0.04)" }}>
            <p style={{ ...sectionTitle, borderBottomColor:"rgba(239,68,68,0.15)" }}>
              <span style={{ color:"#fca5a5" }}>⚠️ Danger Zone</span>
            </p>
            <p style={{ fontSize:"13px", color:"#64748b", marginTop:"-8px", marginBottom:"16px" }}>
              These actions are irreversible. Proceed with caution.
            </p>
            <div style={{ display:"flex", gap:"12px", flexWrap:"wrap" }}>
              <button onClick={resetToDefaults}
                style={{ padding:"10px 20px", background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"10px", color:"#fca5a5", fontSize:"13px", fontWeight:"600", cursor:"pointer" }}>
                ↺ Reset Settings to Default
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ── Sticky Save Bar ── */}
      <div style={{ position:"sticky", bottom:"24px", marginTop:"28px", padding:"14px 20px", background:"rgba(13,27,75,0.9)", border:"1px solid rgba(99,102,241,0.25)", borderRadius:"14px", backdropFilter:"blur(16px)", display:"flex", justifyContent:"space-between", alignItems:"center", boxShadow:"0 8px 32px rgba(0,0,0,0.4)" }}>
        <p style={{ margin:0, fontSize:"13px", color:"#64748b" }}>
          💡 Changes are not saved until you click <strong style={{ color:"#a5b4fc" }}>Save Settings</strong>.
        </p>
        <button onClick={save} disabled={saving}
          style={{ padding:"10px 24px", background: saving?"rgba(99,102,241,0.4)":"linear-gradient(135deg,#6366f1,#8b5cf6)", border:"none", borderRadius:"10px", color:"#fff", fontSize:"14px", fontWeight:"700", cursor: saving?"not-allowed":"pointer", display:"flex", alignItems:"center", gap:"8px", boxShadow:"0 4px 18px rgba(99,102,241,0.4)" }}>
          {saving ? <><Spinner /> Saving…</> : "💾 Save Settings"}
        </button>
      </div>

    </div>
  );
}