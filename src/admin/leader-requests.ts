import { requireAdmin } from "../middleware/require-admin";

export async function getLeaderRequests(
  request: Request,
  env: Env
): Promise<Response> {

  const admin = await requireAdmin(request, env);

  if (!admin) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const result = await env.DB.prepare(`
    SELECT
      r.id AS request_id,
      r.status,
      r.created_at,
      p.game_name,
      p.short_id,
      u.username,
      a.id AS alliance_id,
      a.name AS alliance_name,
      a.logo_path,
      a.capacity,
      (
        SELECT COUNT(*)
        FROM alliance_memberships m
        WHERE m.alliance_id = a.id
          AND m.left_at IS NULL
      ) AS member_count,
      EXISTS (
        SELECT 1
        FROM alliance_memberships m
        WHERE m.alliance_id = a.id
          AND m.rank = 'R5'
          AND m.left_at IS NULL
      ) AS has_leader
    FROM registration_requests r
    JOIN player_profiles p
      ON r.player_id = p.id
    JOIN users u
      ON p.user_id = u.id
    JOIN alliances a
      ON r.alliance_id = a.id
    WHERE r.registration_type = 'leader'
      AND r.status = 'pending_admin'
    ORDER BY r.created_at ASC, r.id ASC
  `).all();

  return Response.json(
    {
      success: true,
      pendingCount: result.results.length,
      requests: result.results
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
