import { requireAdmin } from "../middleware/require-admin";

export async function getRecruiters(
  request: Request,
  env: Env
): Promise<Response> {

  const admin = await requireAdmin(request, env);

  if (!admin) {
    return Response.json(
      { error: "Administrator access required" },
      { status: 401 }
    );
  }

  const result = await env.DB.prepare(`
    SELECT
      u.id AS user_id,
      p.game_name,
      p.short_id,
      a.id AS alliance_id,
      a.name AS alliance_name,
      a.logo_path,
      m.rank,
      b.id AS badge_id,
      b.granted_at,
      CASE
        WHEN b.id IS NOT NULL THEN 1
        ELSE 0
      END AS is_recruiter
    FROM users u
    JOIN player_profiles p
      ON p.user_id = u.id
    JOIN alliance_memberships m
      ON m.player_id = p.id
    JOIN alliances a
      ON a.id = m.alliance_id
    LEFT JOIN user_badges b
      ON b.user_id = u.id
      AND b.badge_type = 'recruiter'
      AND b.revoked_at IS NULL
    WHERE u.role = 'leader'
      AND u.is_active = 1
      AND m.rank = 'R5'
      AND m.left_at IS NULL
      AND a.is_active = 1
    ORDER BY a.display_order, a.name
  `).all<{
    user_id: number;
    game_name: string;
    short_id: string;
    alliance_id: number;
    alliance_name: string;
    logo_path: string;
    rank: string;
    badge_id: number | null;
    granted_at: string | null;
    is_recruiter: number;
  }>();

  const leaders = result.results;

  return Response.json(
    {
      success: true,
      totalLeaders: leaders.length,
      totalRecruiters: leaders.filter(
        leader => leader.is_recruiter === 1
      ).length,
      leaders
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
