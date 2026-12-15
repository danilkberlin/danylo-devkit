import { describe, expect, it } from "vitest";

import { looksSecret } from "../index";

describe("looksSecret", () => {
  it.each([
    "PASSWORD",
    "DB_PASSWORD",
    "dbPassword",
    "db.password",
    "PGPASSWORD",
    "DB_PASS",
    "DB_PWD",
    "JWT_SECRET",
    "SECRET_KEY_BASE",
    "CLIENT_SECRETS",
    "GITHUB_TOKEN",
    "API_KEY",
    "STRIPE_APIKEY",
    "APP_KEY",
    "AWS_ACCESS_KEY_ID",
    "PRIVATE_KEY",
    "NEXT_PUBLIC_SECRET",
    "PASSWORD_SALT",
    "GOOGLE_CREDENTIALS",
  ])("knows the name %s", (name) => {
    expect(looksSecret(name, "x")).toBe(true);
  });

  it.each([
    "NODE_ENV",
    "DATABASE_URL",
    "PORT",
    "PWD",
    "MONKEY",
    "KEYBOARD",
    "COMPASS",
    "BYPASS_CACHE",
    "PUBLIC_KEY",
    "STRIPE_PUBLISHABLE_KEY",
    "RECAPTCHA_SITE_KEY",
    "TOKEN_TTL",
    "PASSWORD_MIN_LENGTH",
    "OAUTH_TOKEN_URL",
    "SECRET_FILE",
    "_",
  ])("leaves out the name %s", (name) => {
    expect(looksSecret(name, "x")).toBe(false);
  });

  // Put together here, so that scanners don't take them for real ones.
  it.each([
    "postgres://app:pass@db:5432/app",
    "redis://:pass@cache",
    `-----BEGIN RSA ${"PRIVATE"} KEY-----\nabc`,
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc",
    `AKIA${"A".repeat(16)}`,
    `ghp_${"a".repeat(36)}`,
    `sk_live_${"a".repeat(24)}`,
    `https://hooks.slack.com/${"services"}/T0/B0/x`,
    `https://discord.com/api/${"webhooks"}/1/x`,
  ])("knows the value %s", (value) => {
    expect(looksSecret("VALUE", value)).toBe(true);
  });

  it.each([
    "",
    "postgres://app@db:5432/app",
    "https://example.com:8080/a@b",
    "https://example.com/?time=10:20@home",
    "-----BEGIN PUBLIC KEY-----",
    "sk-short",
  ])("leaves out the value %j", (value) => {
    expect(looksSecret("VALUE", value)).toBe(false);
  });
});
