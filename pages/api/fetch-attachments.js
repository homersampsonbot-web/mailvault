import Imap from "imap";
import { simpleParser } from "mailparser";

const IMAP_CONFIGS = {
  gmail: { host: "imap.gmail.com", port: 993, tls: true },
  yahoo: { host: "imap.mail.yahoo.com", port: 993, tls: true },
  outlook: { host: "imap.outlook.com", port: 993, tls: true },
  hotmail: { host: "imap.outlook.com", port: 993, tls: true },
  custom: null,
};

const IMAGE_TYPES = ["image/jpeg","image/png","image/gif","image/webp","image/bmp","image/tiff"];

function connectImap(config) {
  return new Promise((resolve, reject) => {
    const imap = new Imap({ ...config, tlsOptions: { rejectUnauthorized: false }, authTimeout: 15000, connTimeout: 15000 });
    imap.once("ready", () => resolve(imap));
    imap.once("error", reject);
    imap.connect();
  });
}

function openBox(imap, boxName = "INBOX") {
  return new Promise((resolve, reject) => {
    imap.openBox(boxName, true, (err, box) => { if (err) reject(err); else resolve(box); });
  });
}

function searchMessages(imap, criteria) {
  return new Promise((resolve, reject) => {
    imap.search(criteria, (err, uids) => { if (err) reject(err); else resolve(uids); });
  });
}

function fetchMessage(imap, uid) {
  return new Promise((resolve, reject) => {
    const fetch = imap.fetch(uid, { bodies: "", struct: true });
    let buffer = Buffer.alloc(0);
    fetch.on("message", (msg) => {
      msg.on("body", (stream) => {
        const chunks = [];
        stream.on("data", (chunk) => chunks.push(chunk));
        stream.on("end", () => { buffer = Buffer.concat(chunks); });
      });
    });
    fetch.once("end", () => resolve(buffer));
    fetch.once("error", reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { email, password, provider, customHost, customPort, folder = "INBOX", searchQuery, dateFrom, dateTo, maxEmails = 50 } = req.body;
  if (!email || !password || !provider) return res.status(400).json({ error: "Missing required fields" });

  let imapConfig;
  if (provider === "custom") {
    if (!customHost) return res.status(400).json({ error: "Custom host required" });
    imapConfig = { host: customHost, port: parseInt(customPort) || 993, tls: true };
  } else {
    imapConfig = IMAP_CONFIGS[provider];
    if (!imapConfig) return res.status(400).json({ error: "Unknown provider" });
  }

  let imap;
  try {
    imap = await connectImap({ ...imapConfig, user: email, password });
    await openBox(imap, folder);
    const criteria = ["ALL"];
    if (searchQuery) criteria.push(["OR", ["SUBJECT", searchQuery], ["FROM", searchQuery]]);
    if (dateFrom) criteria.push(["SINCE", new Date(dateFrom)]);
    if (dateTo) criteria.push(["BEFORE", new Date(dateTo)]);
    let uids = await searchMessages(imap, criteria);
    uids = uids.slice(-Math.min(uids.length, parseInt(maxEmails))).reverse();
    const results = [];
    for (const uid of uids) {
      try {
        const rawEmail = await fetchMessage(imap, uid);
        if (!rawEmail.length) continue;
        const parsed = await simpleParser(rawEmail);
        const imageAttachments = (parsed.attachments || []).filter(att =>
          IMAGE_TYPES.includes(att.contentType?.toLowerCase()) ||
          /\.(jpg|jpeg|png|gif|webp|bmp|tiff)$/i.test(att.filename || "")
        );
        if (imageAttachments.length === 0) continue;
        results.push({
          uid,
          subject: parsed.subject || "(No Subject)",
          from: parsed.from?.text || "Unknown",
          date: parsed.date?.toISOString() || null,
          attachments: imageAttachments.map(att => ({
            filename: att.filename || "image.jpg",
            contentType: att.contentType,
            size: att.size,
            data: att.content?.toString("base64"),
          })),
        });
      } catch (e) {}
    }
    imap.end();
    return res.status(200).json({ success: true, emails: results, total: results.length });
  } catch (err) {
    if (imap) try { imap.end(); } catch (e) {}
    return res.status(500).json({ error: err.message || "Connection failed" });
  }
}
