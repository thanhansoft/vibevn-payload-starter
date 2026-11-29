import { sendLead } from "@/lib/vibevn/lead";

export const dynamic = "force-dynamic";

// The site's quote form, with the products the visitor picked → Payload
// (quote-requests).
export function POST(request: Request) {
  return sendLead("quote", request);
}
