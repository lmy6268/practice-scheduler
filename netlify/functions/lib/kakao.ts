const KAKAO_AUTH_URL = "https://kauth.kakao.com/oauth/authorize";
const KAKAO_TOKEN_URL = "https://kauth.kakao.com/oauth/token";
const KAKAO_USER_ME_URL = "https://kapi.kakao.com/v2/user/me";
const KAKAO_LOGOUT_URL = "https://kapi.kakao.com/v1/user/logout";

function readEnv(key: string): string {
  const netlifyGlobal = (globalThis as any).Netlify;
  const fromNetlify =
    netlifyGlobal && netlifyGlobal.env && typeof netlifyGlobal.env.get === "function"
      ? netlifyGlobal.env.get(key)
      : undefined;
  return String(fromNetlify ?? process.env[key] ?? "").trim();
}

export interface KakaoConfig {
  restApiKey: string;
  redirectUri: string;
  clientSecret: string;
  scope: string;
  isConfigured: boolean;
}

export function getKakaoConfig(requestOrigin: string): KakaoConfig {
  const restApiKey = readEnv("KAKAO_REST_API_KEY");
  const redirectUri = readEnv("KAKAO_REDIRECT_URI") || `${requestOrigin}/auth/kakao/callback`;
  const clientSecret = readEnv("KAKAO_CLIENT_SECRET");
  const scope = readEnv("KAKAO_SCOPE") || "profile_nickname";
  const isConfigured = Boolean(
    restApiKey && restApiKey !== "your_kakao_rest_api_key_here" && redirectUri
  );
  return { restApiKey, redirectUri, clientSecret, scope, isConfigured };
}

export function buildKakaoAuthorizeUrl(cfg: KakaoConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: cfg.restApiKey,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    state,
  });
  if (cfg.scope) {
    params.set("scope", cfg.scope);
  }
  return `${KAKAO_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForToken(
  cfg: KakaoConfig,
  code: string
): Promise<Record<string, any>> {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: cfg.restApiKey,
    redirect_uri: cfg.redirectUri,
    code,
  });
  if (cfg.clientSecret) {
    params.set("client_secret", cfg.clientSecret);
  }

  const resp = await fetch(KAKAO_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
      Accept: "application/json",
    },
    body: params.toString(),
  });
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    throw new Error(`카카오 토큰 발급 실패 (${resp.status}): ${detail}`);
  }
  return (await resp.json()) as Record<string, any>;
}

export async function fetchKakaoUserProfile(accessToken: string): Promise<{
  kakaoId: string;
  nickname: string;
  profileImage: string;
}> {
  const resp = await fetch(KAKAO_USER_ME_URL, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
      Accept: "application/json",
    },
  });
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    throw new Error(`카카오 사용자 정보 조회 실패 (${resp.status}): ${detail}`);
  }
  const raw = (await resp.json()) as Record<string, any>;
  const kakaoId = String(raw.id ?? "").trim();
  if (!kakaoId) {
    throw new Error("카카오 사용자 ID를 확인할 수 없습니다.");
  }

  const kakaoAccount =
    raw.kakao_account && typeof raw.kakao_account === "object" ? raw.kakao_account : {};
  const profile =
    kakaoAccount.profile && typeof kakaoAccount.profile === "object" ? kakaoAccount.profile : {};
  const properties =
    raw.properties && typeof raw.properties === "object" ? raw.properties : {};

  const nickname = (
    String(profile.nickname || "").trim() || String(properties.nickname || "").trim()
  ).slice(0, 30);

  const profileImage =
    String(profile.thumbnail_image_url || "").trim() ||
    String(profile.profile_image_url || "").trim() ||
    String(properties.thumbnail_image || "").trim() ||
    String(properties.profile_image || "").trim();

  return { kakaoId, nickname, profileImage };
}

export async function logoutKakaoUser(accessToken: string): Promise<void> {
  if (!accessToken) return;
  try {
    await fetch(KAKAO_LOGOUT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
      },
      body: "",
    });
  } catch {
    // Best-effort Kakao token invalidation; local session is still cleared.
  }
}
