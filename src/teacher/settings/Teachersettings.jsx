import { useState, useEffect } from "react";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { updatePassword, reauthenticateWithCredential, EmailAuthProvider } from "firebase/auth";
import { auth, db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { getOfflineCacheStats, cacheUserData } from "../../utils/offlineCacheManager";

const card = {
  background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px", backdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
};
const inp = {
  padding: "10px 14px", background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px",
  color: "#e2e8f0", fontSize: "13px", outline: "none", width: "100%", boxSizing: "border-box",
};
const lbl = {
  fontSize: "11px", fontWeight: "700", color: "#64748b",
  textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: "6px",
};

// FIX: No hardcoded DEPTS — fetched from questions collection to match Firestore exactly
const toTitleCase = (s) => s ? s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1)) : s;

const Toast = ({ msg, type }) => (
  <div style={{ position: "fixed", bottom: "28px", right: "28px", zIndex: 200, padding: "12px 20px", borderRadius: "12px", fontSize: "13px", fontWeight: "600", background: type === "success" ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)", border: `1px solid ${type === "success" ? "rgba(16,185,129,0.4)" : "rgba(239,68,68,0.4)"}`, color: type === "success" ? "#6ee7b7" : "#fca5a5", boxShadow: "0 8px 32px rgba(0,0,0,0.4)", animation: "slideUp 0.25s ease" }}>
    {type === "success" ? "✓" : "✕"} {msg}
  </div>
);

const Toggle = ({ checked, onChange, label, desc }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
    <div>
      <p style={{ margin: "0 0 3px", fontSize: "13px", fontWeight: "600", color: "#e2e8f0" }}>{label}</p>
      <p style={{ margin: 0, fontSize: "11px", color: "#475569" }}>{desc}</p>
    </div>
    <div onClick={onChange} style={{ width: "42px", height: "24px", borderRadius: "12px", background: checked ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "rgba(255,255,255,0.1)", border: checked ? "none" : "1px solid rgba(255,255,255,0.15)", cursor: "pointer", position: "relative", transition: "all 0.2s", flexShrink: 0 }}>
      <div style={{ position: "absolute", top: "3px", left: checked ? "20px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "#fff", transition: "left 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
    </div>
  </div>
);

export default function TeacherSettings() {
  const me = useAuth();

  // FIX: departments fetched from questions collection — never hardcoded
  const [depts,          setDepts]          = useState([]);
  const [loadingDepts,   setLoadingDepts]   = useState(true);

  const [displayName,    setDisplayName]    = useState("");
  const [defaultDept,    setDefaultDept]    = useState("");
  const [defaultSubject, setDefaultSubject] = useState("");
  const [savingProfile,  setSavingProfile]  = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw,     setNewPw]     = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw,    setShowPw]    = useState(false);
  const [savingPw,  setSavingPw]  = useState(false);

  const [notifyApproved, setNotifyApproved] = useState(true);
  const [notifyRejected, setNotifyRejected] = useState(true);
  const [notifyTips,     setNotifyTips]     = useState(false);
  const [savingNotifs,   setSavingNotifs]   = useState(false);

  const [toast, setToast] = useState(null);
  const [cacheStats, setCacheStats] = useState({ questions: { cached: 0, total: 0 }, papers: { cached: 0, total: 0 }, templates: { cached: 0, total: 0 }, subjects: { cached: 0, total: 0 } });
  const [cachingInProgress, setCachingInProgress] = useState(false);

  // FIX: fetch departments from Firestore questions — same source as GeneratePaper
  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const snap = await getDocs(collection(db, "questions"));
        const all  = [...new Set(snap.docs.map(d => d.data().Department).filter(Boolean))].sort();
        setDepts(all);
      } catch (e) {
        console.error("Failed to load departments", e);
      } finally {
        setLoadingDepts(false);
      }
    };
    fetchDepts();
  }, []); // runs once on mount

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

  // Sync profile fields once me finishes loading
  useEffect(() => {
    if (me.loading) return;
    setDisplayName(me.name || "");
    setDefaultDept(me.department || "");
    if (me.notifications) {
      setNotifyApproved(me.notifications.onApproved ?? true);
      setNotifyRejected(me.notifications.onRejected ?? true);
      setNotifyTips(me.notifications.tips ?? false);
    }
  }, [me.loading, me.name, me.department, me.notifications]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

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

  const saveProfile = async () => {
    if (!displayName.trim()) { showToast("Name cannot be empty.", "error"); return; }
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, "users", me.uid), {
        name:       displayName.trim(),
        department: defaultDept,
        ...(defaultSubject.trim() ? { defaultSubject: defaultSubject.trim() } : {}),
      });
      showToast("Profile saved.");
    } catch { showToast("Save failed.", "error"); }
    finally { setSavingProfile(false); }
  };

  const changePassword = async () => {
    if (!currentPw || !newPw || !confirmPw) { showToast("Fill all password fields.", "error"); return; }
    if (newPw.length < 6)                   { showToast("New password must be ≥ 6 characters.", "error"); return; }
    if (newPw !== confirmPw)                { showToast("New passwords don't match.", "error"); return; }
    setSavingPw(true);
    try {
      const user = auth.currentUser;
      const cred = EmailAuthProvider.credential(user.email, currentPw);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPw);
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      showToast("Password updated.");
    } catch (e) {
      showToast(
        e.code === "auth/wrong-password" || e.code === "auth/invalid-credential"
          ? "Current password is incorrect."
          : "Password change failed.",
        "error"
      );
    } finally { setSavingPw(false); }
  };

  const saveNotifications = async () => {
    setSavingNotifs(true);
    try {
      await updateDoc(doc(db, "users", me.uid), {
        notifications: { onApproved: notifyApproved, onRejected: notifyRejected, tips: notifyTips },
      });
      showToast("Notification preferences saved.");
    } catch { showToast("Save failed.", "error"); }
    finally { setSavingNotifs(false); }
  };

  const SectionHeader = ({ title, subtitle }) => (
    <div style={{ marginBottom: "20px" }}>
      <h2 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: "700", color: "#f1f5f9" }}>{title}</h2>
      <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>{subtitle}</p>
    </div>
  );

  const assignedSubjects = me.assignedSubjects || [];

  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>
      <div style={{ position: "fixed", top: "-10%", right: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.1) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "720px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>

        <div>
          <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", margin: "0 0 6px" }}>⚙️ Settings</h1>
          <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>Manage your profile, password, and preferences.</p>
        </div>

        {/* Avatar strip */}
        <div style={{ ...card, padding: "22px", display: "flex", alignItems: "center", gap: "18px" }}>
          <div style={{ width: "52px", height: "52px", borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "22px", fontWeight: "800", color: "#fff", flexShrink: 0 }}>
            {(me.name || "?")[0].toUpperCase()}
          </div>
          <div>
            <p style={{ margin: "0 0 2px", fontSize: "15px", fontWeight: "700", color: "#f1f5f9" }}>{me.name || "—"}</p>
            <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>{me.email} · {me.role}</p>
          </div>
        </div>

        {/* Profile */}
        <div style={{ ...card, padding: "26px" }}>
          <SectionHeader title="👤 Profile" subtitle="Your name and default context for generating papers." />
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div>
              <label style={lbl}>Display Name</label>
              <input value={displayName} onChange={e => setDisplayName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && saveProfile()}
                placeholder="Your full name" style={inp} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "14px" }}>
              <div>
                <label style={lbl}>Default Department</label>
                {/* FIX: dropdown populated from Firestore, not hardcoded list */}
                <select value={defaultDept} onChange={e => setDefaultDept(e.target.value)} style={inp}
                  disabled={loadingDepts}>
                  <option value="">None</option>
                  {depts.map(d => <option key={d} value={d}>{toTitleCase(d)}</option>)}
                </select>
                {loadingDepts && (
                  <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#475569" }}>Loading departments…</p>
                )}
              </div>
              <div>
                <label style={lbl}>Default Subject</label>
                <select value={defaultSubject} onChange={e => setDefaultSubject(e.target.value)} style={inp}>
                  <option value="">None</option>
                  {assignedSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {assignedSubjects.length === 0 && (
                  <p style={{ margin: "5px 0 0", fontSize: "11px", color: "#475569" }}>No subjects assigned yet.</p>
                )}
              </div>
            </div>

            <button onClick={saveProfile} disabled={savingProfile}
              style={{ alignSelf: "flex-start", padding: "10px 24px", background: savingProfile ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: savingProfile ? "not-allowed" : "pointer" }}>
              {savingProfile ? "Saving…" : "Save Profile"}
            </button>
          </div>
        </div>

        {/* Password */}
        <div style={{ ...card, padding: "26px" }}>
          <SectionHeader title="🔒 Change Password" subtitle="Re-authentication required to change your password." />
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "380px" }}>
            {[
              { label: "Current Password",    value: currentPw, set: setCurrentPw },
              { label: "New Password",         value: newPw,     set: setNewPw     },
              { label: "Confirm New Password", value: confirmPw, set: setConfirmPw },
            ].map(({ label: l, value, set }) => (
              <div key={l}>
                <label style={lbl}>{l}</label>
                <input type={showPw ? "text" : "password"} value={value}
                  onChange={e => set(e.target.value)} placeholder="••••••••" style={inp} />
              </div>
            ))}
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#64748b", cursor: "pointer" }}>
              <input type="checkbox" checked={showPw} onChange={e => setShowPw(e.target.checked)} style={{ accentColor: "#6366f1" }} />
              Show passwords
            </label>
            <button onClick={changePassword} disabled={savingPw || !currentPw || !newPw || !confirmPw}
              style={{ alignSelf: "flex-start", padding: "10px 24px", background: savingPw || !currentPw || !newPw || !confirmPw ? "rgba(99,102,241,0.35)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: savingPw || !currentPw || !newPw || !confirmPw ? "not-allowed" : "pointer" }}>
              {savingPw ? "Updating…" : "Update Password"}
            </button>
          </div>
        </div>

        {/* Notifications */}
        <div style={{ ...card, padding: "26px" }}>
          <SectionHeader title="🔔 Notification Preferences" subtitle="Control which in-app notifications you see on your dashboard." />
          <div>
            <Toggle checked={notifyApproved} onChange={() => setNotifyApproved(p => !p)}
              label="Question approved" desc="Show a notice when your submitted question is approved by admin." />
            <Toggle checked={notifyRejected} onChange={() => setNotifyRejected(p => !p)}
              label="Question rejected" desc="Show a notice when a submission is rejected with a review note." />
            <Toggle checked={notifyTips} onChange={() => setNotifyTips(p => !p)}
              label="Tips & suggestions" desc="Occasional tips about improving question quality and coverage." />
          </div>
          <button onClick={saveNotifications} disabled={savingNotifs}
            style={{ marginTop: "18px", padding: "10px 24px", background: savingNotifs ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "13px", fontWeight: "700", cursor: savingNotifs ? "not-allowed" : "pointer" }}>
            {savingNotifs ? "Saving…" : "Save Preferences"}
          </button>
        </div>

        {/* Read-only account info */}
        <div style={{ ...card, padding: "26px" }}>
          <SectionHeader title="ℹ️ Account Info" subtitle="These fields are managed by your admin." />
          <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "12px" }}>
            {[
              { label: "Email",              value: me.email || "—" },
              { label: "Role",               value: me.role  || "—" },
              { label: "Assigned Subjects",  value: (me.assignedSubjects  || []).join(", ")                    || "None assigned" },
              { label: "Assigned Semesters", value: (me.assignedSemesters || []).map(s => `Semester ${s}`).join(", ") || "None assigned" },
            ].map(({ label: l, value }) => (
              <div key={l} style={l.includes("Subjects") || l.includes("Semesters") ? { gridColumn: "1 / -1" } : {}}>
                <label style={lbl}>{l}</label>
                <div style={{ ...inp, color: "#64748b", cursor: "default", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", wordBreak: "break-word" }}>
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Offline Cache Status */}
        <div style={{ ...card, padding: "26px" }}>
          <SectionHeader title="💾 Offline Storage" subtitle="Data cached for offline use." />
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

      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} />}

      <style>{`
        select option{background:#0d1b4b;color:#e2e8f0}
        input::placeholder{color:#475569}
        @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.4);border-radius:3px}
      `}</style>
    </div>
  );
}