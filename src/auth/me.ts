import { validateSession } from "./session";

export async function me(
  request: Request,
  env: Env
): Promise<Response> {
  const cookie = request.headers.get("Cookie") || "";

  const token = cookie
    .split(";")
    .map(item => item.trim())
    .find(item => item.startsWith("nwo_session="))
    ?.split("=")[1];

  if (!token) {
    return Response.json(
      { authenticated: false },
      { status: 401 }
    );
  }

  const user = await validateSession(env.DB, token);

  if (!user || user.role !== "admin") {
    return Response.json(
      { authenticated: false },
      { status: 401 }
    );
  }

  return Response.json(
    {
      authenticated: true,
      user
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
