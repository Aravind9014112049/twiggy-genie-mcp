import { NextResponse } from 'next/server';
import { getSupabase } from '@/lib/supabase';
import { CITY_COORDS, hashPassword, signToken } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || 'Twiggy Foodie').trim();

    if (!email || password.length < 4) {
      return NextResponse.json({ error: 'Valid email and password (4+ chars) required.' }, { status: 400 });
    }

    const rawCity = String(body.city || 'Bengaluru').trim();
    const matchedCity =
      Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === rawCity.toLowerCase()) || 'Bengaluru';
    const coords = CITY_COORDS[matchedCity];

    const diet = ['veg', 'jain', 'eggetarian', 'nonveg'].includes(String(body.diet || '').toLowerCase())
      ? String(body.diet).toLowerCase()
      : 'veg';

    const allergens = Array.isArray(body.allergens)
      ? body.allergens.map((a: unknown) => String(a).toLowerCase().trim()).filter(Boolean)
      : [];

    const budget = Number(body.budget) > 0 ? Math.round(Number(body.budget)) : 500;
    const passwordHash = await hashPassword(password);

    const supabase = getSupabase();
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        name,
        city: matchedCity,
        address: body.address ? String(body.address) : coords.address,
        lat: coords.lat,
        lng: coords.lng,
        diet,
        allergens,
        budget,
      })
      .select('id, email, name, city, address, lat, lng, diet, allergens, budget')
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const token = signToken(user.id);
    const res = NextResponse.json({ token, user });
    res.cookies.set('twiggy_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Signup failed' }, { status: 500 });
  }
}