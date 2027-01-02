# Clothea

A demo online shop for shoes, sandals and clothes. Customers filter by size, order without an account and pay on delivery. The owner follows orders, answers complaints and marks sizes sold out on a protected screen. French, English and Arabic, light and dark.

Live demo: https://clothea.ilyass-bd.workers.dev

![Home page](screenshots/home.png)

![Shop, cart and owner area on a phone](screenshots/overview.png)

**Built with:** React 19, Vite, Cloudflare Workers and D1 (SQLite).

It is not a real business: the products, prices and offers are samples, and the orders in the screenshots are invented.

## What it does

- **Size first:** the customer picks a shoe size and a clothing size and sees only what is available in them.
- A picture slider, filters (who for, price range, sizes, colour, on sale) and sorting.
- Promotions with a start and an end date: `promo` in `site.config.json` holds the dates and the lower prices. Outside those dates the normal `price` applies by itself, on the page and in orders.
  Moroccan law 31-08 asks shops to show the dates, and the crossed-out price must be one the shop really charged. Check this before opening.
- A search bar, a side menu and an AI chat that puts outfits together (see below).
- Colours, sizes, cart, delivery or pickup, payment on receipt.
- Orders are saved, can be sent on WhatsApp, and the customer sees their status.
- **Delivery and exchange terms:** shown above the products, in the cart and in the footer. Change `delivery` and `exchangeDays` in `site.config.json`; the wording is in `src/i18n.js`.
- **Alerts:** a Telegram message for each new order or customer message (see below).
- **Complaints and messages:** a customer writes without an account and reads the answer on the site. Deleted after 180 days.
- **Owner area** (`/#/owner`): an inbox with the longest wait first, orders and their status, today's and the week's sales, sold-out sizes per colour.
- French, English and Arabic (right to left), light and dark.

## How it works

- `src/` is the website (React and Vite).
- `worker/index.js` is the server, a Cloudflare Worker with a D1 database.
- `shared/rules.js` holds the order rules, used by both. The server recalculates every price.

Delivery costs 35 DH, free from 500 DH. Orders are deleted after 90 days. A phone number can send 3 orders every ten minutes.

## Adapt it for a client

Edit `site.config.json`. Photos are in `public/photos/`; a product has a `photo`, or one per colour.

Stock is marked sold out by hand; the shop does not count pieces.

## Search, side menu and AI advice

- **Search bar:** articles by name, description, department, colour or who they are for. Accents, capitals and Arabic spelling variants do not matter, and results appear while typing. What can be found is built in `src/entries.js`.
- **Side menu:** the sections of the site, one tap away.
- **AI advice chat:** it suggests an article or a whole outfit for an occasion, a size and a budget, with the prices of the day. It can only suggest what is in `site.config.json`: anything else the AI might invent is removed by the server. What it knows and its rules are in `worker/advice.js`, its texts in `src/helper-texts.js`.

The chat runs on Cloudflare Workers AI and needs no key. Cloudflare's free plan includes a daily allowance **shared by all the sites of the same account**; once it is used up, the chat says it is unavailable and offers WhatsApp, and the rest of the site keeps working. On a paid plan, use above the allowance is billed. One client can ask at most 8 questions a minute and the whole site 40 (`wrangler.jsonc`).

**Privacy:** what a client writes in the chat is sent to Cloudflare to get the answer. The site does not save or log it, and the chat asks clients not to write personal details.

## Run it

Node 22 or newer. Create a file named `.dev.vars` containing `OWNER_KEY=` followed by a long password, then:

```powershell
npm install
```

```powershell
npm start
```

Open http://localhost:8787. On Windows, if the database cannot be opened, the folder path is too long: move the project to a shorter one.

```powershell
npm test
```

## Put it online (free, Cloudflare)

1. `npx wrangler login`
2. `npx wrangler d1 create clothea`, then copy the printed id into `wrangler.jsonc`.
3. `npx wrangler d1 execute clothea --remote --file=schema.sql`
4. `npm run deploy`
5. `npx wrangler secret put OWNER_KEY`

## Credits

Fonts: Archivo and Readex Pro (SIL Open Font License). Photos from [Unsplash](https://unsplash.com/license), free for commercial use. Some show real brands: replace them with the shop's own photos before selling.

| File | Source (https://images.unsplash.com/photo-…) |
|---|---|
| runner.webp | 1608379743498-ac08f6d022ba |
| boot.webp | 1638609348722-aa2a3a67db26 |
| heel.webp | 1535043934128-cf0b28d52f95 |
| kidsneaker.webp | 1552912276-56ef47874741 |
| sandal.webp | 1625318880107-49baad6765fd |
| belgha.webp | 1761416182630-9a5a974e3fca |
| slide.webp | 1785486249790-f1445687f7d4 |
| tshirt.webp | 1581655353564-df123a1eb820 |
| hoodie.webp | 1620799140188-3b2a02fd9a77 |
| jeans-blue.webp | 1714143136372-ddaf8b606da7 |
| jeans-black.webp | 1718252540511-e958742e4165 |
| dress.webp | 1580461118558-8d138b0298b5 |
| evening.webp | 1772571157276-a76fa80f2a1a |
| djellaba.webp | 1542058186993-286fdce0b580 |
| kidset.webp | 1622290291468-a28f7a7dc6a8 |
| hero-1.jpg | 1551488831-00ddcb6c6bd3 |
| hero-2.jpg | 1622532470022-24107cac5ef3 |
| hero-3.jpg | 1596356453261-0d265ae2520a |

## Telegram alerts

1. In Telegram, open **@BotFather**, send `/newbot` and follow the questions. It gives you a token. Keep it private.
2. Run `npm run alerts` and paste the token. The command finds your chat, sends a test and saves both values in the online shop.

To stop the alerts, run `npx wrangler secret delete TELEGRAM_BOT_TOKEN`.
An alert holds the order or message number, the total and a link. It never holds a customer's name, phone or address.

Photos with a visible brand label (both jeans, the sandals, the T-shirt and the kids set) have that label blurred.
