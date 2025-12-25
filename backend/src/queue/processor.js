const prisma = require("../db/prisma");
const { getObjectBuffer } = require("../storage/r2");
const { callAnthropicJSON, callOpenAIJSON, transcribeAudioVerbose } = require("../ai/llm");
const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const ffmpegPath = require("ffmpeg-static");

function runFfmpeg(args) {
  if (!ffmpegPath) {
    throw new Error("ffmpeg binary not available");
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) {
        resolve(stderr);
      } else {
        reject(new Error(`ffmpeg failed (${code}): ${stderr}`));
      }
    });
  });
}

function getMediaDuration(filePath) {
  if (!ffmpegPath) {
    throw new Error("ffmpeg binary not available");
  }

  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath, ["-i", filePath], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });
    proc.on("close", () => {
      resolve(parseDurationFromFfmpeg(stderr));
    });
  });
}

function parseDurationFromFfmpeg(stderrText) {
  const match = stderrText.match(/Duration: (\\d+):(\\d+):(\\d+\\.\\d+)/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  return hours * 3600 + minutes * 60 + seconds;
}

async function transcribeInChunks(videoBuffer, baseName) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "jta-"));
  try {
    const videoPath = path.join(tempDir, `${baseName}.mp4`);
    const audioPath = path.join(tempDir, "audio.mp3");
    const segmentPattern = path.join(tempDir, "chunk_%03d.mp3");

    await fs.writeFile(videoPath, videoBuffer);
    const durationSeconds = await getMediaDuration(videoPath);

    await runFfmpeg(["-y", "-i", videoPath, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", audioPath]);
    await runFfmpeg([
      "-y",
      "-i",
      audioPath,
      "-f",
      "segment",
      "-segment_time",
      "300",
      "-reset_timestamps",
      "1",
      segmentPattern,
    ]);

    const files = (await fs.readdir(tempDir))
      .filter((file) => file.startsWith("chunk_") && file.endsWith(".mp3"))
      .sort();

    if (!files.length) {
      throw new Error("No audio chunks generated");
    }

    let offset = 0;
    const words = [];
    const transcripts = [];

    for (const file of files) {
      const chunkPath = path.join(tempDir, file);
      const chunkDuration = await getMediaDuration(chunkPath);
      const verbose = await transcribeAudioVerbose(chunkPath, file);

      if (verbose.text?.trim()) {
        transcripts.push(verbose.text.trim());
      }

      for (const word of verbose.words || []) {
        words.push({
          word: word.word,
          start: word.start + offset,
          end: word.end + offset,
        });
      }

      offset += chunkDuration || 0;
    }

    return {
      transcript: transcripts.join(" "),
      words,
      durationSeconds,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

function segmentWordsByPause(words) {
  if (!words.length) return [];

  const minSegmentDuration = 3;
  const maxSegmentDuration = 15;
  const pauseSeconds = 1.5;

  const segments = [];
  let current = {
    words: [],
    start: words[0].start,
    end: words[0].end,
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    current.words.push(word);
    current.end = word.end;

    const next = words[i + 1];
    const pause = next ? next.start - word.end : null;
    const duration = current.end - current.start;
    const hasLongPause = pause !== null && pause >= pauseSeconds;
    const shouldSplit =
      !next ||
      hasLongPause ||
      duration >= maxSegmentDuration;

    if (shouldSplit && duration >= minSegmentDuration) {
      const text = current.words.map((w) => w.word).join(" ").replace(/\s+/g, " ").trim();
      segments.push({
        text,
        start: current.start,
        end: current.end,
        duration,
        hasLongPause,
      });
      if (next) {
        current = { words: [], start: next.start, end: next.end };
      }
    }
  }

  return segments;
}

async function buildChaptersFromSegments(segments, durationSeconds) {
  if (!segments.length) {
    return [
      {
        title: "Chapter 1",
        summary: null,
        startTime: 0,
        endTime: durationSeconds,
        order: 0,
        text: "",
      },
    ];
  }

  const results = [];
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    const prompt = [
      "Summarize and title this chapter based on the narration text.",
      "Return raw JSON only: { \"title\": \"...\", \"summary\": \"...\" }",
      "Segment text:",
      segment.text,
    ].join("\n\n");

    let meta;
    try {
      meta = await callAnthropicJSON(prompt);
    } catch (error) {
      meta = await callOpenAIJSON(prompt);
    }

    results.push({
      title: meta?.title || `Chapter ${i + 1}`,
      summary: meta?.summary || null,
      startTime: segment.start,
      endTime: segment.end,
      order: i,
      text: segment.text,
    });
  }

  return results;
}

async function processVideoJob(videoId) {
  if (!videoId) {
    throw new Error("videoId is required");
  }

  try {
    const video = await prisma.video.findUnique({ where: { id: videoId } });
    if (!video) {
      throw new Error("Video not found");
    }

    await prisma.video.update({
      where: { id: videoId },
      data: { processed: false, processingError: null },
    });

    const buffer = await getObjectBuffer(video.cloudStoragePath);
    const transcriptionResult = await transcribeInChunks(buffer, video.id);
    const transcript = transcriptionResult.transcript;
    const words = transcriptionResult.words || [];

    if (!transcript || !transcript.trim()) {
      throw new Error("Transcription returned empty text");
    }

    await prisma.transcript.upsert({
      where: { videoId },
      update: { content: transcript },
      create: { videoId, content: transcript },
    });

    await prisma.question.deleteMany({
      where: { chapter: { videoId } },
    });
    await prisma.chapter.deleteMany({ where: { videoId } });

    const durationSeconds = transcriptionResult.durationSeconds || video.duration || 600;
    const segments = segmentWordsByPause(words, 2, 3, 120);
    const chapters = await buildChaptersFromSegments(segments, durationSeconds);

    for (let i = 0; i < chapters.length; i += 1) {
      const chapter = chapters[i];
      const savedChapter = await prisma.chapter.create({
        data: {
          videoId,
          title: chapter.title || `Chapter ${i + 1}`,
          summary: chapter.summary || null,
          startTime: Number(chapter.startTime || 0),
          endTime: Number(chapter.endTime || 0),
          order: chapter.order ?? i,
        },
      });

      const quizPrompt = [
        `Create 2-4 multiple choice questions for: ${savedChapter.title}`,
        "Return raw JSON only.",
        "Shape: { \"questions\": [{ \"questionText\": \"...\", \"options\": [\"A\",\"B\",\"C\",\"D\"], \"correctAnswer\": 0 }] }",
        `Chapter summary: ${chapter.summary || ""}`,
        "Chapter text:",
        chapter.text,
      ].join("\n\n");

      let quizResponse;
      try {
        quizResponse = await callAnthropicJSON(quizPrompt);
      } catch (error) {
        quizResponse = await callOpenAIJSON(quizPrompt);
      }

      const questions = Array.isArray(quizResponse?.questions) ? quizResponse.questions : [];
      for (let j = 0; j < questions.length; j += 1) {
        const question = questions[j];
        if (!Array.isArray(question.options) || question.options.length < 4) {
          continue;
        }
        await prisma.question.create({
          data: {
            chapterId: savedChapter.id,
            questionText: question.questionText || "Question",
            options: JSON.stringify(question.options || []),
            correctAnswer: Number(question.correctAnswer || 0),
            order: j,
          },
        });
      }
    }

    await prisma.video.update({
      where: { id: videoId },
      data: { processed: true, processingError: null },
    });

    return { status: "completed", videoId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Processing failed";
    try {
      await prisma.video.update({
        where: { id: videoId },
        data: { processed: false, processingError: message },
      });
    } catch (updateError) {
      console.error("Failed to update video error status:", updateError.message);
    }
    throw error;
  }
}

module.exports = {
  processVideoJob,
};
