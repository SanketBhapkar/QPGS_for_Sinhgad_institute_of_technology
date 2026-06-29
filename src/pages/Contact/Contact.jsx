import { Link } from "react-router-dom";
import { useRef, useEffect, useState } from "react";
import logo from "../../assets/LOGO.png";
import harshImg from "../../assets/Harsh.png";
import { FaBars, FaTimes } from "react-icons/fa";

export default function Contact() {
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

  useEffect(() => {
    if (!mobileMenu) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [mobileMenu]);

  const navLinks = [["Home", "/"], ["About Us", "/about"], ["Features", "/#features"]];

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e2e8f0", fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif", overflowX: "hidden", position: "relative" }}>
      
      {/* Background Effects */}
      <canvas ref={canvasRef} style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", top: "0", left: "0", width: "100%", height: "100%", background: "radial-gradient(circle at 50% 0%, rgba(30,58,138,0.15) 0%, transparent 60%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "-200px", right: "-200px", width: "800px", height: "800px", background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1 }}>
        
        {/* Navbar */}
        <nav className="contact-nav">
          <div className="contact-nav-inner">
            <Link to="/" style={{ flexShrink: 0 }}>
              <img src={logo} alt="QPGS" style={{ height: "38px", objectFit: "contain" }} />
            </Link>
            {/* Desktop links */}
            <div className="contact-nav-links">
              {navLinks.map(([label, href]) => (
                <a key={label} href={href}
                  style={{ color: "#94a3b8", textDecoration: "none", fontSize: "14px", fontWeight: "500", transition: "color 0.2s" }}
                  onMouseEnter={e => e.target.style.color = "#f8fafc"}
                  onMouseLeave={e => e.target.style.color = "#94a3b8"}>
                  {label}
                </a>
              ))}
              <Link to="/login" className="contact-nav-btn">Portal Login</Link>
            </div>
            {/* Hamburger */}
            <button className="contact-hamburger" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">
              {mobileMenu ? <FaTimes /> : <FaBars />}
            </button>
          </div>
          {/* Mobile menu */}
          {mobileMenu && (
            <div className="contact-mobile-menu">
              {navLinks.map(([label, href]) => (
                <a key={label} href={href} className="contact-mobile-link" onClick={() => setMobileMenu(false)}>{label}</a>
              ))}
              <Link to="/login" className="contact-nav-btn contact-mobile-cta" onClick={() => setMobileMenu(false)}>Portal Login</Link>
            </div>
          )}
        </nav>

        {/* Hero Section */}
        <section className="contact-hero-section">
          <div style={{ display: "inline-block", background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "100px", padding: "6px 16px", color: "#818cf8", fontSize: "13px", fontWeight: "600", letterSpacing: "0.05em", marginBottom: "24px" }}>
            CONTACT US
          </div>
          <h1 style={{ fontSize: "clamp(32px, 6vw, 64px)", fontWeight: "800", lineHeight: 1.1, margin: "0 0 24px", color: "#f8fafc", letterSpacing: "-0.03em" }}>
            Get in <span style={{ color: "#818cf8" }}>Touch</span>
          </h1>
          <p style={{ fontSize: "clamp(15px, 2vw, 18px)", color: "#94a3b8", lineHeight: 1.6, margin: "0 auto", maxWidth: "700px" }}>
            Whether you need technical support, are looking to deploy QPGS at your educational institution, or just want to say hello—our team is here to help.
          </p>
        </section>

        {/* Contact Category Cards */}
        <section className="contact-section">
          <div className="contact-cards-grid">
            {[
              { icon: "🏫", title: "Institutional Deployment", desc: "Partner with us to completely automate examination papers across all your collegiate departments.", email: "harshmurkewar20@gmail.com" },
              { icon: "🛠️", title: "Technical Support", desc: "Encountered a bug or need help navigating the platform? Reach out for priority technical troubleshooting.", email: "harshmurkewar20@gmail.com" },
              { icon: "💬", title: "General Inquiries", desc: "For feedback, general questions, or to learn more about the technology stack powering QPGS.", email: "harshmurkewar20@gmail.com" },
            ].map(({ icon, title, desc, email }) => (
              <div key={title}
                style={{ background: "rgba(30,41,59,0.4)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: "20px", padding: "clamp(24px,4vw,36px) clamp(20px,3vw,32px)", transition: "all 0.3s", cursor: "pointer", display: "flex", flexDirection: "column" }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(40,53,75,0.6)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.3)"; e.currentTarget.style.transform = "translateY(-4px)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(30,41,59,0.4)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)"; e.currentTarget.style.transform = "translateY(0)"; }}
                onClick={() => window.location.href = `mailto:${email}`}>
                <div style={{ fontSize: "36px", marginBottom: "20px", background: "rgba(255,255,255,0.05)", width: "70px", height: "70px", borderRadius: "16px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.05)" }}>
                  {icon}
                </div>
                <h3 style={{ margin: "0 0 12px", fontSize: "20px", fontWeight: "700", color: "#f8fafc" }}>{title}</h3>
                <p style={{ margin: "0 0 24px", fontSize: "14px", color: "#94a3b8", lineHeight: 1.6, flexGrow: 1 }}>{desc}</p>
                <div style={{ color: "#818cf8", fontSize: "13px", fontWeight: "600", display: "flex", alignItems: "center", gap: "6px" }}>
                  Send Email →
                </div>
              </div>
            ))}
          </div>

          {/* Lead Developer Direct Contact Card */}
          <div className="contact-lead-card">
            <div style={{ position: "absolute", top: "-50px", right: "-50px", width: "300px", height: "300px", background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)", pointerEvents: "none" }} />
            
            <div style={{ width: "clamp(80px,15vw,120px)", height: "clamp(80px,15vw,120px)", borderRadius: "20px", background: "rgba(255,255,255,0.03)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "40px", border: "1px solid rgba(255,255,255,0.08)", flexShrink: 0, overflow: "hidden" }}>
              <img src={harshImg} alt="Harsh Murkewar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>

            <div style={{ flex: 1, minWidth: 0, position: "relative", zIndex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px", flexWrap: "wrap" }}>
                <h3 style={{ margin: 0, fontSize: "clamp(20px,3vw,26px)", fontWeight: "800", color: "#f8fafc" }}>Harsh Murkewar</h3>
                <span style={{ padding: "4px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", background: "rgba(99,102,241,0.2)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.3)", whiteSpace: "nowrap" }}>Creator &amp; Lead Maintainer</span>
              </div>
              <p style={{ margin: "0 0 16px", fontSize: "15px", color: "#818cf8", fontWeight: "500" }}>Sinhgad Institute of Technology, Lonavala</p>
              <p style={{ margin: "0 0 24px", fontSize: "15px", color: "#94a3b8", lineHeight: 1.6, maxWidth: "600px" }}>
                Leading the architectural vision and technical roadmap of QPGS. Available for partnership discussions and direct technical consultations regarding the platform's infrastructure.
              </p>
              
              <div className="contact-lead-actions">
                <a href="mailto:harshmurkewar20@gmail.com"
                  style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px 24px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#f8fafc", fontSize: "14px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", minHeight: "48px" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "rgba(99,102,241,0.2)"; e.currentTarget.style.borderColor = "rgba(99,102,241,0.4)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; }}>
                  ✉️ harshmurkewar20@gmail.com
                </a>
                <a href="tel:+918329808472"
                  style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px 24px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", color: "#f8fafc", fontSize: "14px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", minHeight: "48px" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "rgba(16,185,129,0.15)"; e.currentTarget.style.borderColor = "rgba(16,185,129,0.3)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; }}>
                  📞 +91 83298 08472
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="contact-section">
          <div style={{ background: "linear-gradient(135deg, rgba(30,58,138,0.4) 0%, rgba(15,23,42,0.8) 100%)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: "24px", padding: "clamp(32px,5vw,50px)", textAlign: "center", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: "-100px", left: "50%", transform: "translateX(-50%)", width: "300px", height: "300px", background: "radial-gradient(circle, rgba(59,130,246,0.2) 0%, transparent 70%)", pointerEvents: "none" }} />
            
            <h2 style={{ fontSize: "clamp(22px,4vw,32px)", fontWeight: "800", color: "#f8fafc", margin: "0 0 16px", letterSpacing: "-0.01em", position: "relative", zIndex: 1 }}>Ready to Deploy QPGS?</h2>
            <p style={{ color: "#94a3b8", fontSize: "16px", lineHeight: 1.6, maxWidth: "600px", margin: "0 auto 32px", position: "relative", zIndex: 1 }}>
              Securely automate your academic examination lifecycle today. Join us in building a smarter educational ecosystem.
            </p>
            <div className="contact-cta-actions">
              <Link to="/register"
                style={{ padding: "14px 32px", background: "#3b82f6", borderRadius: "12px", color: "#fff", fontSize: "15px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", boxShadow: "0 8px 20px -6px rgba(59,130,246,0.5)", display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "48px" }}
                onMouseEnter={e => { e.currentTarget.style.background = "#2563eb"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#3b82f6"; e.currentTarget.style.transform = "translateY(0)"; }}>
                Request Institute Access
              </Link>
              <Link to="/"
                style={{ padding: "14px 32px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "#f8fafc", fontSize: "15px", fontWeight: "600", textDecoration: "none", transition: "all 0.2s", display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "48px" }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}>
                Back to Home
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="contact-footer">
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <img src={logo} alt="QPGS" style={{ height: "24px", opacity: 0.8 }} />
            <span style={{ color: "#64748b", fontSize: "13px", fontWeight: "500" }}>Question Paper Generation System</span>
          </div>
          <p style={{ color: "#475569", fontSize: "13px", margin: 0, fontWeight: "500" }}>© {new Date().getFullYear()} Developed at Sinhgad Institute of Technology</p>
        </footer>
      </div>

      <style>{`
        .contact-nav {
          display: flex;
          flex-direction: column;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          backdrop-filter: blur(20px);
          background: rgba(2,6,23,0.7);
          position: sticky;
          top: 0;
          z-index: 100;
        }
        .contact-nav-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 64px;
        }
        .contact-nav-links { display: flex; gap: 36px; align-items: center; }
        .contact-nav-btn {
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
        .contact-nav-btn:hover { background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.2); }
        .contact-hamburger {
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
        .contact-mobile-menu {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 12px 24px 20px;
          border-top: 1px solid rgba(255,255,255,0.05);
          animation: contact-slideDown 0.2s ease;
        }
        @keyframes contact-slideDown { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
        .contact-mobile-link {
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
        .contact-mobile-link:hover { color: #f8fafc; }
        .contact-mobile-cta { margin-top: 16px; width: 100%; text-align: center; }
        .contact-hero-section {
          text-align: center;
          padding: 100px 64px 60px;
          max-width: 900px;
          margin: 0 auto;
        }
        .contact-section {
          padding: 0 64px 60px;
          max-width: 1100px;
          margin: 0 auto;
        }
        .contact-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 24px;
          margin-bottom: 48px;
        }
        .contact-lead-card {
          background: rgba(15,23,42,0.6);
          border: 1px solid rgba(99,102,241,0.3);
          border-radius: 24px;
          padding: clamp(24px,4vw,48px);
          display: flex;
          align-items: flex-start;
          gap: 40px;
          flex-wrap: wrap;
          position: relative;
          overflow: hidden;
          box-shadow: 0 10px 40px -10px rgba(99,102,241,0.15);
        }
        .contact-lead-actions {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
        }
        .contact-cta-actions {
          display: flex;
          gap: 16px;
          justify-content: center;
          flex-wrap: wrap;
          position: relative;
          z-index: 1;
        }
        .contact-footer {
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
          .contact-nav-inner { padding: 16px 32px; }
          .contact-hero-section { padding: 80px 32px 40px; }
          .contact-section { padding: 0 32px 48px; }
          .contact-footer { padding: 24px 32px; }
        }
        @media (max-width: 768px) {
          .contact-nav-inner { padding: 14px 20px; }
          .contact-nav-links { display: none; }
          .contact-hamburger { display: flex; }
          .contact-hero-section { padding: 60px 20px 32px; }
          .contact-section { padding: 0 20px 40px; }
          .contact-lead-card { gap: 24px; }
          .contact-lead-actions { flex-direction: column; }
          .contact-lead-actions a { text-align: center; justify-content: center; }
          .contact-cta-actions { flex-direction: column; align-items: stretch; }
          .contact-cta-actions a { text-align: center; }
          .contact-footer { padding: 20px; flex-direction: column; text-align: center; }
        }
        @media (max-width: 480px) {
          .contact-cards-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}