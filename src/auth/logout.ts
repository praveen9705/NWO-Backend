import { revokeSession } from "./session";

export async function logout(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");

  if (origin && origin !== url.origin) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403 }
    );
  }

  const cookie = request.headers.get("Cookie") || "";

  const token = cookie
    .split(";")
    .map(item => item.trim())
    .find(item => item.startsWith("nwo_session="))
    ?.split("=")[1];

  if (token) {
    await revokeSession(env.DB, token);
  }

  const secure = url.protocol === "https:" ? "; Secure" : "";

  return Response.json(
    { success: true, message: "Logged out successfully" },
    {
      headers: {
        "Set-Cookie": `nwo_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secure}`,
        "Cache-Control": "no-store"
      }
    }
  );
}
