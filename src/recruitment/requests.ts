import { requireLeader } from "../leader/auth";

export async function getRecruitmentRequests(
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

  if (Number(leader.is_recruiter) !== 1) {
    return Response.json(
      { error: "Recruiter access required" },
      { status: 403 }
    );
  }

  const result = await env.DB.prepare(`
    SELECT
      r.id AS request_id,
      r.status,
      r.created_at,
      p.game_name,
      p.short_id,
      a.id AS alliance_id,
      a.name AS alliance_name,
      a.logo_path,
      a.capacity,
      reviewer.game_name AS approved_by,
      review.reviewed_at AS leader_approved_at,
      (
        SELECT COUNT(*)
        FROM alliance_memberships m
        WHERE m.alliance_id = a.id
          AND m.left_at IS NULL
      ) AS member_count
    FROM registration_requests r
    JOIN player_profiles p
      ON p.id = r.player_id
    JOIN users u
      ON u.id = p.user_id
    JOIN alliances a
      ON a.id = r.alliance_id
    JOIN registration_reviews review
      ON review.request_id = r.id
      AND review.review_stage = 'leader'
      AND review.decision = 'approved'
    JOIN player_profiles reviewer
      ON reviewer.user_id = review.reviewer_user_id
    WHERE r.registration_type = 'player'
      AND r.status = 'pending_recruitment'
      AND r.alliance_id <> ?
      AND review.reviewer_user_id <> ?
      AND a.is_active = 1
      AND u.role = 'player'
      AND u.is_active = 0
    ORDER BY review.reviewed_at ASC, r.id ASC
  `).bind(
    leader.alliance_id,
    leader.user_id
  ).all();

  return Response.json(
    {
      success: true,
      recruiterAlliance: leader.alliance_name,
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
