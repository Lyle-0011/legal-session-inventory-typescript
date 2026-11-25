import test from "node:test";
import assert from "node:assert/strict";
import { InfraiClient, inventorySessions } from "./session_inventory.ts";

test("keeps the current device and revokes other sessions", async () => {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method ?? "", body: init?.body as string | undefined });
    const data = calls.length === 1 ? { items: [{ id: "session-current" }, { id: "session-tablet" }, { id: "session-old" }] } : {};
    return new Response(JSON.stringify({ ok: true, data, metadata: {} }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await inventorySessions({ matterId: "matter-104", clientEmail: "counsel@example.com", signedDocumentName: "engagement-letter.pdf", deadline: "2026-11-15", currentSessionId: "session-current", userId: "user-104" }, new InfraiClient("test-key", fetcher));
  assert.deepEqual(result.revokedSessionIds, ["session-tablet", "session-old"]);
  assert.equal(result.activeSessionId, "session-current");
  assert.equal(calls.length, 3);
  assert.equal(JSON.parse(calls[1].body ?? "{}").session_id, "session-tablet");
});
