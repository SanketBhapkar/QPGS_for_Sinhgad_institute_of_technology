import { useState, useRef } from "react";
import { extractTextFromFile } from "./syllabusAI.utils";

const card = {
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "16px",
  backdropFilter: "blur(16px)",
};

/**
 * Step 1: Syllabus Upload
 * Supports: PDF, DOCX, TXT drag-drop/browse — or paste into textarea
 * Emits: onTextReady(extractedText)
 */
export default function SyllabusUploader({ onTextReady }) {
  const [mode,       setMode]       = useState("upload");   // "upload" | "paste"
  const [dragOver,   setDragOver]   = useState(false);
  const [fileName,   setFileName]   = useState("");
  const [extracting, setExtracting] = useState(false);
  const [error,      setError]      = useState("");
  const [preview,    setPreview]    = useState("");          // extracted text
  const [pasted,     setPasted]     = useState("");          // paste mode text
  const fileRef = useRef(null);

  const MAX_BYTES = 5 * 1024 * 1024;

  const handleFile = async (file) => {
    if (!file) return;

    setError("");
    setPreview("");

    if (file.size > MAX_BYTES) {
      setError("File too large. Maximum size is 5 MB.");
      return;
    }

    const ext = file.name.split(".").pop().toLowerCase();
    if (!["pdf", "docx", "txt"].includes(ext)) {
      setError("Unsupported format. Please upload a PDF, DOCX, or TXT file.");
      return;
    }

    setFileName(file.name);
    setExtracting(true);

    try {
      const text = await extractTextFromFile(file);
      setPreview(text);
    } catch (e) {
      setError(e.message || "Failed to extract text. Please try another file.");
      setFileName("");
    } finally {
      setExtracting(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleConfirmUpload = () => {
    if (preview.trim().length < 50) {
      setError("Extracted text is too short. Please check the file.");
      return;
    }
    onTextReady(preview.trim());
  };

  const handleConfirmPaste = () => {
    if (pasted.trim().length < 50) {
      setError("Please enter at least 50 characters of syllabus content.");
      return;
    }
    onTextReady(pasted.trim());
  };

  const clear = () => {
    setFileName(""); setPreview(""); setPasted(""); setError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div style={{ ...card, padding: "28px" }}>

      {/* Mode tabs */}
      <div style={{ display: "flex", gap: "6px", marginBottom: "24px", background: "rgba(255,255,255,0.04)", borderRadius: "10px", padding: "4px", width: "fit-content" }}>
        {[["upload", "📄 Upload File"], ["paste", "📋 Paste Text"]].map(([m, label]) => (
          <button
            key={m}
            onClick={() => { setMode(m); clear(); }}
            style={{
              padding: "8px 20px", borderRadius: "7px", border: "none",
              fontSize: "13px", fontWeight: "600", cursor: "pointer",
              background: mode === m ? "linear-gradient(135deg,#4f46e5,#7c3aed)" : "transparent",
              color: mode === m ? "#fff" : "#64748b",
              boxShadow: mode === m ? "0 2px 10px rgba(99,102,241,0.35)" : "none",
              transition: "all 0.15s",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "upload" ? (
        <>
          {/* Drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => !preview && fileRef.current?.click()}
            style={{
              border: `2px dashed ${dragOver ? "rgba(99,102,241,0.8)" : preview ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.15)"}`,
              borderRadius: "12px",
              padding: "36px 24px",
              textAlign: "center",
              background: dragOver ? "rgba(99,102,241,0.07)" : preview ? "rgba(34,197,94,0.04)" : "transparent",
              cursor: preview ? "default" : "pointer",
              transition: "all 0.2s",
            }}
          >
            <div style={{ fontSize: "36px", marginBottom: "10px" }}>
              {extracting ? "⏳" : preview ? "✅" : "☁️"}
            </div>
            <p style={{ color: "#e2e8f0", fontSize: "15px", fontWeight: "600", margin: "0 0 4px" }}>
              {extracting
                ? "Extracting text…"
                : preview
                ? <span style={{ color: "#4ade80" }}>📄 {fileName}</span>
                : fileName
                ? <span style={{ color: "#a5b4fc" }}>📄 {fileName}</span>
                : "Drag & drop your syllabus here"}
            </p>
            <p style={{ color: "#475569", fontSize: "13px", margin: "0 0 16px" }}>
              {preview ? `${preview.length.toLocaleString()} characters extracted` : "Supports PDF, DOCX, TXT · Max 5 MB"}
            </p>
            {!preview && (
              <button
                onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}
                style={{ padding: "8px 20px", background: "rgba(99,102,241,0.2)", border: "1px solid rgba(99,102,241,0.4)", borderRadius: "8px", color: "#a5b4fc", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
              >
                Browse File
              </button>
            )}
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" onChange={e => handleFile(e.target.files[0])} style={{ display: "none" }} />
          </div>

          {/* Text preview */}
          {preview && (
            <div style={{ marginTop: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <p style={{ margin: 0, fontSize: "12px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                  Extracted Text Preview
                </p>
                <button onClick={clear} style={{ padding: "4px 12px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "6px", color: "#fca5a5", fontSize: "12px", cursor: "pointer" }}>
                  ✕ Clear
                </button>
              </div>
              <div style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "10px", padding: "14px 16px", maxHeight: "180px", overflowY: "auto", fontSize: "12.5px", color: "#94a3b8", lineHeight: 1.7, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {preview.slice(0, 1200)}{preview.length > 1200 ? "\n\n… (showing first 1200 chars)" : ""}
              </div>
              <button
                onClick={handleConfirmUpload}
                style={{ marginTop: "16px", padding: "12px 32px", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: "pointer", boxShadow: "0 4px 18px rgba(99,102,241,0.4)" }}
              >
                Use This Syllabus →
              </button>
            </div>
          )}
        </>
      ) : (
        /* Paste mode */
        <div>
          <p style={{ margin: "0 0 10px", fontSize: "13px", color: "#94a3b8" }}>
            Paste your syllabus content below. The more detail you provide, the better the questions.
          </p>
          <textarea
            value={pasted}
            onChange={e => { setPasted(e.target.value); setError(""); }}
            placeholder="Paste syllabus text here... e.g., Unit 1: Introduction to Social Computing&#10;Topics: Social networks, graph theory, centrality measures..."
            rows={12}
            style={{ width: "100%", padding: "14px 16px", background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", color: "#e2e8f0", fontSize: "13px", outline: "none", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit", lineHeight: 1.7 }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px" }}>
            <span style={{ fontSize: "12px", color: "#475569" }}>
              {pasted.length.toLocaleString()} characters
            </span>
            <button
              onClick={handleConfirmPaste}
              disabled={pasted.trim().length < 50}
              style={{ padding: "12px 32px", background: pasted.trim().length < 50 ? "rgba(99,102,241,0.3)" : "linear-gradient(135deg,#4f46e5,#7c3aed)", border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: "700", cursor: pasted.trim().length < 50 ? "not-allowed" : "pointer", boxShadow: pasted.trim().length < 50 ? "none" : "0 4px 18px rgba(99,102,241,0.4)" }}
            >
              Use This Syllabus →
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div style={{ marginTop: "14px", padding: "10px 16px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "9px", fontSize: "13px", color: "#fca5a5" }}>
          ⚠ {error}
        </div>
      )}
    </div>
  );
}
