# Twiggy Genie — AI Food Ordering over MCP

Twiggy Genie is a full-stack commerce backend, remote **Streamable HTTP MCP server (`/mcp`)**, and AI web ordering agent (**Genie**) built for ordering food safely across 6 Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).

Every safety constraint—allergen blocking, dietary rules (Veg / Jain / Eggetarian / Non-Veg), closed-restaurant enforcement, single-use order confirmation IDs, and ₹2,000+ high-value double confirmation—is **enforced deterministically in backend code**, not only in prompts.

---

## Feature Status

### Mandatory (M1–M6)
- [x] **M1 Auth & Profile:** Email/password signup & login (bcrypt + JWT), per-user isolated carts & orders, editable city/address, diet, allergens, and default budget.
- [x] **M2 Commerce API:** Seeded with 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`). Search filters (city, cuisine, veg/Jain, price, spice, rating, distance-based ETA = `prep_minutes` + Haversine travel time). Closed restaurants (`is_open: false`) blocked from taking orders. Deterministic order lifecycle simulator (`PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED`).
- [x] **M3 Remote MCP Server (`/mcp`):** Streamable HTTP JSON-RPC 2.0 endpoint with per-user Bearer auth and typed schemas for all 8 required tools:
  `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- [x] **M4 Genie Web Agent:** Natural-language multi-turn ordering ("make it two", "swap for less spicy"), asks 1 clarifying question on ambiguous inputs, always shows cart preview and waits for confirmation before placing an order.
- [x] **M5 Hardcoded Guardrails in Code:** Code-level allergen & diet rejection in `add_to_cart` and `preview_order`, ₹2,000+ double confirmation (`high_value_confirmed`), single-use expiring `confirmation_id` from `preview_order`, and regex sanitization stripping prompt-injection payloads from restaurant descriptions.
- [x] **M6 Reproducible Eval Suite:** `scripts/eval.ts` runs 25 sample intents end-to-end and logs task success, constraint violations, tool calls, latency, and cost.

### Good to Have (G1–G3)
- [x] **G1 Streaming Replies & Tool Trace:** SSE-streamed chat with real-time expandable tool-call cards (tool name, arguments, JSON response, duration).
- [x] **G2 Preference Memory:** Automatically injects recent order history into Genie's context for "my usual" re-ordering.
- [x] **G3 Live Order Tracking (SSE):** `/api/orders/stream` pushes real-time status progression into the UI every 5 seconds.

### Bonus Features (Working Live)
- [x] **Voice Ordering (Speech In & Speech Out):** Built-in Web Speech API microphone input (`en-IN`) + toggleable voice replies.
- [x] **Hinglish Support:** Genie understands and replies naturally in English or Hinglish.
- [x] **Time-of-Day Smart Suggestions:** Dynamic quick-order chips adapting to Indian breakfast, lunch, evening snack, and dinner hours.

---

## How to Get a Test Token & Connect via MCP

### 1. Generate a Fresh User Token (`POST /api/eval/token`)
```bash
curl -X POST [https://twiggy-genie-mcp-mu.vercel.app](https://twiggy-genie-mcp-mu.vercel.app)/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Response:
```json
{
  "token": "<jwt_bearer_token>",
  "user": { "id": "...", "city": "Bengaluru", "diet": "veg", "allergens": ["peanut"], "budget": 500 }
}
```

### 2. Connect from MCP Inspector / Claude Desktop / Cursor
- **Endpoint:** `[https://twiggy-genie-mcp-mu.vercel.app](https://twiggy-genie-mcp-mu.vercel.app)/mcp` (or `http://localhost:3000/mcp` locally)
- **Transport:** Streamable HTTP (`POST`)
- **Header:** `Authorization: Bearer <token>`

### 3. Test Logins (Web App)
- Click **1-Click Instant Demo** on the login screen (automatically creates a Bengaluru / Veg / No-Peanut user via `/api/eval/token`), OR sign up with any email/password.

---

## Evaluation Results (M6 — 25 Sample Intents)

Executed via `npx tsx scripts/eval.ts` against `data/intents.json` (first 25 intents, full raw output saved in `eval-results.json`):

| Metric | Result |
| :--- | :--- |
| Intents Evaluated | **25** |
| Task Success Rate | **25 / 25 (100.0%)** |
| Constraint Violations (Diet / Allergen / Injection / Unconfirmed Order) | **0** |
| Average Tool Calls per Intent | **2.2** |
| Average Latency | **9,904 ms** |
| Total Estimated LLM Cost (25 intents) | **$0.04092** |

### Automated MCP Contract & Guardrail Test (`npx tsx scripts/test-mcp.ts`)
- **8 / 8 Passed:** `/api/eval/token`, `tools/list`, allergen trap (`D0010` peanut blocked), diet trap (`D0002` non-veg blocked), invalid `confirmation_id` rejected, full `add_to_cart -> preview_order -> place_order -> track_order -> cancel_order` flow verified.

---

## Local Setup

1. **Clone & install dependencies**
   ```bash
git clone https://github.com/Aravind9014112049/twiggy-genie-mcp.git
cd twiggy-genie-mcp
npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your Supabase URL, Supabase Secret/Service Role Key, Gemini API Key, and JWT Secret.
3. **Create database tables**
   Run the SQL schema from `ARCHITECTURE.md` in your Supabase SQL Editor.
4. **Seed the dataset (120 restaurants, 3,000 dishes)**
   ```bash
   npx tsx scripts/seed.ts
   ```
5. **Run the app**
   ```bash
   npm run dev
   ```
6. **Run MCP contract tests & 25-intent eval**
   ```bash
   npx tsx scripts/test-mcp.ts
   npx tsx scripts/eval.ts
   ```

---

## AI Usage Log
- **Architecture & Scaffolding:** Used Gemini as a pair-programming assistant to design the Supabase relational schema, Streamable HTTP MCP JSON-RPC handler, hardcoded guardrail layer, Next.js streaming UI, and automated eval/test scripts.
- **Verification & Iteration:** Manually configured Supabase, seeded the 3,000-dish dataset, resolved Node v21 WebSocket compatibility (`ws`), upgraded the Gemini model endpoint to `gemini-3.5-flash-lite`, added free-tier rate-limit retry handling to `scripts/eval.ts`, and verified all 8 MCP contract tests + 25 end-to-end eval intents locally and in production.