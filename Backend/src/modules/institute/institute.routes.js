import express from "express";
import * as controller from "./institute.controller.js";
import auth from "../../middlewares/auth.middleware.js";
import role from "../../middlewares/role.middleware.js";
import { uploadPyqPDF } from "../../middlewares/upload.middleware.js";

const router = express.Router();

// --- GET ROUTES ---
router.get("/teachers", auth, role(["INSTITUTE_ADMIN"]), controller.getTeachers);
router.get("/batches", auth, role(["INSTITUTE_ADMIN"]), controller.getBatches);
router.get("/pending-requests", auth, role(["INSTITUTE_ADMIN"]), controller.getPendingRequests);
router.get("/batch/:batchId/students", auth, role(["INSTITUTE_ADMIN"]), controller.getBatchStudents);
router.get("/syllabus", auth, role(["INSTITUTE_ADMIN"]), controller.getSyllabuses);

// --- POST ROUTES ---
router.post("/syllabus", auth, role(["INSTITUTE_ADMIN"]), controller.upsertSyllabus);
router.post("/create-teacher", auth, role(["INSTITUTE_ADMIN"]), controller.createTeacher);
router.post("/create-batch", auth, role(["INSTITUTE_ADMIN"]), controller.createBatch);
router.post("/approve-assign", auth, role(["INSTITUTE_ADMIN"]), controller.approveAndAssign);
router.post("/reject-delete" , auth , role(["INSTITUTE_ADMIN"]) , controller.rejectAndDelete); 
router.post("/assign-teacher", auth, role(["INSTITUTE_ADMIN"]), controller.assignTeacherToBatch);
router.post("/allocate-subjects", auth, role(["INSTITUTE_ADMIN"]), controller.allocateSubjects);
// --- REMOVAL & DELETE ROUTES ---
router.post("/remove-student-batch", auth, role(["INSTITUTE_ADMIN"]), controller.removeStudentFromBatch);
router.post("/remove-teacher-batch", auth, role(["INSTITUTE_ADMIN"]), controller.removeTeacherFromBatch);
router.delete("/batch/:id", auth, role(["INSTITUTE_ADMIN"]), controller.deleteBatch);
router.delete("/teacher/:id", auth, role(["INSTITUTE_ADMIN"]), controller.deleteTeacher);

// --- HSC PYQ PAPERS MANAGER ROUTES ---
router.get("/pyq-papers", auth, role(["INSTITUTE_ADMIN"]), controller.getHscPyqSections);
router.post("/pyq-papers/sections", auth, role(["INSTITUTE_ADMIN"]), controller.createHscPyqSection);
router.patch("/pyq-papers/sections/:sectionId", auth, role(["INSTITUTE_ADMIN"]), controller.renameHscPyqSection);
router.delete("/pyq-papers/sections/:sectionId", auth, role(["INSTITUTE_ADMIN"]), controller.deleteHscPyqSection);
router.post(
  "/pyq-papers/sections/:sectionId/upload",
  auth,
  role(["INSTITUTE_ADMIN"]),
  uploadPyqPDF.array("files", 20),
  controller.uploadHscPyqPapers
);
router.delete(
  "/pyq-papers/sections/:sectionId/papers/:paperId",
  auth,
  role(["INSTITUTE_ADMIN"]),
  controller.deleteHscPyqPaper
);

export default router;