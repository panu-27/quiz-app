import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import PyqPaperSection from "./pyqPaperSection.model.js";
import User from "../user/user.model.js";

const UPLOAD_SUBDIR = path.join("uploads", "pyq-papers");

const resolveInstituteId = async (user) => {
  if (user?.instituteId) return user.instituteId;
  const userId = user?.id || user?._id;
  if (!userId) throw new Error("Unauthorized");
  const dbUser = await User.findById(userId).select("instituteId").lean();
  if (!dbUser?.instituteId) throw new Error("Institute not associated with account");
  return dbUser.instituteId;
};

const formatFileSize = (bytes) => {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const removeLocalFile = (fileUrl) => {
  if (!fileUrl || !fileUrl.startsWith("/uploads/pyq-papers/")) return;
  try {
    const fileName = path.basename(fileUrl);
    const fullPath = path.join(process.cwd(), UPLOAD_SUBDIR, fileName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn("Could not remove PYQ paper file:", err.message);
  }
};

export const getHscPyqSections = async (user) => {
  const instituteId = await resolveInstituteId(user);
  const sections = await PyqPaperSection.find({
    instituteId,
    examType: "HSC",
  }).lean();

  // Sort newest/highest year first naturally (e.g. 2025, 2024, 2023...)
  return sections.sort((a, b) =>
    b.name.localeCompare(a.name, undefined, { numeric: true, sensitivity: "base" })
  );
};

export const createHscPyqSection = async (admin, { name }) => {
  const cleanName = (name || "").trim();
  if (!cleanName) throw new Error("Section name is required");

  const instituteId = await resolveInstituteId(admin);

  const existing = await PyqPaperSection.find({
    instituteId,
    examType: "HSC",
  })
    .select("name")
    .lean();

  const duplicate = existing.some(
    (sec) => sec.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Section "${cleanName}" already exists`);
  }

  return PyqPaperSection.create({
    instituteId,
    examType: "HSC",
    name: cleanName,
    papers: [],
  });
};

export const renameHscPyqSection = async (admin, sectionId, { name }) => {
  if (!mongoose.Types.ObjectId.isValid(sectionId)) {
    throw new Error("Invalid section ID");
  }
  const cleanName = (name || "").trim();
  if (!cleanName) throw new Error("Section name is required");

  const instituteId = await resolveInstituteId(admin);

  const existing = await PyqPaperSection.find({
    instituteId,
    examType: "HSC",
    _id: { $ne: sectionId },
  })
    .select("name")
    .lean();

  const duplicate = existing.some(
    (sec) => sec.name.trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`Section "${cleanName}" already exists`);
  }

  const updated = await PyqPaperSection.findOneAndUpdate(
    { _id: sectionId, instituteId, examType: "HSC" },
    { $set: { name: cleanName } },
    { new: true }
  );

  if (!updated) throw new Error("Section not found");
  return updated;
};

export const deleteHscPyqSection = async (admin, sectionId) => {
  if (!mongoose.Types.ObjectId.isValid(sectionId)) {
    throw new Error("Invalid section ID");
  }
  const instituteId = await resolveInstituteId(admin);

  const deleted = await PyqPaperSection.findOneAndDelete({
    _id: sectionId,
    instituteId,
    examType: "HSC",
  });

  if (!deleted) throw new Error("Section not found");

  for (const paper of deleted.papers || []) {
    removeLocalFile(paper.fileUrl);
  }

  return { message: "Section deleted", sectionId };
};

export const uploadHscPyqPapers = async (admin, sectionId, files, customTitles) => {
  if (!mongoose.Types.ObjectId.isValid(sectionId)) {
    throw new Error("Invalid section ID");
  }
  if (!files || files.length === 0) {
    throw new Error("Please select at least one PDF file");
  }

  const instituteId = await resolveInstituteId(admin);
  const section = await PyqPaperSection.findOne({
    _id: sectionId,
    instituteId,
    examType: "HSC",
  });

  if (!section) throw new Error("Section not found");

  const uploadDir = path.join(process.cwd(), UPLOAD_SUBDIR);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  let parsedTitles = [];
  if (Array.isArray(customTitles)) {
    parsedTitles = customTitles;
  } else if (typeof customTitles === "string" && customTitles.trim()) {
    try {
      const maybeArray = JSON.parse(customTitles);
      parsedTitles = Array.isArray(maybeArray) ? maybeArray : [customTitles];
    } catch {
      parsedTitles = [customTitles];
    }
  }

  const userId = admin?.id || admin?._id;

  files.forEach((file, index) => {
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${sanitizedName}`;
    const fullPath = path.join(uploadDir, uniqueName);
    fs.writeFileSync(fullPath, file.buffer);

    const rawCustomTitle = (parsedTitles[index] || "").trim();
    const fallbackTitle = file.originalname.replace(/\.pdf$/i, "").replace(/_/g, " ").trim();
    const title = rawCustomTitle || fallbackTitle || "Untitled Paper";

    section.papers.push({
      title,
      fileUrl: `/uploads/pyq-papers/${uniqueName}`,
      fileSize: formatFileSize(file.size),
      originalName: file.originalname,
      uploadedBy: userId,
    });
  });

  await section.save();
  return section;
};

export const deleteHscPyqPaper = async (admin, sectionId, paperId) => {
  if (
    !mongoose.Types.ObjectId.isValid(sectionId) ||
    !mongoose.Types.ObjectId.isValid(paperId)
  ) {
    throw new Error("Invalid section or paper ID");
  }

  const instituteId = await resolveInstituteId(admin);
  const section = await PyqPaperSection.findOne({
    _id: sectionId,
    instituteId,
    examType: "HSC",
  });

  if (!section) throw new Error("Section not found");

  const paper = section.papers.id(paperId);
  if (!paper) throw new Error("Paper not found");

  removeLocalFile(paper.fileUrl);
  section.papers.pull({ _id: paperId });
  await section.save();

  return section;
};
