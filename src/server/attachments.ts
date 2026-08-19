import { randomUUID } from "node:crypto";
import path from "node:path";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { addAttachment } from "@/server/repository";
import { runDirectory } from "@/server/paths";
import type { AttachmentRecord } from "@/lib/analysis-types";

export const MAX_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const allowedExtensions = new Set([".pdf", ".txt", ".md", ".csv"]);

function safeBaseName(name: string) {
  return path
    .basename(name)
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "attachment";
}

export function validateFiles(files: File[]) {
  if (files.length > MAX_ATTACHMENTS) throw new Error(`Attach no more than ${MAX_ATTACHMENTS} files`);
  for (const file of files) {
    const extension = path.extname(file.name).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      throw new Error(`${file.name}: only PDF, TXT, Markdown, and CSV files are supported`);
    }
    if (file.size > MAX_ATTACHMENT_BYTES) throw new Error(`${file.name}: file exceeds 25 MB`);
    if (file.size === 0) throw new Error(`${file.name}: file is empty`);
  }
}

async function extractPdf(buffer: Buffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean)
      .join(" ");
    pages.push(`--- Page ${pageNumber} ---\n${text}`);
  }
  return pages.join("\n\n");
}

export async function saveAttachments(analysisId: string, files: File[]) {
  validateFiles(files);
  const sourceDir = path.join(runDirectory(analysisId), "sources");
  await mkdir(sourceDir, { recursive: true });
  const cliNames: string[] = [];

  for (const file of files) {
    const id = randomUUID();
    const cleaned = safeBaseName(file.name);
    const storedName = `${id}-${cleaned}`;
    const storedPath = path.join(sourceDir, storedName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(storedPath, buffer, { flag: "wx" });

    let extractedPath: string | null = null;
    let cliName = storedName;
    if (path.extname(cleaned).toLowerCase() === ".pdf") {
      const text = await extractPdf(buffer);
      extractedPath = `${storedPath}.extracted.txt`;
      await writeFile(extractedPath, text, { flag: "wx" });
      cliName = `${storedName}.extracted.txt`;
    }

    await addAttachment({
      id,
      analysisId,
      originalName: file.name,
      storedPath,
      extractedPath,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      createdAt: new Date().toISOString(),
    });
    cliNames.push(cliName);
  }
  return cliNames;
}

export async function copyAttachmentsForRetry(analysisId: string, files: AttachmentRecord[]) {
  const sourceDir = path.join(runDirectory(analysisId), "sources");
  await mkdir(sourceDir, { recursive: true });
  for (const file of files) {
    const id = randomUUID();
    const storedName = `${id}-${safeBaseName(file.originalName)}`;
    const storedPath = path.join(sourceDir, storedName);
    await copyFile(file.storedPath, storedPath);
    let extractedPath: string | null = null;
    if (file.extractedPath) {
      extractedPath = `${storedPath}.extracted.txt`;
      await copyFile(file.extractedPath, extractedPath);
    }
    await addAttachment({
      id,
      analysisId,
      originalName: file.originalName,
      storedPath,
      extractedPath,
      mimeType: file.mimeType,
      size: file.size,
      createdAt: new Date().toISOString(),
    });
  }
}
