import { validateSession } from "../auth/session";

export async function requireAdmin(
  request: Request,
  env: Env
) {
  const cookie = request.headers.get("Cookie") || "";

  const token = cookie
    .split(";")
    .map(item => item.trim())
    .find(item => item.startsWith("nwo_session="))
    ?.split("=")[1];

  if (!token) return null;

  const user = await validateSession(env.DB, token);

  if (!user || user.role !== "admin") {
    return null;
  }

  return user;
}
