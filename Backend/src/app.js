import express from "express";
import cors from "cors";
import path from "path";

import authRoutes from "./modules/auth/auth.routes.js";
import superRoutes from "./modules/super/super.routes.js";
import instituteRoutes from "./modules/institute/institute.routes.js";
import teacherRoutes from "./modules/teacher/teacher.routes.js";
import studentRoutes from "./modules/student/student.routes.js";
import pdfRoutes from "./modules/pdf/pdf.routes.js";
import bankQuestionRoutes from "./modules/questionBank/bankQuestions.routes.js";
import leaderboardRoutes from "./modules/leaderboard/leaderboard.route.js";
import pyqRoutes from "./modules/pyq/pyq.routes.js";
import quizRoutes from "./modules/quiz/quiz.routes.js";
import noticeRoutes from "./modules/notice/notice.routes.js";

const app = express();

const ALLOWED_ORIGINS = [
  // Capacitor Android
  "http://localhost",
  "https://localhost",

  "http://localhost:5173",   // Vite dev server
  "http://localhost:5174",   // Vite dev server alternate
  "http://localhost:5175",   // Vite dev server alternate
  "http://localhost:4173",   // Vite preview
  "http://localhost:3000",   // fallback dev
  "http://localhost:5000",   // ← Electron interceptor sets Origin to this (the backend URL itself)
  "https://nexus-brave.vercel.app",
  "https://targetcoachingclasses.tech",
  "https://www.targetcoachingclasses.tech",  // ← add this line
  "https://quiz-app-oabs.onrender.com", // Electron interceptor spoofs this origin
  "https://api.pranavzinjad.in", // added our main deployed backend URL to allowed origins

  // Production: add your deployed frontend URL here
  // "https://your-frontend.vercel.app",
];

app.use(cors({
  origin: (origin, callback) => {
    // No origin = Electron file:// or same-origin request → allow
    if (!origin || origin === "null") return callback(null, true);
    // Allow any localhost port during development
    if (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:")) {
      return callback(null, true);
    }
    // Known origins → allow
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    // Everything else → block
    return callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "authorization", "x-requested-with", "Accept"],
}));
//helo little update
// ✅ FIX HERE
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ limit: "1mb", extended: true }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.get("/", (req, res) => res.send("API running 🚀"));
app.get("/api/app/min-version", (req, res) => res.json({ minVersion: Number(process.env.MIN_APP_VERSION) || 1 }));

app.use("/api/auth", authRoutes);
app.use("/api/super", superRoutes);
app.use("/api/institute", instituteRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/pyq", pyqRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/pdf", pdfRoutes);
app.use("/api/bankQuestion", bankQuestionRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/notices", noticeRoutes);




app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: err.message || "Internal Server Error" });
});

export default app;