import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { fileURLToPath } from "url";
import { createDownloadMeta } from "./storage.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const generatedDir = path.join(__dirname, "..", "storage", "generated");

if (!fs.existsSync(generatedDir)) {
  fs.mkdirSync(generatedDir, { recursive: true });
}

function writeSection(doc, title, body) {
  doc.moveDown(0.8).fontSize(14).fillColor("#0f172a").text(title, { underline: true });
  doc.moveDown(0.3).fontSize(10).fillColor("#334155").text(body || "-", { lineGap: 2 });
}

function imageBufferFromDataUrl(dataUrl = "") {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
  if (!match) return null;
  return Buffer.from(match[2], "base64");
}

export async function generatePdf(resume, password, withPasswordProtection) {
  const fileName = `${resume.resumeNumber}.pdf`;
  const filePath = path.join(generatedDir, fileName);
  const pdfMeta = createDownloadMeta(fileName, password);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      bufferPages: true,
      info: {
        Title: `${resume.data.personal.fullName} Resume`
      },
      ...(withPasswordProtection
        ? {
            userPassword: password,
            ownerPassword: `${password}-owner`,
            permissions: {
              printing: "highResolution",
              modifying: false,
              copying: true,
              annotating: false
            }
          }
        : {})
    });

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const imageBuffer = imageBufferFromDataUrl(resume.data.personal.profilePicture);
    if (imageBuffer) {
      doc.image(imageBuffer, 450, 35, { fit: [90, 90], align: "right", valign: "top" });
    }

    doc.fontSize(22).fillColor("#0f172a").text(resume.data.personal.fullName || "Unnamed Candidate", 40, 40, { width: 380 });
    doc.fontSize(12).fillColor("#475569").text(resume.data.personal.headline || "", { width: 380 });
    doc.text([resume.data.personal.email, resume.data.personal.phone, resume.data.personal.location].filter(Boolean).join(" | "), { width: 380 });

    writeSection(doc, "Professional Summary", resume.data.summary);
    writeSection(doc, "Skills", (resume.data.skills || []).join(", "));
    writeSection(
      doc,
      "Experience",
      (resume.data.experience || [])
        .map((item) => `${item.role} at ${item.company} (${item.startDate} - ${item.endDate})\n${(item.highlights || []).join("\n")}`)
        .join("\n\n")
    );
    if (doc.y > 620) doc.addPage();
    writeSection(
      doc,
      "Education",
      (resume.data.education || [])
        .map((item) => `${item.degree} - ${item.institution} (${item.startDate} - ${item.endDate})\n${item.details || ""}`)
        .join("\n\n")
    );
    writeSection(
      doc,
      "Projects",
      (resume.data.projects || []).map((item) => `${item.name}\n${item.description}\n${item.link || ""}`).join("\n\n")
    );
    writeSection(doc, "Certifications", (resume.data.certifications || []).join("\n"));

    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  return { ...pdfMeta, filePath };
}
