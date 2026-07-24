import { SignJWT, jwtVerify } from "jose";

function getSessionSecret(): Uint8Array {
  const rawSecret = process.env.SESSION_SECRET;
  if (!rawSecret || rawSecret.length < 32) {
    throw new Error(
      "[session] SESSION_SECRET env variable is missing or too short (minimum 32 characters). " +
        "Please configure SESSION_SECRET in your Environment Variables."
    );
  }
  return new TextEncoder().encode(rawSecret);
}

export async function signSession(payload: {
  userId: string;
  email: string;
  name: string;
}) {
  const secret = getSessionSecret();
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifySession(token: string) {
  try {
    const secret = getSessionSecret();
    const { payload } = await jwtVerify(token, secret);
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
