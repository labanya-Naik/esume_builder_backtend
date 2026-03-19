import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    resumeNumber: { type: String, required: true, unique: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    analytics: { type: mongoose.Schema.Types.Mixed, required: true },
    downloads: { type: Number, default: 0 },
    pdf: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true }
  },
  { minimize: false }
);

export const ResumeModel = mongoose.models.Resume || mongoose.model("Resume", resumeSchema);
