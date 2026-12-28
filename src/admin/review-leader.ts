import { requireAdmin } from "../middleware/require-admin";

interface ReviewInput {
  requestId: number;
  decision: "approved" | "rejected";
  remarks?: string;
}

export async function reviewLeaderRequest(
  request: Request,
  env: Env
): Promise<Response> {

  const error = (message: string, status: number) =>
    Response.json(
      { success: false, error: message },
      { status }
    );

  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return error("Origin not allowed", 403);
  }

  const admin = await requireAdmin(request, env);

  if (!admin) {
    return error("Unauthorized", 401);
  }

  if (!request.headers.get("Content-Type")?.startsWith("application/json")) {
    return error("JSON required", 415);
  }

  const body = await request.json<ReviewInput>()
    .catch(() => null);

  if (
    !body ||
    !Number.isSafeInteger(body.requestId) ||
    body.requestId < 1 ||
    !["approved", "rejected"].includes(body.decision)
  ) {
    return error("Invalid request", 400);
  }

  if (
    body.remarks !== undefined &&
    typeof body.remarks !== "string"
  ) {
    return error("Invalid remarks", 400);
  }

  const remarks = body.remarks?.trim() || "";

  if (body.decision === "rejected" && !remarks) {
    return error("Rejection reason is required", 400);
  }

  if (remarks.length > 500) {
    return error("Maximum 500 characters allowed", 400);
  }

  try {
    await env.DB.prepare(`
      INSERT INTO registration_reviews (
        request_id,
        reviewer_user_id,
        review_stage,
        decision,
        remarks
      )
      VALUES (?, ?, 'admin', ?, ?)
    `).bind(
      body.requestId,
      admin.id,
      body.decision,
      remarks || null
    ).run();

    return Response.json({
      success: true,
      decision: body.decision,
      message: body.decision === "approved"
        ? "Leader approved and R5 assigned successfully"
        : "Registration rejected successfully"
    });

  } catch (err) {
    const message = String(err);

    if (
      message.includes("UNIQUE constraint failed") ||
      message.includes("Invalid or processed request") ||
      message.includes("Alliance capacity exceeded") ||
      message.includes("Alliance or account unavailable")
    ) {
      return error(
        "Request already processed or alliance unavailable",
        409
      );
    }

    throw err;
  }
}
