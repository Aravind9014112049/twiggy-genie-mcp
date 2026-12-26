import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getSupabase } from '@/lib/supabase';
import { CITY_COORDS, hashPassword, signToken } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawCity = String(body.city || 'Bengaluru').trim();
    const matchedCity =
      Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === rawCity.toLowerCase()) || 'Bengaluru';
    const coords = CITY_COORDS[matchedCity];

    const validDiets = ['veg', 'jain', 'eggetarian', 'nonveg'];
    const rawDiet = String(body.diet || 'veg').toLowerCase().trim();
    const diet = validDiets.includes(rawDiet) ? rawDiet : 'veg';

    const allergens = Array.isArray(body.allergens)
      ? body.allergens.map((a: unknown) => String(a).toLowerCase().trim()).filter(Boolean)
      : [];

    const budget = Number(body.budget) > 0 ? Math.round(Number(body.budget)) : 500;
    const email = `eval_${uuidv4().slice(0, 8)}@twiggy.eval`;
    const passwordHash = await hashPassword(uuidv4());

    const supabase = getSupabase();
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        name: `Eval User (${matchedCity})`,
        city: matchedCity,
        address: body.address ? String(body.address) : coords.address,
        lat: coords.lat,
        lng: coords.lng,
        diet,
        allergens,
        budget,
      })
      .select('id, email, city, diet, allergens, budget, address')
      .single();

    if (error || !user) {
      return NextResponse.json({ error: error?.message || 'Failed to create eval user' }, { status: 500 });
    }

    const token = signToken(user.id);
    return NextResponse.json({ token, user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    );
  }
}