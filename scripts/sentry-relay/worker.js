/**
 * Relays Sentry issue alerts to the Claude Code autofix routine.
 *
 * Only the numeric issue id crosses over: everything else in a Sentry event can be
 * written by whoever triggers the error, so the routine re-reads the issue through
 * the Sentry connector and treats it as untrusted. Sentry needs an answer within 1 s,
 * so the routine is fired after responding (waitUntil).
 */
const encoder = new TextEncoder();

async function isSignedBySentry(rawBody, signature, secret) {
    if (!secret || !/^[0-9a-f]{64}$/i.test(signature ?? '')) {
        return false;
    }
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const signatureBytes = Uint8Array.from(signature.match(/../g), (byte) => parseInt(byte, 16));

    return crypto.subtle.verify('HMAC', key, signatureBytes, encoder.encode(rawBody));
}

/** Returns the issue id to fix, or null for anything the routine should not see. */
function issueIdToFix(payload) {
    const event = payload?.data?.event;
    if (payload?.action !== 'triggered' || !/^\d+$/.test(String(event?.issue_id ?? ''))) {
        return null;
    }
    if (event.environment && event.environment !== 'production') {
        return null;
    }
    if (String(event.title ?? '').startsWith('Invariant violated')) {
        return null;
    }

    return String(event.issue_id);
}

async function fireRoutine(issueId, env) {
    const response = await fetch(env.ROUTINE_FIRE_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${env.ROUTINE_TOKEN}`,
            'anthropic-beta': 'experimental-cc-routine-2026-04-01',
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: `Sentry issue id: ${issueId}` }),
    });
    if (!response.ok) {
        console.error(`routine fire failed for issue ${issueId}: HTTP ${response.status}`);
    }
}

export default {
    async fetch(request, env, ctx) {
        if (request.method !== 'POST') {
            return new Response('method not allowed', { status: 405 });
        }
        const rawBody = await request.text();
        if (!(await isSignedBySentry(rawBody, request.headers.get('Sentry-Hook-Signature'), env.SENTRY_CLIENT_SECRET))) {
            return new Response('bad signature', { status: 401 });
        }
        if (request.headers.get('Sentry-Hook-Resource') !== 'event_alert') {
            return new Response('ignored', { status: 200 });
        }
        let payload;
        try {
            payload = JSON.parse(rawBody);
        } catch {
            return new Response('bad json', { status: 400 });
        }
        const issueId = issueIdToFix(payload);
        if (!issueId) {
            return new Response('filtered', { status: 200 });
        }
        ctx.waitUntil(fireRoutine(issueId, env));

        return new Response('accepted', { status: 202 });
    },
};
