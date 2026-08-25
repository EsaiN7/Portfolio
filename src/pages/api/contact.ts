export const prerender = false;

import { z } from "astro/zod";
import type { APIRoute } from "astro";
import { Resend } from "resend";

const contactSchema = z.object({
    name: z.string().trim().min(2),
    email: z.string().trim().email(),
    message: z.string().trim().min(10),
    // honeypot: invisible to humans, irresistible to bots
    website: z.string().optional(),
});

const RECIPIENT = "esaibarron@gmail.com";

/* --- Rate limiting -------------------------------------------------------
   Fixed-window, per-IP, in memory. Caveat: serverless instances don't share
   memory, so this caps bursts per-instance rather than globally. A
   production-grade version would use a shared store (e.g. Upstash Redis). */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 3;

const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);

    if (recent.length >= RATE_MAX_REQUESTS) {
        hits.set(ip, recent);
        return true;
    }

    recent.push(now);
    hits.set(ip, recent);

    // Memory hygiene: drop fully-expired IPs so the Map can't grow forever.
    if (hits.size > 1000) {
        for (const [key, times] of hits) {
            if (times.every((t) => now - t >= RATE_WINDOW_MS)) {
                hits.delete(key);
            }
        }
    }

    return false;
}

export const POST: APIRoute = async ({ request }) => {
    // Vercel's edge sets x-forwarded-for with the real client IP.
    const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        "unknown";

    if (isRateLimited(ip)) {
        return Response.json(
            { error: "Too many requests — try again in a minute." },
            {
                status: 429,
                headers: { "Retry-After": "60" },
            },
        );
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json(
            {
                error: "Validation failed",
                fields: parsed.error.flatten().fieldErrors,
            },
            { status: 400 },
        );
    }

    // Bot trap sprung: pretend everything worked, send nothing.
    if (parsed.data.website) {
        return Response.json({ ok: true });
    }

    try {
        const resend = new Resend(import.meta.env.RESEND_API_KEY);

        await resend.emails.send({
            from: "onboarding@resend.dev",
            to: RECIPIENT,
            replyTo: parsed.data.email,
            subject: `Portfolio message from ${parsed.data.name}`,
            text: `${parsed.data.message}\n\n— ${parsed.data.name} (${parsed.data.email})`,
        });

        return Response.json({ ok: true });
    } catch (error) {
        console.error("[contact] Resend failed:", error);
        return Response.json(
            { error: "Something went wrong sending your message." },
            { status: 500 },
        );
    }
};
