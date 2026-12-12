import multer from "multer";

const storage = multer.memoryStorage();

export const uploadPDF = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      cb(new Error("Only PDF files allowed"));
    }
    cb(null, true);
  },
});

export const uploadPyqPDF = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      (file.originalname && file.originalname.toLowerCase().endsWith(".pdf"));
    if (!isPdf) {
      return cb(new Error("Only PDF files are allowed"), false);
    }
    return cb(null, true);
  },
});
