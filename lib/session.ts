import { SignJWT, jwtVerify } from "jose";

// Fail loudly at startup — no silent fallback to a known/weak secret.
const rawSecret = process.env.SESSION_SECRET;
if (!rawSecret || rawSecret.length < 32) {
  throw new Error(
    "[session] SESSION_SECRET env variable is missing or too short (minimum 32 characters). " +
      "Generate one with: openssl rand -hex 32"
  );
}

const SESSION_SECRET = new TextEncoder().encode(rawSecret);

export async function signSession(payload: {
  userId: string;
  email: string;
  name: string;
}) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SESSION_SECRET);
}

export async function verifySession(token: string) {
  try {
    const { payload } = await jwtVerify(token, SESSION_SECRET);
    return payload as {
      userId: string;
      email: string;
      name: string;
    };
  } catch {
    // Token is expired, malformed, or has an invalid signature — treat as unauthenticated.
    return null;
  }
}
