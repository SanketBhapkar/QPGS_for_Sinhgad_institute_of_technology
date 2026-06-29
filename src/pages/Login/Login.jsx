import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/LOGO.png";

export default function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [loginAs,  setLoginAs]  = useState("staff");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [showPass, setShowPass] = useState(false);

  const navigate  = useNavigate();
  const location  = useLocation();
  const justRegistered = location.state?.registered;

  const authCtx = useAuth();
  useEffect(() => {
    if (authCtx.loading || !authCtx.uid) return;
    const isAdmin = authCtx.role === "admin" || authCtx.role === "hod";
    navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });
  }, [authCtx.loading, authCtx.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!email || !password) { setError("Please fill in all fields."); return; }
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "users", cred.user.uid));

      if (!snap.exists()) {
        setError("User record not found. Please contact admin.");
        setLoading(false); return;
      }

      const data = snap.data();

      if (data.isActive === false) {
        setError("Your account has been deactivated. Please contact your admin.");
        setLoading(false); return;
      }

      const { role } = data;

      const roleMatch = loginAs === "staff"
        ? role === "staff"
        : role === "admin" || role === "hod";

      if (!roleMatch) {
        const roleLabel = role === "staff" ? "Staff" : "Admin";
        setError(`This account is registered as "${roleLabel}". Please select the correct tab.`);
        setLoading(false); return;
      }

      const isAdmin = role === "admin" || role === "hod";
      navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });

    } catch (err) {
      const msgs = {
        "auth/user-not-found":     "No account found with this email.",
        "auth/wrong-password":     "Incorrect password. Please try again.",
        "auth/invalid-email":      "Please enter a valid email address.",
        "auth/invalid-credential": "Invalid email or password.",
        "auth/too-many-requests":  "Too many attempts. Please wait and try again.",
      };
      setError(msgs[err.code] || "Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const input = {
    width: "100%", padding: "12px 16px",
    background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "10px", color: "#e2e8f0", fontSize: "14px",
    outline: "none", boxSizing: "border-box", transition: "border-color 0.2s",
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #060d1f 0%, #0a1628 50%, #0d1f3c 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Segoe UI', system-ui, sans-serif", padding: "24px", position: "relative", overflow: "hidden" }}>

      <div style={{ position: "fixed", top: "-120px", left: "-120px", width: "500px", height: "500px", background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: "-80px", right: "-80px", width: "400px", height: "400px", background: "radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: "440px", position: "relative", zIndex: 1 }}>

        {/* Logo — FIX: flex centering instead of textAlign for reliable image centering */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "32px" }}>
          <Link to="/" style={{ display: "flex", justifyContent: "center" }}>
            <img src={logo} alt="QPGS" style={{ height: "64px", objectFit: "contain", cursor: "pointer" }} />
          </Link>
          <p style={{ color: "#475569", fontSize: "13px", margin: "10px 0 0" }}>Developed For Sinhgad Institute of Technology,Lonavala</p>
        </div>

        {/* Card */}
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: "20px", padding: "36px", backdropFilter: "blur(20px)" }}>

          <h2 style={{ margin: "0 0 6px", fontSize: "22px", fontWeight: "800", color: "#f1f5f9", letterSpacing: "-0.02em" }}>Welcome back</h2>
          <p style={{ margin: "0 0 16px", color: "#475569", fontSize: "13px" }}>Sign in to your QPGS account</p>

          {justRegistered && (
            <div style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#6ee7b7", marginBottom: "16px" }}>
              ✅ Account created! Your admin will assign your subjects before you can get started.
            </div>
          )}

          {/* Role Tabs */}
          <div style={{ display: "flex", background: "rgba(255,255,255,0.04)", borderRadius: "10px", padding: "4px", marginBottom: "24px" }}>
            {[
              { key: "staff", label: "👨‍🏫 Staff"     },
              { key: "admin", label: "🔐 Admin / HOD" },
            ].map(({ key, label }) => (
              <button key={key} onClick={() => { setLoginAs(key); setError(""); }}
                style={{ flex: 1, padding: "9px", borderRadius: "7px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: "700", transition: "all 0.2s",
                  background: loginAs === key ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "transparent",
                  color:      loginAs === key ? "#fff" : "#64748b",
                  boxShadow:  loginAs === key ? "0 4px 12px rgba(99,102,241,0.35)" : "none",
                }}>
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>

            <div>
              <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Email Address</label>
              <input type="email" placeholder="you@example.com" value={email}
                onChange={e => { setEmail(e.target.value); setError(""); }} style={input}
                onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.6)"}
                onBlur={e  => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
              />
            </div>

            <div>
              <label style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", display: "block", marginBottom: "6px" }}>Password</label>
              <div style={{ position: "relative" }}>
                <input type={showPass ? "text" : "password"} placeholder="••••••••" value={password}
                  onChange={e => { setPassword(e.target.value); setError(""); }}
                  style={{ ...input, paddingRight: "44px" }}
                  onFocus={e => e.target.style.borderColor = "rgba(99,102,241,0.6)"}
                  onBlur={e  => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
                />
                <button type="button" onClick={() => setShowPass(p => !p)}
                  style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#475569", fontSize: "16px" }}>
                  {showPass ? "🙈" : "👁"}
                </button>
              </div>
            </div>

            {error && (
              <div style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#fca5a5" }}>
                ⚠️ {error}
              </div>
            )}

            <button type="submit" disabled={loading}
              style={{ padding: "13px", background: loading ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: loading ? "not-allowed" : "pointer", boxShadow: loading ? "none" : "0 6px 20px rgba(99,102,241,0.4)", transition: "all 0.2s", marginTop: "4px" }}>
              {loading ? "Signing in…" : `Sign in as ${loginAs === "staff" ? "Staff" : "Admin"} →`}
            </button>

          </form>

          <p style={{ textAlign: "center", margin: "24px 0 0", fontSize: "13px", color: "#475569" }}>
            Don't have an account?{" "}
            <Link to="/register" style={{ color: "#818cf8", fontWeight: "600", textDecoration: "none" }}>Create one →</Link>
          </p>

        </div>

        <p style={{ textAlign: "center", marginTop: "20px", fontSize: "11px", color: "#1e293b" }}>
          © {new Date().getFullYear()} QPGS · Sinhgad Technical Education Society
        </p>
      </div>

      <style>{`
        input::placeholder { color: #334155; }
        input:-webkit-autofill { -webkit-box-shadow: 0 0 0 30px #0d1b4b inset !important; -webkit-text-fill-color: #e2e8f0 !important; }
      `}</style>
    </div>
  );
}