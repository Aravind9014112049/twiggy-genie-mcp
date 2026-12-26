import { getUserFromRequest } from '@/lib/auth';
import { trackOrder } from '@/lib/commerce';

export async function GET(req: Request) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get('order_id') || undefined;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      let ticks = 0;
      const push = async () => {
        try {
          const status = await trackOrder(user, orderId);
          send(status);
          ticks++;
          if (
            !status.ok ||
            status.status === 'DELIVERED' ||
            status.status === 'CANCELLED' ||
            ticks >= 24
          ) {
            clearInterval(timer);
            controller.close();
          }
        } catch {
          clearInterval(timer);
          controller.close();
        }
      };

      await push();
      const timer = setInterval(push, 5000);
      req.signal.addEventListener('abort', () => {
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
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