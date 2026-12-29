import { characters } from "./player/characters";
import { playerLeaderboard } from "./player/leaderboard";
import { playerLogin, playerMe, playerLogout } from "./player/auth";
import { getRecruitmentRequests } from "./recruitment/requests";
import { reviewRecruitmentRequest } from "./recruitment/review";
import { manageRecruiterBadge } from "./admin/recruiter-badge";
import { getRecruiters } from "./admin/recruiters";
import { reviewPlayerRequest } from "./leader/review-request";
import { getPlayerRequests } from "./leader/player-requests";
import { leaderLogin, leaderMe, leaderLogout } from "./leader/auth";
import { reviewLeaderRequest } from "./admin/review-leader";
import { getLeaderRequests } from "./admin/leader-requests";
import { register } from "./registration/register";
import { getAvailableAlliances } from "./registration/alliances";
import { updateWebsiteContent } from "./website/update-content";
import { login } from "./auth/login";
import { me } from "./auth/me";
import { logout } from "./auth/logout";
import { getWebsiteContent } from "./website/get-content";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {

      if (
        url.pathname === "/api/player/login" &&
        request.method === "POST"
      ) {
        return await playerLogin(request, env);
      }

      if (/^\/api\/(player|admin|leader)\/characters(\/|$)/.test(url.pathname)) {
        return await characters(request, env);
      }

      if (url.pathname === "/api/player/leaderboard" && request.method === "GET") {
        return await playerLeaderboard(request, env);
      }

      if (
        url.pathname === "/api/player/me" &&
        request.method === "GET"
      ) {
        return await playerMe(request, env);
      }

      if (
        url.pathname === "/api/player/logout" &&
        request.method === "POST"
      ) {
        return await playerLogout(request, env);
      }


      if (
        url.pathname === "/api/leader/recruitment" &&
        request.method === "GET"
      ) {
        return await getRecruitmentRequests(request, env);
      }

      if (
        url.pathname === "/api/leader/recruitment/review" &&
        request.method === "POST"
      ) {
        return await reviewRecruitmentRequest(request, env);
      }


      if (
        url.pathname === "/api/registration/alliances" &&
        request.method === "GET"
      ) {
        return await getAvailableAlliances(env);
      }


      if (
        url.pathname === "/api/auth/register" &&
        request.method === "POST"
      ) {
        return await register(request, env);
      }


      if (
        url.pathname === "/api/admin/leader-requests" &&
        request.method === "GET"
      ) {
        return await getLeaderRequests(request, env);
      }


      if (
        url.pathname === "/api/admin/leader-requests/review" &&
        request.method === "POST"
      ) {
        return await reviewLeaderRequest(request, env);
      }


      if (
        url.pathname === "/api/leader/login" &&
        request.method === "POST"
      ) {
        return await leaderLogin(request, env);
      }

      if (
        url.pathname === "/api/leader/me" &&
        request.method === "GET"
      ) {
        return await leaderMe(request, env);
      }

      if (
        url.pathname === "/api/leader/logout" &&
        request.method === "POST"
      ) {
        return await leaderLogout(request, env);
      }


      if (
        url.pathname === "/api/leader/player-requests" &&
        request.method === "GET"
      ) {
        return await getPlayerRequests(request, env);
      }


      if (
        url.pathname === "/api/leader/player-requests/review" &&
        request.method === "POST"
      ) {
        return await reviewPlayerRequest(request, env);
      }


      if (
        url.pathname === "/api/admin/recruiters" &&
        request.method === "GET"
      ) {
        return await getRecruiters(request, env);
      }


      if (
        url.pathname === "/api/admin/recruiters/badge" &&
        request.method === "POST"
      ) {
        return await manageRecruiterBadge(request, env);
      }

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
