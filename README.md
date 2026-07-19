# Travel Genie

Travel Genie is a chat-first AI travel-planning prototype. A traveler can describe a trip naturally—destination, origin, dates, travelers, budget, and interests—and a **Live Trip Canvas** builds the draft beside the conversation.

> **Current status:** this is a polished demo with deterministic simulated travel data. It does not make reservations, process payments, issue PNRs, or claim live prices.

## Product experience

| Conversational planning | Live Trip Canvas |
| --- | --- |
| ![Travel Genie welcome experience](docs/screenshots/welcome-trip-canvas.png) | ![Trip understanding and composer actions](docs/screenshots/trip-understanding.png) |

### What users can do

- Start from natural language, for example: `I want to go Delhi from Bangalore on 21st August 2026 alone`.
- Start from curated prompts: Japan city break, beach getaway, romantic weekend, or surprise trip.
- Enter multiple possible departure cities, such as `Chennai, Bengaluru`.
- Get a progressive flow that asks only for missing details.
- Review and edit the **Trip Understanding** draft at any point.
- Use the composer `+` menu to add dates, travelers, budget, or preferences.
- Select simulated flight and hotel options whose totals derive from the current trip profile.
- See budget warnings when a per-person budget is implausibly low or simulated offers exceed it.
- Generate a clearly labelled simulated itinerary outline after selecting a stay.

## Key UX principles

- **Chat first:** the primary interaction is natural language, not a booking form.
- **Progressive disclosure:** the Trip Canvas reveals flights, stays, packing, local movement, budget, and tips only when relevant.
- **Editable understanding:** extracted trip details are visible and directly editable rather than hidden in chat history.
- **Trustworthy demo boundaries:** simulated data is labelled; no fictional booking, PNR, email, payment, live fare, weather, or visa claim is made.
- **Responsive by design:** desktop uses a 62/38 chat/canvas split; mobile makes chat primary and opens the canvas through **View trip**.

## Architecture

```text
src/
├── app/
│   └── TravelGenie.jsx        # Conversation state, trip workflow, UI orchestration
├── services/
│   └── travel-services.js     # Provider interfaces and deterministic demo providers
├── styles/
│   └── travel-genie.css       # Responsive UI design system
└── main.jsx                   # React bootstrap

docs/
└── screenshots/               # README product screenshots
```

### Canonical trip profile

One trip profile drives chat, canvas, offers, totals, recommendations, and itinerary state:

- origin and candidate origins
- destination
- departure/return dates and duration
- travelers and composition
- optional pace/accessibility profile
- trip purpose and interests
- budget and currency
- flight preferences
- selected flight and hotel
- itinerary request and demo booking status

Changing a search-critical detail clears stale offers and selections.

## Data and provider model

`src/services/travel-services.js` defines replaceable provider boundaries for:

- flights
- hotels
- destination facts
- places and activity suggestions
- products
- flexible-date ideas
- destination discovery
- origin advisor
- timing/seasonality advisor
- AI personalization

Current implementations are deterministic **DEMO / SIMULATED** providers. A production application should replace them through server-side integrations.

## Real-time integrations required for production

| Capability | Production source |
| --- | --- |
| Flight fares, origin comparison, booking | Licensed flight search / booking provider |
| Hotel availability and booking | Hotel inventory provider |
| Airport/city resolution | Geocoding and airport provider |
| Weather and seasonal planning | Weather and timing provider |
| Entry, visa, and health requirements | Authoritative travel-data provider plus official government links |
| Places, transit, and local experiences | Maps / places / transit provider |
| Currency | Exchange-rate provider |
| AI | Authenticated server-side AI gateway |

Provider responses should be validated, sourced, timestamped, and rechecked before payment.

## Security and BYOK

**Do not commit API keys, tokens, or secrets.** The repository intentionally contains no credential files or values.

- Never put an AI-provider secret in a `VITE_*` variable. Vite exposes `VITE_*` values to every browser visitor.
- Browser configuration may contain only public endpoint URLs such as `VITE_TRAVEL_GENIE_AI_ENDPOINT`.
- Keep provider credentials in a server-side environment or secret manager.
- A future BYOK flow should authenticate a customer, store their credential server-side, and select the provider through an audited backend gateway.

`.env` is ignored by Git. Before pushing, run the credential scan shown below.

## Run locally

```bash
npm install
npm run dev -- --host
```

Vite prints the active local URL. If the configured port is occupied, it will choose the next available port.

### Production build

```bash
npm run build
```

### Useful checks

```bash
# Verify the build
npm run build

# Check the Git working tree
git status --short

# Look for accidental credential references in source (never print secret values)
grep -RniE 'VITE_[A-Z0-9_]*(KEY|SECRET|TOKEN)|OPENAI_API_KEY|sk-' \
  --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist .
```

## Current limitations

- Offers, prices, duration/schedule labels, hotel availability, recommendations, timing, and itinerary content are simulated.
- Natural-language parsing is intentionally lightweight and should be replaced/augmented by a validated server-side intent service for production.
- The Tailwind CDN is retained for legacy utility classes and should be moved to a build-time Tailwind setup or fully replaced with local component styles before production deployment.
