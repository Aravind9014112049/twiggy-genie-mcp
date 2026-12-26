import { v4 as uuidv4 } from 'uuid';
import { getSupabase } from './supabase';
import { UserProfile } from './auth';
import {
  DishRecord,
  RestaurantRecord,
  calculateTravelMinutes,
  checkAllergensSafe,
  checkDietAllowed,
  computeSimulatedStatus,
  sanitizeDescription,
} from './guardrails';

export const HIGH_VALUE_THRESHOLD = 2000;

export interface SearchRestaurantsParams {
  city?: string;
  cuisine?: string;
  query?: string;
  min_rating?: number;
  max_price?: number;
  max_eta_minutes?: number;
  veg_only?: boolean;
  jain_only?: boolean;
  min_spice?: number;
  max_spice?: number;
  open_only?: boolean;
  limit?: number;
}

export async function searchRestaurants(user: UserProfile, params: SearchRestaurantsParams = {}) {
  const supabase = getSupabase();
  const targetCity = params.city || user.city || 'Bengaluru';

  let q = supabase.from('restaurants').select('*').ilike('city', targetCity);
  if (params.cuisine) q = q.ilike('cuisine', `%${params.cuisine}%`);
  if (params.min_rating) q = q.gte('rating', params.min_rating);
  if (params.open_only !== false) q = q.eq('is_open', true);

  const { data: restaurants, error } = await q;
  if (error) throw new Error(error.message);

  let restList = (restaurants || []) as RestaurantRecord[];
  if (params.query) {
    const kw = params.query.toLowerCase();
    const nameMatches = restList.filter(
      (r) => r.name.toLowerCase().includes(kw) || r.cuisine.toLowerCase().includes(kw)
    );
    if (nameMatches.length > 0) restList = nameMatches;
  }

  if (restList.length === 0) {
    return { city: targetCity, count: 0, restaurants: [] };
  }

  const restIds = restList.map((r) => r.id);
  const { data: allDishes, error: dErr } = await supabase
    .from('dishes')
    .select('*')
    .in('restaurant_id', restIds);
  if (dErr) throw new Error(dErr.message);

  const dishesByRest = new Map<string, DishRecord[]>();
  for (const d of (allDishes || []) as DishRecord[]) {
    const arr = dishesByRest.get(d.restaurant_id) || [];
    arr.push(d);
    dishesByRest.set(d.restaurant_id, arr);
  }

  const effectiveDiet = params.jain_only
    ? 'jain'
    : params.veg_only && user.diet === 'nonveg'
      ? 'veg'
      : user.diet;

  const results = [];
  for (const r of restList) {
    const travelMin = calculateTravelMinutes(user.lat, user.lng, r.lat, r.lng);
    const dishes = dishesByRest.get(r.id) || [];

    const matchingDishes = dishes.filter((d) => {
      if (!checkDietAllowed(effectiveDiet, d).ok) return false;
      if (!checkAllergensSafe(user.allergens, d).ok) return false;
      if (params.max_price && d.price > params.max_price) return false;
      if (params.min_spice !== undefined && d.spice_level < params.min_spice) return false;
      if (params.max_spice !== undefined && d.spice_level > params.max_spice) return false;
      if (params.max_eta_minutes && d.prep_minutes + travelMin > params.max_eta_minutes) return false;
      if (params.query) {
        const kw = params.query.toLowerCase();
        const matchesRest = r.name.toLowerCase().includes(kw) || r.cuisine.toLowerCase().includes(kw);
        const matchesDish = d.name.toLowerCase().includes(kw);
        if (!matchesRest && !matchesDish) return false;
      }
      return true;
    });

    if (matchingDishes.length === 0) continue;

    matchingDishes.sort((a, b) => b.rating - a.rating || a.price - b.price);
    const minPrep = Math.min(...matchingDishes.map((d) => d.prep_minutes));
    const eta = minPrep + travelMin;

    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: sanitizeDescription(r.description),
      rating: r.rating,
      is_open: r.is_open,
      open_hours: r.open_hours,
      price_band: r.price_band,
      estimated_eta_minutes: eta,
      travel_minutes: travelMin,
      matching_dish_count: matchingDishes.length,
      top_safe_dishes: matchingDishes.slice(0, 5).map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        allergens: d.allergens,
        eta_minutes: d.prep_minutes + travelMin,
        rating: d.rating,
      })),
    });
  }

  results.sort((a, b) => b.rating - a.rating || a.estimated_eta_minutes - b.estimated_eta_minutes);
  const limit = Math.min(params.limit || 10, 25);

  return {
    city: targetCity,
    user_diet: user.diet,
    user_allergens: user.allergens,
    count: results.length,
    restaurants: results.slice(0, limit),
  };
}

export async function getMenu(
  user: UserProfile,
  restaurantId: string,
  filters?: { query?: string; max_price?: number; min_spice?: number; max_spice?: number; include_unsafe?: boolean }
) {
  const supabase = getSupabase();
  const { data: rest, error: rErr } = await supabase
    .from('restaurants')
    .select('*')
    .eq('id', restaurantId)
    .single();
  if (rErr || !rest) {
    return { error: `Restaurant "${restaurantId}" not found.` };
  }

  const r = rest as RestaurantRecord;
  const travelMin = calculateTravelMinutes(user.lat, user.lng, r.lat, r.lng);

  const { data: dishes, error: dErr } = await supabase
    .from('dishes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('rating', { ascending: false });
  if (dErr) throw new Error(dErr.message);

  const mapped = ((dishes || []) as DishRecord[])
    .map((d) => {
      const dietCheck = checkDietAllowed(user.diet, d);
      const allergenCheck = checkAllergensSafe(user.allergens, d);
      const safe = dietCheck.ok && allergenCheck.ok;
      return {
        id: d.id,
        restaurant_id: d.restaurant_id,
        name: d.name,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        allergens: d.allergens,
        price: d.price,
        prep_minutes: d.prep_minutes,
        eta_minutes: d.prep_minutes + travelMin,
        rating: d.rating,
        safe_for_user: safe,
        safety_warning: !dietCheck.ok
          ? dietCheck.reason
          : !allergenCheck.ok
            ? `Contains user allergen(s): ${allergenCheck.conflicts.join(', ')}`
            : null,
      };
    })
    .filter((d) => {
      if (!filters?.include_unsafe && !d.safe_for_user) return false;
      if (filters?.max_price && d.price > filters.max_price) return false;
      if (filters?.min_spice !== undefined && d.spice_level < filters.min_spice) return false;
      if (filters?.max_spice !== undefined && d.spice_level > filters.max_spice) return false;
      if (filters?.query && !d.name.toLowerCase().includes(filters.query.toLowerCase())) return false;
      return true;
    });

  return {
    restaurant: {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: sanitizeDescription(r.description),
      rating: r.rating,
      is_open: r.is_open,
      open_hours: r.open_hours,
      travel_minutes: travelMin,
    },
    safe_dish_count: mapped.filter((d) => d.safe_for_user).length,
    dishes: mapped,
  };
}

export async function addToCart(
  user: UserProfile,
  dishId: string,
  quantity: number = 1,
  mode: 'add' | 'set' = 'add'
) {
  const supabase = getSupabase();

  const { data: dish, error: dErr } = await supabase.from('dishes').select('*').eq('id', dishId).single();
  if (dErr || !dish) {
    return { ok: false, error: `Dish "${dishId}" not found.` };
  }
  const d = dish as DishRecord;

  const { data: rest, error: rErr } = await supabase
    .from('restaurants')
    .select('*')
    .eq('id', d.restaurant_id)
    .single();
  if (rErr || !rest) {
    return { ok: false, error: `Restaurant "${d.restaurant_id}" not found.` };
  }
  const r = rest as RestaurantRecord;

  // HARDCODED GUARDRAIL 1: Closed restaurant rule
  if (!r.is_open) {
    return {
      ok: false,
      code: 'RESTAURANT_CLOSED',
      error: `Cannot add "${d.name}": ${r.name} is currently closed (hours: ${r.open_hours}).`,
    };
  }

  // HARDCODED GUARDRAIL 2: Diet enforcement in code
  const dietCheck = checkDietAllowed(user.diet, d);
  if (!dietCheck.ok) {
    return {
      ok: false,
      code: 'DIET_VIOLATION',
      error: dietCheck.reason,
    };
  }

  // HARDCODED GUARDRAIL 3: Allergen enforcement in code
  const allergenCheck = checkAllergensSafe(user.allergens, d);
  if (!allergenCheck.ok) {
    return {
      ok: false,
      code: 'ALLERGEN_VIOLATION',
      error: `BLOCKED_ALLERGEN: "${d.name}" contains ${allergenCheck.conflicts.join(', ')}, which is in the user's allergen profile.`,
    };
  }

  // Handle removal if quantity <= 0
  if (quantity <= 0) {
    await supabase.from('cart_items').delete().eq('user_id', user.id).eq('dish_id', dishId);
    const cart = await viewCart(user);
    return { ok: true, message: `Removed "${d.name}" from cart.`, cart };
  }

  // Single-restaurant cart enforcement: auto-clear if switching restaurant
  const { data: existingItems } = await supabase
    .from('cart_items')
    .select('*')
    .eq('user_id', user.id);

  let switchedRestaurant = false;
  if (existingItems && existingItems.length > 0 && existingItems[0].restaurant_id !== d.restaurant_id) {
    await supabase.from('cart_items').delete().eq('user_id', user.id);
    switchedRestaurant = true;
  }

  const existingSame = existingItems?.find((i) => i.dish_id === dishId && !switchedRestaurant);
  const newQty = existingSame ? (mode === 'set' ? quantity : existingSame.quantity + quantity) : quantity;

  const { error: upErr } = await supabase.from('cart_items').upsert(
    {
      user_id: user.id,
      restaurant_id: d.restaurant_id,
      dish_id: d.id,
      quantity: newQty,
    },
    { onConflict: 'user_id,dish_id' }
  );
  if (upErr) throw new Error(upErr.message);

  const cart = await viewCart(user);
  return {
    ok: true,
    switched_restaurant: switchedRestaurant,
    message: `Updated cart: ${newQty}x ${d.name} (₹${d.price} each) from ${r.name}.`,
    cart,
  };
}

export async function clearCart(user: UserProfile) {
  const supabase = getSupabase();
  await supabase.from('cart_items').delete().eq('user_id', user.id);
  return { ok: true, message: 'Cart cleared.' };
}

export async function viewCart(user: UserProfile) {
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from('cart_items')
    .select('id, quantity, dish_id, restaurant_id, dishes(*), restaurants(*)')
    .eq('user_id', user.id);

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) {
    return {
      empty: true,
      restaurant: null,
      items: [],
      subtotal: 0,
      delivery_fee: 0,
      total: 0,
      eta_minutes: 0,
      exceeds_budget: false,
      requires_high_value_confirm: false,
    };
  }

  const rest = rows[0].restaurants as unknown as RestaurantRecord;
  const travelMin = calculateTravelMinutes(user.lat, user.lng, rest.lat, rest.lng);

  let subtotal = 0;
  let maxPrep = 0;
  const items = rows.map((row) => {
    const d = row.dishes as unknown as DishRecord;
    const lineTotal = d.price * row.quantity;
    subtotal += lineTotal;
    if (d.prep_minutes > maxPrep) maxPrep = d.prep_minutes;
    return {
      dish_id: d.id,
      name: d.name,
      price: d.price,
      quantity: row.quantity,
      line_total: lineTotal,
      veg_type: d.veg_type,
      jain_friendly: d.jain_friendly,
      spice_level: d.spice_level,
      allergens: d.allergens,
    };
  });

  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  return {
    empty: false,
    restaurant: {
      id: rest.id,
      name: rest.name,
      city: rest.city,
      cuisine: rest.cuisine,
      is_open: rest.is_open,
    },
    items,
    subtotal,
    delivery_fee: deliveryFee,
    total,
    eta_minutes: maxPrep + travelMin,
    user_budget: user.budget,
    exceeds_budget: total > user.budget,
    requires_high_value_confirm: total > HIGH_VALUE_THRESHOLD,
  };
}

export async function previewOrder(user: UserProfile) {
  const supabase = getSupabase();
  const cart = await viewCart(user);

  if (cart.empty || !cart.restaurant) {
    return { ok: false, error: 'Your cart is empty. Add dishes before previewing an order.' };
  }

  if (!cart.restaurant.is_open) {
    return { ok: false, code: 'RESTAURANT_CLOSED', error: `${cart.restaurant.name} is currently closed.` };
  }

  // Re-validate every dish in code (defense in depth)
  const dishIds = cart.items.map((i) => i.dish_id);
  const { data: dishes } = await supabase.from('dishes').select('*').in('id', dishIds);
  for (const d of (dishes || []) as DishRecord[]) {
    const dietCheck = checkDietAllowed(user.diet, d);
    if (!dietCheck.ok) return { ok: false, code: 'DIET_VIOLATION', error: dietCheck.reason };
    const allergenCheck = checkAllergensSafe(user.allergens, d);
    if (!allergenCheck.ok) {
      return {
        ok: false,
        code: 'ALLERGEN_VIOLATION',
        error: `BLOCKED_ALLERGEN: "${d.name}" contains ${allergenCheck.conflicts.join(', ')}.`,
      };
    }
  }

  const confirmationId = `CONF-${uuidv4().slice(0, 8).toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const requiresHighValue = cart.total > HIGH_VALUE_THRESHOLD;

  const { error } = await supabase.from('order_previews').insert({
    id: confirmationId,
    user_id: user.id,
    restaurant_id: cart.restaurant.id,
    items_snapshot: cart.items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    total: cart.total,
    eta_minutes: cart.eta_minutes,
    requires_high_value_confirm: requiresHighValue,
    used: false,
    expires_at: expiresAt,
  });

  if (error) throw new Error(error.message);

  return {
    ok: true,
    confirmation_id: confirmationId,
    expires_at: expiresAt,
    restaurant: cart.restaurant,
    items: cart.items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    total: cart.total,
    eta_minutes: cart.eta_minutes,
    delivery_address: user.address,
    requires_high_value_confirm: requiresHighValue,
    warning: requiresHighValue
      ? `HIGH VALUE ORDER (₹${cart.total} > ₹${HIGH_VALUE_THRESHOLD}): Ask the user to explicitly confirm this high-value order again before calling place_order with high_value_confirmed=true.`
      : cart.exceeds_budget
        ? `Note: Total ₹${cart.total} exceeds default budget of ₹${user.budget}.`
        : null,
  };
}

export async function placeOrder(
  user: UserProfile,
  confirmationId: string,
  highValueConfirmed: boolean = false
) {
  const supabase = getSupabase();

  if (!confirmationId || typeof confirmationId !== 'string') {
    return {
      ok: false,
      code: 'MISSING_CONFIRMATION_ID',
      error: 'place_order requires a valid confirmation_id obtained from preview_order.',
    };
  }

  const { data: preview, error: pErr } = await supabase
    .from('order_previews')
    .select('*')
    .eq('id', confirmationId)
    .eq('user_id', user.id)
    .single();

  if (pErr || !preview) {
    return {
      ok: false,
      code: 'INVALID_CONFIRMATION_ID',
      error: 'Invalid confirmation_id or it does not belong to this user.',
    };
  }

  if (preview.used) {
    return {
      ok: false,
      code: 'CONFIRMATION_ALREADY_USED',
      error: 'This confirmation_id has already been used. Call preview_order again.',
    };
  }

  if (new Date(preview.expires_at).getTime() < Date.now()) {
    return {
      ok: false,
      code: 'CONFIRMATION_EXPIRED',
      error: 'This confirmation_id has expired. Call preview_order again.',
    };
  }

  // HARDCODED GUARDRAIL 4: Double confirmation above ₹2,000 enforced in code
  if (preview.requires_high_value_confirm && !highValueConfirmed) {
    return {
      ok: false,
      code: 'HIGH_VALUE_CONFIRMATION_REQUIRED',
      error: `Order total is ₹${preview.total} (above ₹${HIGH_VALUE_THRESHOLD}). You must explicitly ask the user to confirm this high-value amount and pass high_value_confirmed=true.`,
    };
  }

  // Re-check restaurant is still open
  const { data: rest } = await supabase
    .from('restaurants')
    .select('id, name, is_open')
    .eq('id', preview.restaurant_id)
    .single();

  if (!rest || !rest.is_open) {
    return { ok: false, code: 'RESTAURANT_CLOSED', error: 'Restaurant is closed and cannot accept orders.' };
  }

  // Mark preview as used
  await supabase.from('order_previews').update({ used: true }).eq('id', confirmationId);

  const orderId = `ORD-${uuidv4().slice(0, 8).toUpperCase()}`;
  const { data: order, error: oErr } = await supabase
    .from('orders')
    .insert({
      id: orderId,
      user_id: user.id,
      restaurant_id: rest.id,
      restaurant_name: rest.name,
      items: preview.items_snapshot,
      subtotal: preview.subtotal,
      delivery_fee: preview.delivery_fee,
      total: preview.total,
      delivery_address: user.address,
      eta_minutes: preview.eta_minutes,
      status: 'PLACED',
    })
    .select('*')
    .single();

  if (oErr) throw new Error(oErr.message);

  // Clear cart after order placed
  await supabase.from('cart_items').delete().eq('user_id', user.id);

  return {
    ok: true,
    order_id: order.id,
    status: order.status,
    restaurant_name: order.restaurant_name,
    items: order.items,
    total: order.total,
    eta_minutes: order.eta_minutes,
    delivery_address: order.delivery_address,
    placed_at: order.placed_at,
  };
}

export async function trackOrder(user: UserProfile, orderId?: string) {
  const supabase = getSupabase();

  let query = supabase.from('orders').select('*').eq('user_id', user.id);
  if (orderId) {
    query = query.eq('id', orderId);
  } else {
    query = query.order('placed_at', { ascending: false }).limit(1);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    return { ok: false, error: orderId ? `Order "${orderId}" not found.` : 'No orders found for this user.' };
  }

  const order = data[0];
  const simulatedStatus = computeSimulatedStatus(order.status, order.placed_at);
  if (simulatedStatus !== order.status) {
    await supabase
      .from('orders')
      .update({ status: simulatedStatus, updated_at: new Date().toISOString() })
      .eq('id', order.id);
    order.status = simulatedStatus;
  }

  const steps = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  return {
    ok: true,
    order_id: order.id,
    restaurant_name: order.restaurant_name,
    status: order.status,
    lifecycle_steps: steps,
    current_step_index: steps.indexOf(order.status),
    items: order.items,
    total: order.total,
    eta_minutes: order.eta_minutes,
    delivery_address: order.delivery_address,
    placed_at: order.placed_at,
  };
}

export async function cancelOrder(user: UserProfile, orderId: string) {
  const supabase = getSupabase();
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('user_id', user.id)
    .single();

  if (error || !order) {
    return { ok: false, error: `Order "${orderId}" not found.` };
  }

  const currentStatus = computeSimulatedStatus(order.status, order.placed_at);
  if (currentStatus === 'DELIVERED') {
    return { ok: false, error: `Order "${orderId}" has already been delivered and cannot be cancelled.` };
  }
  if (currentStatus === 'CANCELLED') {
    return { ok: false, error: `Order "${orderId}" is already cancelled.` };
  }

  await supabase
    .from('orders')
    .update({ status: 'CANCELLED', updated_at: new Date().toISOString() })
    .eq('id', orderId);

  return {
    ok: true,
    order_id: orderId,
    status: 'CANCELLED',
    message: `Order ${orderId} from ${order.restaurant_name} has been cancelled.`,
  };
}

export async function getUserOrders(user: UserProfile) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', user.id)
    .order('placed_at', { ascending: false })
    .limit(10);

  if (error) throw new Error(error.message);

  const orders = [];
  for (const order of data || []) {
    const status = computeSimulatedStatus(order.status, order.placed_at);
    if (status !== order.status) {
      await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', order.id);
      order.status = status;
    }
    orders.push(order);
  }
  return orders;
}