import * as service from "./student.service.js";
import * as pyqPapersService from "../institute/pyqPapers.service.js";
import Test from "../test/test.model.js";
import TestAttempt from "../test/testAttempt.model.js";
import Leaderboard from "../test/leaderboard.model.js";

export const getMyTests = async (req, res) => {
  try {
    const tests = await service.getMyTests(req.user);
    res.json(tests);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const getProfile = async (req, res) => {
  try {
    const profile = await service.getProfile(req.user.id, req.query.clientDate);
    res.json(profile);
  } catch (err) {
    res.status(404).json({ message: err.message });
  }
};

export const recordVisit = async (req, res) => {
  try {
    const { clientDate } = req.body;
    const userId = req.user?.id || req.user?._id;
    const result = await service.recordVisit(userId, clientDate);
    res.json({
      success: true,
      message: "Streak visit recorded successfully",
      ...result
    });
  } catch (err) {
    console.error("recordVisit controller error:", err.message);
    res.status(400).json({ success: false, message: err.message });
  }
};

export const changeClass = async (req, res) => {
  try {
    const result = await service.changeClass(req.user.id, req.body.className);
    res.json({ message: "Class updated successfully", ...result });
  } catch (err) {
    console.error("changeClass controller error:", err.message);
    res.status(400).json({ message: err.message });
  }
};

export const getActiveClasses = async (req, res) => {
  try {
    const activeClasses = await service.getActiveClasses(req.user);
    res.json(activeClasses);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const startAttempt = async (req, res) => {
  try {
    const { testId } = req.params;
    const attempt = await service.startAttempt(req.user, testId);
    const test = await Test.findById(testId).select("title").lean();

    const now = Date.now();
    const startedAt = new Date(attempt.startedAt).getTime();
    let elapsedSeconds = Math.floor((now - startedAt) / 1000);

    const blockTimers = {};
    attempt.blocks.forEach((b, i) => {
      const key = `block${i + 1}`;
      const blockTotalSeconds = (b.duration || 0) * 60;

      if (elapsedSeconds <= 0) {
        blockTimers[key] = blockTotalSeconds;
      } else if (elapsedSeconds >= blockTotalSeconds) {
        blockTimers[key] = 0;
        elapsedSeconds -= blockTotalSeconds;
      } else {
        blockTimers[key] = blockTotalSeconds - elapsedSeconds;
        elapsedSeconds = 0;
      }
    });

    res.json({
      blocks: attempt.blocks,
      testTitle: test?.title || "Assessment",
      blockTimers
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const submitTest = async (req, res) => {
  try {
    const { testId } = req.params;
    const { answers, timeTaken, isFinal } = req.body;
    const result = await service.submitTest(req.user, testId, { answers, timeTaken, isFinal });
    res.json(result);
  } catch (err) {
    console.error("Submit Controller Error:", err.message);
    res.status(400).json({ message: err.message });
  }
};

export const getMyHistory = async (req, res) => {
  try {
    const studentId = req.user.id;

    const attempts = await TestAttempt.find({ studentId, status: "completed" })
      .populate("testId", "title examType duration")
      .sort({ createdAt: -1 })
      .lean();

    const historyMap = attempts.reduce((acc, attempt) => {
      if (!attempt.testId) return acc;
      const tId = attempt.testId._id.toString();
      if (!acc[tId]) {
        acc[tId] = {
          _id: tId,
          testDetails: {
            title:    attempt.testId.title?.trim() || "Untitled Test",
            examType: attempt.testId.examType,
            duration: attempt.testId.duration
          },
          attempts: []
        };
      }
      acc[tId].attempts.push({
        _id:           attempt._id,
        attemptNumber: attempt.attemptNumber,
        score:         attempt.totalScore,
        totalCorrect:  attempt.totalCorrect,
        totalWrong:    attempt.totalWrong,
        submittedAt:   attempt.submittedAt || attempt.createdAt
      });
      return acc;
    }, {});

    res.json(Object.values(historyMap));
  } catch (err) {
    console.error("HISTORY_FETCH_ERROR:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};

export const getAttemptAnalysis = async (req, res) => {
  try {
    const { testId, attemptNumber } = req.params;
    const userId = req.user.id;

    const attempt = await TestAttempt.findOne({
      testId, studentId: userId,
      attemptNumber: parseInt(attemptNumber),
      status: "completed"
    }).lean();

    if (!attempt)
      return res.status(404).json({ message: "Analysis is only available for completed attempts." });

    const test = await Test.findById(testId).select("title markingScheme").lean();
    if (!test) return res.status(404).json({ message: "Test not found" });

    const higherCount = await Leaderboard.countDocuments({
      testId,
      $or: [
        { score: { $gt: attempt.totalScore } },
        { score: attempt.totalScore, timeTaken: { $lt: attempt.timeTaken } }
      ]
    });
    const rank = higherCount + 1;

    let totalMaxScore = 0;
    const groupedAnalysis = [];

    attempt.blocks.forEach(block => {
      block.sections.forEach(section => {
        const subjectRule = test.markingScheme.subjectWise?.find(
          s => s.subjectId?.toString() === section.subject?.toString()
        ) || { correctMarks: test.markingScheme.defaultCorrect || 1 };

        const maxSubjectScore = section.numQuestions * subjectRule.correctMarks;
        totalMaxScore += maxSubjectScore;

        groupedAnalysis.push({
          subjectName: section.subjectName,
          score:       section.score,
          maxScore:    maxSubjectScore,
          correct:     section.correct,
          wrong:       section.wrong,
          unattempted: section.unattempted,
          questions:   section.questions.map(q => ({
            questionText:   q.questionText,
            options:        q.options.map(opt => typeof opt === "string" ? opt : (opt.text || "")),
            correctAnswer:  q.correctAnswer,
            selectedOption: q.chosenOption === -1 ? null : q.chosenOption,
            isCorrect:      q.chosenOption !== -1 && q.chosenOption === q.correctAnswer,
            explanation:    q.explanation || null
          }))
        });
      });
    });

    res.json({
      testTitle:        test.title,
      overallScore:     attempt.totalScore,
      totalMaxScore,
      rank,
      totalCorrect:     attempt.totalCorrect,
      totalWrong:       attempt.totalWrong,
      totalUnattempted: attempt.totalUnattempted,
      groupedAnalysis
    });
  } catch (err) {
    console.error("ANALYSIS_ERROR:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};

/* ── KEY FIX: pass req.query so service can filter by subjectId/chapterId/category ── */
export const getMyLibrary = async (req, res) => {
  try {
    const library = await service.getMyLibrary(req.user, req.query);
    res.json(library);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const getMySyllabus = async (req, res) => {
  try {
    const syllabus = await service.getMySyllabus(req.user);
    res.json(syllabus || null);
  } catch (err) {
    console.error("Error in getMySyllabus:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};

export const updateAvatar = async (req, res) => {
  try {
    if (!req.file || !req.file.path)
      return res.status(400).json({ message: "File upload to cloud failed" });

    const updatedUser = await service.updateProfilePic(req.user.id, req.file.path);
    res.json({
      success:    true,
      message:    "Profile picture updated successfully",
      profilePic: updatedUser.profilePic
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getAllTestsWithAttempts = async (req, res) => {
  try {
    const data = await service.getAllTestsWithAttempts(req.user);
    res.json(data);
  } catch (err) {
    console.error("Error in getAllTestsWithAttempts:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};

export const getTestInfo = async (req, res) => {
  try {
    const { testId } = req.params;
    const test = await Test.findById(testId)
      .populate("teacherId", "name")
      .select("title duration markingScheme blocks teacherId examType sets metadata")
      .lean();

    if (!test) return res.status(404).json({ message: "Test not found" });

    // Compute max score & total questions
    const ms = test.markingScheme || {};
    const defaultCorrect = ms.defaultCorrect ?? 1;

    const subjectWiseMap = {};
    for (const sw of ms.subjectWise || []) {
      if (sw.subjectId)
        subjectWiseMap[sw.subjectId.toString()] = sw.correctMarks ?? defaultCorrect;
    }

    let sourceBlocks = test.blocks || [];
    if (test.metadata?.distribution === "4 Sets" && test.sets) {
      const setKeys = Object.keys(test.sets);
      if (setKeys.length > 0) {
        sourceBlocks = test.sets[setKeys[0]] || [];
      }
    }

    let maxScore = 0;
    let totalQuestions = 0;
    for (const block of sourceBlocks) {
      for (const sec of block.sections || []) {
        const numQ = sec.numQuestions || (sec.questions ? sec.questions.length : 0);
        const marks = sec.subject
          ? (subjectWiseMap[sec.subject.toString()] ?? defaultCorrect)
          : defaultCorrect;
        
        maxScore += numQ * marks;
        totalQuestions += numQ;
      }
    }

    res.json({
      title: test.title,
      duration: test.duration,
      author: test.teacherId?.name || "Target Coaching",
      maxScore,
      totalQuestions,
      examType: test.examType
    });
  } catch (err) {
    console.error("Error in getTestInfo:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};

export const getHscPyqPapers = async (req, res) => {
  try {
    const sections = await pyqPapersService.getHscPyqSections(req.user);
    res.json(sections);
  } catch (err) {
    console.error("Error in getHscPyqPapers:", err);
    res.status(400).json({ message: err.message });
  }
};