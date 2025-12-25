const express = require("express");
const prisma = require("../db/prisma");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/:videoId", requireAuth, async (req, res) => {
  try {
    const progress = await prisma.userProgress.findUnique({
      where: { userId_videoId: { userId: req.user.id, videoId: req.params.videoId } },
    });

    return res.json({ progress });
  } catch (error) {
    console.error("progress get error:", error.message);
    return res.status(500).json({ error: "Failed to fetch progress" });
  }
});

router.post("/update", requireAuth, async (req, res) => {
  try {
    const { videoId, currentChapterId, completed } = req.body || {};
    if (!videoId) {
      return res.status(400).json({ error: "videoId is required" });
    }

    const existing = await prisma.userProgress.findUnique({
      where: { userId_videoId: { userId: req.user.id, videoId } },
    });

    const data = {
      currentChapterId: currentChapterId || existing?.currentChapterId || null,
      completed: typeof completed === "boolean" ? completed : existing?.completed || false,
      completedAt:
        typeof completed === "boolean" && completed ? new Date() : existing?.completedAt || null,
      lastAccessedAt: new Date(),
    };

    const progress = existing
      ? await prisma.userProgress.update({ where: { id: existing.id }, data })
      : await prisma.userProgress.create({
          data: {
            userId: req.user.id,
            videoId,
            ...data,
          },
        });

    return res.json({ progress });
  } catch (error) {
    console.error("progress update error:", error.message);
    return res.status(500).json({ error: "Failed to update progress" });
  }
});

module.exports = router;
