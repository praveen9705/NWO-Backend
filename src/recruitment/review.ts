import { requireLeader } from "../leader/auth";

export async function reviewRecruitmentRequest(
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
    requestId?: number;
    decision?: string;
    remarks?: string;
  }>().catch(() => null);

  if (
    !body ||
    typeof body.requestId !== "number" ||
    !Number.isSafeInteger(body.requestId) ||
    body.requestId <= 0 ||
    (body.decision !== "approved" &&
     body.decision !== "rejected")
  ) {
    return Response.json(
      { error: "Invalid recruitment review" },
      { status: 400 }
    );
  }

  const remarks = typeof body.remarks === "string"
    ? body.remarks.trim()
    : "";

  if (body.decision === "rejected" && !remarks) {
    return Response.json(
      { error: "Rejection reason is required" },
      { status: 400 }
    );
  }

  if (remarks.length > 1000) {
    return Response.json(
      { error: "Remarks cannot exceed 1000 characters" },
      { status: 400 }
    );
  }

  try {

    const result = await env.DB.prepare(`
      INSERT INTO registration_reviews (
        request_id,
        reviewer_user_id,
        review_stage,
        decision,
        remarks
      )
      SELECT
        r.id,
        ?,
        'recruitment',
        ?,
        ?
      FROM registration_requests r
      JOIN registration_reviews previous
        ON previous.request_id = r.id
        AND previous.review_stage = 'leader'
        AND previous.decision = 'approved'
      WHERE r.id = ?
        AND r.registration_type = 'player'
        AND r.status = 'pending_recruitment'
        AND r.alliance_id <> ?
        AND previous.reviewer_user_id <> ?
    `).bind(
      leader.user_id,
      body.decision,
      remarks || null,
      body.requestId,
      leader.alliance_id,
      leader.user_id
    ).run();

    if (result.meta.changes === 0) {
      return Response.json(
        {
          error: "Request unavailable, already reviewed or not eligible for your review."
        },
        { status: 409 }
      );
    }

    const approved = body.decision === "approved";

    return Response.json({
      success: true,
      status: body.decision,
      message: approved
        ? "Player approved and account activated successfully."
        : "Player registration rejected successfully."
    });

  } catch (error) {

    const message = error instanceof Error
      ? error.message
      : "";

    if (
      message.includes("Recruiter access required") ||
      message.includes("Own alliance review prohibited") ||
      message.includes("Independent recruiter required")
    ) {
      return Response.json(
        { error: "You cannot review this registration." },
        { status: 403 }
      );
    }

    if (
      message.includes("Alliance capacity reached") ||
      message.includes("Alliance capacity exceeded")
    ) {
      return Response.json(
        { error: "Alliance has reached its maximum capacity." },
        { status: 409 }
      );
    }

    if (
      message.includes("UNIQUE constraint failed") ||
      message.includes("Invalid recruitment request") ||
      message.includes("Player already has membership") ||
      message.includes("Leader approval required")
    ) {
      return Response.json(
        {
          error: "Registration is no longer eligible for approval."
        },
        { status: 409 }
      );
    }

    throw error;
  }
}
