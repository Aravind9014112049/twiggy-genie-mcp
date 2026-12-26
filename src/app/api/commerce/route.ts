import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getMenu,
  getUserOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  viewCart,
} from '@/lib/commerce';

export async function GET(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'cart';

  try {
    if (action === 'cart') {
      const cart = await viewCart(user);
      const orders = await getUserOrders(user);
      return NextResponse.json({ cart, orders });
    }
    if (action === 'restaurants') {
      const data = await searchRestaurants(user, {
        city: searchParams.get('city') || undefined,
        cuisine: searchParams.get('cuisine') || undefined,
        query: searchParams.get('query') || undefined,
        max_price: searchParams.get('max_price') ? Number(searchParams.get('max_price')) : undefined,
        min_rating: searchParams.get('min_rating') ? Number(searchParams.get('min_rating')) : undefined,
        max_eta_minutes: searchParams.get('max_eta') ? Number(searchParams.get('max_eta')) : undefined,
      });
      return NextResponse.json(data);
    }
    if (action === 'menu') {
      const id = searchParams.get('restaurant_id') || '';
      const data = await getMenu(user, id, { include_unsafe: true });
      return NextResponse.json(data);
    }
    if (action === 'track') {
      const id = searchParams.get('order_id') || undefined;
      return NextResponse.json(await trackOrder(user, id));
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const action = body.action;

  try {
    if (action === 'add_to_cart') {
      return NextResponse.json(await addToCart(user, body.dish_id, Number(body.quantity ?? 1), body.mode || 'add'));
    }
    if (action === 'clear_cart') {
      return NextResponse.json(await clearCart(user));
    }
    if (action === 'preview_order') {
      return NextResponse.json(await previewOrder(user));
    }
    if (action === 'place_order') {
      return NextResponse.json(await placeOrder(user, body.confirmation_id, Boolean(body.high_value_confirmed)));
    }
    if (action === 'cancel_order') {
      return NextResponse.json(await cancelOrder(user, body.order_id));
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Error' }, { status: 500 });
  }
}