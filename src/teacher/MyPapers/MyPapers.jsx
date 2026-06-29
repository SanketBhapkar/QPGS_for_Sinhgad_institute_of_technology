import { useEffect, useState } from "react";
import toast, { Toaster } from "react-hot-toast";
import { db } from "../../firebase/config";
import { collection, getDocs, deleteDoc, doc, query, where, orderBy } from "firebase/firestore";
import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ImageRun } from "docx";
import { saveAs } from "file-saver";
import logo from "../../assets/sinhgad_logo.jpg";
import { useAuth } from "../../context/AuthContext";
import { useOfflineQueue } from "../../hooks/useOfflineQueue"; // 📱 PWA: Offline queue support
import { getCachedPapers } from "../../utils/offlineCacheManager";

const ROWS_PER_PAGE = 10;

const semLabel = (s) => s ? `Semester ${s}` : s;
const toTitleCase = (s) => s ? s.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1)) : s;

// Detect whether a paper uses the new grouped structure or old flat structure
const isGrouped = (paper) =>
  Array.isArray(paper.questions) &&
  paper.questions.length > 0 &&
  paper.questions[0].sideA !== undefined;

const stableStringify = (value) => {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
};

const buildPaperSignature = (paper) =>
  stableStringify({
    paperId: paper?.paperId || "",
    subject: paper?.subject || "",
    examType: paper?.examType || "",
    examDate: paper?.examDate || "",
    examTime: paper?.examTime || "",
    status: paper?.status || "",
    totalMarks: Number(paper?.totalMarks || 0),
    groups: paper?.groups || [],
    questions: paper?.questions || [],
  });

export default function MyPapers() {
  const me = useAuth();
  const { queueOp } = useOfflineQueue(); // 📱 PWA: Offline queue support

  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterExamType, setFilterExamType] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [viewPaper, setViewPaper] = useState(null);

  useEffect(() => {
    if (!me.loading) fetchPapers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.loading]);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") setViewPaper(null); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const fetchPapers = async () => {
    setLoading(true);
    try {
      const isPrivileged = me.role === "admin" || me.role === "hod";
      const papersRef = collection(db, "papers");
      const papersQuery = isPrivileged
        ? query(papersRef, orderBy("createdAt", "desc"))
        : query(papersRef, where("createdBy", "==", me.uid), orderBy("createdAt", "desc"));
      const snap = await getDocs(papersQuery);
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPapers(data);
    } catch (err) {
      console.error("Error fetching papers:", err);
      // Offline-friendly fallback: use cached papers if available
      const cached = getCachedPapers();
      if (cached && cached.length > 0) {
        setPapers(cached);
      } else {
        alert("Failed to load papers. Please check your connection.");
      }
    } finally {
      setLoading(false);
    }
  };

  // FIX: filter local state instead of re-fetching entire collection from Firestore
  const deletePaper = async (paper) => {
    const id = paper?.id;
    if (!id) return;
    if (!window.confirm("Delete this paper? This cannot be undone.")) return;
    try {
      const expectedSignature = buildPaperSignature(paper);
      // 📱 PWA: Use offline queue for deletion
      const result = await queueOp('DELETE_PAPER', { paperId: id, expectedSignature }, async () => {
        await deleteDoc(doc(db, "papers", id));
        return { deleted: true };
      });

      if (result?.queued) {
        // Remove from local state immediately for responsive UI
        setPapers(prev => prev.filter(p => p.id !== id));
        if (viewPaper?.id === id) setViewPaper(null);
        toast.success("Paper queued for deletion. Will sync when online.");
      } else {
        // Online: already deleted, update local state
        setPapers(prev => prev.filter(p => p.id !== id));
        if (viewPaper?.id === id) setViewPaper(null);
        toast.success("Paper deleted successfully.");
      }
    } catch (err) {
      const errorMsg = err?.message || "";
      if (errorMsg.includes("conflict")) {
        toast.error("Paper was updated while offline. Refresh to see latest version.");
      } else if (errorMsg.includes("offline")) {
        toast.error("Failed to delete: Connection lost. Will retry when online.");
      } else {
        toast.error(`Failed to delete paper: ${errorMsg || "Please try again."}`);
      }
    }
  };

  const uniqueSubjects = [...new Set(papers.map(p => p.subject).filter(Boolean))];
  const uniqueExamTypes = [...new Set(papers.map(p => p.examType).filter(Boolean))];

  const filteredPapers = papers.filter(paper => {
    const matchSearch =
      paper.paperId?.toLowerCase().includes(search.toLowerCase()) ||
      paper.subject?.toLowerCase().includes(search.toLowerCase()) ||
      paper.paperTitle?.toLowerCase().includes(search.toLowerCase());
    const matchSubject = filterSubject ? paper.subject === filterSubject : true;
    const matchExamType = filterExamType ? paper.examType === filterExamType : true;
    return matchSearch && matchSubject && matchExamType;
  });

  const totalPages = Math.ceil(filteredPapers.length / ROWS_PER_PAGE);
  const paginated = filteredPapers.slice((currentPage - 1) * ROWS_PER_PAGE, currentPage * ROWS_PER_PAGE);

  const formatDate = (paper) => {
    if (paper.createdAt?.seconds) return new Date(paper.createdAt.seconds * 1000).toLocaleDateString("en-IN");
    return paper.examDate || "—";
  };

  const statusColor = (s) => {
    if (s === "Generated") return { color: "#60a5fa" };
    if (s === "Approved") return { color: "#86efac" };
    return { color: "#94a3b8" };
  };

  // ── PDF (supports both grouped and legacy flat structure) ─────────────
  const downloadPaperPDF = (paper) => {
    if (!paper.questions || paper.questions.length === 0) {
      alert("No questions found for this paper."); return;
    }

    const pdoc = new jsPDF();
    const L = 15, R = 195, CW = R - L;

    // 🔧 OPTIMIZED: Better page space utilization - use almost full A4 height
    const MAX_Y = 289; // Use 289 instead of 275-280 for better space utilization

    // Header
    // Logo native ratio is ~1.5:1 (approx 45x30)
    // Placed on left edge, scaled properly to fit without stretching
    pdoc.addImage(logo, "JPEG", L, 8, 45, 30);
    pdoc.setFontSize(11); pdoc.setFont(undefined, "bold");
    pdoc.text("Sinhgad Technical Education Society's", 125, 16, { align: "center" });
    pdoc.setFontSize(14); // slightly smaller to comfortably fit next to the wide logo
    pdoc.text("SINHGAD INSTITUTE OF TECHNOLOGY, LONAVALA", 125, 23, { align: "center" });
    pdoc.setFontSize(9); pdoc.setFont(undefined, "normal");
    pdoc.text("(Affiliated to Savitribai Phule Pune University)", 125, 29, { align: "center" });
    pdoc.setFontSize(10); pdoc.setFont(undefined, "bold");
    pdoc.text(`Department of ${toTitleCase(paper.department || "")}`, 125, 35, { align: "center" });
    pdoc.setDrawColor(30, 30, 30); pdoc.setLineWidth(0.6);
    pdoc.line(L, 40, R, 40);
    pdoc.setFontSize(12);
    pdoc.text(`${paper.examType || ""} Examination`, 125, 47, { align: "center" });
    pdoc.setFontSize(9); pdoc.setFont(undefined, "normal");
    pdoc.text(`Subject: ${paper.subject || ""}`, L, 54);
    pdoc.text(`Semester: ${semLabel(paper.semester)}`, 105, 54, { align: "center" });
    pdoc.text(`Max. Marks: ${paper.totalMarks || ""}`, R, 54, { align: "right" });
    pdoc.text(`Date: ${paper.examDate || ""}`, L, 60);
    pdoc.text(`Time: ${paper.examTime || ""}`, R, 60, { align: "right" });
    pdoc.setLineWidth(0.3); pdoc.line(L, 64, R, 64);

    let y = 72;

    if (isGrouped(paper)) {
      // ── New OR-group format ──
      const groups = paper.questions;

      pdoc.setFontSize(8.5); pdoc.setFont(undefined, "italic");
      pdoc.text(`1) Answer ${groups.map(g => `${g.questionNoA} or ${g.questionNoB}`).join(", ")}.`, L, y);
      pdoc.text("2) Figures to the right indicate full marks.", L, y + 5);
      pdoc.text("3) Neat diagrams must be drawn wherever necessary.", L, y + 10);
      pdoc.text("4) Assume suitable data, if necessary.", L, y + 15);
      y += 22;

      groups.forEach((g) => {
        // 🔧 OPTIMIZED: Remove group-level page checking to maximize space usage
        // Instead of trying to fit entire question groups, fit individual questions to fill pages better

        // Side A
        pdoc.setFontSize(10); pdoc.setFont(undefined, "bold");

        // Check if we can fit the question number
        if (y + 6 > MAX_Y) { pdoc.addPage(); y = 20; }

        pdoc.text(`${g.questionNoA})`, L, y);
        y += 6;
        g.sideA.forEach((sq) => {
          const lines = pdoc.splitTextToSize(sq.question, CW - 30);
          const rowH = Math.max(8, lines.length * 5.5);
          // 🔧 OPTIMIZED: Use better threshold for individual questions
          if (y + rowH > MAX_Y) { pdoc.addPage(); y = 20; }
          pdoc.setFont(undefined, "bold"); pdoc.setFontSize(9.5);
          pdoc.text(sq.subLabel, L + 6, y);
          pdoc.setFont(undefined, "normal");
          pdoc.text(lines, L + 15, y);
          pdoc.setFont(undefined, "bold");
          pdoc.text(`[${g.eachMarks}]`, R, y, { align: "right" });
          y += rowH + 2;
        });

        // OR divider
        y += 3;
        // 🔧 OPTIMIZED: Better space check for OR section
        if (y + 7 > MAX_Y) { pdoc.addPage(); y = 20; }
        pdoc.setFont(undefined, "bold"); pdoc.setFontSize(10);
        pdoc.setTextColor(60, 60, 180);
        pdoc.text("OR", 105, y, { align: "center" });
        pdoc.setTextColor(0);
        y += 7;

        // Side B
        pdoc.setFontSize(10); pdoc.setFont(undefined, "bold");
        pdoc.text(`${g.questionNoB})`, L, y);
        y += 6;
        g.sideB.forEach((sq) => {
          const lines = pdoc.splitTextToSize(sq.question, CW - 30);
          const rowH = Math.max(8, lines.length * 5.5);
          // 🔧 OPTIMIZED: Use better threshold for individual questions
          if (y + rowH > MAX_Y) { pdoc.addPage(); y = 20; }
          pdoc.setFont(undefined, "bold"); pdoc.setFontSize(9.5);
          pdoc.text(sq.subLabel, L + 6, y);
          pdoc.setFont(undefined, "normal");
          pdoc.text(lines, L + 15, y);
          pdoc.setFont(undefined, "bold");
          pdoc.text(`[${g.eachMarks}]`, R, y, { align: "right" });
          y += rowH + 2;
        });
        y += 10;
      });

    } else {
      // ── Legacy flat format (old papers) ──
      pdoc.setFontSize(8.5); pdoc.setFont(undefined, "italic");
      pdoc.text("Instructions: Attempt all sections. Read each question carefully.", L, y);
      y += 8;

      const bySection = {};
      (paper.questions || []).forEach(q => {
        if (!bySection[q.section]) bySection[q.section] = [];
        bySection[q.section].push(q);
      });
      const sectionMeta = {};
      (paper.sections || []).forEach(s => { sectionMeta[s.section] = s; });

      Object.entries(bySection).forEach(([sec, qs], sIdx) => {
        const meta = sectionMeta[sec];
        // 🔧 OPTIMIZED: Use better page height threshold for legacy format
        if (y > MAX_Y) { pdoc.addPage(); y = 20; }
        pdoc.setFontSize(11); pdoc.setFont(undefined, "bold");
        pdoc.text(`Section ${sec} — Attempt Any ${meta?.attempt || qs.length}`, L, y);
        y += 8;
        pdoc.setFont(undefined, "normal"); pdoc.setFontSize(9);
        qs.forEach((q, i) => {
          // 🔧 OPTIMIZED: Use better page height threshold
          if (y > MAX_Y) { pdoc.addPage(); y = 20; }
          const lines = pdoc.splitTextToSize(q.question || "", CW - 30);
          const rowH = Math.max(8, lines.length * 5.5);
          pdoc.text(`Q${sIdx + 1}${String.fromCharCode(97 + i)}`, L, y);
          pdoc.text(lines, L + 14, y);
          pdoc.text(String(q.marks || ""), R, y, { align: "right" });
          y += rowH + 2;
        });
        y += 8;
      });
    }

    pdoc.setFontSize(8); pdoc.setFont(undefined, "italic"); pdoc.setTextColor(150);
    pdoc.text(`Generated by QPGS · Paper ID: ${paper.paperId || "—"}`, 105, 290, { align: "center" });
    pdoc.save(`${paper.paperId || "paper"}.pdf`);
  };

  // ── DOCX ──────────────────────────────────────────────────────────────
  const downloadPaperDOCX = async (paper) => {
    if (!paper.questions || paper.questions.length === 0) {
      alert("No questions found for this paper."); return;
    }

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
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Department of ${toTitleCase(paper.department || "")}`, bold: true, size: 22 })] }),
                ]
              })
            ]
          })
        ]
      })
    );

    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, text: "________________________________________________________________________________________________" }));
    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${paper.examType || ""} Examination`, bold: true, size: 24 })], spacing: { before: 200, after: 200 } }));

    docChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
        rows: [
          new TableRow({
            children: [
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: `Subject: ${paper.subject || ""}`, size: 20 })] })] }),
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Semester: ${semLabel(paper.semester)}`, size: 20 })] })] }),
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Max. Marks: ${paper.totalMarks || ""}`, size: 20 })] })] }),
            ]
          }),
          new TableRow({
            children: [
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: `Date: ${paper.examDate || ""}`, size: 20 })] })] }),
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph("")] }),
              new TableCell({ borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Time: ${paper.examTime || ""}`, size: 20 })] })] }),
            ]
          })
        ]
      })
    );

    docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, text: "________________________________________________________________________________________________", spacing: { after: 200 } }));

    if (isGrouped(paper)) {
      const groups = paper.questions;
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
                new TableRow({
                  children: [
                    new TableCell({ width: { size: 5, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: sq.subLabel, bold: true, size: 20 })] })] }),
                    new TableCell({ width: { size: 85, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: sq.question, size: 20 })] })] }),
                    new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `[${gMarks}]`, bold: true, size: 20 })] })] }),
                  ]
                })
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

      for (const g of groups) {
        docChildren.push(new Paragraph({ children: [new TextRun({ text: `${g.questionNoA})`, bold: true, size: 22 })], spacing: { before: 200 } }));
        await addSide(g.sideA, g.eachMarks);
        docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "OR", bold: true, size: 20, color: "111111" })], spacing: { before: 150, after: 150 } }));
        docChildren.push(new Paragraph({ children: [new TextRun({ text: `${g.questionNoB})`, bold: true, size: 22 })] }));
        await addSide(g.sideB, g.eachMarks);
      }
    } else {
      docChildren.push(new Paragraph({ children: [new TextRun({ text: "Instructions: Attempt all sections. Read each question carefully.", italics: true, size: 18 })], spacing: { after: 300 } }));
      const bySection = {};
      (paper.questions || []).forEach(q => {
        if (!bySection[q.section]) bySection[q.section] = [];
        bySection[q.section].push(q);
      });
      const sectionMeta = {};
      (paper.sections || []).forEach(s => { sectionMeta[s.section] = s; });

      const sectionEntries = Object.entries(bySection);
      for (let sIdx = 0; sIdx < sectionEntries.length; sIdx++) {
        const [sec, qs] = sectionEntries[sIdx];
        const meta = sectionMeta[sec];
        docChildren.push(new Paragraph({ children: [new TextRun({ text: `Section ${sec} — Attempt Any ${meta?.attempt || qs.length}`, bold: true, size: 22 })], spacing: { before: 200, after: 100 } }));
        for (let i = 0; i < qs.length; i++) {
          const q = qs[i];
          docChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ width: { size: 8, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: `Q${parseInt(sec) || sIdx + 1}${String.fromCharCode(97 + i)}`, size: 20 })] })] }),
                    new TableCell({ width: { size: 82, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ children: [new TextRun({ text: q.question || "", size: 20 })] })] }),
                    new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: String(q.marks || ""), size: 20 })] })] }),
                  ]
                })
              ]
            })
          );

          if (q.imageUrl) {
            const imgBuf = await fetchImageBuffer(q.imageUrl);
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
      }
    }

    const d = new Document({
      creator: "QPGS",
      title: `${paper.subject || "Unknown"} Question Paper`,
      sections: [{ properties: { page: { margin: { top: 1000, right: 1000, bottom: 1000, left: 1000 } } }, children: docChildren }]
    });

    const blob = await Packer.toBlob(d);
    saveAs(blob, `${paper.paperId || "paper"}.docx`);
  };

  // ── Styles ────────────────────────────────────────────────────────────
  const glassCard = { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", boxShadow: "0 8px 32px rgba(0,0,0,0.35)" };
  const filterSelect = { padding: "9px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "10px", color: "#e2e8f0", fontSize: "13px", outline: "none", cursor: "pointer" };
  const levelColor = (l) => {
    if (l === "Easy") return { background: "rgba(110,231,183,0.15)", color: "#6ee7b7", border: "1px solid rgba(110,231,183,0.3)" };
    if (l === "Difficult") return { background: "rgba(252,165,165,0.15)", color: "#fca5a5", border: "1px solid rgba(252,165,165,0.3)" };
    if (l === "Medium") return { background: "rgba(253,224,71,0.15)", color: "#fde047", border: "1px solid rgba(253,224,71,0.3)" };
    return { background: "rgba(99,102,241,0.15)", color: "#c7d2fe", border: "1px solid rgba(99,102,241,0.3)" };
  };

  const isPrivileged = me.role === "admin" || me.role === "hod";

  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#0a0f2e 0%,#0d1b4b 50%,#0a1628 100%)", padding: "40px 32px", fontFamily: "'Segoe UI',system-ui,sans-serif", position: "relative", color: "#e2e8f0" }}>
      <Toaster position="top-right" reverseOrder={false} />
      <div style={{ position: "fixed", top: "-10%", left: "-5%", width: "400px", height: "400px", background: "radial-gradient(circle,rgba(99,102,241,0.18) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: 0, right: "-5%", width: "500px", height: "400px", background: "radial-gradient(circle,rgba(139,92,246,0.14) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "1200px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: "28px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: "800", color: "#f1f5f9", margin: 0, letterSpacing: "-0.02em" }}>
              📄 {isPrivileged ? "All Papers" : "My Papers"}
            </h1>
            <p style={{ color: "#64748b", fontSize: "14px", marginTop: "6px" }}>
              {loading ? "Loading..." : `${filteredPapers.length} paper${filteredPapers.length !== 1 ? "s" : ""} found`}
              {isPrivileged && <span style={{ marginLeft: "8px", color: "#6366f1", fontSize: "12px", fontWeight: "600" }}>· Showing all staff papers</span>}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "18px" }}>
          <select style={filterSelect} value={filterSubject} onChange={e => { setFilterSubject(e.target.value); setCurrentPage(1); }}>
            <option value="">Filter by Subject</option>
            {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select style={filterSelect} value={filterExamType} onChange={e => { setFilterExamType(e.target.value); setCurrentPage(1); }}>
            <option value="">Filter Exam Type</option>
            {uniqueExamTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <div style={{ position: "relative", flexGrow: 1, minWidth: "220px" }}>
            <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#64748b", fontSize: "14px" }}>🔍</span>
            <input type="text" placeholder="Search by Paper ID, Subject or Title" value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              style={{ ...filterSelect, paddingLeft: "36px", width: "100%", boxSizing: "border-box" }} />
          </div>
        </div>

        {/* Table */}
        <div style={{ ...glassCard, overflow: "hidden" }}>
          {loading ? (
            <div style={{ padding: "60px", textAlign: "center", color: "#64748b" }}>⏳ Loading papers...</div>
          ) : paginated.length === 0 ? (
            <div style={{ padding: "60px", textAlign: "center", color: "#64748b", fontSize: "15px" }}>
              {isPrivileged ? "No papers found in the system." : "No papers yet. Generate your first paper!"}
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ background: "rgba(99,102,241,0.15)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                  {["Paper ID", "Subject", "Exam Type", "Date", "Total Marks", "Status", "Actions"].map(h => (
                    <th key={h} style={{ padding: "13px 16px", textAlign: "left", color: "#94a3b8", fontSize: "11px", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.07em", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((paper, idx) => (
                  <tr key={paper.id}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.06)", background: idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)", transition: "background 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(99,102,241,0.08)"}
                    onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)"}>
                    <td style={{ padding: "13px 16px", color: "#a5b4fc", fontWeight: "600", fontFamily: "monospace", fontSize: "13px" }}>
                      {paper.paperId || "—"}
                      {isGrouped(paper) && <span style={{ marginLeft: "6px", fontSize: "10px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "4px", padding: "1px 5px", color: "#a5b4fc" }}>OR</span>}
                    </td>
                    <td style={{ padding: "13px 16px", color: "#e2e8f0" }}>{paper.subject || "—"}</td>
                    <td style={{ padding: "13px 16px", color: "#cbd5e1" }}>{paper.examType || "—"}</td>
                    <td style={{ padding: "13px 16px", color: "#94a3b8" }}>{formatDate(paper)}</td>
                    <td style={{ padding: "13px 16px", color: "#e2e8f0", textAlign: "center" }}>{paper.totalMarks ?? "—"}</td>
                    <td style={{ padding: "13px 16px" }}>
                      <span style={{ ...statusColor(paper.status), fontWeight: "600", fontSize: "13px" }}>{paper.status || "—"}</span>
                    </td>
                    <td style={{ padding: "13px 16px" }}>
                      <div className="mp-actions" style={{ display: "flex", gap: "8px" }}>
                        <button onClick={() => setViewPaper(paper)}
                          style={{ padding: "5px 12px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "7px", color: "#a5b4fc", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                          👁 View
                        </button>
                        <button onClick={() => downloadPaperPDF(paper)}
                          style={{ padding: "5px 12px", background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: "7px", color: "#86efac", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                          ⬇ PDF
                        </button>
                        <button onClick={() => downloadPaperDOCX(paper)}
                          style={{ padding: "5px 12px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: "7px", color: "#93c5fd", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                          📄 Word
                        </button>
                        <button onClick={() => deletePaper(paper)}
                          style={{ padding: "5px 12px", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "7px", color: "#fca5a5", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}>
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", color: "#64748b", fontSize: "13px" }}>
            <span>Showing {(currentPage - 1) * ROWS_PER_PAGE + 1}–{Math.min(currentPage * ROWS_PER_PAGE, filteredPapers.length)} of {filteredPapers.length} papers</span>
            <div style={{ display: "flex", gap: "8px" }}>
              <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}
                style={{ padding: "7px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: currentPage === 1 ? "#334155" : "#e2e8f0", cursor: currentPage === 1 ? "not-allowed" : "pointer", fontSize: "13px" }}>
                ← Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setCurrentPage(p)}
                  style={{ padding: "7px 12px", background: p === currentPage ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: "#e2e8f0", cursor: "pointer", fontSize: "13px", fontWeight: p === currentPage ? "700" : "400" }}>
                  {p}
                </button>
              ))}
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}
                style={{ padding: "7px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: currentPage === totalPages ? "#334155" : "#e2e8f0", cursor: currentPage === totalPages ? "not-allowed" : "pointer", fontSize: "13px" }}>
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── View Modal ── */}
      {viewPaper && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
          onClick={() => setViewPaper(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: "#0d1b4b", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "16px", width: "100%", maxWidth: "820px", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}>

            {/* Modal header */}
            <div className="mp-modal-header" style={{ padding: "20px 24px", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, background: "#0d1b4b", zIndex: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700", color: "#f1f5f9" }}>{viewPaper.paperTitle || "Question Paper"}</h2>
                <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: "13px" }}>ID: {viewPaper.paperId} · {formatDate(viewPaper)}</p>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => downloadPaperPDF(viewPaper)}
                  style={{ padding: "8px 16px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none", borderRadius: "8px", color: "#fff", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                  ⬇ Download PDF
                </button>
                <button onClick={() => downloadPaperDOCX(viewPaper)}
                  style={{ padding: "8px 16px", background: "linear-gradient(135deg,#3b82f6,#2563eb)", border: "none", borderRadius: "8px", color: "#fff", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                  📄 Download Word
                </button>
                <button onClick={() => setViewPaper(null)}
                  style={{ padding: "8px 14px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", color: "#94a3b8", fontSize: "14px", cursor: "pointer" }}>
                  ✕
                </button>
              </div>
            </div>

            {/* Meta strip */}
            <div className="mp-meta-strip" style={{ padding: "14px 24px", display: "flex", gap: "24px", flexWrap: "wrap", background: "rgba(99,102,241,0.08)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              {[
                ["Department", toTitleCase(viewPaper.department)],
                ["Semester", semLabel(viewPaper.semester)],
                ["Subject", viewPaper.subject],
                ["Exam Type", viewPaper.examType],
                ["Date", viewPaper.examDate],
                ["Time", viewPaper.examTime],
                ["Total Marks", viewPaper.totalMarks],
              ].map(([label, value]) => (
                <div key={label}>
                  <div style={{ color: "#64748b", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
                  <div style={{ color: "#e2e8f0", fontSize: "14px", fontWeight: "600", marginTop: "2px" }}>{value || "—"}</div>
                </div>
              ))}
            </div>

            {/* Questions */}
            <div style={{ padding: "20px 24px" }}>
              {isGrouped(viewPaper) ? (
                // ── New OR-group format ──
                viewPaper.questions.map((g, gi) => (
                  <div key={gi} style={{ marginBottom: "28px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "12px", overflow: "hidden" }}>

                    <div style={{ padding: "10px 16px", background: "rgba(99,102,241,0.12)", borderBottom: "1px solid rgba(99,102,241,0.2)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ padding: "3px 12px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: "6px", color: "#fff", fontSize: "12px", fontWeight: "700" }}>{g.groupLabel}</span>
                      <span style={{ color: "#94a3b8", fontSize: "12px" }}>{g.eachMarks} marks per sub-question</span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "var(--grid-2, 1fr 1fr)", gap: 0 }}>
                      {/* Side A */}
                      <div style={{ padding: "16px", borderRight: "1px solid rgba(255,255,255,0.07)" }}>
                        <div style={{ color: "#a5b4fc", fontWeight: "700", fontSize: "13px", marginBottom: "10px" }}>{g.questionNoA})</div>
                        {g.sideA.map((sq, si) => (
                          <div key={si} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "7px 0", borderBottom: si < g.sideA.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                            <span style={{ fontSize: "12px", color: "#e2e8f0", lineHeight: 1.5 }}>
                              <strong style={{ color: "#94a3b8", marginRight: "6px" }}>{sq.subLabel}</strong>{sq.question}
                            </span>
                            <span style={{ ...levelColor(sq.level), padding: "2px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: "600", whiteSpace: "nowrap", marginLeft: "8px", flexShrink: 0 }}>{sq.level || "—"}</span>
                          </div>
                        ))}
                      </div>

                      {/* OR pill + Side B */}
                      <div style={{ position: "relative" }}>
                        <div style={{ position: "absolute", left: "-18px", top: "50%", transform: "translateY(-50%)", background: "#0d1b4b", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "20px", padding: "4px 8px", color: "#6366f1", fontSize: "11px", fontWeight: "800", zIndex: 2 }}>OR</div>
                        <div style={{ padding: "16px" }}>
                          <div style={{ color: "#a5b4fc", fontWeight: "700", fontSize: "13px", marginBottom: "10px" }}>{g.questionNoB})</div>
                          {g.sideB.map((sq, si) => (
                            <div key={si} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "7px 0", borderBottom: si < g.sideB.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
                              <span style={{ fontSize: "12px", color: "#e2e8f0", lineHeight: 1.5 }}>
                                <strong style={{ color: "#94a3b8", marginRight: "6px" }}>{sq.subLabel}</strong>{sq.question}
                              </span>
                              <span style={{ ...levelColor(sq.level), padding: "2px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: "600", whiteSpace: "nowrap", marginLeft: "8px", flexShrink: 0 }}>{sq.level || "—"}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                // ── Legacy flat format ──
                (() => {
                  const bySection = {};
                  (viewPaper.questions || []).forEach(q => { if (!bySection[q.section]) bySection[q.section] = []; bySection[q.section].push(q); });
                  const sectionMeta = {};
                  (viewPaper.sections || []).forEach(s => { sectionMeta[s.section] = s; });
                  return Object.entries(bySection).map(([sec, qs], sIdx) => {
                    const meta = sectionMeta[sec];
                    return (
                      <div key={sec} style={{ marginBottom: "24px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                          <div style={{ padding: "5px 14px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: "8px", color: "#fff", fontSize: "13px", fontWeight: "700" }}>Section {sec}</div>
                          {meta && <span style={{ color: "#94a3b8", fontSize: "13px" }}>Attempt Any {meta.attempt} · {meta.eachMarks} marks each</span>}
                        </div>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                          <thead>
                            <tr style={{ background: "rgba(255,255,255,0.05)" }}>
                              {["Q.No", "Question", "Marks", "CO", "Level"].map(h => (
                                <th key={h} style={{ padding: "9px 12px", textAlign: h === "Question" ? "left" : "center", color: "#94a3b8", fontSize: "11px", fontWeight: "700", textTransform: "uppercase", border: "1px solid rgba(255,255,255,0.07)" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {qs.map((q, i) => (
                              <tr key={i} style={{ background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)" }}>
                                <td style={{ padding: "9px 12px", textAlign: "center", color: "#a5b4fc", fontWeight: "600", border: "1px solid rgba(255,255,255,0.07)" }}>Q{sIdx + 1}{String.fromCharCode(97 + i)}</td>
                                <td style={{ padding: "9px 12px", color: "#e2e8f0", lineHeight: "1.5", border: "1px solid rgba(255,255,255,0.07)" }}>{q.question}</td>
                                <td style={{ padding: "9px 12px", textAlign: "center", color: "#a5b4fc", fontWeight: "700", border: "1px solid rgba(255,255,255,0.07)" }}>{q.marks}</td>
                                <td style={{ padding: "9px 12px", textAlign: "center", color: "#94a3b8", border: "1px solid rgba(255,255,255,0.07)" }}>{q.co || "—"}</td>
                                <td style={{ padding: "9px 12px", textAlign: "center", border: "1px solid rgba(255,255,255,0.07)" }}>
                                  <span style={{ ...levelColor(q.level), padding: "2px 8px", borderRadius: "20px", fontSize: "11px", fontWeight: "600" }}>{q.level || "—"}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  });
                })()
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        select option { background: #0d1b4b; color: #e2e8f0; }
        input::placeholder { color: #475569; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.4); border-radius: 3px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) {
          .mp-actions { flex-wrap: wrap; }
          .mp-modal-header { flex-direction: column; align-items: flex-start !important; gap: 12px; }
          .mp-modal-header > div:last-child { flex-wrap: wrap; }
          .mp-meta-strip { flex-direction: column; gap: 12px; }
        }
      `}</style>
    </div>
  );
}