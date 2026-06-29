import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getAuth, signOut } from "firebase/auth";
import logo from "../../assets/LOGO.png";
import {
  FaFileAlt, FaBook, FaLayerGroup,
  FaSignOutAlt, FaTachometerAlt,
  FaClipboardList, FaBookOpen, FaCopy, FaCog, FaRobot, FaBars, FaTimes
} from "react-icons/fa";
import { GlobalSearchWrapper } from "../../components/GlobalSearch";

const navItems = [
  { path: "/dashboard",       label: "Dashboard",     icon: <FaTachometerAlt />,  activePaths: ["/dashboard"] },
  { path: "/generate-paper",  label: "Generate Paper", icon: <FaFileAlt />,        activePaths: ["/generate-paper"] },
  { path: "/my-papers",       label: "My Papers",      icon: <FaBook />,           activePaths: ["/my-papers"] },
  { path: "/manage-questions",label: "Question Bank",  icon: <FaLayerGroup />,     activePaths: ["/manage-questions", "/upload-questions", "/view-questions"] },
  { path: "/my-submissions",  label: "My Submissions", icon: <FaClipboardList />,  activePaths: ["/my-submissions"] },
  { path: "/subjects",        label: "My Subjects",    icon: <FaBookOpen />,       activePaths: ["/subjects"] },
  { path: "/templates",       label: "Templates",      icon: <FaCopy />,           activePaths: ["/templates"] },
  { path: "/settings",        label: "Settings",       icon: <FaCog />,            activePaths: ["/settings"] },
  { path: "/syllabus-ai",     label: "AI from Syllabus",icon: <FaRobot />,         activePaths: ["/syllabus-ai"] },
];

export default function TeacherLayout({ children }) {
  const location   = useLocation();
  const navigate   = useNavigate();
  const [loggingOut, setLoggingOut] = React.useState(false);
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

  // Lock body scroll when sidebar is open on mobile
  useEffect(() => {
    if (isMobile && sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [isMobile, sidebarOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut(getAuth());
      navigate("/");
    } catch (err) {
      console.error("Logout failed:", err);
      setLoggingOut(false);
    }
  };

  const SidebarContent = () => (
    <aside style={{
      width: "240px",
      flexShrink: 0,
      display: "flex",
      flexDirection: "column",
      background: "rgba(255,255,255,0.04)",
      borderRight: "1px solid rgba(255,255,255,0.08)",
      backdropFilter: "blur(16px)",
      padding: "24px 16px",
      height: "100%",
      boxSizing: "border-box",
      overflowY: "auto",
    }}>
      {/* Logo + Close button row (mobile only) */}
      <div style={{ padding: "0 8px 20px", borderBottom: "1px solid rgba(255,255,255,0.07)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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

      {/* Nav */}
      <nav style={{ flex: 1, paddingTop: "20px" }}>
        <p style={{ fontSize: "10px", fontWeight: "700", color: "#334155", textTransform: "uppercase", letterSpacing: "0.1em", padding: "0 10px", marginBottom: "8px" }}>
          Navigation
        </p>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
          {navItems.map(({ path, label, icon, activePaths }) => {
            const active = activePaths.some(p => location.pathname === p);
            return (
              <li key={path}>
                <Link
                  to={path}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "11px 12px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontSize: "14px",
                    fontWeight: active ? "700" : "500",
                    color: active ? "#fff" : "#94a3b8",
                    background: active
                      ? "linear-gradient(135deg, rgba(99,102,241,0.7), rgba(139,92,246,0.5))"
                      : "transparent",
                    border: active ? "1px solid rgba(99,102,241,0.4)" : "1px solid transparent",
                    boxShadow: active ? "0 4px 12px rgba(99,102,241,0.25)" : "none",
                    transition: "all 0.15s",
                    WebkitTapHighlightColor: "transparent",
                  }}
                  onMouseEnter={e => {
                    if (!active) { e.currentTarget.style.background = "rgba(255,255,255,0.07)"; e.currentTarget.style.color = "#e2e8f0"; }
                  }}
                  onMouseLeave={e => {
                    if (!active) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }
                  }}
                >
                  <span style={{ fontSize: "14px", opacity: active ? 1 : 0.7, flexShrink: 0 }}>{icon}</span>
                  {label}
                  {active && <span style={{ marginLeft: "auto", width: "6px", height: "6px", borderRadius: "50%", background: "#a5b4fc", flexShrink: 0 }} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Logout */}
      <div style={{ paddingTop: "16px", borderTop: "1px solid rgba(255,255,255,0.07)", flexShrink: 0 }}>
        <button
          onClick={handleLogout}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
            padding: "11px 12px",
            borderRadius: "10px",
            fontSize: "14px",
            color: loggingOut ? "#64748b" : "#f87171",
            background: "transparent",
            border: "1px solid transparent",
            cursor: loggingOut ? "not-allowed" : "pointer",
            transition: "all 0.15s",
            fontWeight: "500",
            WebkitTapHighlightColor: "transparent",
          }}
          onMouseEnter={e => { if (!loggingOut) e.currentTarget.style.background = "rgba(239,68,68,0.1)"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
        >
          <FaSignOutAlt style={{ fontSize: "13px" }} />
          {loggingOut ? "Logging out…" : "Logout"}
        </button>
      </div>
    </aside>
  );

  return (
    <div style={{
      height: "100vh",
      background: "linear-gradient(135deg, #081028 0%, #0f1f4b 50%, #09163a 100%)",
      color: "#fff",
      display: "flex",
      overflow: "hidden",
      fontFamily: "'Inter','Segoe UI', system-ui, sans-serif",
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
            animation: "tl-fadeIn 0.2s ease",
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
          background: "linear-gradient(180deg, #0f1f4b 0%, #081028 100%)",
          boxShadow: sidebarOpen ? "4px 0 32px rgba(0,0,0,0.5)" : "none",
        }}>
          <SidebarContent />
        </div>
      )}

      {/* ── Page Content ── */}
      <main style={{ flex: 1, overflowY: "auto", minWidth: 0, position: "relative", display: "flex", flexDirection: "column" }}>

        {/* ── Mobile Top Bar ── */}
        {isMobile && (
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            background: "rgba(8,16,40,0.95)",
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
            <div style={{ width: "38px" }} />{/* Spacer for centering logo */}
          </div>
        )}

        {/* Global Search - Fixed position in top right */}
        <GlobalSearchWrapper />
        <div style={{ flex: 1 }}>{children}</div>
      </main>

      <style>{`
        @keyframes tl-fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @media (max-width: 767px) {
          /* Ensure full-width tables scroll horizontally */
          table { display: block; overflow-x: auto; -webkit-overflow-scrolling: touch; }
          /* Touch-friendly minimum target sizes */
          button, a, [role="button"] { min-height: 40px; }
        }
      `}</style>
    </div>
  );
}