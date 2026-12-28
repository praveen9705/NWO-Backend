import { hashPassword } from "../auth/password";
import {
  validateRegistration,
  type RegistrationInput
} from "./validation";

export async function register(
  request: Request,
  env: Env
): Promise<Response> {

  const error = (message: string, status: number) =>
    Response.json(
      { success: false, error: message },
      { status }
    );

  if (
    request.headers.get("Origin") !== new URL(request.url).origin
  ) {
    return error("Origin not allowed", 403);
  }

  if (
    !request.headers.get("Content-Type")
      ?.startsWith("application/json")
  ) {
    return error("JSON required", 415);
  }

  const data = await request.json<RegistrationInput>()
    .catch(() => null);

  if (!data) {
    return error("Invalid registration data", 400);
  }

  const validationError = validateRegistration(data);

  if (validationError) {
    return error(validationError, 400);
  }

  const eligibilityQuery = `
    SELECT a.id
    FROM alliances a
    WHERE a.id = ?
      AND a.is_active = 1
      AND a.registration_open = 1
      AND (
        SELECT COUNT(*)
        FROM alliance_memberships m
        WHERE m.alliance_id = a.id
          AND m.left_at IS NULL
      ) < a.capacity
      AND (
        SELECT COUNT(*)
        FROM alliance_memberships m
        WHERE m.alliance_id = a.id
          AND m.rank = 'R5'
          AND m.left_at IS NULL
      ) = ?
  `;

  const requiredLeaderCount =
    data.registrationType === "leader" ? 0 : 1;

  const alliance = await env.DB.prepare(eligibilityQuery)
    .bind(data.allianceId, requiredLeaderCount)
    .first();

  if (!alliance) {
    return error(
      "Alliance is unavailable for this registration type",
      409
    );
  }

  const existingUser = await env.DB.prepare(`
    SELECT id FROM users
    WHERE username = ?
    LIMIT 1
  `).bind(data.username).first();

  if (existingUser) {
    return error("Username already exists", 409);
  }

  const existingPlayer = await env.DB.prepare(`
    SELECT id FROM player_profiles
    WHERE short_id = ?
    LIMIT 1
  `).bind(data.shortId).first();

  if (existingPlayer) {
    return error("Player Short ID already registered", 409);
  }

  const passwordHash = await hashPassword(data.password);

  const status = data.registrationType === "leader"
    ? "pending_admin"
    : "pending_leader";

  try {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO users
        (username, password_hash, role, is_active)
        VALUES (?, ?, ?, 0)
      `).bind(
        data.username,
        passwordHash,
        data.registrationType
      ),

      env.DB.prepare(`
        INSERT INTO player_profiles
        (user_id, short_id, game_name)
        VALUES (
          (SELECT id FROM users WHERE username = ?),
          ?, ?
        )
      `).bind(
        data.username,
        data.shortId,
        data.gameName.trim()
      ),

      env.DB.prepare(`
        INSERT INTO registration_requests
        (player_id, alliance_id, registration_type, status)
        VALUES (
          (SELECT id FROM player_profiles WHERE short_id = ?),
          (${eligibilityQuery}),
          ?, ?
        )
      `).bind(
        data.shortId,
        data.allianceId,
        requiredLeaderCount,
        data.registrationType,
        status
      )
    ]);
  } catch (err) {
    const message = String(err);

    if (
      message.includes("UNIQUE constraint failed") ||
      message.includes("NOT NULL constraint failed")
    ) {
      return error(
        "Registration details or alliance availability changed",
        409
      );
    }

    throw err;
  }

  return Response.json(
    {
      success: true,
      message: "Registration submitted successfully",
      status
    },
    { status: 201 }
  );
}
