// Tells the owner on Telegram that something arrived. Does nothing until the two secrets are set.
export async function alert(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return
  try {
    const reply = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
      signal: AbortSignal.timeout(4000),
    })
    if (!reply.ok) console.error('Alert not sent, Telegram answered', reply.status)
  } catch { console.error('Alert not sent, Telegram could not be reached') }
}
