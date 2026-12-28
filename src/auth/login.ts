import { verifyPassword } from "./password";
import { createSession } from "./session";

interface AdminUser {
  id: number;
  username: string;
  password_hash: string;
  role: string;
  is_active: number;
}

export async function login(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");

  if (origin && origin !== url.origin) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403 }
    );
  }

  if (request.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 }
    );
  }

  if (!request.headers.get("Content-Type")?.startsWith("application/json")) {
    return Response.json(
      { error: "JSON required" },
      { status: 415 }
    );
  }

  const body = await request.json<{
    username?: string;
    password?: string;
    rememberMe?: boolean;
  }>().catch(() => null);

  if (
    typeof body?.username !== "string" ||
    typeof body?.password !== "string" ||
    !body.username.trim() ||
    !body.password
  ) {
    return Response.json(
      { error: "Username and password are required" },
      { status: 400 }
    );
  }

  const user = await env.DB.prepare(`
    SELECT id, username, password_hash, role, is_active
    FROM users
    WHERE username = ?
    LIMIT 1
  `).bind(body.username.trim()).first<AdminUser>();

  if (
    !user ||
    user.is_active !== 1 ||
    user.role !== "admin" ||
    !(await verifyPassword(body.password, user.password_hash))
  ) {
    return Response.json(
      { error: "Invalid username or password" },
      { status: 401 }
    );
  }

  const duration = body.rememberMe === true
    ? 7 * 24 * 60 * 60
    : 8 * 60 * 60;

  const session = await createSession(env.DB, user.id, duration);

  await env.DB.prepare(`
    UPDATE users
    SET last_login_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(user.id).run();

  const secure = url.protocol === "https:" ? "; Secure" : "";

  return Response.json(
    {
      success: true,
      user: {
        id: user.id,
        username: user.username,
        role: user.role
      }
    },
    {
      headers: {
        "Set-Cookie": `nwo_session=${session.token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${duration}${secure}`,
        "Cache-Control": "no-store"
      }
    }
  );
}
