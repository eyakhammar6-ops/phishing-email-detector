/**
 * PhishGuard - Cloudflare Email Worker (option with your own domain)
 *
 * Cloudflare receives email for your domain and runs this script. It sends the raw email
 * to your PhishGuard inbound server (through a Cloudflare Tunnel), which scans and stores it.
 *
 * Variables to set in the Worker (Settings -> Variables and Secrets):
 *   PHISHGUARD_URL   e.g. https://mail-api.your-domain.me   (your tunnel hostname, no trailing slash)
 *   INBOUND_SECRET   (type "Secret") the INBOUND_SECRET value from backend/.env
 *   FALLBACK_EMAIL   optional: a verified address that gets the email if your PC is off
 */
export default {
  async email(message, env, ctx) {
    const raw = await new Response(message.raw).arrayBuffer()

    let response
    try {
      response = await fetch(`${env.PHISHGUARD_URL}/api/inbound/email`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.INBOUND_SECRET}`,
          'Content-Type': 'message/rfc822',
          'X-Envelope-From': message.from,
          'X-Envelope-To': message.to,
        },
        body: raw,
      })
    } catch (err) {
      response = null // PhishGuard not reachable (PC off, tunnel stopped)
    }

    if (response && response.ok) return

    if (response && response.status === 404) {
      message.setReject('Unknown mailbox') // sender gets a "user unknown" bounce
      return
    }

    // App offline or error: don't lose the email
    if (env.FALLBACK_EMAIL) {
      await message.forward(env.FALLBACK_EMAIL)
    } else {
      message.setReject('Mailbox temporarily unavailable, please try again later')
    }
  },
}
