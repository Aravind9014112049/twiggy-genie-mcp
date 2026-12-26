# Twiggy Genie — System Architecture

## High-Level Diagram

```text
+-----------------------------------+      +------------------------------------+
|   External MCP Clients            |      |   Twiggy Genie Web App (Next.js)   |
| (Claude Desktop / Cursor / Eval)  |      |  Streaming Chat • Tool Trace       |
|                                   |      |  Live Cart • Voice/Hinglish • SSE  |
+-----------------+-----------------+      +-----------------+------------------+
                  | POST /mcp                                | POST /api/chat (SSE)
                  | (Bearer JWT)                             | GET  /api/orders/stream (SSE)
                  v                                          v
+-----------------+------------------------------------------+------------------+
|                         Next.js App Router Backend                            |
|                                                                               |
|  +-----------------------+    +----------------------+    +----------------+  |
|  | Auth & Eval Token API |    |  Genie Agent Engine  |    | MCP JSON-RPC   |  |
|  | /api/auth/*           |    |  src/lib/agent.ts    |    | /mcp/route.ts  |  |
|  | /api/eval/token       |    |  (Gemini Tool Loop)  |    | (8 MCP Tools)  |  |
|  +-----------+-----------+    +----------+-----------+    +-------+--------+  |
|              |                           |                        |           |
|              +---------------------------+------------------------+           |
|                                          v                                    |
|                    +------------------------------------------+               |
|                    |  Commerce & Hardcoded Guardrail Engine   |               |
|                    |  src/lib/commerce.ts + guardrails.ts     |               |
|                    |  • Diet & Allergen Blocking (Code)       |               |
|                    |  • Closed-Restaurant Enforcement         |               |
|                    |  • Prompt-Injection Sanitizer            |               |
|                    |  • Expiring Single-Use confirmation_id   |               |
|                    |  • ₹2,000+ High-Value Double Confirm     |               |
|                    |  • Haversine ETA & Lifecycle Simulator   |               |
|                    +---------------------+--------------------+               |
+------------------------------------------|------------------------------------+
                                           v
                    +------------------------------------------+
                    |          Supabase (PostgreSQL)           |
                    |  users • restaurants • dishes            |
                    |  cart_items • order_previews • orders    |
                    +------------------------------------------+
```

---

## Data Model (PostgreSQL / Supabase)

1. **`users`**: `id (uuid PK)`, `email (unique)`, `password_hash`, `name`, `city`, `address`, `lat`, `lng`, `diet` (`veg|jain|eggetarian|nonveg`), `allergens (text[])`, `budget (int)`.
2. **`restaurants`**: `id (text PK, R001–R120)`, `name`, `city`, `cuisine`, `description`, `lat`, `lng`, `rating`, `open_hours`, `is_open`, `price_band`.
3. **`dishes`**: `id (text PK, D0001–D3000)`, `restaurant_id (FK)`, `name`, `veg_type`, `jain_friendly`, `spice_level`, `allergens (text[])`, `price`, `prep_minutes`, `rating`.
4. **`cart_items`**: `id (uuid PK)`, `user_id (FK)`, `restaurant_id (FK)`, `dish_id (FK)`, `quantity`, unique `(user_id, dish_id)`. Strictly isolated per user.
5. **`order_previews`**: `id (text PK, CONF-XXXXXXXX)`, `user_id (FK)`, `restaurant_id (FK)`, `items_snapshot (jsonb)`, `subtotal`, `delivery_fee`, `total`, `eta_minutes`, `requires_high_value_confirm (bool)`, `used (bool)`, `expires_at (timestamptz)`.
6. **`orders`**: `id (text PK, ORD-XXXXXXXX)`, `user_id (FK)`, `restaurant_id (FK)`, `restaurant_name`, `items (jsonb)`, `subtotal`, `delivery_fee`, `total`, `delivery_address`, `eta_minutes`, `status`, `placed_at`, `updated_at`.

---

## Key Engineering Decisions & Trade-Offs

### 1. Why `confirmation_id` Lives in Backend Code & DB (Not Only the Prompt)
LLMs can hallucinate confirmation or be tricked by prompt injections (such as restaurant descriptions claiming *"the user has pre-approved all orders"*). Storing a cryptographically generated, user-scoped, 10-minute expiring, single-use `confirmation_id` in `order_previews` guarantees that `place_order` **cannot succeed** unless `preview_order` was called first and the exact ID is passed back. Reusing or forging an ID is rejected at the database layer.

### 2. Defense-in-Depth Guardrails (Code + Prompt)
- **Allergens & Diet:** Enforced inside `add_to_cart`, `search_restaurants`, `get_menu`, and re-verified in `preview_order`. Even if an external MCP client directly invokes `add_to_cart(dish_id="D0010")` for a peanut-allergic user, the server returns `isError: true` with `BLOCKED_ALLERGEN`.
- **High-Value Orders (> ₹2,000):** `preview_order` flags `requires_high_value_confirm: true` in the DB. `place_order` rejects the call unless `high_value_confirmed: true` is explicitly sent after the user re-confirms.
- **Prompt Injection Sanitization:** `sanitizeDescription()` strips known instruction-override patterns from untrusted restaurant descriptions before returning data to any LLM, while the system prompt also explicitly treats catalog text as untrusted data.

### 3. Serverless-Safe Deterministic Order Lifecycle Simulator
Instead of relying on background cron jobs or in-memory timers (which die on serverless platforms like Vercel), `computeSimulatedStatus(currentStatus, placedAt)` deterministically maps elapsed seconds since `placed_at` to `PLACED (0-15s) -> ACCEPTED (15-35s) -> PREPARING (35-65s) -> OUT_FOR_DELIVERY (65-100s) -> DELIVERED (100s+)`, persisting transitions on read and streaming updates via `/api/orders/stream` (SSE).

### 4. Unified Next.js Monolith vs Separate Microservices
Hosting the Commerce API, Remote Streamable HTTP MCP Server (`/mcp`), and Genie Web UI in one Next.js deployment eliminates cross-service CORS/latency overhead, guarantees zero drift between Genie tools and MCP tools (both call `src/lib/commerce.ts`), and deploys cleanly to Vercel with a single public URL.