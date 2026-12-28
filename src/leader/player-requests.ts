import { requireLeader } from "./auth";

export async function getPlayerRequests(
  request: Request,
  env: Env
): Promise<Response> {

  const leader = await requireLeader(request, env);

  if (!leader) {
    return Response.json(
      { error: "Leader authentication required" },
      { status: 401 }
    );
  }

  const result = await env.DB.prepare(`
    SELECT
      r.id AS request_id,
      r.created_at,
      r.status,
      p.game_name,
      p.short_id,
      a.name AS alliance_name
    FROM registration_requests r
    JOIN player_profiles p
      ON p.id = r.player_id
    JOIN alliances a
      ON a.id = r.alliance_id
    JOIN users u
      ON u.id = p.user_id
    WHERE r.alliance_id = ?
      AND r.registration_type = 'player'
      AND r.status = 'pending_leader'
      AND u.is_active = 0
    ORDER BY r.created_at ASC, r.id ASC
  `).bind(leader.alliance_id).all();

  return Response.json(
    {
      success: true,
      alliance: leader.alliance_name,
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
