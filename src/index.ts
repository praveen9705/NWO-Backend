import { updateWebsiteContent } from "./website/update-content";
import { login } from "./auth/login";
import { me } from "./auth/me";
import { logout } from "./auth/logout";
import { getWebsiteContent } from "./website/get-content";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        await env.DB.prepare(
          "SELECT id FROM users LIMIT 1"
        ).first();

        return Response.json({
          status: "healthy",
          database: "connected",
          timestamp: new Date().toISOString()
        });
      }

      if (url.pathname === "/api/auth/login") {
        return await login(request, env);
      }

      if (url.pathname === "/api/auth/me" && request.method === "GET") {
        return await me(request, env);
      }

      if (url.pathname === "/api/auth/logout" && request.method === "POST") {
        return await logout(request, env);
      }


      const websiteRoute = url.pathname.match(
        /^\/api\/website\/(home|achievements|alliances|about)$/
      );

      if (websiteRoute && request.method === "PUT") {
        return await updateWebsiteContent(
          request,
          env,
          websiteRoute[1]
        );
      }

      if (url.pathname === "/api/website" && request.method === "GET") {
        return await getWebsiteContent(env);
      }

      return Response.json(
        { error: "Route not found" },
        { status: 404 }
      );
    } catch {
      return Response.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  }
} satisfies ExportedHandler<Env>;
