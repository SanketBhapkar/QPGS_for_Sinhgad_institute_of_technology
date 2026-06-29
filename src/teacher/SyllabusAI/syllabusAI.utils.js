// ─────────────────────────────────────────────────────────────────────────────
//  syllabusAI.utils.js
//  Utility functions for the AI Syllabus feature
//  1. extractTextFromFile  — PDF (pdfjs) / DOCX (mammoth)
//  2. generateQuestionsAI  — Kimi K2.5 via NVIDIA NIM
//  3. exportToExcel        — SheetJS (already installed)
// ─────────────────────────────────────────────────────────────────────────────

import * as XLSX from "xlsx";

// ── 1. TEXT EXTRACTION ──────────────────────────────────────────────────────

/**
 * Extract plain text from a File object (PDF, DOCX, or TXT).
 * Returns a Promise<string>.
 */
export async function extractTextFromFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();

  if (ext === "pdf") {
    return extractFromPDF(file);
  } else if (ext === "docx") {
    return extractFromDOCX(file);
  } else if (ext === "txt") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error("Failed to read TXT file"));
      reader.readAsText(file);
    });
  } else {
    throw new Error(`Unsupported file type: .${ext}. Please use PDF, DOCX, or TXT.`);
  }
}

async function extractFromPDF(file) {
  // Dynamic import keeps bundle size small until feature is used
  const pdfjsLib = await import("pdfjs-dist");

  // Required: set the worker source
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${process.env.PUBLIC_URL}/pdf.worker.min.js`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    fullText += pageText + "\n";
  }

  if (!fullText.trim()) {
    throw new Error("No text could be extracted from the PDF. It may be a scanned/image PDF.");
  }

  return fullText.trim();
}

async function extractFromDOCX(file) {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });

  if (!result.value.trim()) {
    throw new Error("No text could be extracted from the DOCX file.");
  }

  return result.value.trim();
}

// ── 2. AI QUESTION GENERATION ───────────────────────────────────────────────

/**
 * Call Kimi K2.5 via NVIDIA NIM to generate questions from syllabus text.
 *
 * @param {object} params
 * @param {string} params.syllabusText   — extracted syllabus content
 * @param {string} params.subject        — subject name
 * @param {string} params.unit           — unit/topic name
 * @param {string} params.department     — department
 * @param {string} params.semester       — semester number
 * @param {string} params.teacherName    — teacher's name
 * @param {number} params.totalQuestions — how many to generate
 * @param {number} params.easyPct        — % easy (0-100)
 * @param {number} params.mediumPct      — % medium (0-100)
 * @param {number} params.difficultPct   — % difficult (0-100)
 * @param {number} params.defaultMarks   — default marks per question
 *
 * Returns Promise<Array<QuestionRow>>
 * QuestionRow = { Department, Semester, Subject, Unit, Question, "Level of que", Marks, "Teacher Name" }
 */
export async function generateQuestionsAI(params) {
  const {
    syllabusText,
    subject,
    unit,
    department,
    semester,
    teacherName,
    totalQuestions,
    easyPct,
    mediumPct,
    defaultMarks,
  } = params;

  // 📱 PWA: Check connectivity before calling external API
  if (!navigator.onLine) {
    throw new Error("You're offline. AI question generation requires an internet connection. Please connect and try again.");
  }

  const easyCount      = Math.round((easyPct / 100) * totalQuestions);
  const mediumCount    = Math.round((mediumPct / 100) * totalQuestions);
  const difficultCount = totalQuestions - easyCount - mediumCount;

  const systemPrompt = `You are an expert university exam question paper setter for engineering and technical subjects in India. You generate precise, academic-quality questions based on provided syllabus content.`;

  const userPrompt = `Generate exactly ${totalQuestions} exam questions based on the following syllabus content.

DISTRIBUTION REQUIRED:
- Easy: ${easyCount} questions
- Medium: ${mediumCount} questions  
- Difficult: ${difficultCount} questions

SUBJECT CONTEXT:
- Subject: ${subject}
- Unit/Topic: ${unit}
- Department: ${department}
- Semester: ${semester}

RULES:
1. Generate ONLY text-based questions (short answer or long answer style)
2. Each question must be clear, specific, and exam-appropriate
3. Vary the cognitive levels — "Easy" = recall/define, "Medium" = explain/compare, "Difficult" = analyze/evaluate/design
4. Questions must be directly based on the syllabus content provided
5. Marks: Easy = ${defaultMarks <= 3 ? 2 : defaultMarks}, Medium = ${defaultMarks}, Difficult = ${defaultMarks >= 8 ? 10 : defaultMarks + 2}

OUTPUT FORMAT:
Return ONLY a valid JSON array. No explanation, no markdown, no code blocks. Just the raw JSON array.
Each object must have EXACTLY these keys:
[
  {
    "Question": "question text here",
    "Level of que": "Easy",
    "Marks": 2
  },
  ...
]

SYLLABUS CONTENT:
${syllabusText.slice(0, 8000)}`;

  const apiKey = process.env.REACT_APP_GEMINI_API_KEY || "";
  if (!apiKey) {
    throw new Error("Please add your Gemini API Key in the code or .env file.");
  }

  // Google Gemini natively allows browser (CORS) requests and is incredibly fast, avoiding the 504 timeout.
  let response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
        }
      }),
    });
  } catch (fetchErr) {
    throw new Error("Network error: Unable to reach the AI service. Please check your internet connection and try again.");
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API Error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const rawContent = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawContent) {
    throw new Error("AI returned an empty response. Please try again.");
  }

  // Parse JSON — handle cases where model wraps in markdown code blocks
  let parsed;
  try {
    // Strip markdown code fences if present
    const cleaned = rawContent
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("AI response was not valid JSON. Please try generating again.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("AI returned an unexpected format. Please try generating again.");
  }

  // Enrich with teacher-provided metadata
  return parsed.map((q, i) => ({
    Department:      department,
    Semester:        semester,
    Subject:         subject,
    Unit:            q.Unit || unit,
    Question:        q.Question || "",
    "Level of que":  normalizeLevel(q["Level of que"]),
    Marks:           Number(q.Marks) || defaultMarks,
    "Teacher Name":  teacherName,
    _id:             `q_${Date.now()}_${i}`,   // client-only key for React list
  }));
}

function normalizeLevel(raw) {
  if (!raw) return "Medium";
  const s = String(raw).trim().toLowerCase();
  if (s === "easy")                       return "Easy";
  if (s === "medium")                     return "Medium";
  if (s === "difficult" || s === "hard")  return "Difficult";
  return "Medium";
}

// ── 3. EXCEL EXPORT ─────────────────────────────────────────────────────────

/**
 * Export an array of question rows to a .xlsx file and trigger download.
 * Matches the exact 8-column format of social_computing_qb.xlsx
 */
export function exportToExcel(questions, fileName = "ai_generated_questions.xlsx") {
  // Strip internal _id before export
  const rows = questions.map(({ _id, ...q }) => q); // eslint-disable-line no-unused-vars

  const headers = [
    "Department", "Semester", "Subject", "Unit",
    "Question", "Level of que", "Marks", "Teacher Name",
  ];

  const data = [headers, ...rows.map(q => headers.map(h => q[h] ?? ""))];

  const ws = XLSX.utils.aoa_to_sheet(data);

  // Column widths (approximate)
  ws["!cols"] = [
    { wch: 20 }, // Department
    { wch: 10 }, // Semester
    { wch: 22 }, // Subject
    { wch: 20 }, // Unit
    { wch: 60 }, // Question
    { wch: 14 }, // Level of que
    { wch: 8  }, // Marks
    { wch: 22 }, // Teacher Name
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Questions");
  XLSX.writeFile(wb, fileName);
}
