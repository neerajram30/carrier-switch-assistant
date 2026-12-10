import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { authConfig } from "../auth.config";
import { resolveUserRole } from "../lib/admin";
import proxy from "../proxy";

interface AuthUser {
  id: string;
  email: string;
  name: string;
  token?: string;
}

type AuthorizeFn = (
  credentials: Record<string, unknown> | null,
) => Promise<AuthUser | null>;

interface AuthProviderItem {
  id?: string;
  name?: string;
  options?: {
    authorize?: AuthorizeFn;
  };
  authorize?: AuthorizeFn;
}

describe("NextAuth JWT Session Management & Security", () => {
  const credentialsProvider = (authConfig.providers as AuthProviderItem[]).find(
    (p) => p.id === "credentials" || p.name === "Credentials",
  );
  const authorize: AuthorizeFn =
    credentialsProvider?.options?.authorize ||
    credentialsProvider?.authorize ||
    (async () => null);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Session & Security Configuration", () => {
    it("configures JWT strategy with 30-day session lifespan", () => {
      expect(authConfig.session).toBeDefined();
      expect(authConfig.session?.strategy).toBe("jwt");
      expect(authConfig.session?.maxAge).toBe(30 * 24 * 60 * 60);
    });

    it("enforces secure httpOnly session cookies with lax same-site policy", () => {
      expect(authConfig.cookies).toBeDefined();
      const cookiesMap = authConfig.cookies as
        | Record<
            string,
            { options: { httpOnly: boolean; sameSite: string; path: string } }
          >
        | undefined;
      const sessionTokenCookie = cookiesMap?.sessionToken;
      expect(sessionTokenCookie).toBeDefined();
      expect(sessionTokenCookie?.options.httpOnly).toBe(true);
      expect(sessionTokenCookie?.options.sameSite).toBe("lax");
      expect(sessionTokenCookie?.options.path).toBe("/");
    });

    it("defines explicit sign-in and error page redirects", () => {
      expect(authConfig.pages?.signIn).toBe("/login");
      expect(authConfig.pages?.error).toBe("/login");
    });
  });

  describe("Credentials Provider Authorization", () => {
    it("rejects empty or missing credentials without contacting API", async () => {
      const fetchSpy = vi.spyOn(global, "fetch");

      const nullResult = await authorize(null);
      const emptyResult = await authorize({ email: "", password: "" });
      const noPassResult = await authorize({ email: "user@example.com" });

      expect(nullResult).toBeNull();
      expect(emptyResult).toBeNull();
      expect(noPassResult).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("rejects invalid email formats without contacting API", async () => {
      const fetchSpy = vi.spyOn(global, "fetch");

      const result = await authorize({
        email: "invalid-email-address",
        password: "Password123!",
      });

      expect(result).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("authenticates valid credentials against API and returns user with JWT token", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          user: {
            id: "user-uuid-1234",
            email: "valid.user@example.com",
            name: "Alex Morgan",
          },
          accessToken: "jwt-access-token-xyz",
        }),
      } as Response);

      const user = await authorize({
        email: "valid.user@example.com",
        password: "correctPassword",
      });

      expect(user).not.toBeNull();
      expect(user?.id).toBe("user-uuid-1234");
      expect(user?.email).toBe("valid.user@example.com");
      expect(user?.name).toBe("Alex Morgan");
      expect(user?.token).toBe("jwt-access-token-xyz");
    });

    it("returns null on invalid credentials when API returns 401 Unauthorized", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          message: "Invalid email or password",
        }),
      } as Response);

      const user = await authorize({
        email: "attacker@example.com",
        password: "wrongPassword",
      });

      expect(user).toBeNull();
    });
  });

  describe("JWT and Session Callbacks", () => {
    it("stores user identification and accessToken in JWT token payload", async () => {
      const jwtCallback = authConfig.callbacks?.jwt;
      expect(jwtCallback).toBeDefined();

      const user = {
        id: "user-uuid-5678",
        email: "engineer@company.com",
        name: "Sarah Connor",
        token: "signed-bearer-token-999",
      };

      type JwtCallbackFn = (params: {
        token: Record<string, unknown>;
        user?: Record<string, unknown>;
      }) => Promise<Record<string, unknown>>;

      const initialToken = {};
      const token = await (jwtCallback as unknown as JwtCallbackFn)({
        token: initialToken,
        user,
      });

      expect(token.id).toBe("user-uuid-5678");
      expect(token.email).toBe("engineer@company.com");
      expect(token.name).toBe("Sarah Connor");
      expect(token.apiToken).toBe("signed-bearer-token-999");
    });

    it("populates session user from JWT token payload", async () => {
      const sessionCallback = authConfig.callbacks?.session;
      expect(sessionCallback).toBeDefined();

      type SessionCallbackFn = (params: {
        session: { user: Record<string, unknown>; expires: string };
        token: Record<string, unknown>;
      }) => Promise<{ user: Record<string, unknown>; expires: string }>;

      const token = {
        id: "user-uuid-5678",
        apiToken: "signed-bearer-token-999",
      };

      const initialSession = {
        user: {
          name: "Sarah Connor",
          email: "engineer@company.com",
        },
        expires: new Date(Date.now() + 86400000).toISOString(),
      };

      const session = await (sessionCallback as unknown as SessionCallbackFn)({
        session: initialSession,
        token,
      });

      expect(session.user.id).toBe("user-uuid-5678");
      expect(session.user.apiToken).toBe("signed-bearer-token-999");
      expect(session.user.email).toBe("engineer@company.com");
      expect(session.user.role).toBe("user");
    });

    it("assigns admin role in JWT and session for emails configured via ADMIN_EMAIL", async () => {
      const previousAdminEmail = process.env.ADMIN_EMAIL;
      process.env.ADMIN_EMAIL = "admin@example.com";

      try {
        const jwtCallback = authConfig.callbacks?.jwt;
        const sessionCallback = authConfig.callbacks?.session;

        type JwtCallbackFn = (params: {
          token: Record<string, unknown>;
          user?: Record<string, unknown>;
        }) => Promise<Record<string, unknown>>;
        type SessionCallbackFn = (params: {
          session: { user: Record<string, unknown>; expires: string };
          token: Record<string, unknown>;
        }) => Promise<{ user: Record<string, unknown>; expires: string }>;

        const token = await (jwtCallback as unknown as JwtCallbackFn)({
          token: {},
          user: {
            id: "admin-uuid-1",
            email: "admin@example.com",
            name: "Workspace Admin",
          },
        });

        expect(token.role).toBe("admin");

        const session = await (sessionCallback as unknown as SessionCallbackFn)(
          {
            session: {
              user: {
                name: "Workspace Admin",
                email: "admin@example.com",
              },
              expires: new Date(Date.now() + 86400000).toISOString(),
            },
            token,
          },
        );

        expect(session.user.role).toBe("admin");
      } finally {
        if (previousAdminEmail === undefined) {
          delete process.env.ADMIN_EMAIL;
        } else {
          process.env.ADMIN_EMAIL = previousAdminEmail;
        }
      }
    });
  });

  it("ignores public administrator email hints when assigning roles", () => {
    vi.stubEnv("NEXT_PUBLIC_ADMIN_EMAIL", "public-hint@example.com");
    vi.stubEnv("NEXT_PUBLIC_ADMIN_EMAILS", "second-public-hint@example.com");
    try {
      expect(resolveUserRole("public-hint@example.com")).toBe("user");
      expect(resolveUserRole("second-public-hint@example.com")).toBe("user");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe("Route Protection & Security Enforcement", () => {
    it.each(["/onboarding", "/explore", "/track", "/experience"])(
      "redirects signed-out visitors from %s to login",
      (pathname) => {
        const response = proxy(new NextRequest(`http://localhost${pathname}`));
        expect(response.headers.get("location")).toBe(
          `http://localhost/login?callbackUrl=${encodeURIComponent(pathname)}`,
        );
      },
    );

    it.each(["/", "/login", "/signup", "/status", "/api/auth/signin"])(
      "passes %s through the proxy",
      (pathname) => {
        const response = proxy(new NextRequest(`http://localhost${pathname}`));
        expect(response.headers.get("x-middleware-next")).toBe("1");
      },
    );

    it.each(["/settings", "/dashboard/settings"])(
      "lets %s enforce administrator access in the route",
      (pathname) => {
        const response = proxy(new NextRequest(`http://localhost${pathname}`));
        expect(response.headers.get("x-middleware-next")).toBe("1");
      },
    );
  });
});
