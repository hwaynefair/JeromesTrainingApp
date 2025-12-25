const express = require("express");
const cors = require("cors");
const env = require("./config/env");

const authRoutes = require("./routes/auth");
const { setupGoogleAuth, passport } = require("./auth/google");
const uploadRoutes = require("./routes/upload");
const videoRoutes = require("./routes/videos");
const quizRoutes = require("./routes/quiz");
const progressRoutes = require("./routes/progress");

const app = express();

app.use(cors({ origin: env.appUrl, credentials: true }));
app.use(express.json({ limit: "10mb" }));

const googleReady = setupGoogleAuth();
if (googleReady) {
  app.use(passport.initialize());
}

app.get("/health", (req, res) => {
  res.json({ ok: true, env: env.nodeEnv });
});

app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/progress", progressRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(env.port, () => {
  console.log(`[server] listening on ${env.port}`);
});
