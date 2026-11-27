// WEBSOCKET CHANNELS  ==============================================================
export const WS_URLS = {
  // registration: 'ws://127.0.0.1:46875/v1/registration',
  // dashboard: 'ws://127.0.0.1:46875/v1/dashboard',
  dashboard: 'ws://47.80.91.176:46875/v1/dashboard',
  auth: 'ws://47.80.91.176:46875/v1/auth',
} as const;

export type Feed = keyof typeof WS_URLS;

export type WsUrl = (typeof WS_URLS)[Feed];

// ==================================================================================

// WEBSOCKET MESSAGE TYPE ===========================================================
// Login and Registration Page
export type AuthMsgType =
  | Init
  | EventMessage
  | Session
  | UserLogin
  | UserRegister
  | UserProfile
  | InvalidCredentials;

export interface AuthTokens {
  id_token?: string;
  refresh_token?: string;
}

export const isAuthTokens = (
  v: unknown,
): v is AuthTokens & { id_token: string; refresh_token: string } => {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o['id_token'] === 'string' &&
    o['id_token'].length > 0 &&
    typeof o['refresh_token'] === 'string' &&
    o['refresh_token'].length > 0
  );
};

export interface UserLogin {
  type: 'user_login';
  payload: AuthTokens;
}

export interface UserRegister {
  type: 'user_register';
  payload: any;
}

export interface UserProfile {
  type: 'user_profile';
  payload: any;
}
export interface InvalidCredentials {
  type: 'invalid_credentials';
}

export interface TokenExpired {
  type: 'token_expired';
}

export interface RefreshAuthTokens {
  type: 'refresh_auth_tokens';
  payload: AuthTokens;
}

export interface Denied {
  type: 'denied';
}

// Dashboard Page
export type DashboardMsgType =
  | Init
  | EventMessage
  | Session
  | TokenExpired
  | RefreshAuthTokens
  | Denied;

// ==================================================================================
export interface Session {
  type: 'session';
  payload: {
    session?: string;
  };
}
export interface Init {
  type: 'init';
}

export type EventSeverity = 'success' | 'info' | 'warning' | 'error';
export interface EventMessage {
  type: 'event_message';
  message: {
    severity: EventSeverity;
    detail: string;
  };
}
