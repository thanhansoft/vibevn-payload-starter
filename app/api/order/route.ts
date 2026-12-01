import { sendOrder } from "@/lib/vibevn/order";

export const dynamic = "force-dynamic";

// The cart page's order → Payload (product-orders), priced by Payload.
export function POST(request: Request) {
  return sendOrder(request);
}
