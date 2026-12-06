"use client";

import { useRef, useState } from "react";
import type { AnalysisResult } from "@/lib/analysis/types";
import { AnalysisResultView } from "@/components/analysis-result";

interface ScanResponse { ok: boolean; analysis?: AnalysisResult; saved?: boolean; analysisId?: string | null; saveNotice?: string; error?: { message?: string }; extracted?: { sender: string; recipient: string; replyTo: string; subject: string; date: string | null; attachments: Array<{ filename: string | null; contentType: string; sizeBytes: number | null }>; warnings: string[] } }

export function EmailScanner() {
  const [mode, setMode] = useState<"text" | "file">("text");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [response, setResponse] = useState<ScanResponse | null>(null);
  const [shareUrls, setShareUrls] = useState(false);
  const [allowMl, setAllowMl] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function selectFile(selected: File | undefined) {
    setError(""); setResponse(null);
    if (!selected) { setFile(null); return; }
    if (!selected.name.toLowerCase().endsWith(".eml")) { setFile(null); setError("Choose an .eml file."); return; }
    if (selected.size > 2 * 1024 * 1024) { setFile(null); setError("The EML file must be 2 MB or smaller."); return; }
    if (selected.size === 0) { setFile(null); setError("The selected EML file is empty."); return; }
    setFile(selected);
  }

  function sendFile(): Promise<ScanResponse> {
    return new Promise((resolve, reject) => {
      const data = new FormData(); data.set("file", file!);
      data.set("shareUrlsWithProviders", String(shareUrls)); data.set("allowMlProcessing", String(allowMl));
      const xhr = new XMLHttpRequest(); xhr.open("POST", "/api/analyze/email/upload");
      xhr.upload.onprogress = (event) => { if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100)); };
      xhr.onload = () => { try { resolve(JSON.parse(xhr.responseText) as ScanResponse); } catch { reject(new Error("Server returned an unreadable response.")); } };
      xhr.onerror = () => reject(new Error("The upload could not reach the server.")); xhr.send(data);
    });
  }

  async function analyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setResponse(null); setProgress(0);
    try {
      let result: ScanResponse;
      if (mode === "file") {
        if (!file) throw new Error("Choose an EML file first.");
        result = await sendFile();
      } else {
        const form = new FormData(event.currentTarget);
        const payload = Object.fromEntries(["sender", "recipient", "replyTo", "subject", "body", "rawHeaders"].map((name) => [name, String(form.get(name) || "")]));
        const response = await fetch("/api/analyze/email/text", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, shareUrlsWithProviders: shareUrls, allowMlProcessing: allowMl }) });
        result = await response.json() as ScanResponse;
      }
      if (!result.ok || !result.analysis) throw new Error(result.error?.message || "The analysis could not be completed.");
      setResponse(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The analysis could not be completed."); }
    finally { setBusy(false); }
  }

  return <div className="scanner-layout">
    <form className="scanner-card" onSubmit={analyze}>
      <div className="scanner-mode" role="group" aria-label="Email input mode">
        <button id="email-text-tab" type="button" aria-controls="email-text-panel" aria-pressed={mode === "text"} className={mode === "text" ? "selected" : ""} onClick={() => { setMode("text"); setResponse(null); }}>Paste email</button>
        <button id="email-file-tab" type="button" aria-controls="email-file-panel" aria-pressed={mode === "file"} className={mode === "file" ? "selected" : ""} onClick={() => { setMode("file"); setResponse(null); }}>Upload EML</button>
      </div>
      {mode === "text" ? <div className="scanner-fields" id="email-text-panel" role="tabpanel" aria-labelledby="email-text-tab">
        <div className="field-grid"><label>From <input name="sender" type="email" maxLength={320} placeholder="sender@example.com" autoComplete="off" /></label><label>Reply-To <input name="replyTo" maxLength={320} placeholder="Optional" autoComplete="off" /></label></div>
        <label>To <input name="recipient" maxLength={320} placeholder="Optional recipient" autoComplete="off" /></label>
        <label>Subject <input name="subject" maxLength={998} placeholder="Message subject" autoComplete="off" /></label>
        <label>Message body <textarea name="body" required minLength={1} maxLength={200000} rows={10} placeholder="Paste the plain text of the email here. Do not include attachments." /></label>
        <details className="optional-headers"><summary>Include raw email headers (optional)</summary><label>Raw headers <textarea name="rawHeaders" maxLength={20000} rows={5} placeholder="Authentication-Results: mx.example.org; spf=pass ..." /></label><small>Provided headers can be forged. They are treated as unverified unless your trusted gateway is configured by the deployment administrator.</small></details>
      </div> : <div className={`upload-dropzone${dragging ? " dragging" : ""}`} id="email-file-panel" role="tabpanel" aria-labelledby="email-file-tab" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0]); }}>
        <input ref={fileRef} className="visually-hidden" type="file" accept=".eml,message/rfc822,application/octet-stream,text/plain" aria-label="Choose an EML file" onChange={(event) => selectFile(event.currentTarget.files?.[0])} />
        <span className="upload-symbol">EML</span><b>{file?.name || "Drop an email file here"}</b><p>{file ? `${(file.size / 1024).toFixed(1)} KB · content is parsed in memory and not saved` : "Upload a .eml file up to 2 MB. Attachments are listed as metadata and never opened."}</p>
        <button className="button button-secondary" type="button" onClick={() => fileRef.current?.click()}>Choose EML file</button>
        {busy && progress > 0 && <progress max={100} value={progress} aria-label="Upload progress">{progress}%</progress>}
      </div>}
      <fieldset className="consent-options"><legend>Optional external checks</legend>
        <label><input type="checkbox" checked={shareUrls} onChange={(event) => setShareUrls(event.target.checked)} /> Share up to 3 extracted public URLs with configured reputation providers <small>Only URLs are sent. Message text is not shared. A URL can contain private identifiers or tokens; review the message before opting in.</small></label>
        <label><input type="checkbox" checked={allowMl} onChange={(event) => setAllowMl(event.target.checked)} /> Send the message subject and body to the configured ML service <small>This sends the pasted message text to the ML endpoint set by your administrator. Leave unchecked to keep analysis local.</small></label>
      </fieldset>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-primary scanner-submit" type="submit" disabled={busy || (mode === "file" && !file)}>{busy ? `Analyzing${mode === "file" && progress > 0 ? ` · ${progress}%` : "…"}` : "Analyze email"}</button>
      <p className="scanner-note">Never open links from a suspicious message. Analysis is heuristic and cannot guarantee safety.</p>
    </form>
    {response?.extracted && <section className="extracted-card"><h2>Extracted message details</h2><dl><dt>From</dt><dd>{response.extracted.sender || "Not present"}</dd><dt>To</dt><dd>{response.extracted.recipient || "Not present"}</dd><dt>Reply-To</dt><dd>{response.extracted.replyTo || "Not present"}</dd><dt>Subject</dt><dd>{response.extracted.subject || "Not present"}</dd><dt>Date</dt><dd>{response.extracted.date || "Not present"}</dd><dt>Attachments</dt><dd>{response.extracted.attachments.length ? response.extracted.attachments.map((item, index) => <span className="attachment-meta" key={`${item.filename || "attachment"}-${index}`}>{item.filename || "Unnamed attachment"} · {item.contentType} · {item.sizeBytes ?? "unknown"} bytes · not opened</span>) : "No attachments found"}</dd></dl>{response.extracted.warnings.map((warning) => <p className="quiet-empty" key={warning}>{warning}</p>)}</section>}
    {response?.analysis && <AnalysisResultView result={response.analysis} saved={Boolean(response.saved)} analysisId={response.analysisId} saveNotice={response.saveNotice} />}
  </div>;
}

