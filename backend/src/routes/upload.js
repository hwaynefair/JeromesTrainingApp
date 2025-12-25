const express = require("express");
const { createMultipartUpload, getPresignedPartUrl, completeMultipartUpload } = require("../storage/r2");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.post("/multipart/initiate", requireAuth, async (req, res) => {
  try {
    const { fileName, isPublic = true } = req.body || {};
    if (!fileName) {
      return res.status(400).json({ error: "fileName is required" });
    }

    const { uploadId, key } = await createMultipartUpload(fileName, isPublic);
    return res.json({ uploadId, key });
  } catch (error) {
    console.error("initiate multipart error:", error.message);
    return res.status(500).json({ error: "Failed to initiate multipart upload" });
  }
});

router.post("/multipart/part", requireAuth, async (req, res) => {
  try {
    const { key, uploadId, partNumber } = req.body || {};
    if (!key || !uploadId || !partNumber) {
      return res.status(400).json({ error: "key, uploadId, partNumber are required" });
    }

    const presignedUrl = await getPresignedPartUrl(key, uploadId, Number(partNumber));
    return res.json({ presignedUrl });
  } catch (error) {
    console.error("multipart part error:", error.message);
    return res.status(500).json({ error: "Failed to create part URL" });
  }
});

router.post("/multipart/complete", requireAuth, async (req, res) => {
  try {
    const { key, uploadId, parts } = req.body || {};
    if (!key || !uploadId || !Array.isArray(parts) || parts.length === 0) {
      return res.status(400).json({ error: "key, uploadId, parts are required" });
    }

    await completeMultipartUpload(key, uploadId, parts);
    return res.json({ ok: true });
  } catch (error) {
    console.error("multipart complete error:", error.message);
    return res.status(500).json({ error: "Failed to complete multipart upload" });
  }
});

module.exports = router;
