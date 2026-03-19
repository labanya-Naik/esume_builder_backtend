import express from "express";
import cors from "cors";
import { connectDatabase, getDbMode } from "./db.js";
import { config } from "./config.js";
import {
  addDownload,
  addShareRecord,
  createResume,
  deleteResume,
  getAppState,
  getFeatures,
  getResume,
  getShareHistory,
  listResumes,
  savePdfMeta,
  setFeatures,
  updateResume
} from "./storage.js";
import { computeAnalytics, createInitialResumePayload, validateResume } from "./resume.js";
import { addMinutes, formatDisplay, isExpired } from "./time.js";
import { generatePdf } from "./pdf.js";
import { sendResumeEmail, sendResumeWhatsApp } from "./share.js";

const app = express();
const serverStartedAt = new Date().toISOString();
const formAccessEndsAt = addMinutes(serverStartedAt, config.formAccessMinutes);

app.use(cors({ origin: config.clientUrl }));
app.use(express.json({ limit: "2mb" }));

app.get("/api/meta", (_req, res) => {
  res.json({
    status: "ok",
    dbMode: getDbMode(),
    serverStartedAt,
    formAccessEndsAt,
    formExpired: isExpired(formAccessEndsAt),
    features: getFeatures(),
    starterResume: createInitialResumePayload()
  });
});

app.get("/api/resumes", (_req, res) => {
  res.json(listResumes());
});

app.get("/api/resumes/:id", (req, res) => {
  const resume = getResume(req.params.id);
  if (!resume) return res.status(404).json({ message: "Resume not found." });
  return res.json({
    ...resume,
    shareHistory: getShareHistory(req.params.id),
    activityLogs: getAppState().activityLogs.filter((entry) => entry.resumeId === req.params.id)
  });
});

app.post("/api/resumes", (req, res) => {
  if (isExpired(formAccessEndsAt)) {
    return res.status(403).json({ message: "Resume submission time has expired." });
  }

  const { errors, analytics } = validateResume(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const resume = createResume(req.body, analytics);
  return res.status(201).json(resume);
});

app.put("/api/resumes/:id", (req, res) => {
  const { errors, analytics } = validateResume(req.body);
  if (errors.length) return res.status(400).json({ errors });
  const updated = updateResume(req.params.id, { data: req.body, analytics });
  if (!updated) return res.status(404).json({ message: "Resume not found." });
  return res.json(updated);
});

app.delete("/api/resumes/:id", (req, res) => {
  const deleted = deleteResume(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Resume not found." });
  return res.status(204).end();
});

app.post("/api/resumes/:id/pdf", async (req, res) => {
  const resume = getResume(req.params.id);
  if (!resume) return res.status(404).json({ message: "Resume not found." });

  const password = resume.data.personal?.dob;
  const features = getFeatures();

  if (!password) {
    return res.status(400).json({ message: "Date of birth is required for PDF password protection." });
  }

  const pdf = await generatePdf(resume, password, features.passwordProtection);
  const updated = savePdfMeta(req.params.id, pdf);
  return res.json({
    resume: updated,
    password,
    expiresAt: pdf.expiresAt,
    downloadUrl: `/api/download/${pdf.token}`
  });
});

app.get("/api/download/:token", (req, res) => {
  const state = getAppState();
  const resume = state.resumes.find((entry) => entry.pdf?.token === req.params.token);
  if (!resume?.pdf) return res.status(404).json({ message: "Invalid download link." });
  if (isExpired(resume.pdf.expiresAt)) {
    return res.status(410).json({ message: "This resume link has expired. Please generate again." });
  }
  addDownload(resume.id);
  return res.download(resume.pdf.filePath, resume.pdf.fileName);
});

app.post("/api/resumes/:id/share/email", async (req, res) => {
  const features = getFeatures();
  if (!features.email) return res.status(403).json({ message: "Email is disabled by admin." });
  const resume = getResume(req.params.id);
  if (!resume?.pdf) return res.status(400).json({ message: "Generate PDF before sharing." });
  const email = req.body.email || "";
  if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) return res.status(400).json({ message: "Invalid email format." });

  const absoluteDownloadUrl = `${config.publicBaseUrl}/api/download/${resume.pdf.token}`;
  const delivery = await sendResumeEmail({ to: email, resume, downloadUrl: absoluteDownloadUrl });
  const record = addShareRecord(req.params.id, "Email", email);

  return res.json({
    message: delivery.mode === "real" ? `Resume emailed to ${email}.` : delivery.message,
    password: resume.pdf.password,
    sharedAt: formatDisplay(record.timestamp),
    delivery
  });
});

app.post("/api/resumes/:id/share/whatsapp", async (req, res) => {
  const features = getFeatures();
  if (!features.whatsapp) return res.status(403).json({ message: "WhatsApp is disabled by admin." });
  const resume = getResume(req.params.id);
  if (!resume?.pdf) return res.status(400).json({ message: "Generate PDF before sharing." });
  const phone = req.body.phone || "";
  if (!phone.match(/^\+?[0-9\s-]{8,15}$/)) return res.status(400).json({ message: "Invalid phone format." });
  const existingWhatsApp = getShareHistory(req.params.id).find((item) => item.method === "WhatsApp");
  if (existingWhatsApp) return res.status(409).json({ message: "WhatsApp resend is disabled for this resume." });

  const absoluteDownloadUrl = `${config.publicBaseUrl}/api/download/${resume.pdf.token}`;
  const delivery = await sendResumeWhatsApp({ to: phone, resume, downloadUrl: absoluteDownloadUrl });
  const record = addShareRecord(req.params.id, "WhatsApp", phone);

  return res.json({
    message: delivery.mode === "real" ? `Resume sent on WhatsApp to ${phone}.` : delivery.message,
    password: resume.pdf.password,
    sharedAt: formatDisplay(record.timestamp),
    delivery
  });
});

app.get("/api/admin/dashboard", (_req, res) => {
  const state = getAppState();
  const resumes = state.resumes;
  res.json({
    features: state.features,
    resumes,
    activityLogs: state.activityLogs,
    shareHistory: state.shareHistory,
    totals: {
      resumes: resumes.length,
      downloads: resumes.reduce((sum, resume) => sum + resume.downloads, 0),
      shares: state.shareHistory.length
    }
  });
});

app.put("/api/admin/features", (req, res) => {
  res.json(setFeatures(req.body));
});

app.get("/api/admin/analytics-preview", (req, res) => {
  res.json(computeAnalytics(req.query));
});

await connectDatabase();

app.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
});
