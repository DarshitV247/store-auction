# Provenix — luxury auction home page (portfolio)

The home page of **Provenix**, a luxury auction platform (rare jewellery, watches, carpets and
Japanese vintage cards), as a front-end-only piece: no backend, no database. The page's code is the
real one; its data comes from JSON files.

Built with Next.js 16, React 19, Tailwind CSS 4 and Framer Motion.

## Run

```
npm install
npm run dev        # http://localhost:3100
```

Static build (plain HTML/JS/CSS in `out/`, for Vercel, Netlify or GitHub Pages):

```
npm run build
```

## How the data works

| Where | What |
|---|---|
| `data/categories.json` | The category tree (departments and their categories) |
| `data/properties.json` | The lots (title, price, images, category) |
| `data/auctions.json` | Sample auctions: 2 live, 3 upcoming |
| `data/currencies.json` | Exchange rates for the currency picker |
| `data/meta.json` | When the data was captured |
| `public/media/` | The lots' photos |
| `lib/mock/api.ts` | Answers the page's `/api/v1/...` requests from the JSON, in the browser |

Auction times are moved forward to "now" every time the page loads, so live lots stay live and the
countdowns keep running. Edit the JSON to change what the page shows.

## Pages

Everything in the header: Home, Live Auctions, Jewellery, Watches, Carpets, Cards (the four
`/collections/...` pages), All Collections (`/browse-properties`), Sell With Us (`/seller`),
Contact, Login and Sign up.

Languages: EN / 繁 / 简 work from `data/translations.json`, the Google translations the real site
has already saved. A text that isn't in it stays English. To add more, open those pages on the real
site (localhost:3000) in 繁 and 简, then run `npm run translations`.

Not included (they need a server): signing in and creating accounts (the forms work and answer
"this is a portfolio demo") and the AI assistant. The private admission and
contact forms show as sent, but go nowhere. A lot's or an auction's own page, and other links, lead
to the not-found page.

## Refreshing the data

From a running copy of the full Provenix app on port 3000:

```
npm run capture    # snapshot of the public data and images into .capture/ (not committed)
npm run curate     # builds data/ and public/media/ from it: luxury lots only, names removed
```
