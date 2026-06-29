import { Link } from "react-router-dom";
import { useRef, useEffect, useState } from "react";
import logo from "../../assets/LOGO.png";
import sinhgadLogo from "../../assets/sinhgad_logo.jpg";
import harshImg from "../../assets/Harsh.png";
import sanketImg from "../../assets/Sanket.jpg";
import balajiImg from "../../assets/balaji.jpeg";
import vinayakImg from "../../assets/vinayak.jpeg";
import { FaBars, FaTimes } from "react-icons/fa";

export default function About() {
  const canvasRef = useRef(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  // Auto-close mobile menu when resizing to desktop
  useEffect(() => {
    const onResize = () => { if (window.innerWidth >= 768) setMobileMenu(false); };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;

    const ctx = canvas.getContext("2d");
    let animationFrameId;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();

    const particles = Array.from({ length: 40 }, () => ({
      x: Math.random() * canvas.width, 
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.2, 
      dx: (Math.random() - 0.5) * 0.15,
      dy: (Math.random() - 0.5) * 0.15, 
      o: Math.random() * 0.3 + 0.05,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        ctx.beginPath(); 
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(148,163,255,${p.o})`; 
        ctx.fill();
        p.x += p.dx; p.y += p.dy;
        if (p.x < 0 || p.x > canvas.width) p.dx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.dy *= -1;
      });
      animationFrameId = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  // Close mobile menu on outside click
  useEffect(() => {
    if (!mobileMenu) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [mobileMenu]);

  const team = [
    {
      name: "Harsh Murkewar",
      role: "Lead Developer & Architect",
      avatar: "👨‍💻",
      image: harshImg,
      badge: "Creator",
      dept: "Information Technology",
      institution: "Sinhgad Institute of Technology, Lonavala",
      desc: "Designed and built the core architecture of QPGS. Passionate about leveraging cloud technologies to reduce manual academic workloads and streamline institutional operations.",
      skills: ["React", "Firebase architecture", "UI/UX", "Document Generation"],
      contact: {
        email: "harshmurkewar20@gmail.com",
        phone: "+91 83298 08472",
      },
    },
    {
      name: "Sanket Bhapkar",
      role: "Frontend Engineer & UI Designer",
      avatar: "🎨",
      image: sanketImg,
      badge: "Frontend",
      dept: "Information Technology",
      institution: "Sinhgad Institute of Technology, Lonavala",
      desc: "Architected the user interface to ensure a seamless, intuitive experience for faculty members. Focused on responsive design and accessible data visualization dashboards.",
      skills: ["React", "CSS Architecture", "Interface Design", "Figma"],
      contact: null,
    },
    {
      name: "Balaji Uplenchwar",
      role: "Backend & Database Engineer",
      avatar: "🛠️",
      image: balajiImg,
      badge: "Backend",
      dept: "Information Technology",
      institution: "Sinhgad Institute of Technology, Lonavala",
      desc: "Developed the robust Firestore data models, secure role-based access rules, and optimized data querying to handle thousands of questions and simultaneous exam generations.",
      skills: ["Firebase Security", "NoSQL Data Modeling", "API Engineering"],
      contact: null,
    },
    {
      name: "Vinayak Godse",
      role: "Quality Assurance & Documentation",
      avatar: "🧪",
      image: vinayakImg,
      badge: "QA",
      dept: "Information Technology",
      institution: "Sinhgad Institute of Technology, Lonavala",
      desc: "Ensured enterprise-grade reliability through rigorous edge-case testing. Authored comprehensive documentation to ease the onboarding process for new educational institutes.",
      skills: ["System Testing", "Technical Writing", "Workflow Validation"],
      contact: null,
    },
  ];

  const badgeColors = {
    Creator:  { bg: "rgba(99,102,241,0.2)",  color: "#a5b4fc", border: "rgba(99,102,241,0.3)"  },
    Frontend: { bg: "rgba(236,72,153,0.15)", color: "#f9a8d4", border: "rgba(236,72,153,0.3)"  },
    Backend:  { bg: "rgba(20,184,166,0.15)", color: "#5eead4", border: "rgba(20,184,166,0.3)"  },
    QA:       { bg: "rgba(245,158,11,0.15)", color: "#fcd34d", border: "rgba(245,158,11,0.3)"  },
  };

  const avatarGradients = {
    Creator:  "linear-gradient(135deg,#6366f1,#8b5cf6)",
    Frontend: "linear-gradient(135deg,#ec4899,#a855f7)",
    Backend:  "linear-gradient(135deg,#14b8a6,#06b6d4)",
    QA:       "linear-gradient(135deg,#f59e0b,#ef4444)",
  };

  const navLinks = [["Home", "/"], ["Features", "/#features"], ["Contact", "/contact"]];

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e2e8f0", fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif", overflowX: "hidden", position: "relative" }}>
      
      {/* Background Effects */}
      <canvas ref={canvasRef} style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", top: "0", left: "0", width: "100%", height: "100%", background: "radial-gradient(circle at 50% 0%, rgba(30,58,138,0.15) 0%, transparent 60%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "-200px", right: "-200px", width: "800px", height: "800px", background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1 }}>
        
        {/* Navbar */}
        <nav className="about-nav">
          <div className="about-nav-inner">
            <Link to="/" style={{ flexShrink: 0 }}>
              <img src={logo} alt="QPGS" style={{ height: "38px", objectFit: "contain" }} />
            </Link>
            {/* Desktop links */}
            <div className="about-nav-links">
              {navLinks.map(([label, href]) => (
                <a key={label} href={href}
                  style={{ color: "#94a3b8", textDecoration: "none", fontSize: "14px", fontWeight: "500", transition: "color 0.2s" }}
                  onMouseEnter={e => e.target.style.color = "#f8fafc"}
                  onMouseLeave={e => e.target.style.color = "#94a3b8"}>
                  {label}
                </a>
              ))}
              <Link to="/login" className="about-nav-btn">Portal Login</Link>
            </div>
            {/* Hamburger */}
            <button className="about-hamburger" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">
              {mobileMenu ? <FaTimes /> : <FaBars />}
            </button>
          </div>
          {/* Mobile menu */}
          {mobileMenu && (
            <div className="about-mobile-menu">
              {navLinks.map(([label, href]) => (
                <a key={label} href={href} className="about-mobile-link" onClick={() => setMobileMenu(false)}>{label}</a>
              ))}
              <Link to="/login" className="about-nav-btn about-mobile-cta" onClick={() => setMobileMenu(false)}>Portal Login</Link>
            </div>
          )}
        </nav>

        {/* Hero Section */}
        <section className="about-hero-section">
          <div style={{ display: "inline-block", background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "100px", padding: "6px 16px", color: "#818cf8", fontSize: "13px", fontWeight: "600", letterSpacing: "0.05em", marginBottom: "24px" }}>
            ABOUT THE PLATFORM
          </div>
          <h1 style={{ fontSize: "clamp(32px, 6vw, 64px)", fontWeight: "800", lineHeight: 1.1, margin: "0 0 24px", color: "#f8fafc", letterSpacing: "-0.03em" }}>
            Built for Educators.<br />
            <span style={{ color: "#818cf8" }}>Designed for Excellence.</span>
          </h1>
          <p style={{ fontSize: "clamp(15px, 2vw, 18px)", color: "#94a3b8", lineHeight: 1.6, margin: "0 auto", maxWidth: "700px" }}>
            QPGS is an enterprise-grade academic utility designed to eliminate the tedious, manual effort of drafting examination papers. We empower educational institutions to maintain high academic standards while saving thousands of faculty hours.
          </p>
        </section>

        {/* Our Story / Institute Focus */}
        <section className="about-section">
          <div className="about-story-grid">
            <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "24px", padding: "clamp(24px,4vw,48px)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 0, right: 0, width: "300px", height: "300px", background: "radial-gradient(circle, rgba(56,189,248,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
              <img src={sinhgadLogo} alt="Sinhgad Institute" style={{ height: "60px", opacity: 0.9, marginBottom: "24px", borderRadius: "8px", objectFit: "contain" }} />
              <h2 style={{ fontSize: "clamp(20px,3vw,28px)", fontWeight: "700", color: "#f8fafc", marginBottom: "20px", letterSpacing: "-0.01em" }}>Rooted in Real Academic Needs</h2>
              <p style={{ fontSize: "15px", color: "#cbd5e1", lineHeight: 1.7, marginBottom: "20px" }}>
                The concept for QPGS was born at the <strong>Sinhgad Institute of Technology, Lonavala</strong>. As technologists working closely with faculty, our founding team observed the massive administrative overhead faced by professors during exam seasons.
              </p>
              <p style={{ fontSize: "15px", color: "#94a3b8", lineHeight: 1.7, margin: 0 }}>
                Drafting papers manually, ensuring correct formatting, mapping Course Outcomes (COs), balancing difficulty levels, and undergoing rigorous HOD reviews took weeks. QPGS automates this entire pipeline, allowing perfectly formatted papers to be generated in seconds.
              </p>
            </div>

            <div className="about-features-grid">
              {[
                { title: "Standardization", desc: "Automated, perfectly formatted PDF outputs carrying the institute's official branding.", icon: "📑" },
                { title: "Security", desc: "Role-based access controls ensure only approved questions reach the secure final paper.", icon: "🔒" },
                { title: "Efficiency", desc: "Bulk Excel uploads and AI-driven generation reduce a week's work to mere minutes.", icon: "⚡" },
                { title: "Analytics", desc: "Strict adherence to Course Outcomes (CO) and balanced difficulty distributions.", icon: "📊" },
              ].map(feature => (
                <div key={feature.title}
                  style={{ background: "rgba(30,41,59,0.4)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "16px", padding: "clamp(16px,2vw,24px)", transition: "all 0.2s" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "rgba(40,53,75,0.6)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "rgba(30,41,59,0.4)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)"; }}>
                  <div style={{ fontSize: "28px", marginBottom: "12px" }}>{feature.icon}</div>
                  <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#f1f5f9", marginBottom: "8px" }}>{feature.title}</h3>
                  <p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: 1.5, margin: 0 }}>{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The Team */}
        <section className="about-section">
          <div style={{ textAlign: "center", marginBottom: "50px" }}>
            <h2 style={{ fontSize: "clamp(24px,4vw,32px)", fontWeight: "800", color: "#f8fafc", margin: "0 0 12px", letterSpacing: "-0.02em" }}>The Engineering Team</h2>
            <p style={{ margin: "0 auto", fontSize: "16px", color: "#94a3b8", maxWidth: "600px" }}>
              A dedicated group of technologists from Sinhgad Institute of Technology, committed to advancing educational administration.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {/* Lead member - Full Width */}
            {(() => {
              const member = team[0];
              const bc = badgeColors[member.badge];
              return (
                <div key={member.name}
                  style={{ background: "rgba(15,23,42,0.6)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "24px", padding: "clamp(20px,4vw,40px)", position: "relative", overflow: "hidden", transition: "all 0.3s" }}
                  onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-5px)"; e.currentTarget.style.borderColor = bc.border; e.currentTarget.style.boxShadow = `0 10px 40px -10px ${bc.bg}`; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.05)"; e.currentTarget.style.boxShadow = "none"; }}>
                  
                  <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "4px", background: avatarGradients[member.badge] }} />
                  
                  <div className="about-lead-inner">
                    <div style={{ flexShrink: 0 }}>
                      <div style={{ width: "clamp(80px,16vw,120px)", height: "clamp(80px,16vw,120px)", borderRadius: "20px", background: "rgba(255,255,255,0.03)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "48px", border: "1px solid rgba(255,255,255,0.08)", overflow: "hidden" }}>
                        {member.image ? <img src={member.image} alt={member.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : member.avatar}
                      </div>
                    </div>
                    
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "8px" }}>
                        <h3 style={{ margin: 0, fontSize: "clamp(18px,3vw,24px)", fontWeight: "800", color: "#f8fafc" }}>{member.name}</h3>
                        <span style={{ padding: "4px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", background: bc.bg, color: bc.color, border: `1px solid ${bc.border}`, whiteSpace: "nowrap" }}>Team Lead</span>
                      </div>
                      <p style={{ margin: "0 0 4px", fontSize: "15px", color: bc.color, fontWeight: "600" }}>{member.role}</p>
                      <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b" }}>{member.institution}</p>
                      <p style={{ margin: "0 0 20px", fontSize: "15px", color: "#94a3b8", lineHeight: 1.7, maxWidth: "800px" }}>{member.desc}</p>
                      
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "24px" }}>
                        {member.skills.map(s => (
                          <span key={s} style={{ padding: "4px 12px", borderRadius: "6px", fontSize: "11px", fontWeight: "600", background: "rgba(255,255,255,0.03)", color: "#cbd5e1", border: "1px solid rgba(255,255,255,0.05)" }}>{s}</span>
                        ))}
                      </div>

                      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
                        <a href={`mailto:${member.contact.email}`}
                          style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 16px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", color: "#cbd5e1", fontSize: "13px", textDecoration: "none", transition: "all 0.2s", minHeight: "40px" }}
                          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.08)"} onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}>
                          ✉️ {member.contact.email}
                        </a>
                        <a href={`tel:${member.contact.phone}`}
                          style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 16px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", color: "#cbd5e1", fontSize: "13px", textDecoration: "none", transition: "all 0.2s", minHeight: "40px" }}
                          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.08)"} onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}>
                          📞 {member.contact.phone}
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Rest in a responsive grid */}
            <div className="about-team-grid">
              {team.slice(1).map((member) => {
                const bc = badgeColors[member.badge];
                return (
                  <div key={member.name}
                    style={{ background: "rgba(15,23,42,0.6)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "20px", padding: "clamp(20px,3vw,32px)", position: "relative", overflow: "hidden", transition: "all 0.3s" }}
                    onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-5px)"; e.currentTarget.style.borderColor = bc.border; e.currentTarget.style.boxShadow = `0 10px 30px -10px ${bc.bg}`; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.05)"; e.currentTarget.style.boxShadow = "none"; }}>
                    
                    <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "4px", background: avatarGradients[member.badge] }} />
                    
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
                      <div style={{ fontSize: "32px", background: "rgba(255,255,255,0.03)", width: "64px", height: "64px", borderRadius: "14px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.05)", overflow: "hidden" }}>
                        {member.image ? <img src={member.image} alt={member.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : member.avatar}
                      </div>
                    </div>

                    <h3 style={{ margin: "0 0 4px", fontSize: "20px", fontWeight: "700", color: "#f8fafc" }}>{member.name}</h3>
                    <p style={{ margin: "0 0 16px", fontSize: "14px", color: bc.color, fontWeight: "500" }}>{member.role}</p>
                    
                    <p style={{ margin: "0 0 24px", fontSize: "13px", color: "#94a3b8", lineHeight: 1.6 }}>{member.desc}</p>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                      {member.skills.map(s => (
                        <span key={s} style={{ padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "600", background: "rgba(255,255,255,0.03)", color: "#cbd5e1", border: "1px solid rgba(255,255,255,0.05)" }}>{s}</span>
                      ))}
                    </div>

                    {member.contact && (
                      <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                        <a href={`mailto:${member.contact.email}`} style={{ display: "block", color: "#94a3b8", fontSize: "13px", textDecoration: "none", marginBottom: "6px", minHeight: "36px", lineHeight: "36px" }}
                           onMouseEnter={e => e.target.style.color = "#f8fafc"} onMouseLeave={e => e.target.style.color = "#94a3b8"}>
                          ✉️ {member.contact.email}
                        </a>
                        <a href={`tel:${member.contact.phone}`} style={{ display: "block", color: "#94a3b8", fontSize: "13px", textDecoration: "none", minHeight: "36px", lineHeight: "36px" }}
                           onMouseEnter={e => e.target.style.color = "#f8fafc"} onMouseLeave={e => e.target.style.color = "#94a3b8"}>
                          📞 {member.contact.phone}
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="about-section">
          <div style={{ background: "linear-gradient(135deg, rgba(30,58,138,0.4) 0%, rgba(15,23,42,0.8) 100%)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: "24px", padding: "clamp(32px,5vw,50px)", textAlign: "center", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: "-100px", left: "50%", transform: "translateX(-50%)", width: "300px", height: "300px", background: "radial-gradient(circle, rgba(59,130,246,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />
            
            <h2 style={{ fontSize: "clamp(22px,4vw,32px)", fontWeight: "800", color: "#f8fafc", margin: "0 0 16px", letterSpacing: "-0.01em", position: "relative", zIndex: 1 }}>Upgrade Your Institution's Workflow</h2>
            <p style={{ color: "#94a3b8", fontSize: "16px", lineHeight: 1.6, maxWidth: "600px", margin: "0 auto 32px", position: "relative", zIndex: 1 }}>
              Join forward-thinking institutes in replacing manual exam drafting with secure, automated, and standardized intelligence.
            </p>
            <div className="about-cta-actions">
              <Link to="/register"
                style={{ padding: "14px 32px", background: "#3b82f6", borderRadius: "12px", color: "#fff", fontSize: "15px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", boxShadow: "0 8px 20px -6px rgba(59,130,246,0.5)", minHeight: "48px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                onMouseEnter={e => { e.currentTarget.style.background = "#2563eb"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#3b82f6"; e.currentTarget.style.transform = "translateY(0)"; }}>
                Request Institute Access
              </Link>
              <Link to="/contact"
                style={{ padding: "14px 32px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "#f8fafc", fontSize: "15px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", minHeight: "48px", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}>
                Contact Support
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="about-footer">
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <img src={logo} alt="QPGS" style={{ height: "24px", opacity: 0.8 }} />
            <span style={{ color: "#64748b", fontSize: "13px", fontWeight: "500" }}>Question Paper Generation System</span>
          </div>
          <p style={{ color: "#475569", fontSize: "13px", margin: 0, fontWeight: "500" }}>© {new Date().getFullYear()} Developed at Sinhgad Institute of Technology</p>
        </footer>
      </div>

      <style>{`
        .about-nav {
          display: flex;
          flex-direction: column;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          backdrop-filter: blur(20px);
          background: rgba(2,6,23,0.7);
          position: sticky;
          top: 0;
          z-index: 100;
        }
        .about-nav-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 64px;
        }
        .about-nav-links {
          display: flex;
          gap: 36px;
          align-items: center;
        }
        .about-nav-btn {
          padding: 8px 24px;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 8px;
          color: #f8fafc;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 40px;
          cursor: pointer;
        }
        .about-nav-btn:hover {
          background: rgba(255,255,255,0.1);
          border-color: rgba(255,255,255,0.2);
        }
        .about-hamburger {
          display: none;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 8px;
          color: #94a3b8;
          font-size: 18px;
          cursor: pointer;
          padding: 8px 10px;
          align-items: center;
          justify-content: center;
          min-width: 38px;
          min-height: 38px;
          -webkit-tap-highlight-color: transparent;
        }
        .about-mobile-menu {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 12px 24px 20px;
          border-top: 1px solid rgba(255,255,255,0.05);
          animation: about-slideDown 0.2s ease;
        }
        @keyframes about-slideDown { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        .about-mobile-link {
          color: #94a3b8;
          text-decoration: none;
          font-size: 15px;
          font-weight: 500;
          padding: 13px 0;
          border-bottom: 1px solid rgba(255,255,255,0.04);
          transition: color 0.2s;
          display: block;
          min-height: 48px;
          line-height: 22px;
        }
        .about-mobile-link:hover { color: #f8fafc; }
        .about-mobile-cta { margin-top: 16px; width: 100%; text-align: center; }
        .about-hero-section {
          text-align: center;
          padding: 100px 64px 60px;
          max-width: 1000px;
          margin: 0 auto;
        }
        .about-section {
          padding: 40px 64px 80px;
          max-width: 1200px;
          margin: 0 auto;
        }
        .about-story-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          align-items: start;
        }
        .about-features-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        .about-lead-inner {
          display: flex;
          gap: 32px;
          align-items: flex-start;
          flex-wrap: wrap;
          position: relative;
          z-index: 1;
        }
        .about-team-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 24px;
        }
        .about-cta-actions {
          display: flex;
          gap: 16px;
          justify-content: center;
          flex-wrap: wrap;
          position: relative;
          z-index: 1;
        }
        .about-footer {
          border-top: 1px solid rgba(255,255,255,0.05);
          padding: 32px 64px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(2,6,23,0.8);
          flex-wrap: wrap;
          gap: 16px;
        }
        @media (max-width: 1024px) {
          .about-story-grid { grid-template-columns: 1fr; }
          .about-nav-inner { padding: 16px 32px; }
          .about-hero-section { padding: 80px 32px 40px; }
          .about-section { padding: 32px 32px 60px; }
          .about-footer { padding: 24px 32px; }
        }
        @media (max-width: 768px) {
          .about-nav-inner { padding: 14px 20px; }
          .about-nav-links { display: none; }
          .about-hamburger { display: flex; }
          .about-hero-section { padding: 60px 20px 32px; }
          .about-section { padding: 24px 20px 48px; }
          .about-features-grid { grid-template-columns: 1fr; }
          .about-footer { padding: 20px; flex-direction: column; text-align: center; }
          .about-lead-inner { gap: 20px; }
          .about-cta-actions { flex-direction: column; align-items: stretch; }
          .about-cta-actions a { text-align: center; }
        }
        @media (max-width: 480px) {
          .about-team-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}