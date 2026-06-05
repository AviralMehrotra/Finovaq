const SESSION_SECRET = process.env.SESSION_SECRET || "default_super_secret_session_key_32_characters_long_finarchitect";

async function getCryptoKey() {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(SESSION_SECRET);
  return await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSession(payload: { userId: string; email: string; name: string }) {
  const data = JSON.stringify({
    ...payload,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  });
  const encoder = new TextEncoder();
  const key = await getCryptoKey();
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  const signature = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  
  const encodedPayload = btoa(data);
  return `${encodedPayload}.${signature}`;
}

export async function verifySession(token: string) {
  try {
    const [encodedPayload, signature] = token.split(".");
    if (!encodedPayload || !signature) return null;
    const dataStr = atob(encodedPayload);
    const data = JSON.parse(dataStr);
    
    if (data.expiresAt < Date.now()) return null;

    const encoder = new TextEncoder();
    const key = await getCryptoKey();
    
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(dataStr));
    const testSignature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
      
    if (signature !== testSignature) return null;
    return data as { userId: string; email: string; name: string; expiresAt: number };
  } catch {
    return null;
  }
}
