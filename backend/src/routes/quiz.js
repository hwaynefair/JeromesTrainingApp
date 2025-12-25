const express = require("express");
const prisma = require("../db/prisma");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.post("/submit", requireAuth, async (req, res) => {
  try {
    const { chapterId, answers } = req.body || {};
    if (!chapterId || !Array.isArray(answers)) {
      return res.status(400).json({ error: "chapterId and answers are required" });
    }

    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { questions: { orderBy: { order: "asc" } } },
    });

    if (!chapter) {
      return res.status(404).json({ error: "Chapter not found" });
    }

    const totalQuestions = chapter.questions.length;
    let correctCount = 0;

    for (let i = 0; i < Math.min(answers.length, totalQuestions); i += 1) {
      if (Number(answers[i]) === chapter.questions[i].correctAnswer) {
        correctCount += 1;
      }
    }

    const score = totalQuestions === 0 ? 0 : (correctCount / totalQuestions) * 100;
    const passed = score >= 90;

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: req.user.id,
        chapterId,
        answers: JSON.stringify(answers),
        score,
        passed,
      },
    });

    return res.json({
      attempt,
      correctCount,
      totalQuestions,
      score,
      passed,
    });
  } catch (error) {
    console.error("quiz submit error:", error.message);
    return res.status(500).json({ error: "Failed to submit quiz" });
  }
});

module.exports = router;
