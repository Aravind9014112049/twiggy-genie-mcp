import { getUserFromRequest } from '@/lib/auth';
import { ChatMessage, runGenieAgent } from '@/lib/agent';
import { getUserOrders, viewCart } from '@/lib/commerce';

export async function POST(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => ({}));
  const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) {
    return new Response(JSON.stringify({ error: 'messages array is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const result = await runGenieAgent(user, messages, (ev) => {
          send(ev.type, ev.data);
        });

        // Stream reply text smoothly in chunks for responsive UI
        const words = result.reply.split(/(\s+)/);
        let chunk = '';
        for (let i = 0; i < words.length; i++) {
          chunk += words[i];
          if (i % 4 === 3 || i === words.length - 1) {
            send('text_delta', { text: chunk });
            chunk = '';
            await new Promise((r) => setTimeout(r, 15));
          }
        }

        const cart = await viewCart(user);
        const orders = await getUserOrders(user);
        send('state_sync', { cart, orders });
        send('done', {
          reply: result.reply,
          tool_calls: result.tool_calls,
          latency_ms: result.latency_ms,
          tokens: result.prompt_tokens + result.completion_tokens,
        });
      } catch (err) {
        send('error', { message: err instanceof Error ? err.message : 'Agent error' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}