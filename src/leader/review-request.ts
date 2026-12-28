import { requireLeader } from "./auth";

export async function reviewPlayerRequest(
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
      { error: "Invalid review request" },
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
        'leader',
        ?,
        ?
      FROM registration_requests r
      WHERE r.id = ?
        AND r.alliance_id = ?
        AND r.registration_type = 'player'
        AND r.status = 'pending_leader'
    `).bind(
      leader.user_id,
      body.decision,
      remarks || null,
      body.requestId,
      leader.alliance_id
    ).run();

    if (result.meta.changes === 0) {
      return Response.json(
        { error: "Request unavailable or already reviewed" },
        { status: 409 }
      );
    }

    const approved = body.decision === "approved";

    return Response.json({
      success: true,
      status: approved
        ? "pending_recruitment"
        : "rejected",
      message: approved
        ? "Request forwarded to the recruitment team."
        : "Player registration rejected."
    });

  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "";

    if (message.includes("Alliance capacity reached")) {
      return Response.json(
        { error: "Alliance capacity reached" },
        { status: 409 }
      );
    }

    if (message.includes("Unauthorized alliance leader")) {
      return Response.json(
        { error: "Permission denied" },
        { status: 403 }
      );
    }

    if (
      message.includes("UNIQUE constraint failed") ||
      message.includes("Invalid or processed player request") ||
      message.includes("Player already belongs to an alliance")
    ) {
      return Response.json(
        { error: "Registration is no longer eligible for review" },
        { status: 409 }
      );
    }

    throw error;
  }
}
