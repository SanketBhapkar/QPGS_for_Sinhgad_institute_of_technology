import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { db } from "../../firebase/config";
import { collection, getDocs, addDoc, Timestamp, query, orderBy, limit } from "firebase/firestore";
import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ImageRun } from "docx";
import { saveAs } from "file-saver";
import logo from "../../assets/sinhgad_logo.jpg";
import QuestionMedia from "../../components/QuestionMedia/QuestionMedia";
import { useAuth } from "../../context/AuthContext";
import { getAllSubjects } from "../../utils/subjectService";
import { getCachedQuestions, getCachedSubjects } from "../../utils/offlineCacheManager";
import { useOfflineQueue } from "../../hooks/useOfflineQueue"; // 📱 PWA: Offline queue support

const sortSems    = (arr) => [...arr].sort((a, b) => Number(a) - Number(b));
const semLabel    = (s)   => s ? `Semester ${s}` : s;
const toTitleCase = (s)   => s ? s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1)) : s;
// Deterministic PRNG so offline sync can replay the same paper configuration.
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Simple string -> u32 hash (FNV-1a)
const hashStringToSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const shuffle = (arr, rand = Math.random) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const subLabel    = (i)   => String.fromCharCode(97 + i) + ")"; // a) b) c)

const generatePaperId = () =>
  `QP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(Math.random() * 9000) + 1000}`;

export default function GeneratePaper() {
  const me           = useAuth();
  const location     = useLocation();
  const isPrivileged = me.role === "admin" || me.role === "hod";
  const prefilling   = useRef(false);

  // 📱 PWA: Offline queue support
  const { queueOp } = useOfflineQueue();

  // ── Question bank ─────────────────────────────────────────────────────
  const [allQuestions, setAllQuestions] = useState([]);
  const [loadingQs,    setLoadingQs]    = useState(true);

  // ── Recent templates strip ────────────────────────────────────────────
  const [recentTemplates,  setRecentTemplates]  = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);

  // ── Dropdowns ─────────────────────────────────────────────────────────
  const [departments, setDepartments] = useState([]);
  const [semesters,   setSemesters]   = useState([]);
  const [subjects,    setSubjects]    = useState([]);
  const [allSubjects, setAllSubjects] = useState([]); // Hybrid subjects from service
  const [department,  setDepartment]  = useState("");
  const [semester,    setSemester]    = useState("");
  const [subject,     setSubject]     = useState("");

  // ── Paper metadata ────────────────────────────────────────────────────
  const [examType,      setExamType]      = useState("");
  const [examDate,      setExamDate]      = useState("");
  const [examTime,      setExamTime]      = useState("");
  const [paperMarks,    setPaperMarks]    = useState("");
  const [templateName,  setTemplateName]  = useState("");

  // ── OR Groups (from template) ─────────────────────────────────────────
  const [groups, setGroups] = useState([]);

  // ── Generated paper ───────────────────────────────────────────────────
  const [generated,    setGenerated]    = useState([]);
  const [saving,       setSaving]       = useState(false);
  const [savedPaperId, setSavedPaperId] = useState("");

  // ── Load questions + subjects + recent templates from DB ───────────────
  useEffect(() => {
    if (me.loading) return;
    (async () => {
      try {
        // Questions
        const snap = await getDocs(collection(db, "questions"));
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setAllQuestions(list);
        const depts = [...new Set(list.map(q => q.Department).filter(Boolean))].sort();
        setDepartments(depts);

        // Hybrid subjects
        const subjects = await getAllSubjects();
        setAllSubjects(subjects);
      } catch {
        // Offline-friendly fallback: use cached question/subject data if present
        const cachedQuestions = getCachedQuestions();
        const cachedSubjects = getCachedSubjects();

        if (cachedQuestions && cachedQuestions.length > 0) {
          setAllQuestions(cachedQuestions);
          const depts = [...new Set(cachedQuestions.map(q => q.Department).filter(Boolean))].sort();
          setDepartments(depts);
        }

        if (cachedSubjects && cachedSubjects.length > 0) {
          setAllSubjects(cachedSubjects);
        }

        if ((!cachedQuestions || cachedQuestions.length === 0) &&
            (!cachedSubjects || cachedSubjects.length === 0)) {
          alert("Failed to load data from database. Please refresh.");
        }
      } finally {
        setLoadingQs(false);
      }

      // Recent templates — fetch last 6, with better visibility for staff
      try {
        let tSnap;
        if (isPrivileged) {
          // Admin/HOD: last 6 templates across all users
          tSnap = await getDocs(
            query(collection(db, "templates"), orderBy("createdAt", "desc"), limit(6))
          );
        } else {
          // Staff: Show all recent templates (not just their own) for better discoverability
          // In educational institutions, staff should be able to reuse good templates from colleagues
          tSnap = await getDocs(
            query(collection(db, "templates"), orderBy("createdAt", "desc"), limit(6))
          );
        }

        const templates = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        console.log(`📄 Found ${templates.length} recent templates for quick access`);
        setRecentTemplates(templates);

        // If no templates found, provide helpful feedback
        if (templates.length === 0) {
          console.log("💡 No templates found. User should create templates first in Templates section.");
        }
      } catch (e) {
        // Enhanced error logging for debugging
        console.error("❌ Recent templates fetch failed:", e.message);
        console.log("💡 This might be due to missing Firestore security rules for 'templates' collection");
      } finally {
        setLoadingTemplates(false);
      }
    })();
  }, [me.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load a template card into the form ───────────────────────────────
  const loadTemplate = (tpl) => {
    prefilling.current = true;

    setTemplateName(tpl.templateName || tpl.name || "");
    if (tpl.examType)   setExamType(tpl.examType);
    if (tpl.totalMarks) setPaperMarks(String(tpl.totalMarks));
    if (tpl.groups?.length) setGroups(tpl.groups);

    const dept = tpl.department || "";
    const sem  = String(tpl.semester || "");
    const sub  = tpl.subject || "";

    if (dept) setDepartment(dept);
    if (sem)  setSemester(sem);
    if (sub)  setSubject(sub);

    if (dept) {
      const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);
      const semList = sortSems([...new Set(
        allQuestions
          .filter(q => q.Department === dept && (mySubjects ? mySubjects.includes(q.Subject) : true))
          .map(q => String(q.Semester)).filter(Boolean)
      )]);
      setSemesters(semList);
    }

    if (dept && sem) {
      // Use hybrid subjects from service instead of deriving from questions
      const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);
      const filteredSubjects = allSubjects
        .filter(s => s.department === dept)
        .filter(s => mySubjects ? mySubjects.includes(s.name) : true)
        .map(s => s.name)
        .sort();
      setSubjects(filteredSubjects);
    }

    setGenerated([]);
    setSavedPaperId("");
    requestAnimationFrame(() => { prefilling.current = false; });
  };

  // ── Template prefill from navigation state (Templates page → Load) ───
  useEffect(() => {
    const tpl = location.state?.template;
    if (!tpl || loadingQs) return;
    loadTemplate(tpl);
  }, [loadingQs]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Cascade: semesters ────────────────────────────────────────────────
  useEffect(() => {
    if (prefilling.current) return;
    if (!department) { setSemesters([]); setSemester(""); setSubjects([]); setSubject(""); return; }
    const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);
    const sems = sortSems([...new Set(
      allQuestions
        .filter(q => q.Department === department && (mySubjects ? mySubjects.includes(q.Subject) : true))
        .map(q => String(q.Semester)).filter(Boolean)
    )]);
    setSemesters(sems);
    setSemester(prev => sems.includes(prev) ? prev : "");
    setSubjects([]); setSubject("");
    setGenerated([]); setSavedPaperId("");
  }, [department, allQuestions]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Cascade: subjects ─────────────────────────────────────────────────
  useEffect(() => {
    if (prefilling.current) return;
    if (!department || !semester) { setSubjects([]); setSubject(""); return; }

    // Use hybrid subjects from service instead of deriving from questions
    const mySubjects = isPrivileged ? null : (me.assignedSubjects || []);
    const filteredSubjects = allSubjects
      .filter(s => s.department === department)
      .filter(s => mySubjects ? mySubjects.includes(s.name) : true)
      .map(s => s.name)
      .sort();

    setSubjects(filteredSubjects);
    setSubject(prev => filteredSubjects.includes(prev) ? prev : "");
    setGenerated([]); setSavedPaperId("");
  }, [semester, department, allSubjects, isPrivileged, me.assignedSubjects]);

  // ── Generate ──────────────────────────────────────────────────────────
  const generatePaper = async () => {
    if (!department || !semester || !subject) { alert("Please select Department, Semester, and Subject."); return; }
    if (!examType)  { alert("Please select an Exam Type."); return; }
    if (!examDate)  { alert("Please enter the Exam Date."); return; }
    if (!examTime)  { alert("Please enter the Exam Time."); return; }
    if (!paperMarks || Number(paperMarks) <= 0) { alert("Please enter valid Total Marks."); return; }
    if (groups.length === 0) { alert("No OR groups loaded. Please load a template first."); return; }

    const seedInput = JSON.stringify({
      department,
      semester,
      subject,
      examType,
      examDate,
      examTime,
      paperMarks,
      groups,
      createdByUid: me.uid || "",
      createdByName: me.name || "",
    });
    const seed = hashStringToSeed(seedInput);
    const rand = mulberry32(seed);

    const pool = allQuestions.filter(q =>
      q.Department === department &&
      String(q.Semester) === semester &&
      q.Subject === subject
    ).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));

    const insufficient = [];
    groups.forEach(g => {
      const byLevel = (lvl) => pool.filter(q => q["Level of que"] === lvl);
      const need = { Easy: g.easy * 2, Medium: g.medium * 2, Difficult: g.hard * 2 };
      if (byLevel("Easy").length      < need.Easy)      insufficient.push(`${g.groupLabel}: Need ${need.Easy} Easy questions (${g.easy} per side × 2), only ${byLevel("Easy").length} available.`);
      if (byLevel("Medium").length    < need.Medium)    insufficient.push(`${g.groupLabel}: Need ${need.Medium} Medium questions (${g.medium} per side × 2), only ${byLevel("Medium").length} available.`);
      if (byLevel("Difficult").length < need.Difficult) insufficient.push(`${g.groupLabel}: Need ${need.Difficult} Difficult questions (${g.hard} per side × 2), only ${byLevel("Difficult").length} available.`);
    });
    if (insufficient.length > 0) { alert("Not enough questions:\n\n" + insufficient.join("\n")); return; }

    const usedIds = new Set();
    const pickSide = (lvl, count) => {
      const available = shuffle(
        pool.filter(q => q["Level of que"] === lvl && !usedIds.has(q.id)),
        rand
      );
      const picked = available.slice(0, count);
      picked.forEach(q => usedIds.add(q.id));
      return picked;
    };

    const paper = groups.map((g) => {
      const sideA = [
        ...pickSide("Easy",      g.easy),
        ...pickSide("Medium",    g.medium),
        ...pickSide("Difficult", g.hard),
      ].map((q, i) => ({ question: q.Question, co: q.CO || "", level: q["Level of que"] || "", subLabel: subLabel(i), imageUrl: q.imageUrl || "" }));

      const sideB = [
        ...pickSide("Easy",      g.easy),
        ...pickSide("Medium",    g.medium),
        ...pickSide("Difficult", g.hard),
      ].map((q, i) => ({ question: q.Question, co: q.CO || "", level: q["Level of que"] || "", subLabel: subLabel(i), imageUrl: q.imageUrl || "" }));

      return {
        groupLabel:  g.groupLabel,
        questionNoA: g.questionNoA,
        questionNoB: g.questionNoB,
        eachMarks:   g.eachMarks,
        groupMarks:  g.groupMarks,
        sideA,
        sideB,
      };
    });

    // 📱 PWA: Prepare payload for offline queue (includes all user info needed for sync)
    const paperPayload = {
      department, semester, subject, examType, examDate, examTime, paperMarks,
      groups: groups.map(g => ({ ...g })), // Clone groups for payload
      createdByUid: me.uid || "",
      createdByName: me.name || "",
      seed,
    };

    // Function to save paper to Firestore (used both offline and online)
    const savePaper = async () => {
      const paperId = generatePaperId();
      await addDoc(collection(db, "papers"), {
        paperId,
        paperTitle: `${subject} | ${examType} | ${semLabel(semester)} | ${new Date().getFullYear()}`,
        department, semester, subject, examType, examDate, examTime,
        totalMarks: Number(paperMarks),
        status: "Generated",
        createdBy:     me.uid  || "",
        createdByName: me.name || "",
        groups: groups.map(g => ({
          groupLabel:   g.groupLabel,
          questionNoA:  g.questionNoA,
          questionNoB:  g.questionNoB,
          subQuestions: g.subQuestions,
          eachMarks:    g.eachMarks,
          groupMarks:   g.groupMarks,
        })),
        questions: paper.map(g => ({
          groupLabel:  g.groupLabel,
          questionNoA: g.questionNoA,
          questionNoB: g.questionNoB,
          eachMarks:   g.eachMarks,
          sideA: g.sideA,
          sideB: g.sideB,
        })),
        createdAt: Timestamp.now(),
      });
      return paperId;
    };

    // Display paper preview
    setGenerated(paper);
    setSavedPaperId("");
    setSaving(true);

    try {
      // 📱 PWA: Use offline queue for generation
      const result = await queueOp('GENERATE_PAPER', paperPayload, async () => {
        return await savePaper();
      });

      if (result?.queued) {
        // Paper was queued (offline mode)
        alert(`📱 Paper queued for offline generation!\n\nWhen your device comes online, the paper will be generated and saved automatically.\n\nCheck your My Papers page later.`);
        setGenerated([]); // Clear preview since it's offline
        setSavedPaperId("");
      } else {
        // Paper was generated immediately (online mode)
        setSavedPaperId(result);
      }
    } catch (err) {
      console.error("Save failed:", err);
      alert("Paper generated but could not be saved. Check Firestore permissions.");
    } finally {
      setSaving(false);
    }
  };

  // ── PDF ───────────────────────────────────────────────────────────────
  const downloadPDF = () => {
    if (generated.length === 0) { alert("Generate the paper first."); return; }

    const doc = new jsPDF();
    const L = 15;
    const R = 195;
    const CW = R - L;

    // 🔧 OPTIMIZED: Better page space utilization
    const PAGE_HEIGHT = 297; // Standard A4 height
    const FOOTER_HEIGHT = 8; // Height reserved for footer
    const MAX_Y = PAGE_HEIGHT - FOOTER_HEIGHT; // Use almost full page height (289 instead of 280)
    const FOOTER_Y = PAGE_HEIGHT - 5; // Position for footer

    // Helper function to add footer and create new page if needed
    const addPageIfNeeded = (requiredHeight) => {
      if (y + requiredHeight > MAX_Y) {
        // Add footer to current page before breaking
        doc.setFontSize(8); doc.setFont(undefined, "italic"); doc.setTextColor(100);
        doc.text(`Generated by QPGS · Paper ID: ${savedPaperId || "—"}`, 105, FOOTER_Y, { align: "center" });
        doc.setTextColor(0); // Reset color

        doc.addPage();
        y = 20;
        return true;
      }
      return false;
    };

    // Logo native ratio is ~1.5:1 (approx 45x30)
    // Placed on left edge, scaled properly to fit without stretching
    doc.addImage(logo, "JPEG", L, 8, 45, 30);
    doc.setFontSize(11); doc.setFont(undefined, "bold");
    doc.text("Sinhgad Technical Education Society's", 125, 16, { align: "center" });
    doc.setFontSize(14); // slightly smaller to comfortably fit next to the wide logo
    doc.text("SINHGAD INSTITUTE OF TECHNOLOGY, LONAVALA", 125, 23, { align: "center" });
    doc.setFontSize(9); doc.setFont(undefined, "normal");
    doc.text("(Affiliated to Savitribai Phule Pune University)", 125, 29, { align: "center" });
    doc.setFontSize(10); doc.setFont(undefined, "bold");
    doc.text(`Department of ${toTitleCase(department)}`, 125, 35, { align: "center" });

    doc.setDrawColor(30, 30, 30); doc.setLineWidth(0.6);
    doc.line(L, 40, R, 40);

    doc.setFontSize(12);
    doc.text(`${examType} Examination`, 125, 47, { align: "center" });

    doc.setFontSize(9); doc.setFont(undefined, "normal");
    doc.text(`Subject: ${subject}`, L, 54);
    doc.text(`Semester: ${semLabel(semester)}`, 105, 54, { align: "center" });
    doc.text(`Max. Marks: ${paperMarks}`, R, 54, { align: "right" });
    doc.text(`Date: ${examDate}`, L, 60);
    doc.text(`Time: ${examTime}`, R, 60, { align: "right" });

    doc.setLineWidth(0.3); doc.line(L, 64, R, 64);

    doc.setFontSize(8.5); doc.setFont(undefined, "italic");
    const instructions = [
      `1) Answer ${groups.map(g => `${g.questionNoA} or ${g.questionNoB}`).join(", ")}.`,
      "2) Figures to the right indicate full marks.",
      "3) Neat diagrams must be drawn wherever necessary.",
      "4) Assume suitable data, if necessary.",
    ];
    instructions.forEach((line, i) => doc.text(line, L, 70 + i * 5));

    let y = 70 + instructions.length * 5 + 6;

    generated.forEach((g) => {
      doc.setFontSize(10); doc.setFont(undefined, "bold");
      addPageIfNeeded(6);
      doc.text(`${g.questionNoA})`, L, y);
      y += 6;

      for (const sq of g.sideA) {
        const textLines = doc.splitTextToSize(sq.question, CW - 30);
        const rowH = Math.max(8, textLines.length * 5.5);
        addPageIfNeeded(rowH + 2);
        doc.setFont(undefined, "bold"); doc.setFontSize(9.5);
        doc.text(sq.subLabel, L + 6, y);
        doc.setFont(undefined, "normal"); doc.setFontSize(9.5);
        doc.text(textLines, L + 15, y);
        doc.setFont(undefined, "bold");
        doc.text(`[${g.eachMarks}]`, R, y, { align: "right" });
        y += rowH + 2;

        // ── Embed image if question has one ──────────────────────────
        if (sq.imageUrl) {
          try {
            const imgH = 45; // 45mm tall in PDF
            addPageIfNeeded(imgH + 4);
            doc.addImage(sq.imageUrl, "JPEG", L + 15, y, 80, imgH, undefined, "FAST");
            y += imgH + 4;
          } catch (imgErr) {
            console.warn("Could not embed image in PDF:", imgErr.message);
          }
        }
      }

      y += 3;
      addPageIfNeeded(7);
      doc.setFont(undefined, "bold"); doc.setFontSize(10);
      doc.setTextColor(60, 60, 180);
      doc.text("OR", 105, y, { align: "center" });
      doc.setTextColor(0);
      y += 7;

      doc.setFontSize(10); doc.setFont(undefined, "bold");
      doc.text(`${g.questionNoB})`, L, y);
      y += 6;

      for (const sq of g.sideB) {
        const textLines = doc.splitTextToSize(sq.question, CW - 30);
        const rowH = Math.max(8, textLines.length * 5.5);
        addPageIfNeeded(rowH + 2);
        doc.setFont(undefined, "bold"); doc.setFontSize(9.5);
        doc.text(sq.subLabel, L + 6, y);
        doc.setFont(undefined, "normal"); doc.setFontSize(9.5);
        doc.text(textLines, L + 15, y);
        doc.setFont(undefined, "bold");
        doc.text(`[${g.eachMarks}]`, R, y, { align: "right" });
        y += rowH + 2;

        // ── Embed image if question has one ──────────────────────────
        if (sq.imageUrl) {
          try {
            const imgH = 45;
            addPageIfNeeded(imgH + 4);
            doc.addImage(sq.imageUrl, "JPEG", L + 15, y, 80, imgH, undefined, "FAST");
            y += imgH + 4;
          } catch (imgErr) {
            console.warn("Could not embed image in PDF:", imgErr.message);
          }
        }
      }

      y += 10;
    });

    // 🔧 OPTIMIZED: Add footer to final page
    doc.setFontSize(8); doc.setFont(undefined, "italic"); doc.setTextColor(100);
    doc.text(`Generated by QPGS · Paper ID: ${savedPaperId || "—"}`, 105, FOOTER_Y, { align: "center" });

    doc.save(`${savedPaperId || "question-paper"}.pdf`);
  };

  // ── DOCX ──────────────────────────────────────────────────────────────
  const downloadDOCX = async () => {
    if (generated.length === 0) { alert("Generate the paper first."); return; }

    const fetchImageBuffer = async (url) => {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        return await blob.arrayBuffer();
      } catch (e) {
        console.warn("Failed to load image for DOCX", e);
        return null;
      }
    };

    const logoBuffer = await fetchImageBuffer(logo);

    const docChildren = [];
    
    // Header Table with Logo
    docChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: logoBuffer ? [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new ImageRun({ data: logoBuffer, transformation: { width: 100, height: 60 } })]
                  })
                ] : [new Paragraph("")]
              }),
              new TableCell({
                width: { size: 80, type: WidthType.PERCENTAGE },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Sinhgad Technical Education Society's", bold: true, size: 24 })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "SINHGAD INSTITUTE OF TECHNOLOGY, LONAVALA", bold: true, size: 28 })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "(Affiliated to Savitribai Phule Pune University)", size: 20 })] }),
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Department of ${toTitleCase(department)}`, bold: true, size: 22 })] }),
                ]
              })
            ]
          })
        ]
      })
    );
    
    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, text: "________________________________________________________________________________________________" }));
    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${examType} Examination`, bold: true, size: 24 })], spacing: { before: 200, after: 200 } }));
    
    docChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
        rows: [
          new TableRow({ children: [
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: `Subject: ${subject}`, size: 20 })] })] }),
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Semester: ${semLabel(semester)}`, size: 20 })] })] }),
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Max. Marks: ${paperMarks}`, size: 20 })] })] }),
          ]}),
          new TableRow({ children: [
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: `Date: ${examDate}`, size: 20 })] })] }),
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph("")] }),
            new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Time: ${examTime}`, size: 20 })] })] }),
          ]})
        ]
      })
    );
    
    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, text: "________________________________________________________________________________________________", spacing: { after: 200 } }));

    const instSpacing = 40;
    docChildren.push(new Paragraph({ children: [new TextRun({ text: `1) Answer ${groups.map(g => `${g.questionNoA} or ${g.questionNoB}`).join(", ")}.`, italics: true, size: 18 })], spacing: { after: instSpacing } }));
    docChildren.push(new Paragraph({ children: [new TextRun({ text: "2) Figures to the right indicate full marks.", italics: true, size: 18 })], spacing: { after: instSpacing } }));
    docChildren.push(new Paragraph({ children: [new TextRun({ text: "3) Neat diagrams must be drawn wherever necessary.", italics: true, size: 18 })], spacing: { after: instSpacing } }));
    docChildren.push(new Paragraph({ children: [new TextRun({ text: "4) Assume suitable data, if necessary.", italics: true, size: 18 })], spacing: { after: 300 } }));

    const addSide = async (side, gMarks) => {
      for (const sq of side) {
        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
            rows: [
              new TableRow({ children: [
                new TableCell({ width: { size: 5, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: sq.subLabel, bold: true, size: 20 })] })] }),
                new TableCell({ width: { size: 85, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: sq.question, size: 20 })] })] }),
                new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `[${gMarks}]`, bold: true, size: 20 })] })] }),
              ]})
            ]
          })
        );
        
        if (sq.imageUrl) {
          const imgBuf = await fetchImageBuffer(sq.imageUrl);
          if (imgBuf) {
            docChildren.push(new Paragraph({
              spacing: { before: 100, after: 100 },
              indent: { left: 720 },
              children: [
                new ImageRun({ data: imgBuf, transformation: { width: 320, height: 180 } })
              ]
            }));
          }
        }
      }
    };

    for (const g of generated) {
      docChildren.push(new Paragraph({ children: [new TextRun({ text: `${g.questionNoA})`, bold: true, size: 22 })], spacing: { before: 200 } }));
      
      await addSide(g.sideA, g.eachMarks);
      docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "OR", bold: true, size: 20, color: "111111" })], spacing: { before: 150, after: 150 } }));
      docChildren.push(new Paragraph({ children: [new TextRun({ text: `${g.questionNoB})`, bold: true, size: 22 })] }));
      await addSide(g.sideB, g.eachMarks);
    }

    const d = new Document({
      creator: "QPGS",
      title: `${subject} Question Paper`,
      sections: [{
        properties: { page: { margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 } } },
        children: docChildren
      }]
    });

    const blob = await Packer.toBlob(d);
    saveAs(blob, `${savedPaperId || "question-paper"}.docx`);
  };

  // ── Styles ────────────────────────────────────────────────────────────
  const glassCard      = { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "16px", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.35)", padding: "28px" };
  const inputStyle     = { width: "100%", padding: "10px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#e2e8f0", fontSize: "14px", outline: "none", marginBottom: "14px", boxSizing: "border-box" };
  const labelStyle     = { display: "block", fontSize: "12px", fontWeight: "600", color: "#94a3b8", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.06em" };
  const sectionHeading = { fontSize: "16px", fontWeight: "700", color: "#e2e8f0", marginBottom: "20px", paddingBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", gap: "8px" };
  const iconBox = (e) => <span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "14px" }}>{e}</span>;

  // ── Loading guard ─────────────────────────────────────────────────────
  if (me.loading) return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0a0f2e,#0d1b4b,#0a1628)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", color: "#64748b" }}>
        <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p style={{ margin: 0 }}>Loading…</p>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0a0f2e 0%,#0d1b4b 50%,#0a1628 100%)", padding: "40px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", position: "relative", color: "#e2e8f0" }}>
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.18) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: 0, right: "-5%", width: "500px", height: "400px", background: "radial-gradient(circle,rgba(139,92,246,0.14) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1200px", margin: "0 auto" }}>

        <div style={{ marginBottom: "24px" }}>
          <h1 style={{ fontSize: "28px", fontWeight: "800", color: "#f1f5f9", margin: 0, letterSpacing: "-0.02em" }}>✦ Generate Question Paper</h1>
          <p style={{ color: "#64748b", fontSize: "14px", marginTop: "6px" }}>Load a template, configure exam details, and auto-generate a balanced question paper.</p>
        </div>

        {/* ── Recent Templates Strip ───────────────────────────────────────── */}
        {!loadingTemplates && recentTemplates.length > 0 && (
          <div style={{ marginBottom: "24px" }}>
            <p style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 10px" }}>
              ⚡ Quick Load — Recent Templates
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {recentTemplates.map(tpl => {
                const isLoaded = templateName === (tpl.templateName || tpl.name || "");
                return (
                  <button
                    key={tpl.id}
                    onClick={() => loadTemplate(tpl)}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "flex-start",
                      padding: "12px 16px", borderRadius: "12px", cursor: "pointer",
                      border: isLoaded ? "1px solid rgba(99,102,241,0.7)" : "1px solid rgba(255,255,255,0.1)",
                      background: isLoaded ? "rgba(99,102,241,0.18)" : "rgba(255,255,255,0.04)",
                      transition: "all 0.15s", textAlign: "left", minWidth: "160px", maxWidth: "220px",
                      boxShadow: isLoaded ? "0 0 0 2px rgba(99,102,241,0.25)" : "none",
                    }}
                    onMouseEnter={e => { if (!isLoaded) e.currentTarget.style.background = "rgba(99,102,241,0.1)"; }}
                    onMouseLeave={e => { if (!isLoaded) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                  >
                    {/* Template name */}
                    <span style={{ fontSize: "13px", fontWeight: "700", color: isLoaded ? "#a5b4fc" : "#e2e8f0", marginBottom: "5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", width: "100%" }}>
                      {isLoaded && "✓ "}{tpl.templateName || tpl.name || "Untitled"}
                    </span>
                    {/* Meta row */}
                    <span style={{ fontSize: "10px", color: "#64748b" }}>
                      {toTitleCase(tpl.department || "") || "—"} · Sem {tpl.semester || "—"}
                    </span>
                    {/* Chips row */}
                    <div style={{ display: "flex", gap: "5px", marginTop: "7px", flexWrap: "wrap" }}>
                      {tpl.examType && (
                        <span style={{ padding: "2px 7px", borderRadius: "20px", fontSize: "10px", fontWeight: "600", background: "rgba(99,102,241,0.15)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.25)" }}>
                          {tpl.examType}
                        </span>
                      )}
                      {tpl.totalMarks && (
                        <span style={{ padding: "2px 7px", borderRadius: "20px", fontSize: "10px", fontWeight: "600", background: "rgba(16,185,129,0.12)", color: "#6ee7b7", border: "1px solid rgba(16,185,129,0.25)" }}>
                          {tpl.totalMarks}M
                        </span>
                      )}
                      {tpl.groups?.length > 0 && (
                        <span style={{ padding: "2px 7px", borderRadius: "20px", fontSize: "10px", fontWeight: "600", background: "rgba(139,92,246,0.12)", color: "#c4b5fd", border: "1px solid rgba(139,92,246,0.25)" }}>
                          {tpl.groups.length} group{tpl.groups.length !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Skeleton while templates load */}
        {loadingTemplates && (
          <div style={{ marginBottom: "24px" }}>
            <div style={{ width: "180px", height: "10px", borderRadius: "6px", background: "rgba(255,255,255,0.06)", marginBottom: "10px" }} />
            <div style={{ display: "flex", gap: "10px" }}>
              {[1,2,3].map(i => (
                <div key={i} style={{ width: "180px", height: "80px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", animation: "shimmer 1.6s infinite", backgroundSize: "200% 100%", backgroundImage: "linear-gradient(90deg,rgba(255,255,255,0.04) 25%,rgba(255,255,255,0.08) 50%,rgba(255,255,255,0.04) 75%)" }} />
              ))}
            </div>
          </div>
        )}

        {/* Template loaded banner */}
        {templateName && (
          <div style={{ marginBottom: "20px", padding: "12px 18px", background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.35)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "13px", color: "#a5b4fc" }}>📋 Template loaded: <strong style={{ color: "#e2e8f0" }}>{templateName}</strong></span>
            <button onClick={() => { setTemplateName(""); setGroups([]); }} style={{ background: "none", border: "none", color: "#64748b", fontSize: "13px", cursor: "pointer" }}>✕ Dismiss</button>
          </div>
        )}

        {/* Enhanced no template guidance */}
        {!templateName && !loadingQs && !loadingTemplates && recentTemplates.length === 0 && (
          <div style={{ marginBottom: "20px", padding: "16px 20px", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <span style={{ fontSize: "16px" }}>📋</span>
              <span style={{ fontSize: "14px", fontWeight: "600", color: "#fde047" }}>No Templates Found</span>
            </div>
            <p style={{ fontSize: "13px", color: "#fbbf24", margin: "0 0 12px", lineHeight: 1.5 }}>
              Templates help you quickly generate papers with predefined question groups and marks distribution.
            </p>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <button
                onClick={() => window.location.href = '/templates'}
                style={{
                  padding: "8px 16px",
                  background: "linear-gradient(135deg,#f59e0b,#d97706)",
                  border: "none",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(245,158,11,0.3)"
                }}>
                📝 Create Template
              </button>
              <span style={{ fontSize: "12px", color: "#92400e" }}>
                or manually configure question groups below ↓
              </span>
            </div>
          </div>
        )}

        {/* Improved hint when templates exist but none loaded */}
        {!templateName && !loadingQs && !loadingTemplates && recentTemplates.length > 0 && (
          <div style={{ marginBottom: "20px", padding: "12px 18px", background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)", borderRadius: "12px", fontSize: "13px", color: "#64748b" }}>
            <span style={{ color: "#a5b4fc" }}>💡 Quick tip:</span> Click a template above to instantly load it, or <strong style={{ color: "#a5b4fc" }}>manually configure</strong> question groups below.
          </div>
        )}

        {/* Staff notice */}
        {!isPrivileged && (me.assignedSubjects || []).length > 0 && (
          <div style={{ marginBottom: "20px", padding: "10px 18px", background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "12px", fontSize: "13px", color: "#a5b4fc" }}>
            ℹ️ You can select any department and semester. Subject list shows only your <strong>assigned subjects</strong>.
          </div>
        )}
        {!isPrivileged && (me.assignedSubjects || []).length === 0 && (
          <div style={{ marginBottom: "20px", padding: "10px 18px", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", borderRadius: "12px", fontSize: "13px", color: "#fde047" }}>
            ⚠️ No subjects assigned yet — contact your admin.
          </div>
        )}

        {loadingQs && (
          <div style={{ ...glassCard, textAlign: "center", padding: "40px", marginBottom: "24px" }}>
            <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
            <p style={{ color: "#64748b", margin: 0 }}>Loading question bank…</p>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "24px" }}>

          {/* ── Paper Details ── */}
          <div style={glassCard}>
            <div style={sectionHeading}>{iconBox("📋")} Paper Details</div>

            <label style={labelStyle}>Department</label>
            <select value={department} style={inputStyle} onChange={e => setDepartment(e.target.value)} disabled={loadingQs}>
              <option value="">Select Department</option>
              {departments.map(d => <option key={d} value={d}>{toTitleCase(d)}</option>)}
            </select>

            <label style={labelStyle}>Semester</label>
            <select value={semester} style={inputStyle} onChange={e => setSemester(e.target.value)} disabled={!department}>
              <option value="">Select Semester</option>
              {semesters.map(s => <option key={s} value={s}>{semLabel(s)}</option>)}
            </select>

            <label style={labelStyle}>
              Subject
              {!isPrivileged && <span style={{ marginLeft: "6px", fontSize: "10px", color: "#6366f1", fontWeight: "700" }}>🔒 assigned only</span>}
            </label>
            <select value={subject} style={inputStyle} onChange={e => setSubject(e.target.value)} disabled={!semester}>
              <option value="">Select Subject</option>
              {subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            {!isPrivileged && semester && subjects.length === 0 && (
              <p style={{ fontSize: "12px", color: "#fca5a5", marginTop: "-10px", marginBottom: "14px" }}>No assigned subjects found for this semester.</p>
            )}

            <label style={labelStyle}>Exam Type</label>
            <select value={examType} style={inputStyle} onChange={e => setExamType(e.target.value)}>
              <option value="">Select Exam</option>
              <option>Unit Test 1</option><option>Unit Test 2</option>
              <option>Class Test</option><option>Practice Test</option>
              <option>Semester End Exam</option>
            </select>

            <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Exam Date</label>
                <input value={examDate} style={inputStyle} type="date" onChange={e => setExamDate(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Exam Time</label>
                <input value={examTime} style={inputStyle} placeholder="09:00 AM – 10:00 AM" onChange={e => setExamTime(e.target.value)} />
              </div>
            </div>

            <label style={labelStyle}>Total Marks</label>
            <input value={paperMarks} style={{ ...inputStyle, marginBottom: 0 }} type="number" min="1" placeholder="e.g. 30" onChange={e => setPaperMarks(e.target.value)} />
          </div>

          {/* ── OR Groups panel ── */}
          <div style={glassCard}>
            <div style={sectionHeading}>{iconBox("🔀")} OR Groups</div>

            {groups.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "#64748b" }}>
                <div style={{ fontSize: "32px", marginBottom: "12px" }}>📑</div>
                <p style={{ margin: "0 0 6px", fontSize: "14px" }}>No groups loaded.</p>
                <p style={{ margin: 0, fontSize: "12px" }}>Quick-load a recent template above, or go to Templates to create one.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {groups.map((g, i) => (
                  <div key={i} style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: "10px", padding: "14px 16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ color: "#c4b5fd", fontWeight: "700", fontSize: "13px" }}>{g.groupLabel}</span>
                      <span style={{ color: "#6ee7b7", fontSize: "11px", fontWeight: "600" }}>{g.groupMarks} marks per side</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "#94a3b8", fontFamily: "monospace", lineHeight: "1.7" }}>
                      <span style={{ color: "#a5b4fc" }}>{g.questionNoA})</span>
                      {Array.from({ length: Number(g.subQuestions) }, (_, j) => (
                        <span key={j} style={{ display: "block", paddingLeft: "16px" }}>
                          {subLabel(j)} _________________ [{g.eachMarks}]
                        </span>
                      ))}
                      <span style={{ display: "block", textAlign: "center", color: "#6366f1", fontWeight: "700", margin: "2px 0" }}>— OR —</span>
                      <span style={{ color: "#a5b4fc" }}>{g.questionNoB})</span>
                      {Array.from({ length: Number(g.subQuestions) }, (_, j) => (
                        <span key={j} style={{ display: "block", paddingLeft: "16px" }}>
                          {subLabel(j)} _________________ [{g.eachMarks}]
                        </span>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: "10px", marginTop: "8px", fontSize: "11px" }}>
                      <span style={{ color: "#6ee7b7" }}>🟢 Easy: {g.easy}</span>
                      <span style={{ color: "#fde047" }}>🟡 Medium: {g.medium}</span>
                      <span style={{ color: "#fca5a5" }}>🔴 Difficult: {g.hard}</span>
                    </div>
                  </div>
                ))}

                <div style={{ marginTop: "6px", padding: "10px 14px", background: "rgba(255,255,255,0.04)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)", fontSize: "13px", display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Groups total marks</span>
                  <span style={{ fontWeight: "700", color: groups.reduce((s, g) => s + Number(g.groupMarks || 0), 0) === Number(paperMarks || 0) ? "#86efac" : "#fca5a5" }}>
                    {groups.reduce((s, g) => s + Number(g.groupMarks || 0), 0)} / {paperMarks || "?"}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Actions ── */}
        <div style={{ display: "flex", gap: "14px", marginTop: "28px", alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={generatePaper} disabled={saving || groups.length === 0}
            style={{ padding: "14px 32px", background: (saving || groups.length === 0) ? "rgba(99,102,241,0.4)" : "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "12px", color: "#fff", fontSize: "15px", fontWeight: "700", cursor: (saving || groups.length === 0) ? "not-allowed" : "pointer", boxShadow: "0 4px 24px rgba(99,102,241,0.5)" }}>
            {saving ? "⏳ Saving…" : "⚡ Generate Question Paper"}
          </button>
          <button onClick={downloadPDF} disabled={generated.length === 0}
            style={{ padding: "14px 32px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: "12px", color: generated.length > 0 ? "#e2e8f0" : "#475569", fontSize: "15px", fontWeight: "700", cursor: generated.length > 0 ? "pointer" : "not-allowed", backdropFilter: "blur(10px)" }}>
            ⬇ PDF
          </button>
          <button onClick={downloadDOCX} disabled={generated.length === 0}
            style={{ padding: "14px 32px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: "12px", color: generated.length > 0 ? "#e2e8f0" : "#475569", fontSize: "15px", fontWeight: "700", cursor: generated.length > 0 ? "pointer" : "not-allowed", backdropFilter: "blur(10px)" }}>
            📄 Word (.docx)
          </button>
          {savedPaperId && (
            <div style={{ padding: "10px 18px", background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.35)", borderRadius: "10px", color: "#86efac", fontSize: "13px", fontWeight: "600" }}>
              ✅ Saved as <span style={{ color: "#4ade80" }}>{savedPaperId}</span>
            </div>
          )}
        </div>

        {/* ── Generating Animation ── */}
        {saving && (
          <div style={{ ...glassCard, marginTop: "32px", textAlign: "center", padding: "60px 32px 52px", position: "relative", overflow: "hidden" }}>
            {/* Orbiting icons */}
            <div className="gp-orbit" style={{ position: "absolute", top: "50%", left: "50%", width: "260px", height: "260px", marginLeft: "-130px", marginTop: "-150px" }}>
              <span className="gp-orb-icon" style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", fontSize: "22px" }}>📝</span>
              <span className="gp-orb-icon" style={{ position: "absolute", top: "50%", right: 0, transform: "translateY(-50%)", fontSize: "20px" }}>📊</span>
              <span className="gp-orb-icon" style={{ position: "absolute", bottom: 0, left: "50%", transform: "translateX(-50%)", fontSize: "22px" }}>🎯</span>
              <span className="gp-orb-icon" style={{ position: "absolute", top: "50%", left: 0, transform: "translateY(-50%)", fontSize: "20px" }}>📋</span>
            </div>

            {/* Scattered floating particles */}
            <div className="gp-particle gp-p1" style={{ position: "absolute", top: "15%", left: "8%", width: "6px", height: "6px", borderRadius: "50%", background: "#6366f1", opacity: 0.4 }} />
            <div className="gp-particle gp-p2" style={{ position: "absolute", top: "25%", right: "10%", width: "4px", height: "4px", borderRadius: "50%", background: "#8b5cf6", opacity: 0.35 }} />
            <div className="gp-particle gp-p3" style={{ position: "absolute", bottom: "18%", left: "15%", width: "5px", height: "5px", borderRadius: "50%", background: "#a5b4fc", opacity: 0.3 }} />
            <div className="gp-particle gp-p4" style={{ position: "absolute", bottom: "25%", right: "12%", width: "7px", height: "7px", borderRadius: "50%", background: "#6366f1", opacity: 0.3 }} />
            <div className="gp-particle gp-p5" style={{ position: "absolute", top: "60%", left: "5%", width: "3px", height: "3px", borderRadius: "50%", background: "#c4b5fd", opacity: 0.4 }} />
            <div className="gp-particle gp-p6" style={{ position: "absolute", top: "35%", right: "6%", width: "5px", height: "5px", borderRadius: "50%", background: "#818cf8", opacity: 0.35 }} />

            {/* Robot image with glow */}
            <div style={{ position: "relative", display: "inline-block", marginBottom: "28px" }}>
              {/* Pulsating glow behind robot */}
              <div className="gp-glow" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "200px", height: "200px", borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.3) 0%, rgba(139,92,246,0.15) 40%, transparent 70%)", pointerEvents: "none" }} />
              <div className="gp-glow-ring" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "180px", height: "180px", borderRadius: "50%", border: "1.5px solid rgba(99,102,241,0.2)" }} />
              <div className="gp-glow-ring gp-ring-2" style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "220px", height: "220px", borderRadius: "50%", border: "1px solid rgba(139,92,246,0.12)" }} />

              {/* Animated SVG document illustration */}
              <svg
                className="gp-robot-float"
                viewBox="0 0 160 180"
                xmlns="http://www.w3.org/2000/svg"
                style={{ width: "160px", height: "180px", position: "relative", zIndex: 2, filter: "drop-shadow(0 12px 40px rgba(99,102,241,0.5)) drop-shadow(0 0 20px rgba(139,92,246,0.3))" }}
              >
                <defs>
                  <linearGradient id="gpScanGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(99,102,241,0)"/>
                    <stop offset="50%" stopColor="rgba(99,102,241,1)"/>
                    <stop offset="100%" stopColor="rgba(99,102,241,0)"/>
                  </linearGradient>
                </defs>
                {/* Shadow layer */}
                <rect x="24" y="16" width="112" height="148" rx="10" fill="rgba(99,102,241,0.08)"/>
                {/* Main page */}
                <rect x="14" y="10" width="112" height="148" rx="10" fill="rgba(13,23,60,0.95)" stroke="rgba(99,102,241,0.55)" strokeWidth="1.5"/>
                {/* Corner fold */}
                <path d="M100 10 L126 36 L100 36 Z" fill="rgba(99,102,241,0.25)" stroke="rgba(99,102,241,0.45)" strokeWidth="1"/>
                <line x1="100" y1="10" x2="100" y2="36" stroke="rgba(99,102,241,0.35)" strokeWidth="1"/>
                {/* Header */}
                <rect x="14" y="10" width="112" height="28" rx="10" fill="rgba(99,102,241,0.15)"/>
                <rect x="14" y="28" width="112" height="10" fill="rgba(99,102,241,0.15)"/>
                <circle cx="30" cy="24" r="8" fill="rgba(99,102,241,0.25)" stroke="rgba(99,102,241,0.4)" strokeWidth="1"/>
                <rect x="46" y="19" width="50" height="5" rx="2.5" fill="rgba(165,180,252,0.65)"/>
                <rect x="46" y="28" width="36" height="4" rx="2" fill="rgba(165,180,252,0.35)"/>
                {/* Divider */}
                <line x1="22" y1="46" x2="118" y2="46" stroke="rgba(99,102,241,0.25)" strokeWidth="1"/>
                {/* Question lines */}
                <rect x="22" y="54" width="80" height="5" rx="2.5" fill="rgba(165,180,252,0.75)" className="gp-dl gp-dl1"/>
                <rect x="22" y="65" width="62" height="4" rx="2" fill="rgba(165,180,252,0.55)" className="gp-dl gp-dl2"/>
                <rect x="22" y="78" width="72" height="5" rx="2.5" fill="rgba(165,180,252,0.55)" className="gp-dl gp-dl3"/>
                <rect x="22" y="89" width="55" height="4" rx="2" fill="rgba(165,180,252,0.45)" className="gp-dl gp-dl4"/>
                <rect x="22" y="102" width="68" height="5" rx="2.5" fill="rgba(165,180,252,0.45)" className="gp-dl gp-dl5"/>
                <rect x="22" y="113" width="48" height="4" rx="2" fill="rgba(165,180,252,0.3)" className="gp-dl gp-dl6"/>
                <rect x="22" y="126" width="60" height="4" rx="2" fill="rgba(165,180,252,0.25)" className="gp-dl gp-dl7"/>
                {/* Marks badge */}
                <rect x="96" y="52" width="26" height="18" rx="6" fill="rgba(52,211,153,0.18)" stroke="rgba(52,211,153,0.4)" strokeWidth="1" className="gp-dl gp-dl1"/>
                <rect x="102" y="58" width="14" height="5" rx="2" fill="rgba(52,211,153,0.7)" className="gp-dl gp-dl1"/>
                {/* Scan line */}
                <rect x="14" y="54" width="112" height="2.5" rx="1.25" fill="url(#gpScanGrad)" className="gp-scan"/>
                {/* Sparkle dots */}
                <circle cx="6" cy="70" r="3" fill="#a78bfa" className="gp-sp gp-sp1"/>
                <circle cx="138" cy="100" r="2.5" fill="#818cf8" className="gp-sp gp-sp2"/>
                <circle cx="150" cy="40" r="2" fill="#c4b5fd" className="gp-sp gp-sp3"/>
                <circle cx="8" cy="130" r="3.5" fill="#6366f1" className="gp-sp gp-sp4"/>
              </svg>
            </div>

            {/* Text */}
            <div style={{ position: "relative", zIndex: 3 }}>
              <h3 style={{ fontSize: "22px", fontWeight: "800", color: "#e2e8f0", margin: "0 0 8px", letterSpacing: "-0.01em" }}>
                AI is generating your paper
                <span className="gp-dots"><span>.</span><span>.</span><span>.</span></span>
              </h3>
              <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 24px", lineHeight: 1.6 }}>
                Shuffling questions, balancing difficulty, building OR groups
              </p>

              {/* Progress bar */}
              <div style={{ maxWidth: "300px", margin: "0 auto", height: "5px", borderRadius: "3px", background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                <div className="gp-progress" style={{ height: "100%", borderRadius: "3px", background: "linear-gradient(90deg, #6366f1, #8b5cf6, #a78bfa, #6366f1)", backgroundSize: "300% 100%" }} />
              </div>
            </div>
          </div>
        )}

        {/* ── Preview ── */}
        {generated.length > 0 && (
          <div className="gp-preview" style={{ background: "#fff", color: "#111", padding: "40px", marginTop: "32px", borderRadius: "12px", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", fontFamily: "serif", maxWidth: "100%", boxSizing: "border-box", overflowX: "hidden" }}>
            <div className="gp-preview-header" style={{ display: "flex", alignItems: "center", marginBottom: "16px", gap: "12px" }}>
              <img src={logo} alt="logo" style={{ width: "80px", height: "80px", objectFit: "contain", marginRight: "20px", flexShrink: 0 }} />
              <div style={{ textAlign: "center", flex: 1 }}>
                <p style={{ fontSize: "13px", fontWeight: "600", margin: "0 0 3px", fontFamily: "sans-serif" }}>Sinhgad Technical Education Society's</p>
                <h1 style={{ fontSize: "20px", fontWeight: "800", margin: "0 0 3px", fontFamily: "sans-serif" }}>SINHGAD INSTITUTE OF TECHNOLOGY, LONAVALA</h1>
                <p style={{ fontSize: "11px", margin: "0 0 2px", fontFamily: "sans-serif" }}>(Affiliated to Savitribai Phule Pune University)</p>
                <h2 style={{ fontSize: "13px", fontWeight: "700", margin: 0, fontFamily: "sans-serif" }}>Department of {toTitleCase(department)}</h2>
              </div>
            </div>
            <hr style={{ border: "none", borderTop: "2px solid #111", marginBottom: "10px" }} />

            <div className="gp-preview-meta" style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "12px", fontFamily: "sans-serif", flexWrap: "wrap", gap: "4px" }}>
              <span><b>Exam:</b> {examType}</span>
              <span><b>Subject:</b> {subject}</span>
              <span><b>Semester:</b> {semLabel(semester)}</span>
              <span><b>Max Marks:</b> {paperMarks}</span>
            </div>
            <div className="gp-preview-meta" style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px", fontSize: "12px", fontFamily: "sans-serif", flexWrap: "wrap", gap: "4px" }}>
              <span><b>Date:</b> {examDate}</span>
              <span><b>Time:</b> {examTime}</span>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid #ccc", marginBottom: "10px" }} />

            <div style={{ fontSize: "11px", fontFamily: "sans-serif", marginBottom: "16px", color: "#333" }}>
              <p style={{ margin: "0 0 2px" }}><b>Instructions:</b></p>
              <p style={{ margin: "0 0 2px" }}>1) Answer {groups.map(g => `${g.questionNoA} or ${g.questionNoB}`).join(", ")}.</p>
              <p style={{ margin: "0 0 2px" }}>2) Figures to the right indicate full marks.</p>
              <p style={{ margin: "0 0 2px" }}>3) Neat diagrams must be drawn wherever necessary.</p>
              <p style={{ margin: 0 }}>4) Assume suitable data, if necessary.</p>
            </div>
            <hr style={{ border: "none", borderTop: "1px solid #ccc", marginBottom: "16px" }} />

            {generated.map((g, gi) => (
              <div key={gi} style={{ marginBottom: "28px" }}>
                <div style={{ marginBottom: "8px" }}>
                  <span style={{ fontWeight: "700", fontSize: "13px", fontFamily: "sans-serif" }}>{g.questionNoA})</span>
                  {g.sideA.map((sq, si) => (
                    <div key={si} style={{ padding: "6px 0 6px 20px", borderBottom: "1px solid #f0f0f0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <span style={{ fontSize: "12px", lineHeight: 1.6 }}>
                          <b style={{ fontFamily: "sans-serif" }}>{sq.subLabel}</b>{" "}
                          <QuestionMedia text={sq.question} style={{ display: "inline", fontSize: "12px", color: "#111" }} />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "700", fontFamily: "sans-serif", whiteSpace: "nowrap", marginLeft: "16px" }}>[{g.eachMarks}]</span>
                      </div>
                      {sq.imageUrl && (
                        <div style={{ marginTop: "8px", marginLeft: "20px" }}>
                          <img
                            src={sq.imageUrl}
                            alt="Question diagram"
                            style={{ maxWidth: "100%", maxHeight: "200px", objectFit: "contain", border: "1px solid #ddd", borderRadius: "4px", display: "block" }}
                          />
                          <span style={{ fontSize: "10px", color: "#888", fontStyle: "italic", fontFamily: "sans-serif" }}>Fig.</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ textAlign: "center", fontWeight: "800", fontSize: "13px", color: "#3730a3", margin: "10px 0", fontFamily: "sans-serif", letterSpacing: "0.1em" }}>OR</div>
                <div>
                  <span style={{ fontWeight: "700", fontSize: "13px", fontFamily: "sans-serif" }}>{g.questionNoB})</span>
                  {g.sideB.map((sq, si) => (
                    <div key={si} style={{ padding: "6px 0 6px 20px", borderBottom: "1px solid #f0f0f0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <span style={{ fontSize: "12px", lineHeight: 1.6 }}>
                          <b style={{ fontFamily: "sans-serif" }}>{sq.subLabel}</b>{" "}
                          <QuestionMedia text={sq.question} style={{ display: "inline", fontSize: "12px", color: "#111" }} />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "700", fontFamily: "sans-serif", whiteSpace: "nowrap", marginLeft: "16px" }}>[{g.eachMarks}]</span>
                      </div>
                      {sq.imageUrl && (
                        <div style={{ marginTop: "8px", marginLeft: "20px" }}>
                          <img
                            src={sq.imageUrl}
                            alt="Question diagram"
                            style={{ maxWidth: "100%", maxHeight: "200px", objectFit: "contain", border: "1px solid #ddd", borderRadius: "4px", display: "block" }}
                          />
                          <span style={{ fontSize: "10px", color: "#888", fontStyle: "italic", fontFamily: "sans-serif" }}>Fig.</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div style={{ marginTop: "16px", fontSize: "11px", color: "#888", fontFamily: "sans-serif", textAlign: "right" }}>
              Paper ID: {savedPaperId || "—"} · Generated by QPGS
            </div>
          </div>
        )}
      </div>

      <style>{`
        input:focus, select:focus { border-color: rgba(99,102,241,0.6) !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        select option { background: #0d1b4b; color: #e2e8f0; }
        input::placeholder { color: #475569; }
        input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.5); cursor: pointer; }
        input[type="number"]::-webkit-inner-spin-button { opacity: 0.4; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

        /* Robot float */
        .gp-robot-float { animation: gpFloat 3s ease-in-out infinite; }
        @keyframes gpFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-14px); } }

        /* Orbiting icons container */
        .gp-orbit { animation: gpOrbit 12s linear infinite; pointer-events: none; }
        @keyframes gpOrbit { to { transform: rotate(360deg); } }
        .gp-orb-icon { animation: gpCounterSpin 12s linear infinite; }
        @keyframes gpCounterSpin { to { transform: rotate(-360deg); } }

        /* Particles */
        .gp-particle { animation: gpParticle 3.5s ease-in-out infinite; }
        .gp-p1 { animation-delay: 0s; }
        .gp-p2 { animation-delay: 0.5s; }
        .gp-p3 { animation-delay: 1s; }
        .gp-p4 { animation-delay: 1.5s; }
        .gp-p5 { animation-delay: 0.8s; animation-duration: 4s; }
        .gp-p6 { animation-delay: 1.2s; animation-duration: 4.5s; }
        @keyframes gpParticle {
          0%,100% { transform: translateY(0) scale(1); opacity: 0.3; }
          50% { transform: translateY(-16px) scale(1.4); opacity: 0.6; }
        }

        /* Glow pulse */
        .gp-glow { animation: gpGlow 2.5s ease-in-out infinite; }
        @keyframes gpGlow {
          0%,100% { transform: translate(-50%,-50%) scale(1); opacity: 0.6; }
          50% { transform: translate(-50%,-50%) scale(1.15); opacity: 1; }
        }

        /* Glow rings expand */
        .gp-glow-ring { animation: gpRingPulse 3s ease-out infinite; }
        .gp-ring-2 { animation-delay: 1.5s; }
        @keyframes gpRingPulse {
          0% { transform: translate(-50%,-50%) scale(0.9); opacity: 0.4; }
          100% { transform: translate(-50%,-50%) scale(1.4); opacity: 0; }
        }

        /* Typing dots */
        .gp-dots span { animation: gpDot 1.4s ease-in-out infinite; display: inline-block; }
        .gp-dots span:nth-child(2) { animation-delay: 0.2s; }
        .gp-dots span:nth-child(3) { animation-delay: 0.4s; }
        @keyframes gpDot {
          0%,60%,100% { opacity: 0.2; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-3px); }
        }

        /* Progress bar */
        .gp-progress { animation: gpProgress 2.2s ease-in-out infinite; width: 35%; }
        @keyframes gpProgress {
          0% { transform: translateX(-100%); background-position: 0% 0; }
          50% { background-position: 100% 0; }
          100% { transform: translateX(380%); background-position: 0% 0; }
        }

        /* SVG document line appear */
        .gp-dl { opacity: 0; transform-box: fill-box; transform-origin: left center; }
        .gp-dl1 { animation: gpDlIn 0.4s 0.3s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl2 { animation: gpDlIn 0.4s 0.55s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl3 { animation: gpDlIn 0.4s 0.75s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl4 { animation: gpDlIn 0.4s 0.95s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl5 { animation: gpDlIn 0.4s 1.15s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl6 { animation: gpDlIn 0.4s 1.35s cubic-bezier(0.22,1,0.36,1) forwards; }
        .gp-dl7 { animation: gpDlIn 0.4s 1.55s cubic-bezier(0.22,1,0.36,1) forwards; }
        @keyframes gpDlIn {
          from { opacity: 0; transform: scaleX(0); }
          to   { opacity: 1; transform: scaleX(1); }
        }

        /* Scan line sweep */
        .gp-scan { animation: gpScanMove 2s ease-in-out 0.2s infinite; }
        @keyframes gpScanMove {
          0%   { transform: translateY(0);    opacity: 0.95; }
          80%  { transform: translateY(74px); opacity: 0.9; }
          100% { transform: translateY(74px); opacity: 0; }
        }

        /* Sparkle dots */
        .gp-sp { animation: gpSpk 2.2s ease-in-out infinite alternate; }
        .gp-sp1 { animation-delay: 0s; }
        .gp-sp2 { animation-delay: 0.55s; }
        .gp-sp3 { animation-delay: 1.1s; }
        .gp-sp4 { animation-delay: 1.65s; }
        @keyframes gpSpk {
          0%   { opacity: 0.15; transform: scale(0.7); }
          100% { opacity: 0.9;  transform: scale(1.3); }
        }
        @media (max-width: 768px) {
          .gp-preview { padding: 16px !important; max-width: 100% !important; boxSizing: border-box !important; }
          .gp-preview-header { flex-direction: column !important; align-items: center !important; text-align: center !important; gap: 12px !important; }
          .gp-preview-header img { margin-right: 0 !important; margin-bottom: 0 !important; width: 60px !important; height: 60px !important; }
          .gp-preview .gp-preview-meta { flex-direction: column !important; gap: 4px !important; }
          .gp-preview img[alt="diagram"], .gp-preview img[alt="Question diagram"] { width: 100% !important; max-width: 100% !important; }
          .gp-template-card { min-width: 140px !important; max-width: 100% !important; }
        }
      `}</style>
    </div>
  );
}