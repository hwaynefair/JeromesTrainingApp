const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const env = require("../config/env");
const prisma = require("../db/prisma");

function setupGoogleAuth() {
  if (!env.oauth.googleClientId || !env.oauth.googleClientSecret || !env.oauth.googleCallbackUrl) {
    return false;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.oauth.googleClientId,
        clientSecret: env.oauth.googleClientSecret,
        callbackURL: env.oauth.googleCallbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error("No email returned from Google"));
          }

          let user = await prisma.user.findUnique({ where: { email } });
          if (!user) {
            user = await prisma.user.create({
              data: {
                email,
                name: profile.displayName || null,
              },
            });
          }

          const providerAccountId = profile.id;
          const existingAccount = await prisma.oAuthAccount.findUnique({
            where: {
              provider_providerAccountId: {
                provider: "google",
                providerAccountId,
              },
            },
          });

          if (!existingAccount) {
            await prisma.oAuthAccount.create({
              data: {
                userId: user.id,
                provider: "google",
                providerAccountId,
              },
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  return true;
}

module.exports = {
  setupGoogleAuth,
  passport,
};
