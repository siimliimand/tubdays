# 7. AI Assistants (ChatGPT, Claude, Gemini, etc.)

Goal: when someone asks an AI assistant "Where can I rent a hot tub near Tartu for Saturday?", the answer
uses the portal's data, and later the assistant can check availability and make a booking request.

Build in layers. The first layers are cheap and also help normal SEO.

## Layer 1: Readable pages (Phase 1a)

AI assistants mostly find information through web search and by reading pages.
- Server-rendered HTML with the real content
- **schema.org structured data**: `LocalBusiness`, `Offer`/`PriceSpecification`, `areaServed`, `FAQPage`, `AggregateRating` (later)
- Clear, factual text on town and company pages

### ⚠️ Cloudflare setting: allow AI crawlers
Cloudflare has settings that **block AI crawlers**, and they may be switched on by default for new domains. In the Cloudflare
dashboard (AI Crawl Control / bot settings), **deliberately decide which AI crawlers to allow**, at least those used for
search and answering (e.g. OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot; check the current names).
Also check that Bot Fight Mode doesn't block them. Keep `robots.txt` consistent with these settings.

## Layer 2: llms.txt and data pages (Phase 1a)

- `/llms.txt`: a short Markdown overview of the portal, its main pages and the API
- Optional Markdown/JSON summaries of towns and companies
- Generated from D1 at request time and cached on the edge, so they never go stale

## Layer 3: Public read API (Phase 2)

The same versioned API used by the widget ([04 §4.6](04-technical-architecture.md#46-public-and-widget-apis)):
search, company details, availability, quotes. OpenAPI documentation; rate limiting with the Cloudflare Rate Limiting binding.

## Layer 4: MCP server on Cloudflare (after Phase 2)

Built with Cloudflare's **Agents SDK** (`McpAgent`, running on Durable Objects) at `mcp.<domain>`. It calls the same `lib/` functions as the API.

| Tool | Description |
|------|-------------|
| `search_rentals` | location, dates, product type, people → list with distance, price, availability |
| `get_company` | details, products, extras, terms |
| `get_quote` | exact price for product + dates + address + extras |
| `create_booking_request` | creates a **request**; the customer must confirm it through an email link |

Rules:
- Bookings through AI always end with **the customer confirming** on our page (email link), which ensures consent, correct contact details and accepted terms
- Same neutrality and ranking rules as the portal
- Track `channel = ai` in referral statistics

## Layer 5: Assistant app integrations (future)

Check the current state of ChatGPT apps, Gemini extensions and similar platforms once Layer 4 is live, and publish where the effort is small.
These platforms change quickly, so don't commit to any of them early.
