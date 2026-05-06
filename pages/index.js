import { useState } from "react";
import Head from "next/head";

const PROVIDERS = [
  { value: "gmail", label: "Gmail", hint: "Use App Password (myaccount.google.com → Security → App Passwords)" },
  { value: "yahoo", label: "Yahoo Mail", hint: "Use App Password (account.yahoo.com → Security → App Passwords)" },
  { value: "outlook", label: "Outlook / Hotmail", hint: "Use your regular password or App Password if 2FA enabled" },
  { value: "custom", label: "Custom IMAP", hint: "Enter your mail server details below" },
];

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function downloadImage(data, filename, contentType) {
  const link = document.createElement("a");
  link.href = "data:" + contentType + ";base64," + data;
  link.download = filename;
  link.click();
}

function downloadAll(emails) {
  emails.forEach(email => {
    email.attachments.forEach(att => {
      if (att.data) downloadImage(att.data, att.filename, att.contentType);
    });
  });
}

export default function Home() {
  const [form, setForm] = useState({ email: "", password: "", provider: "gmail", customHost: "", customPort: "993", folder: "INBOX", searchQuery: "", dateFrom: "", dateTo: "", maxEmails: "50" });
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [view, setView] = useState("grid");
  const [activeGroup, setActiveGroup] = useState("all");

  const provider = PROVIDERS.find(p => p.value === form.provider);
  const update = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async () => {
    setError(""); setResults(null); setLoading(true);
    try {
      const res = await fetch("/api/fetch-attachments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Unknown error");
      setResults(data.emails);
      setActiveGroup("all");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const totalImages = results?.reduce((acc, e) => acc + e.attachments.length, 0) || 0;
  const groups = results ? ["all", ...new Set(results.map(e => e.from))] : [];
  const filtered = results ? (activeGroup === "all" ? results : results.filter(e => e.from === activeGroup)) : [];

  return (
    <>
      <Head>
        <title>MailVault</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />
      </Head>
      <style>{`
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--ink:#0f0e0c;--paper:#f5f2ec;--cream:#ede9e0;--gold:#c8a84b;--gold-light:#e8d49a;--rust:#b84c2a;--muted:#7a7166;--border:#d4cfc6;--shadow:rgba(15,14,12,0.12)}
        body{background:var(--paper);color:var(--ink);font-family:"DM Sans",sans-serif;min-height:100vh}
        .header{background:var(--ink);color:var(--paper);padding:20px 40px;display:flex;align-items:center;gap:16px;border-bottom:3px solid var(--gold)}
        .header h1{font-family:"DM Serif Display",serif;font-size:26px}
        .header p{font-size:13px;color:var(--gold-light);margin-left:auto;font-family:"DM Mono",monospace}
        .container{max-width:1100px;margin:0 auto;padding:40px 24px}
        .card{background:white;border:1px solid var(--border);border-radius:12px;padding:32px;box-shadow:0 2px 12px var(--shadow);margin-bottom:32px}
        .card-title{font-family:"DM Serif Display",serif;font-size:20px;margin-bottom:24px}
        .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
        .grid-3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px}
        .field{display:flex;flex-direction:column;gap:6px}
        label{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.8px;color:var(--muted);font-family:"DM Mono",monospace}
        input,select{background:var(--paper);border:1.5px solid var(--border);border-radius:8px;padding:10px 14px;font-size:14px;font-family:"DM Sans",sans-serif;color:var(--ink);outline:none;width:100%}
        input:focus,select:focus{border-color:var(--gold);background:white}
        .hint{font-size:11px;color:var(--muted);margin-bottom:20px;padding:10px 14px;background:#fffbf0;border:1px solid #e8d49a;border-radius:8px}
        .provider-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px}
        .tab{padding:8px 18px;border-radius:100px;border:1.5px solid var(--border);background:white;font-size:13px;font-weight:500;cursor:pointer;font-family:"DM Sans",sans-serif}
        .tab.active{background:var(--ink);color:var(--paper);border-color:var(--ink)}
        .btn{padding:14px 28px;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;border:none;font-family:"DM Sans",sans-serif;display:inline-flex;align-items:center;gap:8px}
        .btn-primary{background:var(--ink);color:var(--paper);width:100%;justify-content:center;margin-top:8px}
        .btn-primary:disabled{opacity:0.5;cursor:not-allowed}
        .btn-sm{padding:7px 14px;font-size:12px;font-weight:600;border-radius:6px;background:var(--cream);color:var(--ink);border:1px solid var(--border);cursor:pointer;font-family:"DM Sans",sans-serif}
        .btn-gold{background:var(--gold);color:white;border-color:var(--gold)}
        .error-box{background:#fff0ed;border:1.5px solid var(--rust);border-radius:8px;padding:14px 18px;font-size:14px;color:var(--rust);margin-bottom:24px}
        .stats-row{display:flex;gap:24px;align-items:center;margin-bottom:24px;flex-wrap:wrap}
        .stat{font-size:13px;color:var(--muted)}
        .stat strong{font-size:22px;font-family:"DM Serif Display",serif;color:var(--ink);display:block}
        .group-scroll{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;flex:1;margin-bottom:20px}
        .group-pill{padding:6px 14px;border-radius:100px;border:1.5px solid var(--border);background:white;font-size:12px;cursor:pointer;white-space:nowrap;font-family:"DM Sans",sans-serif;font-weight:500}
        .group-pill.active{background:var(--gold);color:white;border-color:var(--gold)}
        .email-grid{display:flex;flex-direction:column;gap:24px}
        .email-block{border:1px solid var(--border);border-radius:10px;overflow:hidden;background:white}
        .email-header{padding:14px 18px;background:var(--cream);border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px;flex-wrap:wrap}
        .email-from{font-weight:600;font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .email-subject{font-size:12px;color:var(--muted);flex:2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .email-date{font-size:11px;font-family:"DM Mono",monospace;color:var(--muted);white-space:nowrap}
        .image-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;padding:16px}
        .image-card{border:1.5px solid var(--border);border-radius:8px;overflow:hidden;cursor:pointer;background:var(--paper)}
        .image-thumb{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:var(--cream)}
        .image-info{padding:8px;font-size:11px;color:var(--muted);font-family:"DM Mono",monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .list-table{width:100%;border-collapse:collapse}
        .list-table th{font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:var(--muted);font-family:"DM Mono",monospace;padding:10px 14px;text-align:left;border-bottom:1px solid var(--border);background:var(--cream)}
        .list-table td{padding:10px 14px;font-size:13px;border-bottom:1px solid var(--cream);vertical-align:middle}
        .list-thumb{width:40px;height:40px;object-fit:cover;border-radius:4px;border:1px solid var(--border);cursor:pointer}
        .empty{text-align:center;padding:60px 20px;color:var(--muted);font-size:15px}
        .lightbox{position:fixed;inset:0;background:rgba(15,14,12,0.92);display:flex;align-items:center;justify-content:center;z-index:1000;padding:24px}
        .lightbox-inner{max-width:90vw;max-height:90vh;display:flex;flex-direction:column;align-items:center;gap:16px}
        .lightbox img{max-width:85vw;max-height:75vh;object-fit:contain;border-radius:8px}
        .lightbox-meta{color:rgba(255,255,255,0.7);font-size:13px;font-family:"DM Mono",monospace;text-align:center}
        .lightbox-actions{display:flex;gap:10px}
        .lightbox-close{position:fixed;top:20px;right:24px;font-size:28px;color:white;cursor:pointer;background:none;border:none}
        .spinner{display:inline-block;width:18px;height:18px;border:2.5px solid rgba(255,255,255,0.3);border-top-color:white;border-radius:50%;animation:spin 0.7s linear infinite}
        .divider{height:1px;background:var(--border);margin:20px 0}
        .section-label{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--muted);font-family:"DM Mono",monospace;margin-bottom:12px}
        @keyframes spin{to{transform:rotate(360deg)}}
        @media(max-width:640px){.grid-2,.grid-3{grid-template-columns:1fr}.header{padding:16px 20px}.container{padding:24px 16px}.card{padding:20px}}
      `}</style>

      <header className="header">
        <span style={{fontSize:28}}>📬</span>
        <h1>MailVault</h1>
        <p>Image Attachment Organizer</p>
      </header>

      <div className="container">
        <div className="card">
          <div className="card-title">⚙️ Connection</div>
          <div className="section-label">Email Provider</div>
          <div className="provider-tabs">
            {PROVIDERS.map(p => (
              <button key={p.value} className={"tab" + (form.provider === p.value ? " active" : "")} onClick={() => setForm(f => ({ ...f, provider: p.value }))}>{p.label}</button>
            ))}
          </div>
          {provider && <div className="hint">🔑 {provider.hint}</div>}
          <div className="grid-2" style={{marginBottom:16}}>
            <div className="field"><label>Email Address</label><input type="email" placeholder="you@example.com" value={form.email} onChange={update("email")} /></div>
            <div className="field"><label>Password / App Password</label><input type="password" placeholder="••••••••••••" value={form.password} onChange={update("password")} /></div>
          </div>
          {form.provider === "custom" && (
            <div className="grid-2" style={{marginBottom:16}}>
              <div className="field"><label>IMAP Host</label><input type="text" placeholder="imap.yourmail.com" value={form.customHost} onChange={update("customHost")} /></div>
              <div className="field"><label>Port</label><input type="number" placeholder="993" value={form.customPort} onChange={update("customPort")} /></div>
            </div>
          )}
          <div className="divider" />
          <div className="section-label">Search Options</div>
          <div className="grid-3">
            <div className="field"><label>Folder</label><input type="text" placeholder="INBOX" value={form.folder} onChange={update("folder")} /></div>
            <div className="field"><label>Search (subject / sender)</label><input type="text" placeholder="e.g. receipts, photos" value={form.searchQuery} onChange={update("searchQuery")} /></div>
            <div className="field"><label>Max Emails to Scan</label><select value={form.maxEmails} onChange={update("maxEmails")}><option value="25">25 emails</option><option value="50">50 emails</option><option value="100">100 emails</option><option value="200">200 emails</option></select></div>
            <div className="field"><label>Date From</label><input type="date" value={form.dateFrom} onChange={update("dateFrom")} /></div>
            <div className="field"><label>Date To</label><input type="date" value={form.dateTo} onChange={update("dateTo")} /></div>
          </div>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={loading || !form.email || !form.password}>
            {loading ? <><span className="spinner" /> Scanning Emails…</> : "🔍 Scan for Image Attachments"}
          </button>
        </div>

        {error && <div className="error-box"><strong>Connection Error:</strong> {error}<div style={{marginTop:8,fontSize:12}}>Common fixes: Enable IMAP in your email settings · Generate an App Password · Check your email/password</div></div>}

        {results !== null && (
          <div className="card">
            <div className="stats-row">
              <div className="stat"><strong>{results.length}</strong>Emails with images</div>
              <div className="stat"><strong>{totalImages}</strong>Total images</div>
              {totalImages > 0 && <button className="btn btn-sm btn-gold" style={{marginLeft:"auto"}} onClick={() => downloadAll(results)}>⬇ Download All</button>}
            </div>
            {results.length === 0 ? (
              <div className="empty"><div style={{fontSize:48,marginBottom:12}}>🗂️</div>No emails with image attachments found.</div>
            ) : (
              <>
                <div className="group-scroll">
                  {groups.map(g => (
                    <button key={g} className={"group-pill" + (activeGroup === g ? " active" : "")} onClick={() => setActiveGroup(g)}>
                      {g === "all" ? "All Senders (" + results.length + ")" : g}
                    </button>
                  ))}
                </div>
                <div className="email-grid">
                  {filtered.map(email => (
                    <div key={email.uid} className="email-block">
                      <div className="email-header">
                        <span className="email-from">{email.from}</span>
                        <span className="email-subject">{email.subject}</span>
                        <span className="email-date">{formatDate(email.date)}</span>
                        <span style={{fontSize:12,color:"var(--muted)"}}>{email.attachments.length} img</span>
                      </div>
                      <div className="image-grid">
                        {email.attachments.map((att, i) => (
                          <div key={i} className="image-card" onClick={() => setSelectedImage({ ...att, email })}>
                            <img src={"data:" + att.contentType + ";base64," + att.data} alt={att.filename} className="image-thumb" />
                            <div className="image-info" title={att.filename}>{att.filename}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {selectedImage && (
        <div className="lightbox" onClick={() => setSelectedImage(null)}>
          <button className="lightbox-close" onClick={() => setSelectedImage(null)}>✕</button>
          <div className="lightbox-inner" onClick={e => e.stopPropagation()}>
            <img src={"data:" + selectedImage.contentType + ";base64," + selectedImage.data} alt={selectedImage.filename} />
            <div className="lightbox-meta">{selectedImage.filename} · {formatBytes(selectedImage.size)}<br />From: {selectedImage.email.from} · {formatDate(selectedImage.email.date)}</div>
            <div className="lightbox-actions">
              <button className="btn btn-sm btn-gold" onClick={() => downloadImage(selectedImage.data, selectedImage.filename, selectedImage.contentType)}>⬇ Download</button>
              <button className="btn btn-sm" onClick={() => setSelectedImage(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
