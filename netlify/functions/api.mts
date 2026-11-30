import crypto from "node:crypto";
import type { Config, Context } from "@netlify/functions";
import {
  clearUserOAuthTokens,
  consumeOAuthState,
  deleteSession,
  getSession,
  saveOAuthState,
  saveSession,
  updateUserName,
  upsertKakaoUser,
  type UserRecord,
} from "./lib/db";
import {
  buildKakaoAuthorizeUrl,
  exchangeCodeForToken,
  fetchKakaoUserProfile,
  getKakaoConfig,
  logoutKakaoUser,
} from "./lib/kakao";
import {
  HttpError,
  confirmSchedule,
  createRoom,
  deleteConfirmedSchedule,
  deleteParticipant,
  deleteRoom,
  getRoom,
  getRoomMeta,
  listMyRooms,
  nowIso,
  sanitizeNextPath,
  updateRoom,
  upsertParticipant,
  verifyRoom,
} from "./lib/service";

const SESSION_COOKIE_NAME = "ps_session";
const OAUTH_STATE_TTL_SECONDS = 600;
const SESSION_MAX_AGE_SECONDS = 2592000;

function jsonResponse(
  status: number,
  data: unknown,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(extraHeaders || {}),
    },
  });
}

function redirectResponse(location: string, extraHeaders?: Record<string, string>): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
      ...(extraHeaders || {}),
    },
  });
}

function buildSessionCookie(value: string, maxAge: number, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

async function readJsonBody(req: Request): Promise<Record<string, any>> {
  const text = await req.text();
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, "JSON 파싱에 실패했습니다.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "JSON 객체 형식이 필요합니다.");
  }
  return parsed as Record<string, any>;
}

function getSessionId(req: Request, context: Context): string {
  const fromContext = context.cookies?.get(SESSION_COOKIE_NAME);
  if (fromContext) return fromContext;
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return "";
}

async function getCurrentUser(req: Request, context: Context): Promise<UserRecord | null> {
  const sid = getSessionId(req, context);
  const session = await getSession(sid);
  return session ? session.user : null;
}

async function requireUser(req: Request, context: Context): Promise<UserRecord> {
  const user = await getCurrentUser(req, context);
  if (!user) {
    throw new HttpError(401, "카카오 로그인이 필요합니다.");
  }
  return user;
}

function getRequestOrigin(req: Request, url: URL): string {
  const origHost = (req.headers.get("x-original-host") || "").split(",")[0].trim();
  const fwdHost = (req.headers.get("x-forwarded-host") || "").split(",")[0].trim();
  const fwdProto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim();
  const resolvedHost = origHost || fwdHost;
  if (resolvedHost) {
    const proto = fwdProto || url.protocol.replace(":", "") || "http";
    return `${proto}://${resolvedHost}`;
  }
  return url.origin;
}

export default async function handler(req: Request, context: Context): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method.toUpperCase();
  const origin = getRequestOrigin(req, url);
  const isHttps = origin.startsWith("https://");
  const kakao = getKakaoConfig(origin);

  try {
    // --- Kakao OAuth ---
    if (method === "GET" && path === "/auth/kakao/login") {
      const nextPath = sanitizeNextPath(url.searchParams.get("next"));
      if (!kakao.isConfigured) {
        return redirectResponse("/?auth_error=not_configured");
      }
      const state = crypto.randomBytes(24).toString("base64url");
      const expiresAt = Date.now() / 1000 + OAUTH_STATE_TTL_SECONDS;
      await saveOAuthState(state, nextPath, expiresAt);
      return redirectResponse(buildKakaoAuthorizeUrl(kakao, state));
    }

    if (method === "GET" && path === "/auth/kakao/callback") {
      if (!kakao.isConfigured) {
        return redirectResponse("/?auth_error=not_configured");
      }
      if (url.searchParams.get("error")) {
        return redirectResponse("/?auth_error=kakao_denied");
      }
      const code = (url.searchParams.get("code") || "").trim();
      const state = (url.searchParams.get("state") || "").trim();
      const nextPath = await consumeOAuthState(state, Date.now() / 1000);
      if (!code || nextPath === null) {
        return redirectResponse("/?auth_error=invalid_state");
      }

      try {
        const tokenData = await exchangeCodeForToken(kakao, code);
        const accessToken = String(tokenData.access_token || "").trim();
        if (!accessToken) {
          throw new Error("액세스 토큰이 비어 있습니다.");
        }
        const profile = await fetchKakaoUserProfile(accessToken);
        const expiresIn = Number(tokenData.expires_in);
        const tokenExpiresAt =
          Number.isFinite(expiresIn) && expiresIn > 0
            ? new Date(Date.now() + expiresIn * 1000).toISOString().slice(0, 19)
            : "";

        const userRecord = await upsertKakaoUser({
          kakaoId: profile.kakaoId,
          name: profile.nickname,
          profileImage: profile.profileImage,
          accessToken,
          refreshToken: String(tokenData.refresh_token || "").trim(),
          tokenExpiresAt,
          now: nowIso(),
        });

        const sessionId = crypto.randomBytes(32).toString("base64url");
        await saveSession(sessionId, userRecord, accessToken, nowIso());

        return redirectResponse(sanitizeNextPath(nextPath), {
          "Set-Cookie": buildSessionCookie(sessionId, SESSION_MAX_AGE_SECONDS, isHttps),
        });
      } catch (err) {
        console.error("[KAKAO AUTH ERROR]", err);
        return redirectResponse("/?auth_error=kakao_failed");
      }
    }

    // --- API: Health & Auth ---
    if (method === "GET" && path === "/api/health") {
      return jsonResponse(200, { ok: true });
    }

    if (method === "GET" && path === "/api/auth/me") {
      const user = await getCurrentUser(req, context);
      return jsonResponse(200, {
        configured: kakao.isConfigured,
        redirectUri: kakao.redirectUri,
        authenticated: user !== null,
        user,
      });
    }

    if (method === "PUT" && path === "/api/auth/me") {
      const user = await requireUser(req, context);
      const body = await readJsonBody(req);
      const userToken = user.userToken.trim();
      if (!userToken) {
        throw new HttpError(400, "사용자 토큰이 유효하지 않습니다. 다시 로그인해 주세요.");
      }
      const cleanName = String(body.name || "").trim().slice(0, 30);
      if (!cleanName) {
        throw new HttpError(400, "이름을 입력해 주세요.");
      }
      const updated = await updateUserName(userToken, cleanName, nowIso());
      if (!updated) {
        throw new HttpError(404, "사용자 정보를 찾을 수 없습니다.");
      }
      return jsonResponse(200, { user: updated });
    }

    if (method === "POST" && path === "/api/auth/logout") {
      const sid = getSessionId(req, context);
      const removed = await deleteSession(sid);
      if (removed) {
        if (removed.accessToken) {
          await logoutKakaoUser(removed.accessToken);
        }
        if (removed.user.userToken) {
          await clearUserOAuthTokens(removed.user.userToken, nowIso());
        }
      }
      return jsonResponse(
        200,
        { ok: true },
        { "Set-Cookie": buildSessionCookie("", 0, isHttps) }
      );
    }

    // --- API: Rooms ---
    if (path === "/api/rooms") {
      const user = await requireUser(req, context);
      if (method === "GET") {
        const rooms = await listMyRooms(user);
        return jsonResponse(200, { rooms });
      }
      if (method === "POST") {
        const body = await readJsonBody(req);
        const room = await createRoom(body, user);
        return jsonResponse(201, { room });
      }
    }

    const mMeta = path.match(/^\/api\/rooms\/([^/]+)\/meta$/);
    if (mMeta && method === "GET") {
      const roomId = decodeURIComponent(mMeta[1]);
      const meta = await getRoomMeta(roomId);
      return jsonResponse(200, { meta });
    }

    const mVerify = path.match(/^\/api\/rooms\/([^/]+)\/verify$/);
    if (mVerify && method === "POST") {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mVerify[1]);
      const body = await readJsonBody(req);
      const room = await verifyRoom(roomId, user, String(body.password || ""));
      return jsonResponse(200, { ok: true, room });
    }

    const mPartDelete = path.match(/^\/api\/rooms\/([^/]+)\/participants\/([^/]+)$/);
    if (mPartDelete && method === "DELETE") {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mPartDelete[1]);
      const pid = decodeURIComponent(mPartDelete[2]);
      const room = await deleteParticipant(roomId, user, pid);
      return jsonResponse(200, { room });
    }

    const mPart = path.match(/^\/api\/rooms\/([^/]+)\/participants$/);
    if (mPart && method === "POST") {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mPart[1]);
      const pw = req.headers.get("x-room-password") || "";
      const body = await readJsonBody(req);
      const result = await upsertParticipant(roomId, user, body, pw);
      return jsonResponse(200, result);
    }

    const mConfDelete = path.match(/^\/api\/rooms\/([^/]+)\/confirm\/([^/]+)$/);
    if (mConfDelete && method === "DELETE") {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mConfDelete[1]);
      const cid = decodeURIComponent(mConfDelete[2]);
      const room = await deleteConfirmedSchedule(roomId, user, cid);
      return jsonResponse(200, { room });
    }

    const mConf = path.match(/^\/api\/rooms\/([^/]+)\/confirm$/);
    if (mConf && method === "POST") {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mConf[1]);
      const body = await readJsonBody(req);
      const room = await confirmSchedule(roomId, user, body);
      return jsonResponse(200, { room });
    }

    const mRoom = path.match(/^\/api\/rooms\/([^/]+)$/);
    if (mRoom) {
      const user = await requireUser(req, context);
      const roomId = decodeURIComponent(mRoom[1]);
      if (method === "GET") {
        const pw = req.headers.get("x-room-password") || "";
        const room = await getRoom(roomId, user, pw);
        return jsonResponse(200, { room });
      }
      if (method === "PUT") {
        const body = await readJsonBody(req);
        const room = await updateRoom(roomId, user, body);
        return jsonResponse(200, { room });
      }
      if (method === "DELETE") {
        await deleteRoom(roomId, user);
        return jsonResponse(200, { ok: true });
      }
    }

    return jsonResponse(404, { error: "API 경로를 찾을 수 없습니다." });
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse(err.status, { error: err.message });
    }
    console.error("[API ERROR]", err);
    return jsonResponse(500, { error: "서버 처리 중 오류가 발생했습니다." });
  }
}

export const config: Config = {
  path: ["/api/*", "/auth/*"],
};
