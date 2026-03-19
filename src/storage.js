import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { addHours, nowIso } from "./time.js";
import { config } from "./config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const storageDir = path.join(__dirname, "..", "storage");
const storageFile = path.join(storageDir, "app-state.json");

const initialState = {
  meta: {
    createdAt: nowIso(),
    sequence: 1000
  },
  features: {
    download: true,
    print: true,
    email: true,
    whatsapp: true,
    passwordProtection: true
  },
  resumes: [],
  shareHistory: [],
  activityLogs: []
};

function ensureStorage() {
  if (!fs.existsSync(storageDir)) fs.mkdirSync(storageDir, { recursive: true });
  if (!fs.existsSync(storageFile)) fs.writeFileSync(storageFile, JSON.stringify(initialState, null, 2));
}

function readState() {
  ensureStorage();
  return JSON.parse(fs.readFileSync(storageFile, "utf8"));
}

function writeState(state) {
  ensureStorage();
  fs.writeFileSync(storageFile, JSON.stringify(state, null, 2));
}

function nextResumeNumber(state) {
  state.meta.sequence += 1;
  return `RES-${new Date().getFullYear()}-${state.meta.sequence}`;
}

export function getAppState() {
  return readState();
}

export function getFeatures() {
  return readState().features;
}

export function setFeatures(features) {
  const state = readState();
  state.features = { ...state.features, ...features };
  writeState(state);
  return state.features;
}

export function logActivity(resumeId, action, details = {}) {
  const state = readState();
  state.activityLogs.unshift({
    id: `LOG-${Date.now()}`,
    resumeId,
    action,
    details,
    timestamp: nowIso()
  });
  writeState(state);
}

export function createResume(data, analytics) {
  const state = readState();
  const timestamp = nowIso();
  const resume = {
    id: `resume-${Date.now()}`,
    resumeNumber: nextResumeNumber(state),
    data,
    analytics,
    downloads: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
    pdf: null
  };
  state.resumes.unshift(resume);
  writeState(state);
  logActivity(resume.id, "Resume created", { resumeNumber: resume.resumeNumber });
  return resume;
}

export function listResumes() {
  return readState().resumes;
}

export function getResume(id) {
  return readState().resumes.find((resume) => resume.id === id);
}

export function updateResume(id, updater) {
  const state = readState();
  const index = state.resumes.findIndex((resume) => resume.id === id);
  if (index === -1) return null;
  const next = {
    ...state.resumes[index],
    ...updater,
    updatedAt: nowIso()
  };
  state.resumes[index] = next;
  writeState(state);
  logActivity(id, "Resume updated", { resumeNumber: next.resumeNumber });
  return next;
}

export function deleteResume(id) {
  const state = readState();
  const resume = state.resumes.find((item) => item.id === id);
  if (!resume) return false;
  state.resumes = state.resumes.filter((item) => item.id !== id);
  writeState(state);
  logActivity(id, "Resume deleted", { resumeNumber: resume.resumeNumber });
  return true;
}

export function savePdfMeta(id, pdf) {
  const updated = updateResume(id, { pdf });
  logActivity(id, "PDF generated", { password: pdf.password });
  return updated;
}

export function addDownload(id) {
  const state = readState();
  const index = state.resumes.findIndex((resume) => resume.id === id);
  if (index === -1) return null;
  state.resumes[index].downloads += 1;
  writeState(state);
  logActivity(id, "Downloaded", { downloads: state.resumes[index].downloads });
  return state.resumes[index];
}

export function addShareRecord(id, method, recipient) {
  const state = readState();
  const record = {
    id: `SHARE-${Date.now()}`,
    resumeId: id,
    method,
    recipient,
    timestamp: nowIso()
  };
  state.shareHistory.unshift(record);
  writeState(state);
  logActivity(id, method === "Email" ? "Shared via Email" : "Shared via WhatsApp", { recipient });
  return record;
}

export function getShareHistory(id) {
  return readState().shareHistory.filter((entry) => entry.resumeId === id);
}

export function getActivityLogs(id) {
  return readState().activityLogs.filter((entry) => !id || entry.resumeId === id);
}

export function createDownloadMeta(fileName, password) {
  const token = `token-${Date.now()}`;
  return {
    token,
    fileName,
    password,
    generatedAt: nowIso(),
    expiresAt: addHours(nowIso(), config.downloadExpiryHours)
  };
}
