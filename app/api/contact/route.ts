import { sendLead } from "@/lib/vibevn/lead";

export const dynamic = "force-dynamic";

// The site's contact form → Payload (contact-submissions).
export function POST(request: Request) {
  return sendLead("contact", request);
}
