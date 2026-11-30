import type { AuthState } from "../types";
import { BrandLogoSvg, KakaoSymbol } from "../components/Icon";

interface LoginViewProps {
  auth: AuthState;
  errorMsg: string;
  onKakaoLogin: () => void;
}

export function LoginView({ auth, errorMsg, onKakaoLogin }: LoginViewProps) {
  return (
    <section id="viewLogin" className="view-section">
      <div className="card login-card">
        <div className="login-hero">
          <span className="login-brand-icon" aria-hidden="true">
            <BrandLogoSvg gradientId="loginIconBg" />
          </span>
          <h1>언제보자고?</h1>
          <p className="muted-text">
            카카오 계정으로 로그인하면 비밀번호 없이 방을 만들고 팀 연습 일정을 바로 조율할 수 있어요.
          </p>
        </div>

        {errorMsg && (
          <p id="loginErrorMsg" className="error-text">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          id="kakaoLoginBtn"
          className="btn-kakao"
          disabled={!auth.configured}
          onClick={onKakaoLogin}
        >
          <KakaoSymbol />
          <span>카카오 로그인</span>
        </button>

        {!auth.configured && (
          <div id="kakaoConfigNotice" className="kakao-config-notice">
            <strong>카카오 REST API 키 설정이 필요합니다</strong>
            <p>
              프로젝트 루트의 <code>.env.example</code>을 <code>.env</code>로 복사한 뒤 아래 항목을
              입력하고 서버를 재시작해 주세요.
            </p>
            <ul>
              <li>
                <code>KAKAO_REST_API_KEY</code>: Kakao Developers 앱의 REST API 키
              </li>
              <li>
                <code>KAKAO_REDIRECT_URI</code>:{" "}
                <code id="kakaoRedirectUriHint">
                  {auth.redirectUri || "http://127.0.0.1:8765/auth/kakao/callback"}
                </code>
              </li>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
