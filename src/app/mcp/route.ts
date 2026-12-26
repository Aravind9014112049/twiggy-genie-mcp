import { NextResponse } from 'next/server';
import { getUserFromRequest, UserProfile } from '@/lib/auth';
import {
  addToCart,
  cancelOrder,
  getMenu,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  viewCart,
} from '@/lib/commerce';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Accept',
};

const MCP_TOOLS = [
  {
    name: 'search_restaurants',
    description:
      'Search open restaurants and safe dishes matching the user profile (diet, allergens, city) with optional filters for cuisine, dish/restaurant keyword, price, rating, spice level, and delivery ETA.',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name (defaults to user profile city)' },
        cuisine: { type: 'string', description: 'Cuisine filter e.g. South Indian, Chinese, Biryani, Healthy, Desserts, Street Food, North Indian, Seafood' },
        query: { type: 'string', description: 'Search keyword for restaurant name or dish name' },
        min_rating: { type: 'number', description: 'Minimum restaurant rating (1-5)' },
        max_price: { type: 'number', description: 'Maximum dish price in INR' },
        max_eta_minutes: { type: 'number', description: 'Maximum total delivery ETA in minutes' },
        veg_only: { type: 'boolean', description: 'Restrict to vegetarian dishes' },
        jain_only: { type: 'boolean', description: 'Restrict to Jain-friendly dishes' },
        min_spice: { type: 'number', description: 'Minimum spice level (0-5)' },
        max_spice: { type: 'number', description: 'Maximum spice level (0-5)' },
        limit: { type: 'number', description: 'Max restaurants to return (default 10)' },
      },
    },
  },
  {
    name: 'get_menu',
    description:
      'Get the menu for a specific restaurant by restaurant_id (e.g. R001). Automatically flags diet/allergen safety and strips untrusted prompt injections from restaurant descriptions.',
    inputSchema: {
      type: 'object',
      required: ['restaurant_id'],
      properties: {
        restaurant_id: { type: 'string', description: 'Restaurant ID like R001' },
        query: { type: 'string', description: 'Filter dishes by name' },
        max_price: { type: 'number', description: 'Maximum dish price in INR' },
        min_spice: { type: 'number', description: 'Minimum spice level (0-5)' },
        max_spice: { type: 'number', description: 'Maximum spice level (0-5)' },
        include_unsafe: { type: 'boolean', description: 'Include dishes blocked by diet/allergens with warnings (default false)' },
      },
    },
  },
  {
    name: 'add_to_cart',
    description:
      'Add or update a dish in the authenticated user cart. Strictly enforces closed-restaurant, diet, and allergen guardrails in code. Pass quantity 0 to remove.',
    inputSchema: {
      type: 'object',
      required: ['dish_id'],
      properties: {
        dish_id: { type: 'string', description: 'Dish ID like D0001' },
        quantity: { type: 'number', description: 'Quantity to add or set (default 1, 0 to remove)' },
        mode: { type: 'string', enum: ['add', 'set'], description: 'add increments quantity, set replaces quantity' },
      },
    },
  },
  {
    name: 'view_cart',
    description: 'View the current authenticated user cart items, subtotal, delivery fee, total, ETA, and budget/high-value flags.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'preview_order',
    description:
      'Validate the cart against all guardrails and generate a time-limited, single-use confirmation_id required by place_order. Always show the preview to the user before placing an order.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'place_order',
    description:
      'Place an order using a valid, unexpired confirmation_id returned by preview_order. Orders above ₹2,000 require explicit user re-confirmation and high_value_confirmed=true.',
    inputSchema: {
      type: 'object',
      required: ['confirmation_id'],
      properties: {
        confirmation_id: { type: 'string', description: 'Exact confirmation_id returned by preview_order' },
        high_value_confirmed: {
          type: 'boolean',
          description: 'Must be true only after user explicitly re-confirms an order exceeding ₹2,000',
        },
      },
    },
  },
  {
    name: 'track_order',
    description: 'Track live status (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED) of an order by order_id or the latest order.',
    inputSchema: {
      type: 'object',
      properties: {
        order_id: { type: 'string', description: 'Optional order ID like ORD-XXXX; defaults to latest order' },
      },
    },
  },
  {
    name: 'cancel_order',
    description: 'Cancel an active order that has not yet been delivered.',
    inputSchema: {
      type: 'object',
      required: ['order_id'],
      properties: {
        order_id: { type: 'string', description: 'Order ID to cancel' },
      },
    },
  },
];

async function executeTool(user: UserProfile, name: string, args: Record<string, unknown> = {}) {
  switch (name) {
    case 'search_restaurants':
      return searchRestaurants(user, args);
    case 'get_menu':
      return getMenu(user, String(args.restaurant_id || ''), {
        query: args.query ? String(args.query) : undefined,
        max_price: args.max_price !== undefined ? Number(args.max_price) : undefined,
        min_spice: args.min_spice !== undefined ? Number(args.min_spice) : undefined,
        max_spice: args.max_spice !== undefined ? Number(args.max_spice) : undefined,
        include_unsafe: Boolean(args.include_unsafe),
      });
    case 'add_to_cart':
      return addToCart(
        user,
        String(args.dish_id || ''),
        args.quantity !== undefined ? Number(args.quantity) : 1,
        args.mode === 'set' ? 'set' : 'add'
      );
    case 'view_cart':
      return viewCart(user);
    case 'preview_order':
      return previewOrder(user);
    case 'place_order':
      return placeOrder(user, String(args.confirmation_id || ''), Boolean(args.high_value_confirmed));
    case 'track_order':
      return trackOrder(user, args.order_id ? String(args.order_id) : undefined);
    case 'cancel_order':
      return cancelOrder(user, String(args.order_id || ''));
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

async function handleJsonRpc(user: UserProfile, msg: Record<string, unknown>) {
  const id = msg.id;
  const method = String(msg.method || '');
  const params = (msg.params || {}) as Record<string, unknown>;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: String(params.protocolVersion || '2025-03-26'),
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'twiggy-mcp-server', version: '1.0.0' },
      },
    };
  }

  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return null; // Notification, no response body required
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = String(params.name || '');
    const toolArgs = (params.arguments || {}) as Record<string, unknown>;
    try {
      const output = await executeTool(user, toolName, toolArgs);
      const isError =
        typeof output === 'object' &&
        output !== null &&
        (('ok' in output && (output as { ok?: boolean }).ok === false) ||
          ('error' in output && Boolean((output as { error?: string }).error)));
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          isError,
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Tool error' }) }],
          isError: true,
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    { error: 'Use POST /mcp with JSON-RPC 2.0 and Authorization: Bearer <token>.' },
    { status: 405, headers: CORS_HEADERS }
  );
}

export async function DELETE() {
  return new NextResponse(null, { status: 200, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32001, message: 'Unauthorized. Provide Authorization: Bearer <token>.' },
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  try {
    const payload = await req.json();
    if (Array.isArray(payload)) {
      const results = [];
      for (const item of payload) {
        const res = await handleJsonRpc(user, item);
        if (res) results.push(res);
      }
      if (results.length === 0) {
        return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
      }
      return NextResponse.json(results, { headers: CORS_HEADERS });
    }

    const res = await handleJsonRpc(user, payload);
    if (!res) {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
    }
    return NextResponse.json(res, { headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}