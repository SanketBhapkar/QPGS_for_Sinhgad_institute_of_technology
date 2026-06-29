import { useState } from "react";
import { collection, doc, writeBatch, Timestamp } from "firebase/firestore";
import { db } from "../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { generateQuestionsAI, exportToExcel } from "./syllabusAI.utils";
import SyllabusUploader    from "./SyllabusUploader";
import GenerationControls  from "./GenerationControls";
import QuestionEditor      from "./QuestionEditor";

// ─────────────────── shared card style ───────────────────────────────────────
const card = {
  background:    "rgba(255,255,255,0.04)",
  border:        "1px solid rgba(255,255,255,0.1)",
  borderRadius:  "16px",
  backdropFilter:"blur(16px)",
  boxShadow:     "0 8px 32px rgba(0,0,0,0.3)",
};

// ─────────────────── step constants ──────────────────────────────────────────
const STEPS = [
  { num: 1, label: "Upload Syllabus", icon: "📄" },
  { num: 2, label: "Configure AI",    icon: "⚙️" },
  { num: 3, label: "Edit & Export",   icon: "✏️" },
];

// ─────────────────── main page ───────────────────────────────────────────────
export default function SyllabusAI() {
  const me = useAuth();

  const [step,        setStep]        = useState(1);
  const [syllabusText,setSyllabusText]= useState("");
  const [questions,   setQuestions]   = useState([]);
  const [generating,  setGenerating]  = useState(false);
  const [genError,    setGenError]    = useState("");
  const [submitting,  setSubmitting]  = useState(false);
  const [submitDone,  setSubmitDone]  = useState(null);  // { count }

  // ── Step 1 done ─────────────────────────────────────────────────────────
  const handleTextReady = (text) => {
    setSyllabusText(text);
    setStep(2);
  };

  // ── Step 2 done: call AI ────────────────────────────────────────────────
  const handleGenerate = async (params) => {
    setGenerating(true);
    setGenError("");
    try {
      const qs = await generateQuestionsAI({ ...params, syllabusText });
      setQuestions(qs);
      setStep(3);
    } catch (e) {
      console.error("AI generation failed:", e);
      setGenError(e.message || "Generation failed. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  // ── Download Excel ──────────────────────────────────────────────────────
  const handleDownload = () => {
    if (!questions.length) return;
    const subject = questions[0]?.Subject || "questions";
    exportToExcel(questions, `${subject.replace(/\s+/g, "_")}_AI_Questions.xlsx`);
  };

  // ── Submit selected for HOD review ─────────────────────────────────────
  const handleSubmitSelected = async (selectedQuestions) => {
    if (!selectedQuestions.length) return;
    setSubmitting(true);
    try {
      const colRef = collection(db, "questionRequests");
      const batches = [];
      let batch = writeBatch(db);
      let count = 0;

      for (const q of selectedQuestions) {
        const ref = doc(colRef);
        batch.set(ref, {
          question:        q.Question?.trim()       || "",
          subject:         q.Subject?.trim()        || "",
          department:      q.Department?.trim()     || "",
          semester:        String(q.Semester)       || "",
          marks:           Number(q.Marks)          || 0,
          "Level of que":  q["Level of que"]        || "Medium",
          unit:            q.Unit?.trim()           || "",
          source:          "ai_syllabus",
          status:          "pending",
          submittedBy:     me.uid,
          submittedByName: me.name || q["Teacher Name"] || "",
          submittedAt:     Timestamp.now(),
          reviewedBy:      "",
          reviewNote:      "",
          reviewedAt:      null,
        });
        count++;
        if (count % 499 === 0) { batches.push(batch); batch = writeBatch(db); }
      }
      if (count % 499 !== 0) batches.push(batch);
      await Promise.all(batches.map(b => b.commit()));

      setSubmitDone({ count });
    } catch (e) {
      console.error("Submit failed:", e);
      alert("Submission failed. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep(1); setSyllabusText(""); setQuestions([]);
    setGenError(""); setSubmitDone(null);
  };

  // me guard
  if (me.loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: "32px", height: "32px", border: "3px solid rgba(99,102,241,0.3)", borderTop: "3px solid #6366f1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", padding: "36px 32px", fontFamily: "'Inter','Segoe UI',system-ui,sans-serif", color: "#e2e8f0", position: "relative" }}>

      {/* Background glow */}
      <div style={{ position: "fixed", top: "-10%", right: "-5%", width: "450px", height: "450px", background: "radial-gradient(circle,rgba(124,58,237,0.1) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "10%", left: "-5%", width: "350px", height: "350px", background: "radial-gradient(circle,rgba(99,102,241,0.07) 0%,transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: "960px", margin: "0 auto" }}>

        {/* ── Header ── */}
        <div style={{ marginBottom: "30px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
            <div style={{ width: "42px", height: "42px", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", borderRadius: "11px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px", boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}>
              🧠
            </div>
            <div>
              <h1 style={{ fontSize: "24px", fontWeight: "800", color: "#f1f5f9", margin: 0, lineHeight: 1 }}>AI from Syllabus</h1>
              <p style={{ color: "#64748b", fontSize: "13px", margin: "4px 0 0" }}>Upload syllabus → Get AI-generated questions → Download or submit for review</p>
            </div>
          </div>
        </div>

        {/* ── Step indicator ── */}
        <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: "28px" }}>
          {STEPS.map((s, i) => {
            const done    = step > s.num;
            const active  = step === s.num;
            return (
              <div key={s.num} style={{ display: "flex", alignItems: "center", flex: i < STEPS.length - 1 ? 1 : 0 }}>
                <div
                  onClick={() => done && setStep(s.num)}
                  style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 14px", borderRadius: "10px", cursor: done ? "pointer" : "default",
                    background: active ? "rgba(99,102,241,0.2)" : done ? "rgba(99,102,241,0.07)" : "rgba(255,255,255,0.02)",
                    border: `1px solid ${active ? "rgba(99,102,241,0.5)" : done ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.07)"}`,
                    transition: "all 0.2s", whiteSpace: "nowrap",
                  }}
                >
                  <div style={{ width: "24px", height: "24px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "800",
                    background: done ? "rgba(74,222,128,0.2)" : active ? "linear-gradient(135deg,#4f46e5,#7c3aed)" : "rgba(255,255,255,0.05)",
                    color: done ? "#4ade80" : active ? "#fff" : "#475569",
                    border: done ? "1px solid rgba(74,222,128,0.4)" : "none",
                  }}>
                    {done ? "✓" : s.num}
                  </div>
                  <span style={{ fontSize: "13px", fontWeight: active ? "700" : "500", color: active ? "#c4b5fd" : done ? "#94a3b8" : "#475569" }}>
                    {s.icon} {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div style={{ flex: 1, height: "1px", background: done ? "rgba(99,102,241,0.3)" : "rgba(255,255,255,0.07)", margin: "0 4px" }} />
                )}
              </div>
            );
          })}
        </div>

        {/* ── Success screen ── */}
        {submitDone ? (
          <div style={{ ...card, padding: "48px 32px", textAlign: "center" }}>
            <div style={{ fontSize: "56px", marginBottom: "16px" }}>🎉</div>
            <h2 style={{ fontSize: "22px", fontWeight: "800", color: "#f1f5f9", margin: "0 0 8px" }}>
              {submitDone.count} Question{submitDone.count !== 1 ? "s" : ""} Submitted!
            </h2>
            <p style={{ color: "#94a3b8", margin: "0 0 8px" }}>
              Your questions have been sent to your HOD/Admin for review.
            </p>
            <p style={{ color: "#64748b", fontSize: "13px", margin: "0 0 30px" }}>
              Track the status in <strong style={{ color: "#a5b4fc" }}>My Submissions</strong>.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                onClick={reset}
                style={{ padding: "12px 28px", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: "pointer", boxShadow: "0 4px 18px rgba(99,102,241,0.4)" }}
              >
                Generate More Questions
              </button>
              <button
                onClick={() => setSubmitDone(null)}
                style={{ padding: "12px 28px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", color: "#94a3b8", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}
              >
                Back to Editor
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ── Step 1: Upload ── */}
            {step === 1 && (
              <div>
                <SectionLabel num={1} title="Upload Your Syllabus" subtitle="Provide the syllabus content — AI will generate questions from it." />
                <SyllabusUploader onTextReady={handleTextReady} />
              </div>
            )}

            {/* ── Step 2: Configure ── */}
            {step === 2 && (
              <div>
                <SectionLabel num={2} title="Configure AI Generation" subtitle="Fill in subject details and set your difficulty preferences." />

                {/* Syllabus summary chip */}
                <div style={{ ...card, padding: "12px 18px", marginBottom: "18px", display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ fontSize: "20px" }}>📄</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: "12px", color: "#64748b" }}>Syllabus loaded</p>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#a5b4fc", fontWeight: "600" }}>{syllabusText.length.toLocaleString()} characters</p>
                  </div>
                  <button onClick={() => setStep(1)} style={{ padding: "6px 14px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "7px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>
                    Change
                  </button>
                </div>

                {genError && (
                  <div style={{ padding: "12px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", fontSize: "13px", color: "#fca5a5", marginBottom: "16px" }}>
                    ⚠ {genError}
                  </div>
                )}

                <GenerationControls me={me} onGenerate={handleGenerate} generating={generating} />
              </div>
            )}

            {/* ── Step 3: Edit & Export ── */}
            {step === 3 && questions.length > 0 && (
              <div>
                <SectionLabel num={3} title="Review & Edit Questions" subtitle="Edit any question, then download the Excel or submit selected for HOD review." />

                {/* Re-generate option */}
                <div style={{ ...card, padding: "12px 18px", marginBottom: "18px", display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ fontSize: "20px" }}>🔄</span>
                  <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8", flex: 1 }}>
                    Not satisfied? Go back and tweak the parameters.
                  </p>
                  <button onClick={() => setStep(2)} style={{ padding: "6px 14px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "7px", color: "#94a3b8", fontSize: "12px", cursor: "pointer" }}>
                    Regenerate
                  </button>
                </div>

                <div style={{ ...card, padding: "22px" }}>
                  <QuestionEditor
                    questions={questions}
                    setQuestions={setQuestions}
                    onDownload={handleDownload}
                    onSubmitSelected={handleSubmitSelected}
                    submitting={submitting}
                  />
                </div>
              </div>
            )}
          </>
        )}

      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function SectionLabel({ num, title, subtitle }) {
  return (
    <div style={{ marginBottom: "18px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
        <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "22px", height: "22px", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", borderRadius: "50%", fontSize: "11px", fontWeight: "800", color: "#fff" }}>{num}</span>
        <h2 style={{ margin: 0, fontSize: "17px", fontWeight: "800", color: "#f1f5f9" }}>{title}</h2>
      </div>
      <p style={{ margin: "0 0 0 32px", fontSize: "13px", color: "#64748b" }}>{subtitle}</p>
    </div>
  );
}
