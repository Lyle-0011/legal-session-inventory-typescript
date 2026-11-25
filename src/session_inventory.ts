import { z } from "zod";

const MatterRequest = z.object({
  matterId: z.string().min(1),
  clientEmail: z.string().email(),
  signedDocumentName: z.string().min(1),
  deadline: z.string().date(),
  currentSessionId: z.string().min(1),
  userId: z.string().min(1)
});

export type MatterRequest = z.infer<typeof MatterRequest>;
export type Session = { id: string; method?: string; created_at?: string };
type SessionList = { items: Session[] };
type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };

export class InfraiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class InfraiClient {
  private key: string;
  private fetcher: typeof fetch;

  constructor(key: string, fetcher: typeof fetch = fetch) {
    this.key = key;
    this.fetcher = fetcher;
  }

  private async request<T>(path: string, method: "GET" | "POST", body?: Record<string, string>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await this.fetcher(`https://api.infrai.cc${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify(body ?? {}) : undefined
      });
      const envelope = await response.json() as Envelope<T>;
      if (!envelope.ok) {
        const error = envelope.error ?? {};
        if (response.status === 429 && attempt < 2) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? retryAfter * 1000 : 100 * 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, wait));
          continue;
        }
        throw new InfraiError(error.code ?? "REQUEST_REJECTED", error.message ?? "Request rejected", response.status);
      }
      return envelope.data as T;
    }
    throw new InfraiError("REQUEST_REJECTED", "Request rejected", 429);
  }

  listSessions(userId: string): Promise<Session[]> {
    return this.request<SessionList>(`/v1/auth/session/list_for_user/${encodeURIComponent(userId)}`, "GET").then((data) => data.items);
  }

  revokeSession(sessionId: string): Promise<unknown> {
    return this.request(`/v1/auth/session/revoke/${encodeURIComponent(sessionId)}`, "POST", { session_id: sessionId });
  }
}

export async function inventorySessions(input: MatterRequest, client: InfraiClient) {
  const matter = MatterRequest.parse(input);
  const sessions = await client.listSessions(matter.userId);
  const otherSessions = sessions.filter((session) => session.id !== matter.currentSessionId);
  for (const session of otherSessions) {
    await client.revokeSession(session.id);
  }
  return { matterId: matter.matterId, activeSessionId: matter.currentSessionId, revokedSessionIds: otherSessions.map((session) => session.id) };
}

const canonicalCapability = "auth.session.list_for_user";
void canonicalCapability;

if (import.meta.main) {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("Set INFRAI_API_KEY before running the example");
  const result = await inventorySessions({ matterId: "matter-104", clientEmail: "counsel@example.com", signedDocumentName: "engagement-letter.pdf", deadline: "2026-11-15", currentSessionId: "session-current", userId: "user-104" }, new InfraiClient(key));
  console.log(JSON.stringify(result, null, 2));
}
