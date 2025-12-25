const env = require("../config/env");
const fs = require("fs/promises");

async function callAnthropicJSON(prompt) {
  if (!env.ai.anthropicKey) {
    throw new Error("Anthropic API key not configured");
  }

  const models = [
    env.ai.anthropicModelPrimary,
    env.ai.anthropicModelFallback1,
    env.ai.anthropicModelFallback2,
  ].filter(Boolean);

  const lastError = [];

  for (const model of models) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ai.anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 2000,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Anthropic error (${response.status}): ${text}`);
      }

      const data = await response.json();
      const content = data?.content?.[0]?.text || "";
      try {
        return JSON.parse(content);
      } catch (error) {
        const start = content.indexOf("{");
        const end = content.lastIndexOf("}");
        if (start >= 0 && end > start) {
          return JSON.parse(content.slice(start, end + 1));
        }
        throw error;
      }
    } catch (error) {
      lastError.push(error.message);
    }
  }

  throw new Error(lastError.join(" | "));
}

async function callOpenAIJSON(prompt, model = "gpt-4o-mini") {
  if (!env.ai.openaiKey) {
    throw new Error("OpenAI API key not configured");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.ai.openaiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI error (${response.status}): ${text}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content || "{}";
  return JSON.parse(content);
}

async function transcribeWithOpenAI(buffer, filename, mimeType = "audio/mpeg") {
  if (!env.ai.openaiKey) {
    throw new Error("OpenAI API key not configured");
  }

  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  form.append("file", blob, filename);
  form.append("model", "whisper-1");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.ai.openaiKey}`,
    },
    body: form,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI transcription error (${response.status}): ${text}`);
  }

  const data = await response.json();
  return data?.text || "";
}

async function transcribeAudioFile(filePath, filename) {
  const buffer = await fs.readFile(filePath);
  return transcribeWithOpenAI(buffer, filename, "audio/mpeg");
}

async function transcribeAudioVerbose(filePath, filename) {
  if (!env.ai.openaiKey) {
    throw new Error("OpenAI API key not configured");
  }

  const buffer = await fs.readFile(filePath);
  const form = new FormData();
  const blob = new Blob([buffer], { type: "audio/mpeg" });
  form.append("file", blob, filename);
  form.append("model", "whisper-1");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.ai.openaiKey}`,
    },
    body: form,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI transcription error (${response.status}): ${text}`);
  }

  const data = await response.json();
  const words = [];

  if (Array.isArray(data.words)) {
    for (const word of data.words) {
      words.push({ word: word.word, start: word.start, end: word.end });
    }
  } else if (Array.isArray(data.segments)) {
    for (const segment of data.segments) {
      if (Array.isArray(segment.words)) {
        for (const word of segment.words) {
          words.push({ word: word.word, start: word.start, end: word.end });
        }
      }
    }
  }

  return {
    text: data.text || "",
    words,
  };
}

module.exports = {
  callAnthropicJSON,
  callOpenAIJSON,
  transcribeWithOpenAI,
  transcribeAudioFile,
  transcribeAudioVerbose,
};
