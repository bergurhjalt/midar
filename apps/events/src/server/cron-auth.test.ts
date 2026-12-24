import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cronGuard } from "./cron-auth";

const req = (authorization?: string) => ({
  headers: { get: (name: string) => (name.toLowerCase() === "authorization" ? (authorization ?? null) : null) },
});

describe("cronGuard", () => {
  it("answers 401 for a missing or wrong Bearer when the secret is set", async () => {
    const missing = cronGuard(req(), "correct-secret");
    assert.equal(missing?.status, 401);
    assert.deepEqual(await missing!.json(), { error: "unauthorized" });

    const wrong = cronGuard(req("Bearer wrong-secret"), "correct-secret");
    assert.equal(wrong?.status, 401);
    const body = await wrong!.text();
    assert.equal(body.includes("correct-secret"), false);
    assert.equal(body.includes("wrong-secret"), false);
  });

  it("answers 503 without leaking the secret name or value when the secret is unset", async () => {
    const denied = cronGuard(req("Bearer anything"), "");
    assert.equal(denied?.status, 503);
    const body = await denied!.text();
    assert.equal(body.includes("CRON_SECRET"), false);
    assert.equal(body.includes("anything"), false);
    assert.deepEqual(JSON.parse(body), { error: "unavailable" });
  });

  it("accepts the matching Bearer", () => {
    assert.equal(cronGuard(req("Bearer correct-secret"), "correct-secret"), null);
  });
});
