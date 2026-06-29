/**
 * Offline Paper Handler
 * Processes queued GENERATE_PAPER operations when coming back online
 * Regenerates papers with the same configuration and saves to Firestore
 */

import { db } from '../firebase/config';
import { collection, addDoc, getDocs, Timestamp } from 'firebase/firestore';

/**
 * Utility functions (same as in GeneratePaper.jsx)
 */
const generatePaperId = () =>
  `QP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(Math.random() * 9000) + 1000}`;

const subLabel = (i) => String.fromCharCode(97 + i); // a, b, c, etc.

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

function validateGeneratePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('GENERATE_PAPER: Invalid payload');
  }
  const requiredStringFields = ['department', 'semester', 'subject', 'examType', 'examDate', 'examTime'];
  for (const key of requiredStringFields) {
    if (!payload[key] || typeof payload[key] !== 'string') {
      throw new Error(`GENERATE_PAPER: Missing or invalid ${key}`);
    }
  }
  const marks = Number(payload.paperMarks);
  if (!Number.isFinite(marks) || marks <= 0) {
    throw new Error('GENERATE_PAPER: Invalid paperMarks');
  }
  if (!Array.isArray(payload.groups) || payload.groups.length === 0) {
    throw new Error('GENERATE_PAPER: Missing groups');
  }
}

/**
 * Handle offline paper generation sync
 * Called by syncManager when processing GENERATE_PAPER operations
 *
 * @param {object} payload - The queued operation payload
 * @param {string} payload.department - Department name
 * @param {string} payload.semester - Semester number
 * @param {string} payload.subject - Subject name
 * @param {string} payload.examType - Type of exam
 * @param {string} payload.examDate - Exam date
 * @param {string} payload.examTime - Exam time
 * @param {string} payload.paperMarks - Total marks
 * @param {array} payload.groups - OR groups configuration
 * @param {string} payload.createdByUid - User ID who created it (added by GeneratePaper)
 * @param {string} payload.createdByName - User name who created it (added by GeneratePaper)
 */
export async function handleGeneratePaperOfflineSync(payload) {
  validateGeneratePayload(payload);
  const {
    department,
    semester,
    subject,
    examType,
    examDate,
    examTime,
    paperMarks,
    groups,
    createdByUid,
    createdByName,
    seed: queuedSeed,
  } = payload;

  console.log(`⏳ Syncing offline paper generation:`, { department, semester, subject });

  try {
    const seedInput = JSON.stringify({
      department,
      semester,
      subject,
      examType,
      examDate,
      examTime,
      paperMarks,
      groups,
      createdByUid: createdByUid || "",
      createdByName: createdByName || "",
    });
    const seed = typeof queuedSeed === 'number' ? queuedSeed : hashStringToSeed(seedInput);
    const rand = mulberry32(seed);

    // Fetch all questions from Firestore
    const questionsSnap = await getDocs(collection(db, 'questions'));
    const allQuestions = questionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // Filter questions for this paper
    const pool = allQuestions.filter(q =>
      q.Department === department &&
      String(q.Semester) === String(semester) &&
      (q.Subject === subject || q.subject === subject) // Handle both cases
    ).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));

    // Check if we have enough questions
    const insufficient = [];
    groups.forEach(g => {
      const byLevel = (lvl) => pool.filter(q => q['Level of que'] === lvl);
      const need = { Easy: g.easy * 2, Medium: g.medium * 2, Difficult: g.hard * 2 };
      if (byLevel('Easy').length < need.Easy) insufficient.push(`${g.groupLabel}: Need ${need.Easy} Easy questions, only ${byLevel('Easy').length} available.`);
      if (byLevel('Medium').length < need.Medium) insufficient.push(`${g.groupLabel}: Need ${need.Medium} Medium questions, only ${byLevel('Medium').length} available.`);
      if (byLevel('Difficult').length < need.Difficult) insufficient.push(`${g.groupLabel}: Need ${need.Difficult} Difficult questions, only ${byLevel('Difficult').length} available.`);
    });

    if (insufficient.length > 0) {
      throw new Error(`Not enough questions: ${insufficient.join('; ')}`);
    }

    // Generate paper (same logic as online)
    const usedIds = new Set();
    const pickSide = (lvl, count) => {
      const available = shuffle(
        pool.filter(q => q['Level of que'] === lvl && !usedIds.has(q.id)),
        rand
      );
      const picked = available.slice(0, count);
      picked.forEach(q => usedIds.add(q.id));
      return picked;
    };

    const generated = groups.map((g) => {
      const sideA = [
        ...pickSide('Easy', g.easy),
        ...pickSide('Medium', g.medium),
        ...pickSide('Difficult', g.hard),
      ].map((q, i) => ({
        question: q.Question,
        co: q.CO || '',
        level: q['Level of que'] || '',
        subLabel: subLabel(i),
        imageUrl: q.imageUrl || '',
      }));

      const sideB = [
        ...pickSide('Easy', g.easy),
        ...pickSide('Medium', g.medium),
        ...pickSide('Difficult', g.hard),
      ].map((q, i) => ({
        question: q.Question,
        co: q.CO || '',
        level: q['Level of que'] || '',
        subLabel: subLabel(i),
        imageUrl: q.imageUrl || '',
      }));

      return {
        groupLabel: g.groupLabel,
        questionNoA: g.questionNoA,
        questionNoB: g.questionNoB,
        eachMarks: g.eachMarks,
        groupMarks: g.groupMarks,
        sideA,
        sideB,
      };
    });

    // Save to Firestore
    const paperId = generatePaperId();
    const semLabel = semester ? `Semester ${semester}` : semester;

    await addDoc(collection(db, 'papers'), {
      paperId,
      paperTitle: `${subject} | ${examType} | ${semLabel} | ${new Date().getFullYear()}`,
      department,
      semester,
      subject,
      examType,
      examDate,
      examTime,
      totalMarks: Number(paperMarks),
      status: 'Generated',
      createdBy: createdByUid || '',
      createdByName: createdByName || '',
      groups: groups.map(g => ({
        groupLabel: g.groupLabel,
        questionNoA: g.questionNoA,
        questionNoB: g.questionNoB,
        subQuestions: g.subQuestions,
        eachMarks: g.eachMarks,
        groupMarks: g.groupMarks,
      })),
      questions: generated.map(g => ({
        groupLabel: g.groupLabel,
        questionNoA: g.questionNoA,
        questionNoB: g.questionNoB,
        eachMarks: g.eachMarks,
        sideA: g.sideA,
        sideB: g.sideB,
      })),
      createdAt: Timestamp.now(),
    });

    console.log('✅ Paper synced successfully:', paperId);
    return paperId;
  } catch (error) {
    console.error('❌ Failed to sync paper generation:', error.message);
    throw error; // Rethrow for syncManager to handle retry
  }
}
