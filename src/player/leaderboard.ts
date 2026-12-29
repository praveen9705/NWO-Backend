import { requirePlayer } from "./auth";

export async function playerLeaderboard(request: Request, env: Env) {
  const headers = { "Cache-Control": "private, no-store" };
  const player = await requirePlayer(request, env);
  if (!player) return Response.json({ error: "Sign in again." }, { status: 401, headers });


  const { results } = await env.DB.prepare(`
    SELECT p.game_name, m.rank, p.id = ? AS is_self,
           NULL AS flags, NULL AS donations, NULL AS target_delta
    FROM alliance_memberships m
    JOIN player_profiles p ON p.id = m.player_id
    JOIN users u ON u.id = p.user_id
    JOIN alliances a ON a.id = m.alliance_id
    WHERE m.alliance_id = ? AND m.left_at IS NULL
      AND a.is_active = 1 AND u.is_active = 1
    ORDER BY is_self DESC, m.rank DESC, p.game_name COLLATE NOCASE, p.id
  `).bind(player.player_id, player.alliance_id).all();

  if (!results.some(row => row.is_self === 1)) {
    return Response.json({ error: "Membership changed. Reload the page." }, { status: 403, headers });
  }
  const updates = await env.DB.prepare(`
    SELECT kind, title, body, ends_at FROM player_updates
    WHERE alliance_id = ? AND starts_at <= unixepoch()
      AND (ends_at IS NULL OR ends_at > unixepoch())
    ORDER BY starts_at DESC, id DESC
  `).bind(player.alliance_id).all();
  return Response.json({ success: true, members: results, updates: updates.results }, { headers });
}
