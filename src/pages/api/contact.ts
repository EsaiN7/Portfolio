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

export const POST: APIRoute = async ({ request }) => {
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
