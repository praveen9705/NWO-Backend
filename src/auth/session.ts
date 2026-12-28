import { randomBytes, createHash } from "node:crypto";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: D1Database,
  userId: number,
  durationSeconds: number
) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + durationSeconds;

  await db.prepare(`
    INSERT INTO sessions (
      user_id, token_hash, created_at, expires_at
    ) VALUES (?, ?, ?, ?)
  `).bind(userId, tokenHash, now, expiresAt).run();

  return { token, expiresAt };
}

export async function validateSession(
  db: D1Database,
  token: string
) {
  const now = Math.floor(Date.now() / 1000);

  return db.prepare(`
    SELECT users.id, users.username, users.role
    FROM sessions
    JOIN users ON sessions.user_id = users.id
    WHERE sessions.token_hash = ?
      AND sessions.expires_at > ?
      AND sessions.revoked_at IS NULL
      AND users.is_active = 1
  `).bind(hashToken(token), now).first<{
    id: number;
    username: string;
    role: string;
  }>();
}

export async function revokeSession(
  db: D1Database,
  token: string
) {
  const now = Math.floor(Date.now() / 1000);

  await db.prepare(`
    UPDATE sessions
    SET revoked_at = ?
    WHERE token_hash = ?
      AND revoked_at IS NULL
  `).bind(now, hashToken(token)).run();
}
