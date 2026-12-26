// "npm run alerts": connects your Telegram bot to the online shop. The token is typed hidden and is never written to a file.
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { spawnSync } from 'node:child_process'

let hidden = false
const screen = new Writable({ write(chunk, _, done) { if (!hidden) process.stdout.write(chunk); done() } })
const input = createInterface({ input: process.stdin, output: screen, terminal: process.stdin.isTTY })
const ask = (question, secret) => new Promise((resolve) => {
  process.stdout.write(question)
  hidden = secret
  input.once('line', (line) => { if (hidden) process.stdout.write('\n'); hidden = false; resolve(line.trim()) })
})
const stop = (message) => { console.log(`\n${message}`); process.exit(1) }

const token = await ask('Paste the token from BotFather and press Enter (it stays hidden): ', true)
if (!/^\d+:[\w-]{30,}$/.test(token)) stop('That does not look like a token. It looks like 123456789:AbCd... Run this again.')
const telegram = async (method, body = {}, tries = 4) => {
  try {
    const reply = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) })
    return await reply.json()
  } catch { return tries > 1 ? telegram(method, body, tries - 1) : stop('Telegram could not be reached. Check the connection and run this again.') }
}

const bot = await telegram('getMe')
if (!bot.ok) stop('Telegram refused the token. Copy it again from BotFather.')
console.log(`\nBot found. Open https://t.me/${bot.result.username} in Telegram and press Start (or send "hello").\nWaiting for your message, up to 3 minutes...`)

const chats = new Map()
for (const end = Date.now() + 180_000; !chats.size && Date.now() < end;) {
  const news = await telegram('getUpdates')
  if (!news.ok) stop(`Telegram answered: ${news.description}`)
  for (const { message } of news.result) if (message?.chat.type === 'private') chats.set(String(message.chat.id), message.chat.first_name)
  if (!chats.size) await new Promise((r) => setTimeout(r, 2000))
}
if (!chats.size) stop('No message arrived. Press Start in your bot, then run this again.')

// Never guess between people: the wrong one would receive the shop's alerts.
let [chat] = chats.keys()
if (chats.size > 1) {
  const list = [...chats]
  list.forEach(([, name], i) => console.log(`  ${i + 1}. ${name}`))
  chat = list[Number(await ask('Several people wrote to the bot. Your number in this list: ')) - 1]?.[0] ?? stop('No such number.')
}
const test = await telegram('sendMessage', { chat_id: chat, text: 'Test: alerts for your shop are working.' })
if (!test.ok) stop(`The test was not sent. Telegram answered: ${test.description}`)
if (!/^(y|yes|o|oui)$/i.test(await ask('A test message was sent. Did you receive it? (y/n) '))) stop('Nothing was saved. Run this again.')
input.close()

console.log('\nSaving it in the online shop. If Cloudflare opens in your browser, click Allow.')
const wrangler = (args, options) => spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], { encoding: 'utf8', ...options })
if (/not authenticated/i.test(wrangler(['whoami']).stdout ?? '')) wrangler(['login'], { stdio: 'inherit' })
const saved = wrangler(['secret', 'bulk'], { input: JSON.stringify({ TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat }), stdio: ['pipe', 'inherit', 'inherit'] })
if (saved.status !== 0) stop('Cloudflare did not save it. Run this again.')
console.log('\nDone. Each new order and message now reaches your Telegram.')
