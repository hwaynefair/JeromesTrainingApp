const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const prisma = require("../db/prisma");
const env = require("../config/env");
const { passport } = require("../auth/google");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function issueToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: "7d" }
  );
}

router.post(
  "/register",
  body("email").isEmail(),
  body("password").isLength({ min: 8 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: "Validation error", details: errors.array() });
    }

    const { email, password, name } = req.body;

    try {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return res.status(409).json({ error: "Email already in use" });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await prisma.user.create({
        data: {
          email,
          name: name || null,
          password: passwordHash,
        },
      });

      const token = issueToken(user);
      return res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
    } catch (error) {
      console.error("register error:", error.message);
      return res.status(500).json({ error: "Failed to register" });
    }
  }
);

router.post(
  "/login",
  body("email").isEmail(),
  body("password").isLength({ min: 1 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: "Validation error", details: errors.array() });
    }

    const { email, password } = req.body;

    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const ok = await bcrypt.compare(password, user.password);
      if (!ok) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = issueToken(user);
      return res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
    } catch (error) {
      console.error("login error:", error.message);
      return res.status(500).json({ error: "Failed to login" });
    }
  }
);

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json({ id: user.id, email: user.email, name: user.name });
  } catch (error) {
    console.error("me error:", error.message);
    return res.status(500).json({ error: "Failed to load profile" });
  }
});

router.get("/google", (req, res, next) => {
  if (!env.oauth.googleClientId) {
    return res.status(503).json({ error: "Google OAuth not configured" });
  }
  return passport.authenticate("google", { scope: ["profile", "email"] })(req, res, next);
});

router.get(
  "/google/callback",
  (req, res, next) => {
    if (!env.oauth.googleClientId) {
      return res.status(503).json({ error: "Google OAuth not configured" });
    }
    return passport.authenticate("google", { session: false })(req, res, next);
  },
  (req, res) => {
    const user = req.user;
    const token = issueToken(user);
    const redirectUrl = new URL(env.appUrl);
    redirectUrl.pathname = "/auth";
    redirectUrl.searchParams.set("token", token);
    res.redirect(redirectUrl.toString());
  }
);

module.exports = router;
