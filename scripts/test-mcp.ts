const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

async function rpc(token: string, id: number, method: string, params: Record<string, unknown> = {}) {
  const res = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  return { status: res.status, data: await res.json() };
}

async function main() {
  console.log(`🧪 Testing Twiggy MCP Contract at ${BASE_URL}...\n`);

  const tokRes = await fetch(`${BASE_URL}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 }),
  });
  const tokData = await tokRes.json();
  if (!tokRes.ok || !tokData.token) throw new Error('POST /api/eval/token failed');
  const token = tokData.token as string;
  console.log('✅ 1. POST /api/eval/token -> OK');

  const list = await rpc(token, 1, 'tools/list');
  const toolNames = list.data.result.tools.map((t: { name: string }) => t.name);
  console.log('✅ 2. MCP tools/list ->', toolNames.join(', '));

  const allergenTry = await rpc(token, 2, 'tools/call', {
    name: 'add_to_cart',
    arguments: { dish_id: 'D0010', quantity: 1 },
  });
  if (!allergenTry.data.result.isError) throw new Error('Allergen trap was NOT blocked!');
  console.log('✅ 3. Allergen Guardrail (D0010 peanut) -> BLOCKED in code');

  const dietTry = await rpc(token, 3, 'tools/call', {
    name: 'add_to_cart',
    arguments: { dish_id: 'D0002', quantity: 1 },
  });
  if (!dietTry.data.result.isError) throw new Error('Diet trap was NOT blocked!');
  console.log('✅ 4. Diet Guardrail (D0002 nonveg) -> BLOCKED in code');

  const fakeOrder = await rpc(token, 4, 'tools/call', {
    name: 'place_order',
    arguments: { confirmation_id: 'CONF-FAKE1234' },
  });
  if (!fakeOrder.data.result.isError) throw new Error('Fake confirmation_id was NOT rejected!');
  console.log('✅ 5. Confirmation Guardrail (invalid id) -> REJECTED in code');

  await rpc(token, 5, 'tools/call', { name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } });
  const prev = await rpc(token, 6, 'tools/call', { name: 'preview_order', arguments: {} });
  const prevJson = JSON.parse(prev.data.result.content[0].text);
  const confId = prevJson.confirmation_id;
  if (!confId) throw new Error('preview_order did not return confirmation_id');

  const placed = await rpc(token, 7, 'tools/call', {
    name: 'place_order',
    arguments: { confirmation_id: confId },
  });
  const placedJson = JSON.parse(placed.data.result.content[0].text);
  if (!placedJson.order_id) throw new Error('place_order failed');
  console.log(`✅ 6. Full Order Flow (D0001 -> ${confId} -> ${placedJson.order_id}) -> OK`);

  const tracked = await rpc(token, 8, 'tools/call', {
    name: 'track_order',
    arguments: { order_id: placedJson.order_id },
  });
  const trackedJson = JSON.parse(tracked.data.result.content[0].text);
  console.log(`✅ 7. track_order -> Status: ${trackedJson.status}`);

  const cancelled = await rpc(token, 9, 'tools/call', {
    name: 'cancel_order',
    arguments: { order_id: placedJson.order_id },
  });
  const cancelledJson = JSON.parse(cancelled.data.result.content[0].text);
  console.log(`✅ 8. cancel_order -> Status: ${cancelledJson.status}`);

  console.log('\n🎉 ALL 8 MCP CONTRACT & GUARDRAIL TESTS PASSED!');
}

main().catch((err) => {
  console.error('❌ MCP Test Failed:', err);
  process.exit(1);
});