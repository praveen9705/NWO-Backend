import { requireAdmin } from "../middleware/require-admin";
import { validateContent } from "./validation";

interface UpdateRequest {
  content: unknown;
  version: number;
}

export async function updateWebsiteContent(
  request: Request,
  env: Env,
  section: string
): Promise<Response> {
  const origin = request.headers.get("Origin");

  if (origin !== new URL(request.url).origin) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403 }
    );
  }

  const admin = await requireAdmin(request, env);

  if (!admin) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  if (!request.headers.get("Content-Type")
    ?.startsWith("application/json")) {
    return Response.json(
      { error: "JSON required" },
      { status: 415 }
    );
  }

  const body = await request.json<UpdateRequest>()
    .catch(() => null);

  if (
    !body ||
    !Number.isSafeInteger(body.version) ||
    body.version < 1 ||
    !validateContent(section, body.content)
  ) {
    return Response.json(
      { error: "Invalid website content" },
      { status: 400 }
    );
  }

  const result = await env.DB.prepare(`
    UPDATE website_content
    SET content = ?,
        version = version + 1,
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE section_key = ?
      AND version = ?
    RETURNING version
  `).bind(
    JSON.stringify(body.content),
    admin.id,
    section,
    body.version
  ).first<{ version: number }>();

  if (!result) {
    return Response.json(
      { error: "Content has changed. Reload before saving." },
      { status: 409 }
    );
  }

  return Response.json({
    success: true,
    message: "Website updated successfully",
    version: result.version
  });
}
