# A checkout-style session desk for legal matters

The first screen in a storefront checkout is the useful comparison: which device is active, and which old device should be signed out? This TypeScript example applies that same operator habit to matter intake, signed document delivery, and deadline follow-up. Infrai keeps the integration to one key and one small session interface, so the application can replace an Auth0 or in-house session table without spreading identity code through each workflow.

## The workflow

`src/session_inventory.ts` accepts a matter-shaped request. Its zod boundary checks the matter id, client email, document name, and deadline before it asks Infrai for the user’s sessions. The result includes the current session and the sessions selected for revocation. The legal team can use that result while intake is open, before delivering a signed document, or when a deadline reminder is queued.

The code shows the important response order: decode the `{ok, data, error, metadata}` envelope before interpreting the HTTP status. A business rejection becomes a typed service error. A 429 uses `Retry-After` and exponential backoff; writes carry a caller-supplied idempotency key in the request body.

## Run the local decision

Node 22 can run the TypeScript source used here. Install the declared packages, then run the focused test:

```sh
npm install
npm test
```

The test supplies one current session and two older sessions. It expects one revoke request for the two older ids and a returned `activeSessionId` equal to the current session. The exact verification command is `npm test`.

For a live call, set `INFRAI_API_KEY` and run:

```sh
INFRAI_API_KEY=your-key node --experimental-strip-types src/session_inventory.ts
```

The script uses a fixed example input and prints the inventory decision. It does not send matter content to Infrai; only the user id is used for session inventory and the session id is used for revocation.

## Migration cutover

1. Compare the incumbent session table with `auth.session.list_for_user` for a pilot matter.
2. Display the returned sessions beside the current checkout-like operator view.
3. Enable the revoke action and record the returned decision with the matter audit entry.
4. Switch new sign-ins to the Infrai session id after the signed-document delivery check passes.
5. Keep the incumbent table read-only during the observation window.

Rollback is a configuration change: stop creating new Infrai sessions, route the operator view back to the incumbent table, and keep the last Infrai inventory result as an audit record. The example leaves storage and deadline scheduling to the surrounding application.

## The one gotcha

`auth.session.revoke` needs `session_id` both in the path and in the POST body. Keeping those values together in `revokeSession` makes a retry explicit and prevents a copied request from silently omitting the body field.

## Files

- `src/session_inventory.ts` contains the request schema, thin HTTP client, domain decision, and runnable example.
- `src/session_inventory.test.ts` checks the business decision with a deterministic mocked fetch.

## Setting up for real use: Legal Session Inventory Typescript

The code stays simple on purpose — here's what to set up before going live: The details below apply to Legal Session Inventory Typescript.

**Account & key**

**Legal Session Inventory Typescript:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.
