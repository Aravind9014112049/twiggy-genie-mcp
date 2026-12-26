import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';

if (typeof globalThis.WebSocket === 'undefined') {
  (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = WebSocket;
}

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      process.env[k] = v;
    }
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function seed() {
  const restaurants = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/restaurants.json'), 'utf8')
  );
  const dishes = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/dishes.json'), 'utf8')
  );

  console.log(`Seeding ${restaurants.length} restaurants...`);
  const { error: rErr } = await supabase.from('restaurants').upsert(restaurants, { onConflict: 'id' });
  if (rErr) throw rErr;

  console.log(`Seeding ${dishes.length} dishes in batches...`);
  const batchSize = 500;
  for (let i = 0; i < dishes.length; i += batchSize) {
    const batch = dishes.slice(i, i + batchSize);
    const { error: dErr } = await supabase.from('dishes').upsert(batch, { onConflict: 'id' });
    if (dErr) throw dErr;
    console.log(`Inserted dishes ${i + 1} to ${Math.min(i + batchSize, dishes.length)}`);
  }

  console.log('✅ Seed complete! 120 restaurants & 3,000 dishes loaded.');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});