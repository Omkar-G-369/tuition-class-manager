import { describe, it, expect } from "vitest";
import {
  isPublicPath,
  parseSignOutScope,
  loginRedirectPath,
} from "./auth-rules";

describe("isPublicPath", () => {
  it("allow exactly the public pages", () => {
    for (const p of ["/", "/login", "/privacy", "/auth/callback", "/join"]) {
      expect(isPublicPath(p)).toBe(true);
    }

  });
  const notPublic = [
    "/app",
    "/app/fees",
    "/app/new-class",
    "/LOGIN",
    "/Login",
    "/login/",
    "/login/extra",
    "/login/../app",
    "//login",
    "/%6Cogin",
    "/auth",
    "/auth/callback/",
    "/auth/signout",
    "/privacy/../app",
    "/api/anything",
    "/admin",
    "/unknown-page",
    "",
    "login",
    "/login?next=/app",
  ];

  for (const p of notPublic) {
    it(`need a session: ${JSON.stringify(p)}`, () => {
      expect(isPublicPath(p)).toBe(false);
    });
  }
});

describe("loginRedirectPath", () => {
  it("remembers an allowlist page", () => {
    expect(loginRedirectPath("/app/fees")).toBe("/login?next=%2Fapp%2Ffees");
    expect(loginRedirectPath("/app")).toBe("/login?next=%2Fapp");
  });

  it("forgets anything that is not on the redirect allowlist", () => {
    expect(loginRedirectPath("/app/fees/123")).toBe("/login?next=%2Fapp");
    expect(loginRedirectPath("/something-else")).toBe("/login?next=%2Fapp");
    expect(loginRedirectPath("//evil.example")).toBe("/login?next=%2Fapp");
    expect(loginRedirectPath("/login")).toBe("/login?next=%2Fapp");
  });
});


describe('parseSignOutScope', () => {
  it('accepts local and global', () => {
    expect(parseSignOutScope('local')).toBe('local');
    expect(parseSignOutScope('global')).toBe('global');
  });
  it('falls back to the gentler "local" for anything else', () => {
    for (const v of ['others', 'GLOBAL', '', ' global', null, undefined, 1, {}, ['global']]) {
      expect(parseSignOutScope(v)).toBe('local');
    }
  });
});