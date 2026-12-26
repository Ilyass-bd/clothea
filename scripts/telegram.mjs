// Run once with "npm run alerts": finds your Telegram chat, saves it in .dev.vars and sends a test.
import { readFileSync, appendFileSync } from 'node:fs'
import { alert } from '../worker/alerts.js'

const file = new URL('../.dev.vars', import.meta.url)
const text = readFileSync(file, 'utf8')
const value = (name) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim()
const stop = (message) => { console.log(message); process.exit(1) }

const token = value('TELEGRAM_BOT_TOKEN')
if (!token) stop('Add a line TELEGRAM_BOT_TOKEN=... to .dev.vars first (the token BotFather gave you).')

let chat = value('TELEGRAM_CHAT_ID')
if (!chat) {
  const reply = await fetch(`https://api.telegram.org/bot${token}/getUpdates`).then((r) => r.json()).catch(() => stop('Telegram could not be reached.'))
  if (!reply.ok) stop('Telegram refused the token. Copy it again from BotFather.')
  const chats = new Map(reply.result.map((u) => u.message?.chat).filter((c) => c?.type === 'private').map((c) => [c.id, c.first_name]))
  if (!chats.size) stop('Open your bot in Telegram, send it any message, then run this again.')
  // Never guess between two people: the wrong one would receive the shop's alerts.
  if (chats.size > 1) stop(`Several people wrote to the bot. Add TELEGRAM_CHAT_ID=... to .dev.vars yourself:\n${[...chats].map(([id, name]) => `  ${id}  ${name}`).join('\n')}`)
  const [[id, name]] = chats
  chat = String(id)
  appendFileSync(file, `${text.endsWith('\n') ? '' : '\n'}TELEGRAM_CHAT_ID=${chat}\n`)
  console.log(`Alerts will go to ${name}.`)
}

await alert({ TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat }, 'Test: alerts for your shop are working.')
console.log('A test message was sent. Look at Telegram.')
