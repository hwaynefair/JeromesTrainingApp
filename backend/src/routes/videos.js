const express = require("express");
const { body, validationResult } = require("express-validator");
const queue = require("../queue/queue");
const { getPublicUrl } = require("../storage/r2");
const { requireAuth } = require("../middleware/auth");
const prisma = require("../db/prisma");

const router = express.Router();

router.post(
  "/create",
  requireAuth,
  body("title").isLength({ min: 1 }),
  body("cloudStoragePath").isLength({ min: 1 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: "Validation error", details: errors.array() });
    }

    const { title, description, cloudStoragePath, isPublic = true, duration } = req.body;

    try {
      const video = await prisma.video.create({
        data: {
          title,
          description: description || null,
          cloudStoragePath,
          isPublic: Boolean(isPublic),
          duration: duration ? Number(duration) : null,
          uploadedById: req.user.id,
        },
      });

      return res.json({ video });
    } catch (error) {
      console.error("create video error:", error.message);
      return res.status(500).json({ error: "Failed to create video" });
    }
  }
);

router.post("/process", requireAuth, async (req, res) => {
  try {
    const { videoId } = req.body || {};
    if (!videoId) {
      return res.status(400).json({ error: "videoId is required" });
    }

    const video = await prisma.video.findUnique({ where: { id: videoId } });
    if (!video || video.uploadedById !== req.user.id) {
      return res.status(404).json({ error: "Video not found" });
    }

    const job = await queue.add("process-video", { videoId });
    return res.json({ jobId: job.id, status: job.status });
  } catch (error) {
    console.error("queue error:", error.message);
    return res.status(500).json({ error: "Failed to enqueue processing" });
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  try {
    const video = await prisma.video.findUnique({
      where: { id: req.params.id },
      include: {
        transcript: true,
        chapters: {
          orderBy: { order: "asc" },
          include: { questions: { orderBy: { order: "asc" } } },
        },
      },
    });

    if (!video) {
      return res.status(404).json({ error: "Video not found" });
    }
    if (!video.isPublic && video.uploadedById !== req.user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const progress = await prisma.userProgress.findUnique({
      where: { userId_videoId: { userId: req.user.id, videoId: video.id } },
    });

    const chapters = video.chapters.map((chapter) => ({
      ...chapter,
      questions: chapter.questions.map((q) => {
        let options = [];
        try {
          options = q.options ? JSON.parse(q.options) : [];
        } catch (error) {
          options = [];
        }
        return { ...q, options };
      }),
    }));

    const videoUrl = video.isPublic ? getPublicUrl(video.cloudStoragePath) : null;

    return res.json({
      ...video,
      videoUrl,
      chapters,
      progress,
    });
  } catch (error) {
    console.error("fetch video error:", error.message);
    return res.status(500).json({ error: "Failed to fetch video" });
  }
});

module.exports = router;
