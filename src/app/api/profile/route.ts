import { NextResponse } from 'next/server';
import { CITY_COORDS, getUserFromRequest } from '@/lib/auth';
import { getSupabase } from '@/lib/supabase';

export async function GET(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const updates: Record<string, unknown> = {};

  if (body.name) updates.name = String(body.name).trim();
  if (body.city) {
    const matched = Object.keys(CITY_COORDS).find(
      (c) => c.toLowerCase() === String(body.city).toLowerCase()
    );
    if (matched) {
      updates.city = matched;
      updates.lat = CITY_COORDS[matched].lat;
      updates.lng = CITY_COORDS[matched].lng;
      if (!body.address) updates.address = CITY_COORDS[matched].address;
    }
  }
  if (body.address) updates.address = String(body.address).trim();
  if (body.diet && ['veg', 'jain', 'eggetarian', 'nonveg'].includes(String(body.diet).toLowerCase())) {
    updates.diet = String(body.diet).toLowerCase();
  }
  if (Array.isArray(body.allergens)) {
    updates.allergens = body.allergens.map((a: unknown) => String(a).toLowerCase().trim()).filter(Boolean);
  }
  if (Number(body.budget) > 0) updates.budget = Math.round(Number(body.budget));

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', user.id)
    .select('id, email, name, city, address, lat, lng, diet, allergens, budget')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ user: data });
}