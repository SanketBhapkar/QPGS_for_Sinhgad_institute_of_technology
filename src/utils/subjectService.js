import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "../firebase/config";

/**
 * QPGS Subject Service - Hybrid Subject Management
 * Handles both standalone subjects (from subjects collection) and
 * question-derived subjects (computed from questions collection)
 */

/**
 * Utility function to normalize subject names for comparison
 */
const normalizeSubjectName = (name) => {
  return name?.trim().toLowerCase().replace(/\s+/g, ' ') || '';
};

/**
 * Convert subject name to proper title case
 */
export const toTitleCase = (str) => {
  return str?.replace(/\w\S*/g, (txt) =>
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  ) || str;
};

/**
 * Validate subject name format
 */
export const validateSubjectName = (name) => {
  if (!name || typeof name !== 'string') return "Subject name is required";

  const trimmed = name.trim();
  if (trimmed.length < 2) return "Subject name must be at least 2 characters";
  if (trimmed.length > 100) return "Subject name cannot exceed 100 characters";

  // Allow letters, numbers, spaces, hyphens, ampersands
  const validPattern = /^[a-zA-Z0-9\s\-&]+$/;
  if (!validPattern.test(trimmed)) {
    return "Subject name can only contain letters, numbers, spaces, hyphens, and ampersands";
  }

  return null; // Valid
};

/**
 * Merge standalone and question-derived subjects, removing duplicates
 * Standalone subjects take precedence over question-derived ones
 */
const mergeSubjects = (standaloneSubjects, questionDerivedSubjects) => {
  const merged = [...standaloneSubjects];
  const standaloneNames = new Set(
    standaloneSubjects.map(s => s.department + '|' + normalizeSubjectName(s.name))
  );

  // Add question-derived subjects that don't conflict with standalone ones
  questionDerivedSubjects.forEach(qs => {
    const key = qs.department + '|' + normalizeSubjectName(qs.name);
    if (!standaloneNames.has(key)) {
      merged.push(qs);
    }
  });

  // Sort by department, then by subject name
  return merged.sort((a, b) => {
    const deptCompare = a.department.localeCompare(b.department);
    if (deptCompare !== 0) return deptCompare;
    return a.name.localeCompare(b.name);
  });
};

/**
 * Fetch all standalone subjects from subjects collection
 */
const getStandaloneSubjects = async (department = null) => {
  try {
    const subjectsRef = collection(db, "subjects");
    const subjectsQuery = department
      ? query(subjectsRef, where("department", "==", department))
      : subjectsRef;

    const snap = await getDocs(subjectsQuery);
    return snap.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      source: "standalone"
    }));
  } catch (error) {
    console.error("Error fetching standalone subjects:", error);
    return [];
  }
};

/**
 * Fetch question-derived subjects (existing logic)
 */
const getQuestionDerivedSubjects = async (department = null) => {
  try {
    const questionsRef = collection(db, "questions");
    const snap = await getDocs(questionsRef);
    const questions = snap.docs.map(d => d.data());

    // Extract unique subjects, filtered by department if specified
    const subjectMap = new Map();

    questions.forEach(q => {
      if (!q.Subject || !q.Department) return;
      if (department && q.Department !== department) return;

      const key = q.Department + '|' + q.Subject;
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          name: q.Subject,
          department: q.Department,
          source: "question-derived",
          questionCount: 0
        });
      }
      subjectMap.get(key).questionCount++;
    });

    return Array.from(subjectMap.values());
  } catch (error) {
    console.error("Error fetching question-derived subjects:", error);
    return [];
  }
};

/**
 * Get all subjects (merged standalone + question-derived)
 */
export const getAllSubjects = async (department = null) => {
  try {
    const [standaloneSubjects, questionDerivedSubjects] = await Promise.all([
      getStandaloneSubjects(department),
      getQuestionDerivedSubjects(department)
    ]);

    return mergeSubjects(standaloneSubjects, questionDerivedSubjects);
  } catch (error) {
    console.error("Error getting all subjects:", error);
    return [];
  }
};

/**
 * Get only standalone subjects (for admin management)
 */
export const getStandaloneSubjectsOnly = async (department = null) => {
  return await getStandaloneSubjects(department);
};

/**
 * Check if a subject name already exists in the given department
 */
export const checkSubjectExists = async (name, department) => {
  const subjects = await getAllSubjects(department);
  const normalizedInput = normalizeSubjectName(name);

  return subjects.some(subject =>
    normalizeSubjectName(subject.name) === normalizedInput
  );
};

/**
 * Create a new standalone subject
 */
export const createSubject = async (name, department, createdBy) => {
  // Validate inputs
  const nameError = validateSubjectName(name);
  if (nameError) throw new Error(nameError);

  if (!department?.trim()) {
    throw new Error("Department is required");
  }

  // Format the name
  const formattedName = toTitleCase(name.trim());

  // Check for duplicates
  const exists = await checkSubjectExists(formattedName, department);
  if (exists) {
    throw new Error(`Subject "${formattedName}" already exists in ${toTitleCase(department)}`);
  }

  // Create the subject
  const subjectData = {
    name: formattedName,
    department: department,
    isActive: true,
    createdBy: createdBy || "unknown",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    const docRef = await addDoc(collection(db, "subjects"), subjectData);
    return {
      id: docRef.id,
      ...subjectData,
      source: "standalone"
    };
  } catch (error) {
    console.error("Error creating subject:", error);
    throw new Error("Failed to create subject. Please try again.");
  }
};

/**
 * Update a standalone subject
 */
export const updateSubject = async (subjectId, updates) => {
  try {
    if (updates.name) {
      const nameError = validateSubjectName(updates.name);
      if (nameError) throw new Error(nameError);
      updates.name = toTitleCase(updates.name.trim());
    }

    const updateData = {
      ...updates,
      updatedAt: serverTimestamp()
    };

    await updateDoc(doc(db, "subjects", subjectId), updateData);
    return true;
  } catch (error) {
    console.error("Error updating subject:", error);
    throw new Error("Failed to update subject. Please try again.");
  }
};

/**
 * Delete a standalone subject
 */
export const deleteSubject = async (subjectId) => {
  try {
    await deleteDoc(doc(db, "subjects", subjectId));
    return true;
  } catch (error) {
    console.error("Error deleting subject:", error);
    throw new Error("Failed to delete subject. Please try again.");
  }
};

/**
 * Get unique departments from all subjects (standalone + question-derived)
 */
export const getAllDepartments = async () => {
  try {
    const subjects = await getAllSubjects();
    const departments = [...new Set(subjects.map(s => s.department).filter(Boolean))];
    return departments.sort();
  } catch (error) {
    console.error("Error getting departments:", error);
    return [];
  }
};

/**
 * Get subject statistics for admin dashboard
 */
export const getSubjectStats = async () => {
  try {
    const [standaloneSubjects, questionDerivedSubjects] = await Promise.all([
      getStandaloneSubjects(),
      getQuestionDerivedSubjects()
    ]);

    return {
      totalSubjects: standaloneSubjects.length + questionDerivedSubjects.length,
      standaloneCount: standaloneSubjects.length,
      questionDerivedCount: questionDerivedSubjects.length,
      departmentCount: [...new Set([
        ...standaloneSubjects.map(s => s.department),
        ...questionDerivedSubjects.map(s => s.department)
      ])].length
    };
  } catch (error) {
    console.error("Error getting subject stats:", error);
    return {
      totalSubjects: 0,
      standaloneCount: 0,
      questionDerivedCount: 0,
      departmentCount: 0
    };
  }
};