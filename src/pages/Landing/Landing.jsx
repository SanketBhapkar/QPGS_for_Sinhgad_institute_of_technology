import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { auth, db } from "../../firebase/config";
import logo from "../../assets/LOGO.png";
import { FaBolt, FaBullseye, FaFolderOpen, FaFilePdf, FaLock, FaChartLine, FaCloudUploadAlt, FaSlidersH, FaDownload, FaCheckCircle, FaBars, FaTimes } from "react-icons/fa";

const features = [
  { icon: <FaBolt />,       color: "#fbbf24", title: "Instant Generation",  desc: "Generate complete question papers in seconds with smart difficulty balancing." },
  { icon: <FaBullseye />,   color: "#34d399", title: "Difficulty Control",   desc: "Set Easy, Medium, and Hard ratios precisely for every section of your paper." },
  { icon: <FaFolderOpen />, color: "#60a5fa", title: "Question Bank",        desc: "Organize thousands of questions by subject, semester, unit, and CO mapping." },
  { icon: <FaFilePdf />,    color: "#f87171", title: "PDF Export",           desc: "Download beautifully formatted PDFs with your institution's branding." },
  { icon: <FaLock />,       color: "#a78bfa", title: "Role-Based Access",    desc: "Separate Staff and Admin portals with secure Firebase authentication." },
  { icon: <FaChartLine />,  color: "#38bdf8", title: "Analytics Dashboard",  desc: "Track paper history, question coverage, and difficulty distribution trends." },
];

const steps = [
  { num: "01", icon: <FaCloudUploadAlt />, title: "Upload Questions", desc: "Bulk upload from Excel or add questions individually to your bank." },
  { num: "02", icon: <FaSlidersH />,       title: "Configure Paper",  desc: "Set difficulty, marks, OR grouping, and exam metadata in the template." },
  { num: "03", icon: <FaBolt />,           title: "Generate",         desc: "Smart algorithm shuffles and picks balanced questions automatically." },
  { num: "04", icon: <FaDownload />,       title: "Download PDF",     desc: "Export a print-ready question paper with institution header instantly." },
];

function useCounter(target, duration = 1800) {
  const [val, setVal] = useState(0);
  const ref = useRef(null);
  const started = useRef(false);
  const start = useCallback(() => {
    if (started.current || target === null) return;
    started.current = true;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(eased * target));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return { val, ref, start };
}

function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

export default function Landing() {
  const canvasRef = useRef(null);
  const navigate  = useNavigate();
  const [authUser, setAuthUser] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) { setAuthUser(false); return; }
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        setAuthUser(snap.exists() ? snap.data() : false);
      } catch { setAuthUser(false); }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let w = canvas.width = window.innerWidth;
    let h = canvas.height = window.innerHeight;
    const particles = Array.from({ length: 55 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3, dx: (Math.random() - 0.5) * 0.18,
      dy: (Math.random() - 0.5) * 0.18, o: Math.random() * 0.3 + 0.05,
    }));
    let raf;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 150) {
            ctx.beginPath(); ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(99,102,241,${0.04*(1-dist/150)})`; ctx.stroke();
          }
        }
      }
      particles.forEach(p => {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(148,163,255,${p.o})`; ctx.fill();
        p.x += p.dx; p.y += p.dy;
        if (p.x < 0 || p.x > w) p.dx *= -1;
        if (p.y < 0 || p.y > h) p.dy *= -1;
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    const onResize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, []);

  const isPrivileged = authUser && (authUser.role === "admin" || authUser.role === "hod");
  const [stats, setStats] = useState({ questions: null, papers: null, departments: null });
  useEffect(() => {
    if (!authUser) return;
    (async () => {
      try {
        const [qSnap, pSnap] = await Promise.all([
          getDocs(collection(db, "questions")),
          getDocs(collection(db, "papers")),
        ]);
        const depts = new Set(qSnap.docs.map(d => d.data().Department).filter(Boolean));
        setStats({ questions: qSnap.size, papers: pSnap.size, departments: depts.size });
      } catch {}
    })();
  }, [authUser]);

  const qCounter = useCounter(stats.questions);
  const pCounter = useCounter(stats.papers);
  const dCounter = useCounter(stats.departments);
  const heroReveal     = useReveal(0.1);
  const featuresReveal = useReveal(0.1);
  const stepsReveal    = useReveal(0.1);
  const ctaReveal      = useReveal(0.15);

  useEffect(() => {
    if (heroReveal.visible) { qCounter.start(); pCounter.start(); dCounter.start(); }
  }, [heroReveal.visible, qCounter, pCounter, dCounter]);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { href: "#features", label: "Features" },
    { href: "#how-it-works", label: "How It Works" },
    { to: "/about", label: "About" },
    { to: "/contact", label: "Contact" },
  ];

  return (
    <div className="land-root">
      <canvas ref={canvasRef} className="land-canvas" />
      <div className="land-blob land-blob-1" />
      <div className="land-blob land-blob-2" />
      <div className="land-blob land-blob-3" />
      <div className="land-content">

        {/* ── Navbar ── */}
        <nav className={`land-nav ${scrolled ? "land-nav-scrolled" : ""}`}>
          <div className="land-nav-inner">
            <img src={logo} alt="QPGS" className="land-logo" />
            <div className="land-nav-links">
              {navLinks.map(item => item.to
                ? <Link key={item.label} to={item.to} className="land-nav-link">{item.label}</Link>
                : <a key={item.label} href={item.href} className="land-nav-link">{item.label}</a>
              )}
            </div>
            <div className="land-nav-actions">
              {authUser
                ? <button onClick={() => navigate(isPrivileged ? "/admin" : "/dashboard")} className="land-btn-nav">Dashboard &rarr;</button>
                : <Link to="/login" className="land-btn-nav">Login</Link>
              }
            </div>
            <button className="land-hamburger" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">
              {mobileMenu ? <FaTimes /> : <FaBars />}
            </button>
          </div>
          {mobileMenu && (
            <div className="land-mobile-menu">
              {navLinks.map(item => item.to
                ? <Link key={item.label} to={item.to} className="land-mobile-link" onClick={() => setMobileMenu(false)}>{item.label}</Link>
                : <a key={item.label} href={item.href} className="land-mobile-link" onClick={() => setMobileMenu(false)}>{item.label}</a>
              )}
              {authUser
                ? <button onClick={() => { navigate(isPrivileged ? "/admin" : "/dashboard"); setMobileMenu(false); }} className="land-btn-nav land-mobile-cta">Dashboard &rarr;</button>
                : <Link to="/login" className="land-btn-nav land-mobile-cta" onClick={() => setMobileMenu(false)}>Login</Link>
              }
            </div>
          )}
        </nav>

        {/* ── Hero ── */}
        <section ref={heroReveal.ref} className={`land-hero land-reveal ${heroReveal.visible ? "land-visible" : ""}`}>
          <div className="land-hero-text">
            <div className="land-badge">
              <span className="land-badge-dot" />
              <span>SMART EXAM PAPER PLATFORM</span>
            </div>
            <h1 className="land-h1">
              Generate Exam Papers{" "}
              <span className="land-gradient-text">Effortlessly</span>
            </h1>
            <p className="land-hero-desc">
              Create, customize, and export exam-ready question papers in seconds
              &mdash; powered by an intelligent question bank with difficulty
              balancing and instant PDF export.
            </p>
            <div className="land-hero-ctas">
              {authUser ? (
                <button onClick={() => navigate(isPrivileged ? "/admin" : "/dashboard")} className="land-btn-primary">Go to Dashboard &rarr;</button>
              ) : (
                <>
                  <Link to="/login" className="land-btn-primary">Get Started &rarr;</Link>
                  <Link to="/register" className="land-btn-secondary">Create Account</Link>
                </>
              )}
            </div>
            <div className="land-stats">
              {[
                { counter: qCounter, label: "Questions" },
                { counter: pCounter, label: "Papers Generated" },
                { counter: dCounter, label: "Departments" },
              ].map(({ counter, label }) => (
                <div key={label} className="land-stat">
                  <span className="land-stat-num">
                    {counter.val === 0 && stats.questions === null ? (authUser ? "..." : "\u2014") : `${counter.val}+`}
                  </span>
                  <span className="land-stat-label">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════
              HERO VISUAL — Rich Isometric 3D SVG
              Matches the Gemini reference image closely
              ═══════════════════════════════════════════════ */}
          <div className="land-hero-visual">
            <div className="land-hero-glow" />
            <svg viewBox="0 0 600 620" xmlns="http://www.w3.org/2000/svg" className="land-lab-art">
              <defs>
                {/* ── Platform gradients ── */}
                <linearGradient id="gPfTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2a3d9f"/><stop offset="100%" stopColor="#1a2878"/>
                </linearGradient>
                <linearGradient id="gPfL" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0f1550"/><stop offset="100%" stopColor="#192068"/>
                </linearGradient>
                <linearGradient id="gPfR" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1e2a80"/><stop offset="100%" stopColor="#0e1445"/>
                </linearGradient>
                {/* ── Cube face gradients ── */}
                <linearGradient id="gCubeTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#252e85"/><stop offset="100%" stopColor="#1a2270"/>
                </linearGradient>
                <linearGradient id="gCubeL" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0d1248"/><stop offset="100%" stopColor="#161d68"/>
                </linearGradient>
                <linearGradient id="gCubeR" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1a2272"/><stop offset="100%" stopColor="#0c1140"/>
                </linearGradient>
                {/* ── Paper gradients ── */}
                <linearGradient id="gPaper1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e8eeff"/><stop offset="100%" stopColor="#b8caff"/>
                </linearGradient>
                <linearGradient id="gPaper2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ccd8ff"/><stop offset="100%" stopColor="#9ab2ff"/>
                </linearGradient>
                <linearGradient id="gPaper3" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#afc0ff"/><stop offset="100%" stopColor="#8098ee"/>
                </linearGradient>
                <linearGradient id="gPaperGlow" x1="0.5" y1="0" x2="0.5" y2="1">
                  <stop offset="0%" stopColor="rgba(139,92,246,0.9)"/>
                  <stop offset="100%" stopColor="rgba(99,102,241,0)"/>
                </linearGradient>
                <linearGradient id="gScan" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(99,102,241,0)"/>
                  <stop offset="45%" stopColor="rgba(167,139,250,1)"/>
                  <stop offset="100%" stopColor="rgba(99,102,241,0)"/>
                </linearGradient>
                {/* ── Screen panel gradient ── */}
                <linearGradient id="gScreen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1c2875"/><stop offset="100%" stopColor="#111a55"/>
                </linearGradient>
                {/* ── Cable gradient ── */}
                <linearGradient id="gCable" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366f1"/><stop offset="100%" stopColor="#8b5cf6"/>
                </linearGradient>
                {/* ── Radial glow ── */}
                <radialGradient id="gUnderGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(139,92,246,0.55)"/>
                  <stop offset="60%" stopColor="rgba(99,102,241,0.18)"/>
                  <stop offset="100%" stopColor="rgba(99,102,241,0)"/>
                </radialGradient>
                <radialGradient id="gPaperUnder" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(167,139,250,0.7)"/>
                  <stop offset="100%" stopColor="rgba(99,102,241,0)"/>
                </radialGradient>
                {/* ── Filters ── */}
                <filter id="fBlur" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="20"/>
                </filter>
                <filter id="fBlurMd" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="10"/>
                </filter>
                <filter id="fBlurSm" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="5"/>
                </filter>
                <filter id="fBlurXs" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3"/>
                </filter>
                <filter id="fShadow">
                  <feDropShadow dx="0" dy="8" stdDeviation="14" floodColor="rgba(80,60,200,0.55)"/>
                </filter>
                <filter id="fShadowSm">
                  <feDropShadow dx="0" dy="4" stdDeviation="8" floodColor="rgba(80,60,200,0.45)"/>
                </filter>
                <filter id="fPaperShadow">
                  <feDropShadow dx="4" dy="8" stdDeviation="12" floodColor="rgba(40,30,120,0.6)"/>
                </filter>
              </defs>

              {/* ════════ BG GLOW ════════ */}
              <ellipse cx="310" cy="320" rx="240" ry="200" fill="url(#gUnderGlow)" filter="url(#fBlur)" className="iso-blobA"/>
              <ellipse cx="310" cy="300" rx="130" ry="110" fill="rgba(139,92,246,0.12)" filter="url(#fBlurMd)" className="iso-blobB"/>

              {/* ════════ SPARKLES ════════ */}
              <circle cx="30"  cy="100" r="2.5" fill="#a78bfa" className="iso-sp iso-sp1"/>
              <circle cx="555" cy="88"  r="2"   fill="#818cf8" className="iso-sp iso-sp2"/>
              <circle cx="570" cy="360" r="2.5" fill="#c4b5fd" className="iso-sp iso-sp3"/>
              <circle cx="15"  cy="470" r="3"   fill="#6366f1" className="iso-sp iso-sp4"/>
              <circle cx="165" cy="565" r="2"   fill="#a5b4fc" className="iso-sp iso-sp5"/>
              <circle cx="450" cy="568" r="2.5" fill="#8b5cf6" className="iso-sp iso-sp6"/>
              <g className="iso-sp iso-sp2" transform="translate(88,62)">
                <line x1="-5" y1="0" x2="5" y2="0" stroke="#a5b4fc" strokeWidth="1.2" strokeLinecap="round"/>
                <line x1="0" y1="-5" x2="0" y2="5" stroke="#a5b4fc" strokeWidth="1.2" strokeLinecap="round"/>
              </g>
              <g className="iso-sp iso-sp4" transform="translate(510,178)">
                <line x1="-4" y1="0" x2="4" y2="0" stroke="#818cf8" strokeWidth="1" strokeLinecap="round"/>
                <line x1="0" y1="-4" x2="0" y2="4" stroke="#818cf8" strokeWidth="1" strokeLinecap="round"/>
              </g>

              {/* ════════════════════════════════════════════
                  FLOATING GROUP — everything floats together
                  ════════════════════════════════════════════ */}
              <g className="iso-float">

                {/* ════════ MAIN PLATFORM ════════
                    Isometric box:
                    Top face diamond: N(300,195) E(445,278) S(300,360) W(155,278)
                    Side height: 72px
                */}

                {/* Platform underglow */}
                <ellipse cx="300" cy="280" rx="175" ry="95" fill="url(#gUnderGlow)" filter="url(#fBlur)" className="iso-platformGlow"/>

                {/* TOP FACE */}
                <polygon points="300,195 445,278 300,360 155,278"
                  fill="url(#gPfTop)" stroke="rgba(180,160,255,0.7)" strokeWidth="1.5"/>
                {/* LEFT FACE */}
                <polygon points="155,278 300,360 300,432 155,350"
                  fill="url(#gPfL)" stroke="rgba(99,102,241,0.45)" strokeWidth="1"/>
                {/* RIGHT FACE */}
                <polygon points="300,360 445,278 445,350 300,432"
                  fill="url(#gPfR)" stroke="rgba(99,102,241,0.35)" strokeWidth="1"/>

                {/* Platform top grid */}
                <line x1="228" y1="237" x2="372" y2="319" stroke="rgba(180,160,255,0.18)" strokeWidth="0.9"/>
                <line x1="264" y1="216" x2="408" y2="298" stroke="rgba(180,160,255,0.12)" strokeWidth="0.9"/>
                <line x1="192" y1="318" x2="336" y2="236" stroke="rgba(180,160,255,0.18)" strokeWidth="0.9"/>
                <line x1="228" y1="339" x2="372" y2="257" stroke="rgba(180,160,255,0.12)" strokeWidth="0.9"/>

                {/* Platform top edge rim light */}
                <line x1="300" y1="195" x2="445" y2="278" stroke="rgba(210,190,255,0.72)" strokeWidth="2.5"/>
                <line x1="300" y1="195" x2="155" y2="278" stroke="rgba(210,190,255,0.48)" strokeWidth="2.5"/>

                {/* Platform bottom edges */}
                <line x1="155" y1="350" x2="300" y2="432" stroke="rgba(99,102,241,0.28)" strokeWidth="1"/>
                <line x1="300" y1="432" x2="445" y2="350" stroke="rgba(99,102,241,0.22)" strokeWidth="1"/>
                <line x1="155" y1="278" x2="155" y2="350" stroke="rgba(99,102,241,0.35)" strokeWidth="1"/>
                <line x1="445" y1="278" x2="445" y2="350" stroke="rgba(99,102,241,0.28)" strokeWidth="1"/>

                {/* Top face inner glow */}
                <ellipse cx="300" cy="278" rx="100" ry="50" fill="rgba(139,92,246,0.14)" filter="url(#fBlurSm)"/>

                {/* ════════ ORGANIC CABLES ════════
                    Thick 3D-looking cables matching the Gemini reference.
                    Each cable: blur halo + main body + inner bright core + flowing dashes
                */}

                {/* Cable: Questions (top-left) → platform */}
                <path d="M112,215 C145,215 160,232 178,245 C196,258 215,265 240,272" fill="none" stroke="rgba(99,102,241,0.35)" strokeWidth="18" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M112,215 C145,215 160,232 178,245 C196,258 215,265 240,272" fill="none" stroke="rgba(30,40,120,0.9)" strokeWidth="10" strokeLinecap="round"/>
                <path d="M112,215 C145,215 160,232 178,245 C196,258 215,265 240,272" fill="none" stroke="rgba(99,102,241,0.7)" strokeWidth="6" strokeLinecap="round"/>
                <path d="M112,215 C145,215 160,232 178,245 C196,258 215,265 240,272" fill="none" stroke="rgba(167,139,250,0.9)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="9 6" className="iso-flow"/>
                <circle r="6" fill="rgba(167,139,250,0.95)" filter="url(#fBlurXs)">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M112,215 C145,215 160,232 178,245 C196,258 215,265 240,272"/>
                </circle>

                {/* Cable: Intelligent Bank (bottom-left) → platform */}
                <path d="M110,370 C142,368 162,362 182,352 C202,342 218,336 242,330" fill="none" stroke="rgba(99,102,241,0.32)" strokeWidth="16" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M110,370 C142,368 162,362 182,352 C202,342 218,336 242,330" fill="none" stroke="rgba(25,35,110,0.9)" strokeWidth="9" strokeLinecap="round"/>
                <path d="M110,370 C142,368 162,362 182,352 C202,342 218,336 242,330" fill="none" stroke="rgba(99,102,241,0.65)" strokeWidth="5.5" strokeLinecap="round"/>
                <path d="M110,370 C142,368 162,362 182,352 C202,342 218,336 242,330" fill="none" stroke="rgba(167,139,250,0.88)" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 6" className="iso-flow"/>
                <circle r="5.5" fill="rgba(167,139,250,0.95)" filter="url(#fBlurXs)">
                  <animateMotion dur="2.1s" repeatCount="indefinite" begin="-0.6s" path="M110,370 C142,368 162,362 182,352 C202,342 218,336 242,330"/>
                </circle>

                {/* Cable: Difficulty Balance (bottom-center-right) → platform */}
                <path d="M300,450 C300,445 300,442 300,438" fill="none" stroke="rgba(251,191,36,0.35)" strokeWidth="16" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M300,450 C300,445 300,442 300,438" fill="none" stroke="rgba(120,90,10,0.9)" strokeWidth="9" strokeLinecap="round"/>
                <path d="M300,450 C300,445 300,442 300,438" fill="none" stroke="rgba(251,191,36,0.7)" strokeWidth="5.5" strokeLinecap="round"/>
                <path d="M300,508 L300,450" fill="none" stroke="rgba(251,191,36,0.32)" strokeWidth="16" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M300,508 L300,450" fill="none" stroke="rgba(100,75,10,0.88)" strokeWidth="9" strokeLinecap="round"/>
                <path d="M300,508 L300,450" fill="none" stroke="rgba(251,191,36,0.65)" strokeWidth="5.5" strokeLinecap="round"/>
                <path d="M300,508 L300,450" fill="none" stroke="rgba(253,211,77,0.92)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="7 5" className="iso-flow"/>
                <circle r="5.5" fill="rgba(253,211,77,0.95)" filter="url(#fBlurXs)">
                  <animateMotion dur="1.7s" repeatCount="indefinite" path="M300,508 L300,450"/>
                </circle>

                {/* Cable: Effortless Pipeline (right) → platform */}
                <path d="M490,340 C470,338 455,334 442,328 C428,322 418,316 408,308" fill="none" stroke="rgba(52,211,153,0.32)" strokeWidth="16" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M490,340 C470,338 455,334 442,328 C428,322 418,316 408,308" fill="none" stroke="rgba(10,50,35,0.9)" strokeWidth="9" strokeLinecap="round"/>
                <path d="M490,340 C470,338 455,334 442,328 C428,322 418,316 408,308" fill="none" stroke="rgba(52,211,153,0.65)" strokeWidth="5.5" strokeLinecap="round"/>
                <path d="M490,340 C470,338 455,334 442,328 C428,322 418,316 408,308" fill="none" stroke="rgba(110,240,185,0.9)" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 6" className="iso-flow"/>
                <circle r="5.5" fill="rgba(110,240,185,0.95)" filter="url(#fBlurXs)">
                  <animateMotion dur="2.0s" repeatCount="indefinite" begin="-0.4s" path="M490,340 C470,338 455,334 442,328 C428,322 418,316 408,308"/>
                </circle>

                {/* Cable: Customization (top-right) → platform */}
                <path d="M488,220 C468,220 455,228 440,238 C425,248 415,258 400,268" fill="none" stroke="rgba(99,102,241,0.33)" strokeWidth="16" strokeLinecap="round" filter="url(#fBlurXs)"/>
                <path d="M488,220 C468,220 455,228 440,238 C425,248 415,258 400,268" fill="none" stroke="rgba(28,38,118,0.9)" strokeWidth="9" strokeLinecap="round"/>
                <path d="M488,220 C468,220 455,228 440,238 C425,248 415,258 400,268" fill="none" stroke="rgba(99,102,241,0.68)" strokeWidth="5.5" strokeLinecap="round"/>
                <path d="M488,220 C468,220 455,228 440,238 C425,248 415,258 400,268" fill="none" stroke="rgba(167,139,250,0.9)" strokeWidth="2" strokeLinecap="round" strokeDasharray="9 6" className="iso-flow"/>
                <circle r="5.5" fill="rgba(192,168,255,0.95)" filter="url(#fBlurXs)">
                  <animateMotion dur="2.2s" repeatCount="indefinite" begin="-0.9s" path="M488,220 C468,220 455,228 440,238 C425,248 415,258 400,268"/>
                </circle>

                {/* ════════ PAPER STACK (center of platform) ════════ */}

                {/* Paper underglow */}
                <ellipse cx="300" cy="295" rx="95" ry="65" fill="url(#gPaperUnder)" filter="url(#fBlurMd)" className="iso-paperGlow"/>

                {/* Paper page 5 (back) — most tilted left */}
                <g className="iso-pg iso-pg5" transform="rotate(-9,300,240)">
                  <rect x="238" y="118" width="124" height="168" rx="4" fill="#8098ee" stroke="rgba(120,140,220,0.4)" strokeWidth="0.8" filter="url(#fPaperShadow)"/>
                </g>
                {/* Paper page 4 */}
                <g className="iso-pg iso-pg4" transform="rotate(-6,300,240)">
                  <rect x="238" y="118" width="124" height="168" rx="4" fill="#9ab2ff" stroke="rgba(140,160,240,0.5)" strokeWidth="0.8" filter="url(#fPaperShadow)"/>
                </g>
                {/* Paper page 3 */}
                <g className="iso-pg iso-pg3" transform="rotate(-3,300,240)">
                  <rect x="238" y="118" width="124" height="168" rx="4" fill="url(#gPaper3)" stroke="rgba(160,180,255,0.6)" strokeWidth="0.8" filter="url(#fPaperShadow)"/>
                </g>
                {/* Paper page 2 */}
                <g className="iso-pg iso-pg2" transform="rotate(0,300,240)">
                  <rect x="238" y="118" width="124" height="168" rx="4" fill="url(#gPaper2)" stroke="rgba(180,200,255,0.7)" strokeWidth="1" filter="url(#fPaperShadow)"/>
                </g>
                {/* Paper page 1 (front) — slight right tilt */}
                <g className="iso-pg iso-pg1" transform="rotate(3,300,240)">
                  <rect x="238" y="118" width="124" height="168" rx="4" fill="url(#gPaper1)" stroke="rgba(200,215,255,0.85)" strokeWidth="1.2" filter="url(#fPaperShadow)"/>

                  {/* Paper content lines */}
                  <rect x="252" y="132" width="96" height="5" rx="2" fill="rgba(60,80,180,0.55)"/>
                  <rect x="252" y="141" width="68" height="3.5" rx="2" fill="rgba(60,80,180,0.35)"/>
                  <rect x="252" y="153" width="88" height="3.5" rx="2" fill="rgba(60,80,180,0.38)"/>
                  <rect x="252" y="160" width="72" height="3"   rx="2" fill="rgba(60,80,180,0.28)"/>
                  <rect x="252" y="170" width="84" height="3.5" rx="2" fill="rgba(60,80,180,0.38)"/>
                  <rect x="252" y="177" width="60" height="3"   rx="2" fill="rgba(60,80,180,0.25)"/>

                  {/* OR dividers */}
                  <line x1="258" y1="192" x2="278" y2="192" stroke="rgba(80,100,200,0.5)" strokeWidth="0.8"/>
                  <text x="293" y="195" textAnchor="middle" fill="rgba(60,80,180,0.8)" fontSize="7" fontWeight="800" fontFamily="sans-serif" letterSpacing="2" className="iso-or iso-or1">OR</text>
                  <line x1="308" y1="192" x2="328" y2="192" stroke="rgba(80,100,200,0.5)" strokeWidth="0.8"/>

                  <rect x="252" y="200" width="76" height="3.5" rx="2" fill="rgba(60,80,180,0.35)"/>
                  <rect x="252" y="207" width="55" height="3"   rx="2" fill="rgba(60,80,180,0.25)"/>

                  <line x1="258" y1="220" x2="278" y2="220" stroke="rgba(80,100,200,0.5)" strokeWidth="0.8"/>
                  <text x="293" y="223" textAnchor="middle" fill="rgba(60,80,180,0.8)" fontSize="7" fontWeight="800" fontFamily="sans-serif" letterSpacing="2" className="iso-or iso-or2">OR</text>
                  <line x1="308" y1="220" x2="328" y2="220" stroke="rgba(80,100,200,0.5)" strokeWidth="0.8"/>

                  <rect x="252" y="228" width="82" height="3.5" rx="2" fill="rgba(60,80,180,0.35)"/>
                  <rect x="252" y="235" width="62" height="3"   rx="2" fill="rgba(60,80,180,0.25)"/>

                  {/* Difficulty dots */}
                  <circle cx="258" cy="254" r="3.5" fill="rgba(52,211,153,0.9)"/>
                  <circle cx="270" cy="254" r="3.5" fill="rgba(251,191,36,0.9)"/>
                  <circle cx="282" cy="254" r="3.5" fill="rgba(248,113,113,0.9)"/>

                  {/* Approved stamp */}
                  <rect x="252" y="264" width="60" height="14" rx="6" fill="rgba(34,197,94,0.15)" stroke="rgba(34,197,94,0.5)" strokeWidth="0.8" className="iso-approved"/>
                  <path d="M261 271 L263 273 L267 269" stroke="#4ade80" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" className="iso-approved"/>
                  <rect x="271" y="269" width="28" height="3" rx="1" fill="rgba(74,222,128,0.6)" className="iso-approved"/>
                </g>

                {/* Paper scan line */}
                <rect x="238" y="118" width="124" height="3" rx="1" fill="url(#gScan)" className="iso-scan" transform="rotate(3,300,240)"/>

                {/* ════════ ISOMETRIC CUBE STATIONS ════════
                    Each station is a 3-face isometric cube with an icon on top
                */}

                {/* ── STATION: Questions (top-left) ── */}
                <g className="iso-station iso-st1" filter="url(#fShadow)">
                  {/* Cube top face */}
                  <polygon points="80,188 126,212 80,236 34,212" fill="url(#gCubeTop)" stroke="rgba(167,139,250,0.65)" strokeWidth="1.2"/>
                  {/* Cube left face */}
                  <polygon points="34,212 80,236 80,270 34,246" fill="url(#gCubeL)" stroke="rgba(99,102,241,0.4)" strokeWidth="1"/>
                  {/* Cube right face */}
                  <polygon points="80,236 126,212 126,246 80,270" fill="url(#gCubeR)" stroke="rgba(99,102,241,0.3)" strokeWidth="1"/>
                  {/* Cube top rim */}
                  <line x1="80" y1="188" x2="126" y2="212" stroke="rgba(210,190,255,0.6)" strokeWidth="1.8"/>
                  <line x1="80" y1="188" x2="34"  y2="212" stroke="rgba(210,190,255,0.4)" strokeWidth="1.8"/>

                  {/* Icon: stacked cards (brain/questions) */}
                  <rect x="64" y="194" width="18" height="13" rx="2.5" fill="rgba(99,102,241,0.2)" stroke="rgba(99,102,241,0.5)" strokeWidth="0.8" transform="rotate(-4,73,200)"/>
                  <rect x="67" y="191" width="18" height="13" rx="2.5" fill="rgba(99,102,241,0.35)" stroke="rgba(99,102,241,0.6)" strokeWidth="0.8" transform="rotate(1,76,197)"/>
                  <rect x="70" y="188" width="18" height="13" rx="2.5" fill="rgba(99,102,241,0.55)" stroke="rgba(167,139,250,0.75)" strokeWidth="0.8"/>
                  <rect x="73" y="192" width="11" height="2" rx="1" fill="rgba(220,210,255,0.7)"/>
                  <rect x="73" y="196" width="8"  height="1.5" rx="1" fill="rgba(220,210,255,0.45)"/>

                  {/* Label below cube */}
                  <text x="80" y="284" textAnchor="middle" fill="rgba(165,180,252,0.95)" fontSize="10" fontWeight="700" fontFamily="Inter,system-ui,sans-serif">Questions</text>
                  <text x="80" y="296" textAnchor="middle" fill="rgba(100,116,139,0.7)" fontSize="7.5" fontFamily="Inter,system-ui,sans-serif">Source Pool</text>

                  {/* Pulsing dot */}
                  <circle cx="124" cy="196" r="5.5" fill="#6366f1" filter="url(#fBlurXs)" className="iso-dot iso-dot1"/>
                </g>

                {/* ── STATION: Intelligent Bank (bottom-left) ── */}
                <g className="iso-station iso-st2" filter="url(#fShadow)">
                  <polygon points="78,356 124,380 78,404 32,380" fill="url(#gCubeTop)" stroke="rgba(139,92,246,0.65)" strokeWidth="1.2"/>
                  <polygon points="32,380 78,404 78,438 32,414" fill="url(#gCubeL)" stroke="rgba(99,102,241,0.38)" strokeWidth="1"/>
                  <polygon points="78,404 124,380 124,414 78,438" fill="url(#gCubeR)" stroke="rgba(99,102,241,0.28)" strokeWidth="1"/>
                  <line x1="78" y1="356" x2="124" y2="380" stroke="rgba(200,180,255,0.58)" strokeWidth="1.8"/>
                  <line x1="78" y1="356" x2="32"  y2="380" stroke="rgba(200,180,255,0.38)" strokeWidth="1.8"/>

                  {/* Icon: database cylinders */}
                  <ellipse cx="78" cy="362" rx="14" ry="4" fill="rgba(139,92,246,0.25)" stroke="rgba(139,92,246,0.58)" strokeWidth="0.9"/>
                  <rect x="64" y="362" width="28" height="11" fill="rgba(139,92,246,0.15)" stroke="rgba(139,92,246,0.38)" strokeWidth="0.7"/>
                  <ellipse cx="78" cy="373" rx="14" ry="4" fill="rgba(139,92,246,0.28)" stroke="rgba(139,92,246,0.55)" strokeWidth="0.9"/>
                  <ellipse cx="78" cy="367" rx="14" ry="4" fill="none" stroke="rgba(139,92,246,0.22)" strokeWidth="0.6"/>
                  <circle cx="72" cy="367" r="1.3" fill="rgba(192,168,255,0.7)"/>
                  <circle cx="78" cy="367" r="1.3" fill="rgba(192,168,255,0.9)"/>
                  <circle cx="84" cy="367" r="1.3" fill="rgba(192,168,255,0.7)"/>

                  <text x="78" y="452" textAnchor="middle" fill="rgba(167,139,250,0.95)" fontSize="10" fontWeight="700" fontFamily="Inter,system-ui,sans-serif">Intelligent Bank</text>
                  <text x="78" y="464" textAnchor="middle" fill="rgba(100,116,139,0.7)" fontSize="7.5" fontFamily="Inter,system-ui,sans-serif">AI-Powered</text>
                  <circle cx="122" cy="364" r="5.5" fill="#8b5cf6" filter="url(#fBlurXs)" className="iso-dot iso-dot2"/>
                </g>

                {/* ── STATION: Difficulty Balance (bottom-center) ── */}
                <g className="iso-station iso-st3" filter="url(#fShadow)">
                  <polygon points="300,452 346,476 300,500 254,476" fill="url(#gCubeTop)" stroke="rgba(52,211,153,0.6)" strokeWidth="1.2"/>
                  <polygon points="254,476 300,500 300,534 254,510" fill="url(#gCubeL)" stroke="rgba(52,211,153,0.32)" strokeWidth="1"/>
                  <polygon points="300,500 346,476 346,510 300,534" fill="url(#gCubeR)" stroke="rgba(52,211,153,0.25)" strokeWidth="1"/>
                  <line x1="300" y1="452" x2="346" y2="476" stroke="rgba(110,240,185,0.55)" strokeWidth="1.8"/>
                  <line x1="300" y1="452" x2="254" y2="476" stroke="rgba(110,240,185,0.38)" strokeWidth="1.8"/>

                  {/* Icon: pen nib (matching Gemini image) */}
                  <path d="M292,458 L308,458 L312,470 L300,475 L288,470 Z" fill="rgba(251,191,36,0.6)" stroke="rgba(251,191,36,0.85)" strokeWidth="0.9"/>
                  <path d="M296,470 L304,470 L300,476 Z" fill="rgba(251,191,36,0.9)" stroke="rgba(253,211,77,0.95)" strokeWidth="0.6"/>
                  <circle cx="300" cy="462" r="3" fill="rgba(253,211,77,0.5)" stroke="rgba(251,191,36,0.7)" strokeWidth="0.7"/>

                  <text x="300" y="548" textAnchor="middle" fill="rgba(52,211,153,0.95)" fontSize="10" fontWeight="700" fontFamily="Inter,system-ui,sans-serif">Difficulty Balance</text>
                  <text x="300" y="560" textAnchor="middle" fill="rgba(100,116,139,0.7)" fontSize="7.5" fontFamily="Inter,system-ui,sans-serif">Smart Ratio</text>
                </g>

                {/* ── STATION: Effortless Pipeline (right) ── */}
                <g className="iso-station iso-st4" filter="url(#fShadow)">
                  <polygon points="462,308 508,332 462,356 416,332" fill="url(#gCubeTop)" stroke="rgba(52,211,153,0.6)" strokeWidth="1.2"/>
                  <polygon points="416,332 462,356 462,390 416,366" fill="url(#gCubeL)" stroke="rgba(52,211,153,0.32)" strokeWidth="1"/>
                  <polygon points="462,356 508,332 508,366 462,390" fill="url(#gCubeR)" stroke="rgba(52,211,153,0.25)" strokeWidth="1"/>
                  <line x1="462" y1="308" x2="508" y2="332" stroke="rgba(110,240,185,0.55)" strokeWidth="1.8"/>
                  <line x1="462" y1="308" x2="416" y2="332" stroke="rgba(110,240,185,0.38)" strokeWidth="1.8"/>

                  {/* Icon: gauge/speedometer */}
                  <path d="M450,316 A14,14,0,0,1,474,316" fill="none" stroke="rgba(52,211,153,0.28)" strokeWidth="3.5" strokeLinecap="round"/>
                  <path d="M450,316 A14,14,0,0,1,462,304" fill="none" stroke="rgba(52,211,153,0.88)" strokeWidth="3.5" strokeLinecap="round"/>
                  <line x1="462" y1="316" x2="462" y2="306" stroke="rgba(52,211,153,0.95)" strokeWidth="1.8" strokeLinecap="round"/>
                  <circle cx="462" cy="316" r="3.5" fill="rgba(52,211,153,0.25)" stroke="rgba(52,211,153,0.7)" strokeWidth="1"/>
                  <circle cx="456" cy="322" r="2.5" fill="#34d399"/>
                  <circle cx="462" cy="322" r="2.5" fill="#fbbf24"/>
                  <circle cx="468" cy="322" r="2.5" fill="#f87171"/>

                  <text x="462" y="404" textAnchor="middle" fill="rgba(52,211,153,0.95)" fontSize="10" fontWeight="700" fontFamily="Inter,system-ui,sans-serif">Effortless Pipeline</text>
                  <text x="462" y="416" textAnchor="middle" fill="rgba(100,116,139,0.7)" fontSize="7.5" fontFamily="Inter,system-ui,sans-serif">Automated Flow</text>
                  <circle cx="506" cy="316" r="5.5" fill="#34d399" filter="url(#fBlurXs)" className="iso-dot iso-dot3"/>
                </g>

                {/* ── STATION: Customization (top-right) ── */}
                <g className="iso-station iso-st5" filter="url(#fShadow)">
                  <polygon points="460,188 506,212 460,236 414,212" fill="url(#gCubeTop)" stroke="rgba(167,139,250,0.65)" strokeWidth="1.2"/>
                  <polygon points="414,212 460,236 460,270 414,246" fill="url(#gCubeL)" stroke="rgba(99,102,241,0.4)" strokeWidth="1"/>
                  <polygon points="460,236 506,212 506,246 460,270" fill="url(#gCubeR)" stroke="rgba(99,102,241,0.3)" strokeWidth="1"/>
                  <line x1="460" y1="188" x2="506" y2="212" stroke="rgba(210,190,255,0.6)" strokeWidth="1.8"/>
                  <line x1="460" y1="188" x2="414" y2="212" stroke="rgba(210,190,255,0.4)" strokeWidth="1.8"/>

                  {/* Icon: rocket */}
                  <path d="M454,194 L466,194 L472,186 L472,202 L466,194" fill="rgba(251,191,36,0.65)" stroke="rgba(253,211,77,0.85)" strokeWidth="0.9"/>
                  <rect x="444" y="192" width="10" height="5" rx="2" fill="rgba(251,191,36,0.25)" stroke="rgba(251,191,36,0.5)" strokeWidth="0.7"/>
                  <line x1="436" y1="191" x2="443" y2="191" stroke="rgba(251,191,36,0.3)" strokeWidth="1" strokeLinecap="round"/>
                  <line x1="434" y1="194" x2="443" y2="194" stroke="rgba(251,191,36,0.45)" strokeWidth="1" strokeLinecap="round"/>
                  <line x1="436" y1="197" x2="443" y2="197" stroke="rgba(251,191,36,0.3)" strokeWidth="1" strokeLinecap="round"/>

                  <text x="460" y="284" textAnchor="middle" fill="rgba(165,180,252,0.95)" fontSize="10" fontWeight="700" fontFamily="Inter,system-ui,sans-serif">Customization</text>
                  <text x="460" y="296" textAnchor="middle" fill="rgba(100,116,139,0.7)" fontSize="7.5" fontFamily="Inter,system-ui,sans-serif">Full Control</text>
                  <circle cx="416" cy="196" r="5.5" fill="#6366f1" filter="url(#fBlurXs)" className="iso-dot iso-dot4"/>
                </g>

                {/* ════════ FLOATING SCREEN PANEL (top-right, like Gemini) ════════ */}
                <g className="iso-screenPanel" filter="url(#fShadowSm)">
                  {/* Panel back shadow */}
                  <rect x="392" y="46" width="170" height="200" rx="10" fill="rgba(10,15,60,0.6)" transform="translate(4,6)"/>
                  {/* Panel body */}
                  <rect x="392" y="46" width="170" height="200" rx="10" fill="url(#gScreen)" stroke="rgba(139,92,246,0.6)" strokeWidth="1.5"/>
                  {/* Panel header */}
                  <rect x="392" y="46" width="170" height="32" rx="10" fill="rgba(30,44,130,0.8)"/>
                  <rect x="392" y="66" width="170" height="12" fill="rgba(30,44,130,0.8)"/>
                  <circle cx="406" cy="62" r="5" fill="rgba(139,92,246,0.5)" stroke="rgba(167,139,250,0.7)" strokeWidth="0.8"/>
                  <text x="477" y="66" textAnchor="middle" fill="rgba(165,180,252,0.9)" fontSize="8.5" fontWeight="700" fontFamily="Inter,system-ui,sans-serif" letterSpacing="0.05em">Smart Paper Lab</text>

                  {/* Panel rows — question lines */}
                  <rect x="404" y="88"  width="5" height="12" rx="1.5" fill="#6366f1"/>
                  <rect x="413" y="90"  width="50" height="3.5" rx="1.5" fill="rgba(165,180,252,0.65)"/>
                  <rect x="413" y="96"  width="36" height="2.5" rx="1.5" fill="rgba(165,180,252,0.35)"/>
                  <rect x="468" y="88"  width="22" height="12" rx="4" fill="rgba(52,211,153,0.12)" stroke="rgba(52,211,153,0.45)" strokeWidth="0.7"/>
                  <rect x="473" y="93"  width="12" height="2.5" rx="1" fill="rgba(52,211,153,0.7)"/>

                  <line x1="410" y1="110" x2="430" y2="110" stroke="rgba(99,102,241,0.25)" strokeWidth="0.7"/>
                  <text x="448" y="112" textAnchor="middle" fill="rgba(139,92,246,0.85)" fontSize="6.5" fontWeight="800" fontFamily="sans-serif" letterSpacing="1.5" className="iso-or iso-or1">OR</text>
                  <line x1="465" y1="110" x2="485" y2="110" stroke="rgba(99,102,241,0.25)" strokeWidth="0.7"/>

                  <rect x="404" y="120" width="5" height="12" rx="1.5" fill="#8b5cf6"/>
                  <rect x="413" y="122" width="44" height="3.5" rx="1.5" fill="rgba(165,180,252,0.55)"/>
                  <rect x="413" y="128" width="30" height="2.5" rx="1.5" fill="rgba(165,180,252,0.28)"/>
                  <rect x="468" y="120" width="22" height="12" rx="4" fill="rgba(251,191,36,0.1)" stroke="rgba(251,191,36,0.4)" strokeWidth="0.7"/>
                  <rect x="473" y="125" width="12" height="2.5" rx="1" fill="rgba(251,191,36,0.65)"/>

                  <line x1="410" y1="140" x2="430" y2="140" stroke="rgba(99,102,241,0.25)" strokeWidth="0.7"/>
                  <text x="448" y="142" textAnchor="middle" fill="rgba(139,92,246,0.85)" fontSize="6.5" fontWeight="800" fontFamily="sans-serif" letterSpacing="1.5" className="iso-or iso-or2">OR</text>
                  <line x1="465" y1="140" x2="485" y2="140" stroke="rgba(99,102,241,0.25)" strokeWidth="0.7"/>

                  <rect x="404" y="150" width="5" height="12" rx="1.5" fill="#a78bfa"/>
                  <rect x="413" y="152" width="56" height="3.5" rx="1.5" fill="rgba(165,180,252,0.48)"/>
                  <rect x="413" y="158" width="40" height="2.5" rx="1.5" fill="rgba(165,180,252,0.22)"/>
                  <rect x="468" y="150" width="22" height="12" rx="4" fill="rgba(248,113,113,0.1)" stroke="rgba(248,113,113,0.4)" strokeWidth="0.7"/>
                  <rect x="473" y="155" width="12" height="2.5" rx="1" fill="rgba(248,113,113,0.6)"/>

                  {/* Approved badge */}
                  <g className="iso-approved">
                    <rect x="404" y="172" width="55" height="13" rx="5" fill="rgba(34,197,94,0.09)" stroke="rgba(34,197,94,0.38)" strokeWidth="0.7"/>
                    <circle cx="413" cy="178.5" r="4" fill="rgba(34,197,94,0.15)" stroke="rgba(34,197,94,0.5)" strokeWidth="0.7"/>
                    <path d="M411 178.5 L412.5 180 L416 176.5" stroke="#4ade80" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                    <rect x="420" y="176" width="22" height="2.5" rx="1" fill="rgba(74,222,128,0.55)"/>
                    <rect x="420" y="180" width="14" height="2" rx="1" fill="rgba(74,222,128,0.30)"/>
                  </g>

                  {/* Difficulty legend */}
                  <circle cx="410" cy="202" r="3" fill="#34d399"/>
                  <circle cx="420" cy="202" r="3" fill="#fbbf24"/>
                  <circle cx="430" cy="202" r="3" fill="#f87171"/>
                  <rect x="438" y="199" width="40" height="6" rx="2" fill="rgba(99,102,241,0.1)" stroke="rgba(99,102,241,0.22)" strokeWidth="0.6"/>
                  <rect x="441" y="201" width="10" height="2" rx="1" fill="rgba(165,180,252,0.4)"/>

                  {/* Panel scan line */}
                  <rect x="392" y="88" width="170" height="2" rx="1" fill="url(#gScan)" className="iso-scanPanel"/>

                  {/* Floating OR badge chips beside panel */}
                  <rect x="374" y="118" width="15" height="11" rx="4" fill="rgba(99,102,241,0.18)" stroke="rgba(139,92,246,0.45)" strokeWidth="0.7" className="iso-orbadge iso-ob1"/>
                  <text x="381.5" y="127" textAnchor="middle" fill="rgba(167,139,250,0.95)" fontSize="5.5" fontWeight="800" fontFamily="sans-serif" letterSpacing="1" className="iso-orbadge iso-ob1">OR</text>
                  <rect x="374" y="135" width="15" height="11" rx="4" fill="rgba(139,92,246,0.15)" stroke="rgba(139,92,246,0.38)" strokeWidth="0.7" className="iso-orbadge iso-ob2"/>
                  <text x="381.5" y="144" textAnchor="middle" fill="rgba(192,168,255,0.92)" fontSize="5.5" fontWeight="800" fontFamily="sans-serif" letterSpacing="1" className="iso-orbadge iso-ob2">OR</text>
                </g>

              </g>{/* end iso-float */}
            </svg>
          </div>
        </section>

        {/* ── Trust Bar ── */}
        <section className="land-trust">
          {[
            { icon: <FaCheckCircle color="#34d399" />, text: "Institute Verified" },
            { icon: <FaLock color="#a78bfa" />,        text: "Firebase Secured" },
            { icon: <FaBolt color="#fbbf24" />,        text: "Instant Generation" },
            { icon: <FaChartLine color="#38bdf8" />,   text: "Built-in Analytics" },
          ].map(({ icon, text }) => (
            <div key={text} className="land-trust-item">
              <span className="land-trust-icon">{icon}</span>
              <span>{text}</span>
            </div>
          ))}
        </section>

        {/* ── Features ── */}
        <section id="features" ref={featuresReveal.ref} className={`land-section land-reveal ${featuresReveal.visible ? "land-visible" : ""}`}>
          <div className="land-section-header">
            <span className="land-section-tag">FEATURES</span>
            <h2 className="land-h2">Everything you need to create perfect papers</h2>
            <p className="land-section-desc">A complete toolkit built for exam paper generation and management</p>
          </div>
          <div className="land-features-grid">
            {features.map(({ icon, color, title, desc }, i) => (
              <div key={title} className="land-feature-card" style={{ "--accent": color, "--delay": `${i * 0.08}s` }}>
                <div className="land-feature-icon" style={{ background: `${color}12`, borderColor: `${color}30`, color }}>{icon}</div>
                <h3 className="land-feature-title">{title}</h3>
                <p className="land-feature-desc">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── How It Works ── */}
        <section id="how-it-works" ref={stepsReveal.ref} className={`land-section land-reveal ${stepsReveal.visible ? "land-visible" : ""}`}>
          <div className="land-section-header">
            <span className="land-section-tag land-section-tag-purple">HOW IT WORKS</span>
            <h2 className="land-h2">Four simple steps to your paper</h2>
            <p className="land-section-desc">From question bank to print-ready paper in minutes</p>
          </div>
          <div className="land-steps-grid">
            <div className="land-steps-line" />
            {steps.map(({ num, icon, title, desc }) => (
              <div key={num} className="land-step">
                <div className="land-step-circle">
                  {icon}<span className="land-step-num">{num}</span>
                </div>
                <h3 className="land-step-title">{title}</h3>
                <p className="land-step-desc">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── CTA ── */}
        <section ref={ctaReveal.ref} className={`land-section land-reveal ${ctaReveal.visible ? "land-visible" : ""}`}>
          <div className="land-cta">
            <div className="land-cta-glow land-cta-glow-1" />
            <div className="land-cta-glow land-cta-glow-2" />
            <h2 className="land-cta-title">Ready to streamline exam paper creation?</h2>
            <p className="land-cta-desc">Built exclusively for Sinhgad Institute of Technology, Lonavala.</p>
            <div className="land-cta-actions">
              <Link to="/register" className="land-btn-primary">Create Account</Link>
              <Link to="/contact" className="land-btn-secondary">Contact Us</Link>
            </div>
          </div>
        </section>

        {/* ── Footer ── */}
        <footer className="land-footer">
          <div className="land-footer-top">
            <div className="land-footer-brand">
              <img src={logo} alt="QPGS" className="land-footer-logo" />
              <p className="land-footer-tagline">Smart Question Paper Generation System for Sinhgad Institute of Technology.</p>
            </div>
            <div className="land-footer-col">
              <h4 className="land-footer-heading">Quick Links</h4>
              <Link to="/about" className="land-footer-link">About Us</Link>
              <a href="#features" className="land-footer-link">Features</a>
              <a href="#how-it-works" className="land-footer-link">How It Works</a>
              <Link to="/contact" className="land-footer-link">Contact</Link>
            </div>
            <div className="land-footer-col">
              <h4 className="land-footer-heading">Get Started</h4>
              <Link to="/login" className="land-footer-link">Login</Link>
              <Link to="/register" className="land-footer-link">Register</Link>
            </div>
          </div>
          <div className="land-footer-bottom">
            <p>&copy; {new Date().getFullYear()} QPGS &mdash; Developed by Harsh Murkewar &amp; Team</p>
          </div>
        </footer>
      </div>

      <style>{`
        /* ══ Base ══ */
        .land-root{min-height:100vh;background:linear-gradient(160deg,#030711 0%,#0a1628 30%,#0f172a 60%,#0a1628 100%);color:#e2e8f0;font-family:'Inter','Segoe UI',system-ui,-apple-system,sans-serif;overflow-x:hidden;position:relative;}
        .land-canvas{position:fixed;inset:0;pointer-events:none;z-index:0;}
        .land-blob{position:fixed;border-radius:50%;pointer-events:none;z-index:0;filter:blur(80px);}
        .land-blob-1{top:-120px;left:-120px;width:500px;height:500px;background:rgba(99,102,241,0.08);}
        .land-blob-2{bottom:-100px;right:-100px;width:600px;height:600px;background:rgba(139,92,246,0.06);}
        .land-blob-3{top:40%;left:50%;width:400px;height:400px;background:rgba(59,130,246,0.04);transform:translate(-50%,-50%);}
        .land-content{position:relative;z-index:1;}
        .land-reveal{opacity:0;transform:translateY(40px);transition:opacity .8s cubic-bezier(.4,0,.2,1),transform .8s cubic-bezier(.4,0,.2,1);}
        .land-visible{opacity:1;transform:translateY(0);}

        /* ══ Navbar ══ */
        .land-nav{position:sticky;top:0;z-index:100;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);background:rgba(3,7,17,0.5);border-bottom:1px solid rgba(255,255,255,0.05);transition:all .35s cubic-bezier(.4,0,.2,1);}
        .land-nav-scrolled{background:rgba(3,7,17,0.9);box-shadow:0 4px 30px rgba(0,0,0,.4),0 0 1px rgba(99,102,241,.15);}
        .land-nav-inner{display:flex;align-items:center;justify-content:space-between;max-width:1200px;margin:0 auto;padding:16px 48px;transition:padding .3s ease;}
        .land-nav-scrolled .land-nav-inner{padding-top:12px;padding-bottom:12px;}
        .land-logo{height:36px;object-fit:contain;}
        .land-nav-links{display:flex;gap:32px;}
        .land-nav-link{color:#64748b;text-decoration:none;font-size:13.5px;font-weight:500;letter-spacing:.01em;transition:color .2s;position:relative;}
        .land-nav-link::after{content:'';position:absolute;bottom:-4px;left:0;width:0;height:2px;background:linear-gradient(90deg,#6366f1,#a78bfa);border-radius:2px;transition:width .25s ease;}
        .land-nav-link:hover{color:#e2e8f0;}.land-nav-link:hover::after{width:100%;}
        .land-btn-nav{display:inline-block;padding:8px 24px;border-radius:10px;font-size:13.5px;font-weight:600;color:#e2e8f0;text-decoration:none;background:rgba(99,102,241,0.12);border:1px solid rgba(99,102,241,0.35);cursor:pointer;transition:all .25s;}
        .land-btn-nav:hover{background:rgba(99,102,241,0.25);border-color:rgba(99,102,241,0.6);box-shadow:0 4px 20px rgba(99,102,241,.2);}
        .land-hamburger{display:none;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);border-radius:8px;color:#94a3b8;font-size:18px;cursor:pointer;padding:8px 10px;-webkit-tap-highlight-color:transparent;min-width:38px;min-height:38px;align-items:center;justify-content:center;}
        .land-mobile-menu{display:flex;flex-direction:column;gap:4px;padding:12px 24px 20px;border-top:1px solid rgba(255,255,255,.05);animation:landSlideDown .2s ease;}
        @keyframes landSlideDown{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
        .land-mobile-link{color:#94a3b8;text-decoration:none;font-size:15px;font-weight:500;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.04);transition:color .2s;display:block;min-height:48px;line-height:20px;}
        .land-mobile-link:hover{color:#e2e8f0;}.land-mobile-cta{margin-top:16px;text-align:center;width:100%;display:flex;justify-content:center;}
        .land-nav-actions{display:flex;}


        /* ══ Hero ══ */
        .land-hero{display:flex;align-items:center;justify-content:space-between;max-width:1200px;margin:0 auto;padding:80px 48px 100px;gap:64px;min-height:80vh;}
        .land-hero-text{flex:1;max-width:540px;}
        .land-badge{display:inline-flex;align-items:center;gap:8px;background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.25);border-radius:100px;padding:6px 16px;font-size:11px;color:#818cf8;font-weight:700;letter-spacing:.08em;margin-bottom:32px;}
        .land-badge-dot{width:7px;height:7px;border-radius:50%;background:#6366f1;display:inline-block;animation:landPulse 2s ease-in-out infinite;}
        @keyframes landPulse{0%,100%{box-shadow:0 0 0 0 rgba(99,102,241,.6)}50%{box-shadow:0 0 0 6px rgba(99,102,241,0)}}
        .land-h1{font-size:clamp(38px,5.2vw,60px);font-weight:800;line-height:1.08;margin:0 0 24px;letter-spacing:-.04em;color:#f8fafc;}
        .land-gradient-text{background:linear-gradient(135deg,#818cf8 0%,#c084fc 40%,#60a5fa 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;}
        .land-hero-desc{font-size:16px;color:#64748b;line-height:1.8;margin:0 0 36px;max-width:480px;}
        .land-hero-ctas{display:flex;gap:12px;flex-wrap:wrap;}
        .land-btn-primary{display:inline-flex;align-items:center;gap:6px;padding:14px 32px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border:none;border-radius:12px;color:#fff;font-size:15px;font-weight:700;text-decoration:none;cursor:pointer;box-shadow:0 8px 32px rgba(99,102,241,.4),inset 0 1px 0 rgba(255,255,255,.15);transition:all .3s cubic-bezier(.4,0,.2,1);}
        .land-btn-primary:hover{transform:translateY(-2px);box-shadow:0 16px 48px rgba(99,102,241,.55),inset 0 1px 0 rgba(255,255,255,.2);}
        .land-btn-secondary{display:inline-flex;align-items:center;gap:6px;padding:14px 32px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:12px;color:#cbd5e1;font-size:15px;font-weight:600;text-decoration:none;cursor:pointer;transition:all .3s;}
        .land-btn-secondary:hover{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff;}
        .land-stats{display:flex;gap:40px;margin-top:52px;padding-top:32px;border-top:1px solid rgba(255,255,255,.06);}
        .land-stat-num{display:block;font-size:30px;font-weight:800;color:#a5b4fc;font-variant-numeric:tabular-nums;letter-spacing:-.02em;}
        .land-stat-label{display:block;margin-top:4px;font-size:12px;color:#475569;font-weight:500;letter-spacing:.02em;}

        /* ══ Hero Visual ══ */
        .land-hero-visual{flex:1;display:flex;justify-content:center;align-items:center;position:relative;}
        .land-hero-glow{position:absolute;width:460px;height:460px;background:radial-gradient(circle,rgba(99,102,241,0.18) 0%,rgba(139,92,246,0.10) 40%,transparent 70%);border-radius:50%;animation:isoGP 5.5s ease-in-out infinite;}
        @keyframes isoGP{0%,100%{transform:scale(1);opacity:.6}50%{transform:scale(1.14);opacity:1}}
        .land-lab-art{width:520px;position:relative;z-index:2;filter:drop-shadow(0 28px 80px rgba(99,102,241,0.45));animation:isoFloat 5.5s ease-in-out infinite;}
        @keyframes isoFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-18px)}}

        /* Platform glow breathes */
        .iso-platformGlow{animation:isoPG 3.5s ease-in-out infinite;}
        @keyframes isoPG{0%,100%{opacity:.6}50%{opacity:1}}

        /* Blob breathe */
        .iso-blobA{animation:isoBB 3.8s ease-in-out infinite;}
        .iso-blobB{animation:isoBB 4.5s ease-in-out 1s infinite;}
        @keyframes isoBB{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.1)}}

        /* Stations stagger in */
        .iso-station{opacity:0;}
        .iso-st1{animation:isoST .6s .18s cubic-bezier(.22,1,.36,1) forwards;}
        .iso-st2{animation:isoST .6s .36s cubic-bezier(.22,1,.36,1) forwards;}
        .iso-st3{animation:isoST .6s .54s cubic-bezier(.22,1,.36,1) forwards;}
        .iso-st4{animation:isoST .6s .72s cubic-bezier(.22,1,.36,1) forwards;}
        .iso-st5{animation:isoST .6s .90s cubic-bezier(.22,1,.36,1) forwards;}
        @keyframes isoST{from{opacity:0;transform:translateY(12px) scale(.93)}to{opacity:1;transform:translateY(0) scale(1)}}

        /* Screen panel fades in */
        .iso-screenPanel{opacity:0;animation:isoFD .7s 1.1s cubic-bezier(.22,1,.36,1) forwards;}
        @keyframes isoFD{from{opacity:0;transform:translateY(-8px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}

        /* Pulsing dots */
        .iso-dot1{animation:isoDT 2.2s 0.0s ease-in-out infinite;}
        .iso-dot2{animation:isoDT 2.2s .55s ease-in-out infinite;}
        .iso-dot3{animation:isoDT 2.2s 1.1s ease-in-out infinite;}
        .iso-dot4{animation:isoDT 2.2s 1.65s ease-in-out infinite;}
        @keyframes isoDT{0%,100%{opacity:.35}50%{opacity:1}}

        /* Cable flow animation */
        .iso-flow{stroke-dashoffset:0;animation:isoFL 1.5s linear infinite;}
        @keyframes isoFL{to{stroke-dashoffset:-30}}

        /* Paper pages stagger in */
        .iso-pg{opacity:0;}
        .iso-pg5{animation:isoPAGE .4s .22s ease forwards;}
        .iso-pg4{animation:isoPAGE .4s .34s ease forwards;}
        .iso-pg3{animation:isoPAGE .4s .46s ease forwards;}
        .iso-pg2{animation:isoPAGE .4s .58s ease forwards;}
        .iso-pg1{animation:isoPAGE .4s .70s ease forwards;}
        @keyframes isoPAGE{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}

        /* OR text fades */
        .iso-or{opacity:0;}
        .iso-or1{animation:isoFD2 .3s .95s ease forwards;}
        .iso-or2{animation:isoFD2 .3s 1.15s ease forwards;}
        @keyframes isoFD2{from{opacity:0}to{opacity:1}}

        /* Approved badge */
        .iso-approved{opacity:0;animation:isoFD2 .4s 1.4s ease forwards;}

        /* Paper glow breathe */
        .iso-paperGlow{animation:isoPAG 3s ease-in-out infinite;}
        @keyframes isoPAG{0%,100%{opacity:.65}50%{opacity:1}}

        /* Scan line sweep */
        .iso-scan{animation:isoSCAN 2.8s ease-in-out .8s infinite;transform-origin:0 0;}
        @keyframes isoSCAN{0%{transform:translateY(0);opacity:.92}78%{transform:translateY(162px);opacity:.88}100%{transform:translateY(162px);opacity:0}}
        .iso-scanPanel{animation:isoSCAN2 3s ease-in-out 1.2s infinite;transform-origin:0 0;}
        @keyframes isoSCAN2{0%{transform:translateY(0);opacity:.9}80%{transform:translateY(108px);opacity:.85}100%{transform:translateY(108px);opacity:0}}

        /* OR badge chips */
        .iso-orbadge{opacity:0;}
        .iso-ob1{animation:isoFD2 .3s 1.3s ease forwards;}
        .iso-ob2{animation:isoFD2 .3s 1.5s ease forwards;}

        /* Sparkles */
        .iso-sp1{animation:isoSPK 2.8s 0.0s ease-in-out infinite alternate;}
        .iso-sp2{animation:isoSPK 2.5s .4s  ease-in-out infinite alternate;}
        .iso-sp3{animation:isoSPK 3.0s .8s  ease-in-out infinite alternate;}
        .iso-sp4{animation:isoSPK 2.4s 1.2s ease-in-out infinite alternate;}
        .iso-sp5{animation:isoSPK 2.9s .6s  ease-in-out infinite alternate;}
        .iso-sp6{animation:isoSPK 2.6s 1.0s ease-in-out infinite alternate;}
        @keyframes isoSPK{0%{opacity:.08;transform:scale(.6)}100%{opacity:.85;transform:scale(1.4)}}

        /* ══ Trust Bar ══ */
        .land-trust{display:flex;align-items:center;justify-content:center;gap:48px;flex-wrap:wrap;max-width:1200px;margin:0 auto;padding:40px 48px;border-top:1px solid rgba(255,255,255,.04);border-bottom:1px solid rgba(255,255,255,.04);}
        .land-trust-item{display:flex;align-items:center;gap:10px;font-size:13px;color:#475569;font-weight:500;}
        .land-trust-icon{font-size:16px;display:flex;}

        /* ══ Sections ══ */
        .land-section{max-width:1200px;margin:0 auto;padding:100px 48px;}
        .land-section-header{text-align:center;margin-bottom:64px;}
        .land-section-tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6366f1;margin-bottom:16px;background:rgba(99,102,241,0.1);padding:4px 14px;border-radius:100px;}
        .land-section-tag-purple{color:#a78bfa;background:rgba(139,92,246,0.1);}
        .land-h2{font-size:clamp(28px,3.5vw,40px);font-weight:800;color:#f1f5f9;margin:0 0 12px;letter-spacing:-.03em;line-height:1.2;}
        .land-section-desc{color:#475569;font-size:15px;max-width:480px;margin:0 auto;line-height:1.7;}

        /* ══ Features ══ */
        .land-features-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;}
        .land-feature-card{background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.06);border-radius:20px;padding:32px;transition:all .4s cubic-bezier(.4,0,.2,1);position:relative;overflow:hidden;}
        .land-feature-card::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,var(--accent),transparent);opacity:0;transition:opacity .4s;}
        .land-feature-card:hover{background:rgba(99,102,241,.06);border-color:rgba(99,102,241,.2);transform:translateY(-8px);box-shadow:0 20px 60px rgba(99,102,241,.1),0 0 0 1px rgba(99,102,241,.08);}
        .land-feature-card:hover::before{opacity:1;}
        .land-feature-icon{width:52px;height:52px;border-radius:14px;border:1px solid;display:flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:20px;transition:transform .3s;}
        .land-feature-card:hover .land-feature-icon{transform:scale(1.1);}
        .land-feature-title{margin:0 0 8px;font-size:16px;font-weight:700;color:#e2e8f0;}
        .land-feature-desc{margin:0;font-size:13.5px;color:#64748b;line-height:1.75;}

        /* ══ Steps ══ */
        .land-steps-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;position:relative;text-align:center;}
        .land-steps-line{position:absolute;top:42px;left:12.5%;right:12.5%;height:2px;background:linear-gradient(90deg,rgba(99,102,241,.05),rgba(99,102,241,.35),rgba(139,92,246,.35),rgba(99,102,241,.05));z-index:0;border-radius:2px;}
        .land-step{position:relative;z-index:1;}
        .land-step-circle{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,rgba(99,102,241,.15),rgba(139,92,246,.1));border:2px solid rgba(99,102,241,.3);display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:22px;color:#a5b4fc;position:relative;box-shadow:0 4px 24px rgba(99,102,241,.15);transition:all .3s;}
        .land-step:hover .land-step-circle{transform:scale(1.12);box-shadow:0 8px 36px rgba(99,102,241,.35);border-color:rgba(99,102,241,.6);}
        .land-step-num{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);font-size:10px;font-weight:800;color:#fff;display:flex;align-items:center;justify-content:center;}
        .land-step-title{margin:0 0 8px;font-size:15px;font-weight:700;color:#e2e8f0;}
        .land-step-desc{margin:0;font-size:12.5px;color:#64748b;line-height:1.7;padding:0 4px;}

        /* ══ CTA ══ */
        .land-cta{background:linear-gradient(135deg,rgba(99,102,241,.12) 0%,rgba(139,92,246,.08) 100%);border:1px solid rgba(99,102,241,.2);border-radius:28px;padding:72px 48px;text-align:center;position:relative;overflow:hidden;}
        .land-cta-glow{position:absolute;border-radius:50%;pointer-events:none;}
        .land-cta-glow-1{top:-80px;right:-80px;width:240px;height:240px;background:radial-gradient(circle,rgba(139,92,246,.18),transparent 70%);}
        .land-cta-glow-2{bottom:-60px;left:-60px;width:200px;height:200px;background:radial-gradient(circle,rgba(99,102,241,.15),transparent 70%);}
        .land-cta-title{font-size:clamp(24px,3vw,34px);font-weight:800;color:#f1f5f9;margin:0 0 12px;letter-spacing:-.02em;position:relative;}
        .land-cta-desc{color:#64748b;font-size:15px;margin:0 0 36px;position:relative;}
        .land-cta-actions{display:flex;gap:14px;justify-content:center;position:relative;flex-wrap:wrap;}

        /* ══ Footer ══ */
        .land-footer{border-top:1px solid rgba(255,255,255,.05);max-width:1200px;margin:0 auto;padding:0 48px;}
        .land-footer-top{display:grid;grid-template-columns:2fr 1fr 1fr;gap:48px;padding:56px 0 48px;}
        .land-footer-logo{height:30px;opacity:.7;margin-bottom:16px;display:block;}
        .land-footer-tagline{color:#475569;font-size:13px;line-height:1.7;margin:0;max-width:300px;}
        .land-footer-col{display:flex;flex-direction:column;gap:10px;}
        .land-footer-heading{font-size:13px;font-weight:700;color:#94a3b8;margin:0 0 8px;letter-spacing:.03em;}
        .land-footer-link{color:#475569;text-decoration:none;font-size:13px;transition:color .2s;}
        .land-footer-link:hover{color:#a5b4fc;}
        .land-footer-bottom{border-top:1px solid rgba(255,255,255,.04);padding:20px 0;text-align:center;}
        .land-footer-bottom p{color:#334155;font-size:12px;margin:0;}

        /* ══ Responsive ══ */
        @media(max-width:1024px){
          .land-hero{flex-direction:column;text-align:center;padding:60px 32px 80px;min-height:auto;gap:48px;}
          .land-hero-text{max-width:100%;}
          .land-hero-desc{margin-left:auto;margin-right:auto;}
          .land-hero-ctas{justify-content:center;}
          .land-stats{justify-content:center;}
          .land-hero-visual{order:-1;}
          .land-features-grid{grid-template-columns:repeat(2,1fr);}
          .land-steps-grid{grid-template-columns:repeat(2,1fr);gap:40px;}
          .land-steps-line{display:none;}
          .land-footer-top{grid-template-columns:1fr 1fr;gap:36px;}
          .land-footer-brand{grid-column:1/-1;}
        }
        @media(max-width:768px){
          .land-nav-inner{padding:14px 20px;}
          .land-nav-links{display:none;}
          .land-nav-actions{display:none;}
          .land-hamburger{display:flex;}
          .land-hero{padding:48px 20px 60px;gap:36px;}
          .land-h1{font-size:32px;}
          .land-hero-desc{font-size:15px;}
          .land-stats{gap:24px;flex-wrap:wrap;}
          .land-stat-num{font-size:24px;}
          .land-lab-art{width:min(380px,90vw);}
          .land-hero-glow{width:min(340px,80vw);height:min(340px,80vw);}
          .land-section{padding:60px 20px;}
          .land-features-grid{grid-template-columns:1fr;gap:16px;}
          .land-steps-grid{grid-template-columns:1fr 1fr;}
          .land-trust{gap:24px;padding:32px 20px;}
          .land-trust-item{font-size:12px;}
          .land-cta{padding:48px 20px;border-radius:20px;}
          .land-footer{padding:0 20px;}
          .land-footer-top{grid-template-columns:1fr;gap:32px;}
          .land-btn-primary,.land-btn-secondary{min-height:48px;font-size:14px;}
          .land-feature-card{padding:24px;}
          .land-step-desc{font-size:12px;}
        }
        @media(max-width:480px){
          .land-h1{font-size:clamp(26px,8vw,32px);}
          .land-hero-ctas{flex-direction:column;align-items:stretch;}
          .land-btn-primary,.land-btn-secondary{text-align:center;justify-content:center;width:100%;}
          .land-stats{flex-direction:column;gap:16px;align-items:center;}
          .land-lab-art{width:min(290px,88vw);}
          .land-hero-glow{width:min(260px,75vw);height:min(260px,75vw);}
          .land-steps-grid{grid-template-columns:1fr;}
          .land-trust{flex-direction:column;gap:16px;align-items:center;}
          .land-cta{padding:36px 16px;}
          .land-cta-title{font-size:22px;}
          .land-footer-bottom p{font-size:11px;}
          .land-section{padding:48px 16px;}
        }
      `}</style>
    </div>
  );
}