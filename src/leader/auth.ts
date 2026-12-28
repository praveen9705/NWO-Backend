import { verifyPassword } from "../auth/password";
import {
  createSession,
  validateSession,
  revokeSession
} from "../auth/session";

const COOKIE_NAME = "nwo_leader_session";

function getToken(request: Request): string | null {
  const cookies = request.headers.get("Cookie") || "";

  const cookie = cookies
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith(`${COOKIE_NAME}=`));

  return cookie?.slice(COOKIE_NAME.length + 1) || null;
}

function sessionCookie(
  request: Request,
  token: string,
  duration: number
): string {
  const secure = new URL(request.url).protocol === "https:"
    ? "; Secure"
    : "";

  return `${COOKIE_NAME}=${token}; HttpOnly; Path=/api/leader; SameSite=Strict; Max-Age=${duration}${secure}`;
}

async function getLeaderProfile(
  db: D1Database,
  userId: number
) {
  return db.prepare(`
    SELECT
      u.id AS user_id,
      u.username,
      p.id AS player_id,
      p.game_name,
      p.short_id,
      a.id AS alliance_id,
      a.name AS alliance_name,
      a.logo_path,
      a.capacity,
      m.rank,
      (
        SELECT COUNT(*)
        FROM alliance_memberships am
        WHERE am.alliance_id = a.id
          AND am.left_at IS NULL
      ) AS member_count,
      EXISTS (
        SELECT 1
        FROM user_badges b
        WHERE b.user_id = u.id
          AND b.badge_type = 'recruiter'
          AND b.revoked_at IS NULL
      ) AS is_recruiter
    FROM users u
    JOIN player_profiles p ON p.user_id = u.id
    JOIN alliance_memberships m ON m.player_id = p.id
    JOIN alliances a ON a.id = m.alliance_id
    WHERE u.id = ?
      AND u.role = 'leader'
      AND u.is_active = 1
      AND m.rank = 'R5'
      AND m.left_at IS NULL
      AND a.is_active = 1
    LIMIT 1
  `).bind(userId).first<{
    user_id: number;
    username: string;
    player_id: number;
    game_name: string;
    short_id: string;
    alliance_id: number;
    alliance_name: string;
    logo_path: string;
    capacity: number;
    member_count: number;
    rank: string;
    is_recruiter: number;
  }>();
}

export async function requireLeader(
  request: Request,
  env: Env
) {
  const token = getToken(request);

  if (!token) return null;

  const session = await validateSession(env.DB, token);

  if (!session || session.role !== "leader") {
    return null;
  }

  return getLeaderProfile(env.DB, session.id);
}

export async function leaderLogin(
  request: Request,
  env: Env
): Promise<Response> {
  const origin = request.headers.get("Origin");

  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403 }
    );
  }

  if (
    request.headers.get("Content-Type")
      ?.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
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
    SELECT id, password_hash
    FROM users
    WHERE username = ?
      AND role = 'leader'
      AND is_active = 1
    LIMIT 1
  `).bind(body.username.trim()).first<{
    id: number;
    password_hash: string;
  }>();

  const denied = () => Response.json(
    { error: "Invalid credentials or leader access unavailable" },
    { status: 401 }
  );

  if (
    !user ||
    !(await verifyPassword(body.password, user.password_hash))
  ) {
    return denied();
  }

  const leader = await getLeaderProfile(env.DB, user.id);

  if (!leader) return denied();

  const duration = body.rememberMe === true
    ? 7 * 24 * 60 * 60
    : 8 * 60 * 60;

  const session = await createSession(
    env.DB,
    user.id,
    duration
  );

  await env.DB.prepare(`
    UPDATE users
    SET last_login_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(user.id).run();

  return Response.json(
    {
      success: true,
      leader
    },
    {
      headers: {
        "Set-Cookie": sessionCookie(
          request,
          session.token,
          duration
        ),
        "Cache-Control": "no-store"
      }
    }
  );
}

export async function leaderMe(
  request: Request,
  env: Env
): Promise<Response> {
  const leader = await requireLeader(request, env);

  return Response.json(
    leader
      ? { authenticated: true, leader }
      : { authenticated: false },
    {
      status: leader ? 200 : 401,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

export async function leaderLogout(
  request: Request,
  env: Env
): Promise<Response> {
  const origin = request.headers.get("Origin");

  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403 }
    );
  }

  const token = getToken(request);

  if (token) {
    await revokeSession(env.DB, token);
  }

  return Response.json(
    {
      success: true,
      message: "Logged out successfully"
    },
    {
      headers: {
        "Set-Cookie": sessionCookie(request, "", 0),
        "Cache-Control": "no-store"
      }
    }
  );
}
