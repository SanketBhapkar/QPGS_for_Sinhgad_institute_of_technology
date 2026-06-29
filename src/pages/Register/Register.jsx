import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/LOGO.png";

const DEPARTMENTS = [
  "Information Technology",
  "Computer Engineering",
  "Electronics & Telecommunication",
  "Mechanical Engineering",
  "Civil Engineering",
];

const REGISTRATION_ROLE = "staff";

export default function Register() {
  const [step,       setStep]       = useState(1);
  const [name,       setName]       = useState("");
  const [mobile,     setMobile]     = useState("");
  const [department, setDepartment] = useState("");
  const [email,      setEmail]      = useState("");
  const [password,   setPassword]   = useState("");
  const [confirm,    setConfirm]    = useState("");
  const [showPass,   setShowPass]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState("");

  const navigate = useNavigate();
  const authCtx  = useAuth();

  // Redirect if already logged in
  useEffect(() => {
    if (authCtx.loading || !authCtx.uid) return;
    const isAdmin = authCtx.role === "admin" || authCtx.role === "hod";
    navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });
  }, [authCtx.loading, authCtx.uid, authCtx.role, navigate]);

  const validateStep1 = () => {
    if (!name.trim())             { setError("Full name is required.");                return false; }
    if (!/^\d{10}$/.test(mobile)) { setError("Enter a valid 10-digit mobile number."); return false; }
    if (!department)              { setError("Please select a department.");           return false; }
    setError(""); return true;
  };

  const validateStep2 = () => {
    if (!/\S+@\S+\.\S+/.test(email)) { setError("Enter a valid email address.");            return false; }
    if (password.length < 8)         { setError("Password must be at least 8 characters.");          return false; }
    if (!/[A-Z]/.test(password))     { setError("Password must include at least one uppercase letter."); return false; }
    if (!/[a-z]/.test(password))     { setError("Password must include at least one lowercase letter."); return false; }
    if (!/\d/.test(password))        { setError("Password must include at least one number.");       return false; }
    if (password !== confirm)        { setError("Passwords do not match.");                 return false; }
    setError(""); return true;
  };

  const handleNext = () => { if (validateStep1()) setStep(2); };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!validateStep2()) return;
    setLoading(true);
    let cred = null;
    try {
      cred = await createUserWithEmailAndPassword(auth, email, password);

      try {
        await setDoc(doc(db, "users", cred.user.uid), {
          name:              name.trim(),
          mobile:            mobile.trim(),
          email:             email.trim().toLowerCase(),
          department,
          role:              REGISTRATION_ROLE,
          assignedSubjects:  [],
          assignedSemesters: [],
          isActive:          true,
          createdAt:         serverTimestamp(),
        });
      } catch (firestoreErr) {
        await cred.user.delete();
        throw new Error("Failed to save your profile. Please check your connection and try again.");
      }

      navigate("/login", { state: { registered: true } });
    } catch (err) {
      const msgs = {
        "auth/email-already-in-use": "An account with this email already exists.",
        "auth/invalid-email":        "Please enter a valid email address.",
        "auth/weak-password":        "Password should be at least 6 characters.",
      };
      setError(msgs[err.code] || err.message);
      setLoading(false);
    }
  };

  const input    = { width: "100%", padding: "12px 16px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#e2e8f0", fontSize: "14px", outline: "none", boxSizing: "border-box", transition: "border-color 0.2s" };
  const focusIn  = e => e.target.style.borderColor = "rgba(99,102,241,0.6)";
  const focusOut = e => e.target.style.borderColor = "rgba(255,255,255,0.1)";

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #060d1f 0%, #0a1628 50%, #0d1f3c 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Segoe UI', system-ui, sans-serif", padding: "24px", position: "relative", overflow: "hidden" }}>

      <div style={{ position: "fixed", top: "-100px", right: "-100px", width: "500px", height: "500px", background: "radial-gradient(circle, rgba(139,92,246,0.13) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: "-80px", left: "-80px", width: "400px", height: "400px", background: "radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: "460px", position: "relative", zIndex: 1 }}>

        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <Link to="/"><img src={logo} alt="QPGS" style={{ height: "42px", objectFit: "contain", cursor: "pointer" }} /></Link>
          <p style={{ color: "#475569", fontSize: "13px", margin: "8px 0 0" }}>Sinhgad Institute of Technology</p>
        </div>

        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: "20px", padding: "36px", backdropFilter: "blur(20px)" }}>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: "22px", fontWeight: "800", color: "#f1f5f9", letterSpacing: "-0.02em" }}>Create Account</h2>
              <p style={{ margin: 0, color: "#475569", fontSize: "13px" }}>Step {step} of 2 — {step === 1 ? "Personal Info" : "Account Setup"}</p>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              {[1, 2].map(s => (
                <div key={s} style={{ width: s === step ? "24px" : "8px", height: "8px", borderRadius: "4px", background: s <= step ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "rgba(255,255,255,0.08)", transition: "all 0.3s" }} />
              ))}
            </div>
          </div>

          <div style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.25)", borderRadius: "8px", padding: "10px 14px", fontSize: "12px", color: "#a5b4fc", marginBottom: "20px" }}>
            👨‍🏫 Staff accounts only. Admin access is provisioned separately by your institution.
          </div>

          {step === 1 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Full Name</label>
                <input type="text" placeholder="e.g. Dr. Rahul Sharma" value={name} onChange={e => { setName(e.target.value); setError(""); }} style={input} onFocus={focusIn} onBlur={focusOut} />
              </div>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Mobile Number</label>
                <input type="tel" placeholder="10-digit mobile" value={mobile} onChange={e => { setMobile(e.target.value.replace(/\D/g,"")); setError(""); }} style={input} onFocus={focusIn} onBlur={focusOut} maxLength={10} />
              </div>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Department</label>
                <select value={department} onChange={e => { setDepartment(e.target.value); setError(""); }} style={{ ...input, appearance: "none" }} onFocus={focusIn} onBlur={focusOut}>
                  <option value="">Select Department</option>
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              {error && (
                <div style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#fca5a5" }}>⚠️ {error}</div>
              )}
              <button type="button" onClick={handleNext}
                style={{ padding: "13px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: "pointer", boxShadow: "0 6px 20px rgba(99,102,241,0.4)", marginTop: "4px" }}>
                Continue →
              </button>
            </div>
          ) : (
            <form onSubmit={handleRegister} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Email Address</label>
                <input type="email" placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value); setError(""); }} style={input} onFocus={focusIn} onBlur={focusOut} />
              </div>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Password</label>
                <div style={{ position: "relative" }}>
                  <input type={showPass ? "text" : "password"} placeholder="Min. 6 characters" value={password} onChange={e => { setPassword(e.target.value); setError(""); }} style={{ ...input, paddingRight: "44px" }} onFocus={focusIn} onBlur={focusOut} />
                  <button type="button" onClick={() => setShowPass(p => !p)}
                    style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#475569", fontSize: "16px" }}>
                    {showPass ? "🙈" : "👁"}
                  </button>
                </div>
                {password && (
                  <div style={{ display: "flex", gap: "4px", marginTop: "8px", alignItems: "center" }}>
                    {[6, 8, 10].map((thresh, i) => (
                      <div key={i} style={{ flex: 1, height: "3px", borderRadius: "2px", background: password.length >= thresh ? ["#f59e0b","#6366f1","#10b981"][i] : "rgba(255,255,255,0.08)", transition: "background 0.3s" }} />
                    ))}
                    <span style={{ fontSize: "11px", color: "#475569", marginLeft: "6px" }}>
                      {password.length < 6 ? "Weak" : password.length < 8 ? "Fair" : password.length < 10 ? "Good" : "Strong"}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Confirm Password</label>
                <input type="password" placeholder="Re-enter password" value={confirm}
                  onChange={e => { setConfirm(e.target.value); setError(""); }}
                  style={{ ...input, borderColor: confirm && confirm !== password ? "rgba(239,68,68,0.5)" : confirm && confirm === password ? "rgba(16,185,129,0.5)" : "rgba(255,255,255,0.1)" }}
                  onFocus={focusIn} onBlur={focusOut} />
              </div>
              {error && (
                <div style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#fca5a5" }}>⚠️ {error}</div>
              )}
              <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                <button type="button" onClick={() => { setStep(1); setError(""); }}
                  style={{ flex: 1, padding: "13px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>
                  ← Back
                </button>
                <button type="submit" disabled={loading}
                  style={{ flex: 2, padding: "13px", background: loading ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: loading ? "not-allowed" : "pointer", boxShadow: loading ? "none" : "0 6px 20px rgba(99,102,241,0.4)" }}>
                  {loading ? "Creating account…" : "Create Account →"}
                </button>
              </div>
            </form>
          )}

          <p style={{ textAlign: "center", margin: "22px 0 0", fontSize: "13px", color: "#475569" }}>
            Already have an account?{" "}
            <Link to="/login" style={{ color: "#818cf8", fontWeight: "600", textDecoration: "none" }}>Sign in →</Link>
          </p>
        </div>

        <p style={{ textAlign: "center", marginTop: "18px", fontSize: "11px", color: "#1e293b" }}>
          © {new Date().getFullYear()} QPGS · Sinhgad Technical Education Society
        </p>
      </div>

      <style>{`
        select option { background: #0a1628; color: #e2e8f0; }
        input::placeholder { color: #334155; }
        input:-webkit-autofill { -webkit-box-shadow: 0 0 0 30px #0d1b4b inset !important; -webkit-text-fill-color: #e2e8f0 !important; }
      `}</style>
    </div>
  );
}