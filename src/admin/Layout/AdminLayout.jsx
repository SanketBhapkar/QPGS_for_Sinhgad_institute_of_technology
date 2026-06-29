import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signOut, getAuth } from "firebase/auth";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/LOGO.png";
import { FaHome, FaUsers, FaCheckCircle, FaClipboardList, FaBook, FaChartBar, FaFileAlt, FaCog, FaBookOpen, FaSignOutAlt, FaBars, FaTimes } from "react-icons/fa";
import { GlobalSearchWrapper } from "../../components/GlobalSearch";

const NAV = [
  { path: "/admin",                     label: "Dashboard",         icon: <FaHome /> },
  { path: "/admin/manage-faculty",      label: "Manage Faculty",    icon: <FaUsers /> },
  { path: "/admin/approve-questions",   label: "Approve Questions", icon: <FaCheckCircle /> },
  { path: "/admin/approve-papers",      label: "Approve Papers",    icon: <FaClipboardList /> },
  { path: "/admin/manage-questions",    label: "Manage Questions",  icon: <FaBook /> },
  { path: "/admin/analytics",           label: "Analytics",         icon: <FaChartBar /> },
  { path: "/admin/reports",             label: "Reports",           icon: <FaFileAlt /> },
  { path: "/admin/settings",            label: "Settings",          icon: <FaCog /> },
  { path: "/admin/subjects-management", label: "Subjects",          icon: <FaBookOpen /> },
];

export default function AdminLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const me       = useAuth();
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Lock body scroll when sidebar open
  useEffect(() => {
    if (isMobile && sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [isMobile, sidebarOpen]);

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try { await signOut(getAuth()); navigate("/"); }
    catch { setBusy(false); }
  };

  const BADGE = {
    admin: { label: "Admin", color: "#fca5a5", bg: "rgba(239,68,68,0.15)",  border: "rgba(239,68,68,0.3)"  },
    hod:   { label: "HOD",   color: "#fde68a", bg: "rgba(245,158,11,0.15)", border: "rgba(245,158,11,0.3)" },
  };
  const badge = BADGE[me.role] || BADGE.admin;

  const SidebarContent = () => (
    <aside style={{
      width: "240px",
      display: "flex",
      flexDirection: "column",
      background: "rgba(255,255,255,0.04)",
      borderRight: "1px solid rgba(255,255,255,0.08)",
      backdropFilter: "blur(16px)",
      height: "100%",
      boxSizing: "border-box",
      overflowY: "auto",
    }}>
      {/* Logo */}
      <div style={{ padding: "20px 20px 16px", borderBottom: "1px solid rgba(255,255,255,0.07)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <img src={logo} alt="QPGS" style={{ height: "34px", objectFit: "contain", display: "block", filter: "brightness(1.1)" }} />
        {isMobile && (
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "20px", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", transition: "background 0.15s" }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.08)"}
            onMouseLeave={e => e.currentTarget.style.background = "none"}
          >
            <FaTimes />
          </button>
        )}
      </div>

      {/* User info */}
      <div style={{ padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", flexShrink: 0, display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", flexShrink: 0, boxShadow: "0 2px 8px rgba(99,102,241,0.3)" }}>
          {me.name?.charAt(0)?.toUpperCase() || "A"}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ margin: 0, fontSize: "13px", fontWeight: "600", color: "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: "1.3" }}>
            {me.name || "Admin"}
          </p>
          <span style={{ display: "inline-block", marginTop: "3px", padding: "1px 8px", borderRadius: "20px", fontSize: "9px", fontWeight: "700", background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {badge.label}
          </span>
        </div>
      </div>

      {/* Nav links */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "16px 12px" }}>
        <p style={{ fontSize: "10px", fontWeight: "700", color: "#475569", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 10px", marginBottom: "10px", marginTop: 0 }}>
          Admin Panel
        </p>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "3px" }}>
          {NAV.map(({ path, label, icon }) => {
            const active = location.pathname === path;
            return (
              <li key={path}>
                <Link to={path} style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "11px 12px", borderRadius: "10px", textDecoration: "none",
                  fontSize: "13px", fontWeight: active ? "700" : "500",
                  color: active ? "#fff" : "#94a3b8",
                  background: active ? "linear-gradient(135deg,rgba(99,102,241,0.7),rgba(139,92,246,0.5))" : "transparent",
                  border: active ? "1px solid rgba(99,102,241,0.4)" : "1px solid transparent",
                  boxShadow: active ? "0 4px 12px rgba(99,102,241,0.25)" : "none",
                  transition: "all 0.15s",
                  WebkitTapHighlightColor: "transparent",
                }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.background = "rgba(255,255,255,0.07)"; e.currentTarget.style.color = "#e2e8f0"; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; } }}
                >
                  <span style={{ fontSize: "13px", opacity: active ? 1 : 0.7, flexShrink: 0 }}>{icon}</span>
                  {label}
                  {active && <span style={{ marginLeft: "auto", width: "6px", height: "6px", borderRadius: "50%", background: "#a5b4fc", flexShrink: 0 }} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Logout */}
      <div style={{ padding: "12px 12px 20px", borderTop: "1px solid rgba(255,255,255,0.07)", flexShrink: 0 }}>
        <button onClick={handleLogout} style={{
          display: "flex", alignItems: "center", gap: "10px", width: "100%",
          padding: "11px 12px", borderRadius: "10px", fontSize: "13px",
          color: busy ? "#64748b" : "#f87171", background: "transparent",
          border: "1px solid transparent", cursor: busy ? "not-allowed" : "pointer",
          fontWeight: "500", transition: "all 0.15s",
          WebkitTapHighlightColor: "transparent",
        }}
        onMouseEnter={e => { if (!busy) e.currentTarget.style.background = "rgba(239,68,68,0.1)"; }}
        onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
        >
          <FaSignOutAlt /> {busy ? "Logging out…" : "Logout"}
        </button>
      </div>
    </aside>
  );

  return (
    <div style={{
      height: "100vh", display: "flex", overflow: "hidden",
      background: "linear-gradient(135deg,#060d1f 0%,#0a1628 50%,#0d1f3c 100%)",
      fontFamily: "'Inter','Segoe UI',system-ui,sans-serif", color: "#e2e8f0",
    }}>

      {/* ── Desktop Sidebar ── */}
      {!isMobile && <SidebarContent />}

      {/* ── Mobile: Overlay ── */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            backdropFilter: "blur(2px)",
            zIndex: 998,
            animation: "al-fadeIn 0.2s ease",
          }}
        />
      )}

      {/* ── Mobile: Slide-in Sidebar ── */}
      {isMobile && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          height: "100vh",
          width: "260px",
          zIndex: 999,
          transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.28s cubic-bezier(0.4,0,0.2,1)",
          background: "linear-gradient(180deg, #0a1628 0%, #060d1f 100%)",
          boxShadow: sidebarOpen ? "4px 0 32px rgba(0,0,0,0.5)" : "none",
        }}>
          <SidebarContent />
        </div>
      )}

      {/* ── Page content ── */}
      <main style={{ flex: 1, overflowY: "auto", minWidth: 0, position: "relative", display: "flex", flexDirection: "column" }}>

        {/* ── Mobile Top Bar ── */}
        {isMobile && (
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            background: "rgba(6,13,31,0.95)",
            borderBottom: "1px solid rgba(255,255,255,0.07)",
            flexShrink: 0,
            position: "sticky",
            top: 0,
            zIndex: 100,
            backdropFilter: "blur(16px)",
          }}>
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "8px",
                color: "#94a3b8",
                fontSize: "18px",
                cursor: "pointer",
                padding: "8px 10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              <FaBars />
            </button>
            <img src={logo} alt="QPGS" style={{ height: "28px", objectFit: "contain", filter: "brightness(1.1)" }} />
            {/* Admin badge on mobile top bar */}
            <span style={{ padding: "3px 10px", borderRadius: "20px", fontSize: "9px", fontWeight: "700", background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {badge.label}
            </span>
          </div>
        )}

        {/* Global Search - Fixed position in top right */}
        <GlobalSearchWrapper />
        <div style={{ flex: 1 }}>{children}</div>
      </main>

      <style>{`
        @keyframes al-fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @media (max-width: 767px) {
          table { display: block; overflow-x: auto; -webkit-overflow-scrolling: touch; }
          button, a, [role="button"] { min-height: 40px; }
        }
      `}</style>
    </div>
  );
}