const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const env = {
  port: process.env.PORT ? Number(process.env.PORT) : 3000,
  nodeEnv: process.env.NODE_ENV || "development",
  appUrl: process.env.APP_URL || "http://localhost:4200",
  db: {
    server: process.env.DB_SERVER,
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    encrypt: process.env.DB_ENCRYPT === "true",
    trustServerCertificate: process.env.DB_TRUST_CERT === "true",
  },
  jwtSecret: process.env.JWT_SECRET || "change-me",
  databaseUrl: process.env.DATABASE_URL || "",
  r2: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucket: process.env.R2_BUCKET,
    endpoint: process.env.R2_ENDPOINT,
    publicBase: process.env.R2_PUBLIC_BASE,
  },
  oauth: {
    googleClientId: process.env.GOOGLE_OAUTH_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID || "",
    googleClientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET || "",
    googleCallbackUrl: process.env.GOOGLE_OAUTH_REDIRECT || process.env.YOUTUBE_REDIRECT_URI || "",
  },
  ai: {
    openaiKey: process.env.OPENAI_API_KEY || "",
    anthropicKey: process.env.ANTHROPIC_API_KEY || "",
    anthropicModelPrimary: process.env.ANTHROPIC_MODEL_PRIMARY || "",
    anthropicModelFallback1: process.env.ANTHROPIC_MODEL_FALLBACK_1 || "",
    anthropicModelFallback2: process.env.ANTHROPIC_MODEL_FALLBACK_2 || "",
  },
};

module.exports = env;
