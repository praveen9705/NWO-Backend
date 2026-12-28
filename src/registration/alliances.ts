export async function getAvailableAlliances(
  env: Env
): Promise<Response> {
  const result = await env.DB.prepare(`
    SELECT
      a.id,
      a.name,
      a.logo_path,
      a.capacity,
      COUNT(m.id) AS member_count,
      a.capacity - COUNT(m.id) AS available_slots,
      MAX(
        CASE WHEN m.rank = 'R5' THEN 1 ELSE 0 END
      ) AS has_leader
    FROM alliances a
    LEFT JOIN alliance_memberships m
      ON a.id = m.alliance_id
      AND m.left_at IS NULL
    WHERE a.is_active = 1
      AND a.registration_open = 1
    GROUP BY a.id
    HAVING COUNT(m.id) < a.capacity
    ORDER BY a.display_order
  `).all();

  return Response.json(
    {
      success: true,
      alliances: result.results
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
