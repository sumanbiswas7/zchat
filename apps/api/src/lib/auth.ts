import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { fromNodeHeaders } from "better-auth/node";
import { emailOTP } from "better-auth/plugins/email-otp";
import type { Request, RequestHandler } from "express";
import { requireEnv, webUrl } from "../env.js";
import { HttpError } from "../http-error.js";
import { sendSignInEmail } from "./email.js";
import { client, db } from "./mongo.js";

// Sign-in with Better Auth (https://better-auth.com): a one-time code sent by email.
// The email also has a button that opens the sign-in page with the code filled in, so the same
// email works as a link on this device and as a code to type in on another one.
// The first sign-in creates the account. Users and sessions are stored in MongoDB next to the documents.
// Its routes live under /api/auth.

/** How long a sign-in code works. Shown in the email too. */
const CODE_MINUTES = 15;

export const auth = betterAuth({
  baseURL: webUrl,
  basePath: "/api/auth",
  secret: requireEnv("BETTER_AUTH_SECRET"),
  database: mongodbAdapter(db, { client }),
  plugins: [
    emailOTP({
      otpLength: 4, // keep in step with CODE_LENGTH in apps/web/src/app/sign-in/sign-in-form.tsx
      expiresIn: CODE_MINUTES * 60,
      // Wrong codes before the code stops working. Kept low because a 4-digit code has only 10,000 options.
      allowedAttempts: 3,
      sendVerificationOTP: async ({ email, otp, type }) => {
        if (type !== "sign-in") return; // only sign-in is used; other kinds aren't offered
        await sendSignInEmail(email, otp, CODE_MINUTES);
      },
    }),
  ],
});

/** The signed-in user's id, from the session cookie. Answers 401 when nobody is signed in. */
export async function requireUserId(req: Request): Promise<string> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) throw new HttpError(401, "Sign in to continue.");
  return session.user.id;
}

/**
 * Route middleware that refuses signed-out requests up front.
 * Used before file uploads, so a signed-out request is turned away before its file is read.
 */
export const requireSignIn: RequestHandler = async (req, _res, next) => {
  await requireUserId(req);
  next();
};
