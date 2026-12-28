import { requireAdmin } from "../middleware/require-admin";

export async function manageRecruiterBadge(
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

  const admin = await requireAdmin(request, env);

  if (!admin) {
    return Response.json(
      { error: "Administrator access required" },
      { status: 401 }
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
    userId?: number;
    action?: string;
    badgeId?: number;
  }>().catch(() => null);

  if (
    !body ||
    typeof body.userId !== "number" ||
    !Number.isSafeInteger(body.userId) ||
    body.userId <= 0 ||
    (body.action !== "assign" && body.action !== "revoke")
  ) {
    return Response.json(
      { error: "Invalid badge management request" },
      { status: 400 }
    );
  }

  if (body.action === "assign") {

    const result = await env.DB.prepare(`
      INSERT INTO user_badges (
        user_id,
        badge_type,
        granted_by
      )
      SELECT
        u.id,
        'recruiter',
        ?
      FROM users u
      JOIN player_profiles p
        ON p.user_id = u.id
      JOIN alliance_memberships m
        ON m.player_id = p.id
      JOIN alliances a
        ON a.id = m.alliance_id
      WHERE u.id = ?
        AND u.role = 'leader'
        AND u.is_active = 1
        AND m.rank = 'R5'
        AND m.left_at IS NULL
        AND a.is_active = 1
        AND NOT EXISTS (
          SELECT 1
          FROM user_badges b
          WHERE b.user_id = u.id
            AND b.badge_type = 'recruiter'
            AND b.revoked_at IS NULL
        )
      ON CONFLICT DO NOTHING
    `).bind(
      admin.id,
      body.userId
    ).run();

    if (result.meta.changes === 0) {
      return Response.json(
        {
          error: "Leader is not eligible or already has a recruiter badge."
        },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      message: "Recruiter badge assigned successfully.",
      isRecruiter: true
    });
  }

  if (
    typeof body.badgeId !== "number" ||
    !Number.isSafeInteger(body.badgeId) ||
    body.badgeId <= 0
  ) {
    return Response.json(
      { error: "Valid badge ID is required" },
      { status: 400 }
    );
  }

  const result = await env.DB.prepare(`
    UPDATE user_badges
    SET revoked_by = ?,
        revoked_at = CURRENT_TIMESTAMP
    WHERE id = ?
      AND user_id = ?
      AND badge_type = 'recruiter'
      AND revoked_at IS NULL
  `).bind(
    admin.id,
    body.badgeId,
    body.userId
  ).run();

  if (result.meta.changes === 0) {
    return Response.json(
      { error: "Active recruiter badge not found." },
      { status: 409 }
    );
  }

  return Response.json({
    success: true,
    message: "Recruiter badge removed successfully.",
    isRecruiter: false
  });
}
