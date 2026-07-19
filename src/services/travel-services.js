/*
 * Provider boundary for Travel Genie.
 * Every provider below is deliberately DEMO / SIMULATED. Replace individual
 * implementations with server-side integrations without changing the UI.
 */

export const DATA_MODE = "DEMO / SIMULATED";

const AIRLINES = ["Wayfinder Air", "Atlas Sky", "Juniper Airways", "Northstar Air"];
const HOTEL_STEMS = ["Harbor House", "Civic Hotel", "Lantern Stay", "Common Ground"];
const PRODUCT_OPTIONS = [
  { name: "Packable daypack", detail: "Lightweight, personal-item friendly, useful for city days", price: 2299 },
  { name: "Universal travel adapter", detail: "Useful for charging multiple devices on international trips", price: 1899 },
  { name: "Compact rain layer", detail: "Easy-to-pack weather backup for outdoor plans", price: 2499 },
];
const MONTHS = { january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7, september: 8, sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11 };
const DEMO_INDIA_CITIES = new Set(["bengaluru", "bangalore", "delhi", "mumbai", "chennai", "kolkata", "hyderabad", "pune", "goa", "jaipur", "kochi", "ahmedabad"]);
const DISCOVERY_DESTINATIONS = ["Colombo", "Hanoi", "Kuala Lumpur", "Tbilisi", "Istanbul", "Bangkok", "Lisbon", "Nairobi"];

const hash = (value) => [...String(value)].reduce((total, char) => ((total * 31) + char.charCodeAt(0)) >>> 0, 7);
const clean = (value) => String(value || "").trim();
const dateLabel = (value) => value ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T12:00:00`)) : "dates to be confirmed";

export const calculateDuration = (departureDate, returnDate) => {
  if (!departureDate || !returnDate) return 0;
  const start = new Date(`${departureDate}T12:00:00`);
  const end = new Date(`${returnDate}T12:00:00`);
  const days = Math.round((end - start) / 86_400_000);
  return Number.isFinite(days) && days > 0 ? days : 0;
};

export const formatDateRange = (trip) =>
  trip.departureDate && trip.returnDate
    ? `${dateLabel(trip.departureDate)} – ${dateLabel(trip.returnDate)}`
    : "Dates to be confirmed";

export const formatMoney = (amount, currency = "INR") => {
  const symbols = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
  return `${symbols[currency] || `${currency} `}${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;
};

const travelMonth = (date) => date ? new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(`${date}T12:00:00`)) : "your travel month";
const routeSeed = (trip) => hash([trip.origin, trip.destination, trip.departureDate, trip.returnDate, trip.travelers].join("|"));

const toIsoDate = (date) => date.toISOString().slice(0, 10);
const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const parseNaturalDate = (text) => {
  const match = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{4})\b/i);
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[3]), MONTHS[match[2].toLowerCase()], Number(match[1])));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

/**
 * A deliberately conservative client-side extractor for conversational shortcuts.
 * A production NLP/AI provider can replace this without changing the trip model.
 */
export const extractTripIntent = (text, { destinationFallback = false } = {}) => {
  const raw = clean(text);
  const skip = /^(skip|none|no thanks|no)$/i.test(raw);
  const capturePlace = (expression) => {
    const match = raw.match(expression);
    return match?.[1]?.trim().replace(/\s+/g, " ").replace(/^./, (letter) => letter.toUpperCase()) || "";
  };
  const destination = capturePlace(/\b(?:travel(?:ing)?|go(?:ing)?|visit(?:ing)?|fly(?:ing)?|head(?:ing)?)\s+(?:solo\s+|alone\s+)?(?:to\s+)?([a-z][a-z\s-]{1,35}?)(?=\s+(?:from|on|in|for|with|during|and)\b|[,.!?]|$)/i)
    || capturePlace(/\bto\s+([a-z][a-z\s-]{1,35}?)(?=\s+(?:from|on|in|for|with|during|and)\b|[,.!?]|$)/i)
    || (destinationFallback && !skip ? raw.replace(/^(?:i want to |i'd like to |take me to )/i, "").trim().replace(/^./, (letter) => letter.toUpperCase()) : "");
  const originCandidate = capturePlace(/\bfrom\s+([a-z][a-z\s-]{1,35}?)(?=\s+(?:to|on|in|for|with|during|and)\b|[,.!?]|$)/i);
  const origin = /^(a-z|a to z|scratch|start)$/i.test(originCandidate) ? "" : originCandidate;
  const composition = /\bsolo|alone\b/i.test(raw) ? "Solo" : /\bcouple|partner|husband|wife\b/i.test(raw) ? "Couple" : /\bfamily|kids?|children\b/i.test(raw) ? "Family" : /\bfriends?\b/i.test(raw) ? "Friends" : "";
  const count = raw.match(/\b(\d{1,2})\s*(?:people|persons|travellers?|travelers?|adults?)\b/i)?.[1];
  const ageMatch = raw.match(/\b(?:i['’]?m|i am)\s+(?:[a-z]+\s+)?(\d{1,2})\b|\bage\s*(\d{1,2})\b/i);
  const age = ageMatch?.[1] || ageMatch?.[2];
  const gender = raw.match(/\b(male|female|man|woman|non-binary)\b/i)?.[1];
  const travelPurpose = /\b(business|work|conference|client meeting|workshop)\b/i.test(raw) ? "Business" : "";
  const interests = [
    ["Food", /\bfood|culinary|restaurant|street food\b/i], ["Culture", /\bculture|heritage\b/i],
    ["Exploration", /\bexplor|adventure\b/i], ["Architecture", /\barchitecture|buildings?\b/i],
    ["Museums", /\bmuseums?|galleries?\b/i], ["Nature", /\bnature|hiking|outdoors?\b/i],
    ["Beaches", /\bbeaches?|coast\b/i], ["Nightlife", /\bnightlife|night markets?\b/i], ["Shopping", /\bshopping|markets?\b/i],
  ].filter(([, pattern]) => pattern.test(raw)).map(([interest]) => interest);
  const dates = raw.match(/\d{4}-\d{2}-\d{2}/g) || [];
  const naturalDepartureDate = parseNaturalDate(raw);
  const durationMatch = raw.match(/\b(\d{1,2})\s*(?:week|weeks|day|days|night|nights)\b/i);
  const requestedDuration = durationMatch ? Number(durationMatch[1]) * (/week/i.test(durationMatch[0]) ? 7 : 1) : 0;
  const tripType = /\b(round trip|return ticket|to and fro|return flight)\b/i.test(raw) ? "Round trip" : "";
  const affordable = /\b(affordable|cheap|cheapest|budget-friendly|lowest fare)\b/i.test(raw);
  const itineraryRequested = /\b(itinerar|a-z|a to z|end to end)\b/i.test(raw);
  const currencyBudget = raw.match(/[₹$€£]\s*(\d{1,3}(?:,\d{3})+|\d{3,})\b/)?.[1];
  const plainBudget = raw.match(/\b(?:budget|under|have|around)\s+(\d{1,3}(?:,\d{3})+|\d{3,})\b/i)?.[1];
  const budget = (currencyBudget || plainBudget)?.replace(/,/g, "");
  return {
    destination, origin, composition, travelers: composition === "Solo" ? 1 : count ? Number(count) : 0,
    ageProfile: age ? `${age}-year-old${gender ? ` ${gender.toLowerCase()}` : ""} traveler` : "", travelPurpose, interests,
    dates: dates.length >= 2 ? { departureDate: dates[0], returnDate: dates[1], duration: calculateDuration(dates[0], dates[1]) } : null,
    departureDate: dates[0] || naturalDepartureDate,
    requestedDuration, tripType, itineraryRequested, flightPreferences: affordable ? { cheapestOnly: true } : null,
    budget: budget ? Number(budget) : 0, skip,
  };
};

export const mockDateAdvisor = {
  mode: DATA_MODE,
  async suggest(trip) {
    if (trip.travelPurpose === "Business") return [];
    const start = addDays(new Date(), 14);
    const seed = hash(`${trip.origin}|${trip.destination}|${trip.travelers}`);
    return [0, 1, 2].map((index) => {
      const departure = addDays(start, 21 + (index * 28) + ((seed + index) % 7));
      const returnDate = addDays(departure, Math.max(1, trip.requestedDuration || 4 + ((seed + index) % 3)));
      return {
        id: `demo-date-${seed}-${index}`,
        departureDate: toIsoDate(departure),
        returnDate: toIsoDate(returnDate),
        label: `${dateLabel(toIsoDate(departure))} – ${dateLabel(toIsoDate(returnDate))}`,
        note: index === 0 ? "Balanced timing" : index === 1 ? "Flexible-date idea" : "Alternative window",
        provider: DATA_MODE,
      };
    });
  },
};

/**
 * Server-side integration boundary for location-aware airport suggestions.
 * The endpoint should resolve a supplied city/coordinates into viable airports,
 * then return ranked suggestions with source and retrieval timestamp. No client
 * secret is used here.
 */
const configuredOriginAdvisorEndpoint = typeof import.meta !== "undefined" && import.meta.env
  ? import.meta.env.VITE_TRAVEL_GENIE_ORIGIN_ADVISOR_ENDPOINT
  : undefined;
export const createOriginAdvisor = ({ endpoint = configuredOriginAdvisorEndpoint } = {}) => ({
  mode: endpoint ? "CONFIGURED SERVER ENDPOINT" : "UNCONFIGURED",
  async suggest(context) {
    if (!endpoint) return [];
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(context) });
      if (!response.ok) return [];
      const payload = await response.json();
      return Array.isArray(payload?.suggestions) ? payload.suggestions : [];
    } catch { return []; }
  },
});

/**
 * Server-side integration boundary for seasonality and flexible-date guidance.
 * Real results must include source, observed date, and whether price data is live.
 */
const configuredTimingAdvisorEndpoint = typeof import.meta !== "undefined" && import.meta.env
  ? import.meta.env.VITE_TRAVEL_GENIE_TIMING_ADVISOR_ENDPOINT
  : undefined;
export const createTimingAdvisor = ({ endpoint = configuredTimingAdvisorEndpoint } = {}) => ({
  mode: endpoint ? "CONFIGURED SERVER ENDPOINT" : "UNCONFIGURED",
  async advise(context) {
    if (!endpoint) return null;
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(context) });
      if (!response.ok) return null;
      const payload = await response.json();
      return payload?.advice && typeof payload.advice === "object" ? payload.advice : null;
    } catch { return null; }
  },
});

/**
 * Discovery is intentionally a demo ranking, not a fare claim. A production
 * implementation must use a flight-search provider with an origin airport,
 * dates/flexibility, passenger count, and currency.
 */
export const mockDestinationDiscoveryProvider = {
  mode: DATA_MODE,
  async recommend(trip) {
    const seed = hash(`${trip.origin}|${trip.interests.join("|")}|${trip.budget}|${trip.travelers}`);
    return [0, 1, 2].map((offset) => {
      const destination = DISCOVERY_DESTINATIONS[(seed + offset) % DISCOVERY_DESTINATIONS.length];
      const interestLead = trip.interests[0] || "exploration";
      return {
        id: `demo-discovery-${seed}-${offset}`,
        destination,
        title: "Demo destination idea",
        rationale: `A simulated ${interestLead.toLowerCase()}-oriented idea for you to explore—not a live route or fare recommendation.`,
        fareStatus: "Live origin-to-destination fare comparison required",
        provider: DATA_MODE,
      };
    });
  },
};

/** Stable, input-derived demo inventory. It is never presented as live data. */
export const mockFlightProvider = {
  mode: DATA_MODE,
  async search(trip) {
    const seed = routeSeed(trip);
    const base = 6500 + (seed % 13500);
    const route = `${clean(trip.origin)} → ${clean(trip.destination)}`;
    const departure = trip.departureDate || "flexible date";
    const candidates = [
      { offset: 1850, stops: 0, baggage: "Checked bag included", tag: "BEST MATCH", tagColor: "#0B6B5D", rationale: "Balances a nonstop itinerary with a mid-range simulated fare." },
      { offset: 0, stops: 1, baggage: "Cabin bag included", tag: "LOWEST FARE", tagColor: "#7C5C10", rationale: "Lowest simulated per-person fare; includes a connection." },
      { offset: 3150, stops: 0, baggage: "Checked bag included", tag: "FLEXIBLE OPTION", tagColor: "#4A5568", rationale: "A second nonstop simulated option for comparison." },
    ].map((option, index) => {
      const perPerson = base + option.offset + (index * 120);
      return {
        id: `demo-flight-${seed}-${index}`,
        provider: DATA_MODE,
        airline: AIRLINES[(seed + index) % AIRLINES.length],
        flightNumber: `TG${(seed % 800) + 100 + index}`,
        route,
        origin: clean(trip.origin),
        destination: clean(trip.destination),
        departureDate: departure,
        stops: option.stops,
        stopLabel: option.stops === 0 ? "Direct" : `${option.stops} stop`,
        perPerson,
        total: perPerson * Math.max(1, trip.travelers || 1),
        budgetDelta: trip.budget ? perPerson - trip.budget : 0,
        withinBudget: !trip.budget || perPerson <= trip.budget,
        baggage: option.baggage,
        tag: option.tag,
        tagColor: option.tagColor,
        rationale: option.rationale,
        scheduleStatus: "Schedule and duration require a live flight provider",
      };
    });
    const preferences = trip.flightPreferences || {};
    let results = preferences.directOnly ? candidates.filter((flight) => flight.stops === 0) : candidates;
    results = [...results].sort((a, b) => preferences.cheapestOnly ? a.perPerson - b.perPerson : (a.stops - b.stops) || (a.perPerson - b.perPerson));
    return results.map((flight, index) => ({ ...flight, rank: index + 1 }));
  },
};

export const mockHotelProvider = {
  mode: DATA_MODE,
  async search(trip) {
    const seed = routeSeed(trip);
    const nights = Math.max(1, trip.duration || 1);
    const budgetPerNight = trip.budget ? Math.max(2500, Math.round((trip.budget * 0.3) / nights)) : 5500;
    const foodFocused = trip.interests.some((interest) => /food|culture|museum/i.test(interest));
    return [0, 1, 2].map((index) => {
      const nightlyRate = Math.round((budgetPerNight * (0.78 + (index * 0.18))) / 100) * 100;
      const area = index === 0 ? "central district" : index === 1 ? "walkable neighborhood" : "transit-connected quarter";
      return {
        id: `demo-hotel-${seed}-${index}`,
        provider: DATA_MODE,
        name: `${clean(trip.destination)} ${HOTEL_STEMS[(seed + index) % HOTEL_STEMS.length]}`,
        area,
        rating: (4.2 + (index * 0.2)).toFixed(1),
        nightlyRate,
        nights,
        total: nightlyRate * nights,
        tag: index === 0 ? "BEST MATCH" : index === 1 ? "BEST VALUE" : "BEST LOCATION",
        why: index === 0
          ? `Balanced for a ${trip.travelerComposition || "traveler"} trip with ${trip.interests.join(", ") || "flexible plans"}.`
          : foodFocused
            ? "Positioned for walkable dining, culture, and flexible evening plans."
            : "A practical base with easy access to central sights and local transport.",
      };
    });
  },
};

/** Facts provider placeholder. It returns planning guidance, never claims live weather/visa facts. */
export const mockTravelFactsProvider = {
  mode: DATA_MODE,
  async get(trip) {
    const month = travelMonth(trip.departureDate);
    const duration = trip.duration || "a flexible-length";
    const domestic = DEMO_INDIA_CITIES.has(clean(trip.origin).toLowerCase()) && DEMO_INDIA_CITIES.has(clean(trip.destination).toLowerCase());
    return {
      source: DATA_MODE,
      travelScope: domestic ? "domestic" : "international-or-unknown",
      weather: `${month} travel: check a live forecast 7–10 days before departure; pack layers that work for changing conditions.`,
      entry: domestic ? "No international entry guidance is needed for this domestic demo route." : `Entry requirements depend on passport, itinerary, and current rules. Verify official requirements for ${clean(trip.destination)} before booking.`,
      currency: domestic ? "Use your usual domestic payment methods; check local transport and merchant preferences." : `Confirm the local currency and card acceptance for ${clean(trip.destination)} with an exchange-rate provider before travel.`,
      arrival: domestic ? `Compare local metro, rail, taxi, and ride-app options in ${clean(trip.destination)}.` : `Compare official airport transfer, rail, taxi, and hotel-pickup options for ${clean(trip.destination)} after your arrival time is confirmed.`,
      planningNote: `${duration} ${Number(duration) === 1 ? "night" : "nights"} gives room for a balanced pace rather than over-scheduling.`,
    };
  },
};

export const mockPlacesProvider = {
  mode: DATA_MODE,
  async recommend(trip) {
    const interests = trip.interests.length ? trip.interests : ["local exploration"];
    const pace = trip.travelerComposition === "Family" ? "family-friendly pacing" : trip.travelerComposition === "Solo" ? "flexible solo-friendly plans" : "a balanced shared itinerary";
    const activity = interests.map((interest) => `${interest} experiences in ${clean(trip.destination)}`);
    const food = trip.foodPreferences.length
      ? trip.foodPreferences.map((preference) => `${preference} options near your stay`)
      : interests.some((interest) => /food/i.test(interest))
        ? ["local markets and neighborhood restaurants", "one reservable dinner plus casual local finds"]
        : [];
    return { source: DATA_MODE, activity, food, pace };
  },
};

export const mockProductProvider = {
  mode: DATA_MODE,
  async recommend(trip) {
    const picks = PRODUCT_OPTIONS.filter((product, index) => index !== 2 || Boolean(trip.departureDate));
    return picks.map((product) => ({ ...product, provider: DATA_MODE }));
  },
};

export const mockItineraryProvider = {
  mode: DATA_MODE,
  async build(trip) {
    const interests = trip.interests.length ? trip.interests : ["local exploration"];
    const days = Math.max(1, Math.min(7, trip.duration || trip.requestedDuration || 3));
    return Array.from({ length: days }, (_, index) => ({
      day: index + 1,
      title: index === 0 ? "Arrival and orientation" : index === days - 1 ? "Flexible wrap-up and departure" : `Explore ${interests[(index - 1) % interests.length].toLowerCase()}`,
      detail: index === 0
        ? `Keep the first day light and confirm local transport and check-in plans in ${clean(trip.destination)}.`
        : index === days - 1
          ? "Leave buffer time for packing, transfers, and anything you want to revisit."
          : `Reserve time for ${interests[(index - 1) % interests.length].toLowerCase()} while keeping the day flexible.`,
    }));
  },
};

/**
 * Optional AI enhancement boundary. Production should point VITE_TRAVEL_GENIE_AI_ENDPOINT
 * to a server endpoint. Never put a provider secret in VITE_*: Vite exposes those values
 * to every browser visitor. The default application has no AI endpoint and uses deterministic fallbacks.
 */
const configuredAiEndpoint = typeof import.meta !== "undefined" && import.meta.env
  ? import.meta.env.VITE_TRAVEL_GENIE_AI_ENDPOINT
  : undefined;

export const createAiProvider = ({ endpoint = configuredAiEndpoint } = {}) => ({
  mode: endpoint ? "CONFIGURED SERVER ENDPOINT" : "FALLBACK ONLY",
  async personalize(trip) {
    if (!endpoint) return null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          trip: {
            origin: trip.origin, destination: trip.destination, dates: formatDateRange(trip), duration: trip.duration,
            travelers: trip.travelers, travelerComposition: trip.travelerComposition, interests: trip.interests,
            purpose: trip.purpose, foodPreferences: trip.foodPreferences,
          },
          instruction: "Provide only concise preference-based planning language. Do not invent prices, availability, weather, visa, or entry facts.",
        }),
      });
      if (!response.ok) return null;
      const payload = await response.json();
      return typeof payload?.message === "string" ? payload.message.slice(0, 500) : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  },
});

export const travelServices = {
  flights: mockFlightProvider,
  hotels: mockHotelProvider,
  facts: mockTravelFactsProvider,
  places: mockPlacesProvider,
  products: mockProductProvider,
  itinerary: mockItineraryProvider,
  dateIdeas: mockDateAdvisor,
  discovery: mockDestinationDiscoveryProvider,
  originAdvisor: createOriginAdvisor(),
  timingAdvisor: createTimingAdvisor(),
  ai: createAiProvider(),
};

export const buildPersonalization = (trip, facts, places) => {
  const interestText = trip.interests.length ? trip.interests.join(" + ") : "a flexible mix of experiences";
  const groupText = trip.travelers === 1 ? "a solo traveler" : `${trip.travelers} travelers (${trip.travelerComposition || "group"})`;
  const budgetText = trip.budget ? `Keep choices aligned to the ${formatMoney(trip.budget, trip.currency)} per-person budget.` : "Set a budget to tune the recommendations.";
  const profileNote = trip.ageProfile ? `Planning preference: ${trip.ageProfile}. This is balanced with trip length, group type, and interests.` : "Pace is balanced from the group type, trip length, and interests.";
  return {
    headline: `Built for ${groupText} visiting ${clean(trip.destination)} for ${trip.duration || "a flexible number of"} nights.`,
    activity: places.activity,
    food: places.food,
    packing: trip.duration >= 5 ? "Choose versatile layers and a compact day bag to avoid overpacking." : "Pack light with one adaptable layer and comfortable walking shoes.",
    transport: trip.travelerComposition === "Family" ? "Favor direct transfers and leave buffer time between major stops." : "Save official transit and airport-transfer options before arrival.",
    budget: budgetText,
    weather: facts.weather,
    purpose: trip.purpose ? `Trip focus: ${trip.purpose}. Pair it with ${interestText}. ${profileNote}` : `Prioritize ${interestText} without overfilling each day. ${profileNote}`,
  };
};

export const __testables = { calculateDuration, extractTripIntent, mockDateAdvisor, mockDestinationDiscoveryProvider, mockFlightProvider, mockHotelProvider, mockItineraryProvider, mockTravelFactsProvider, buildPersonalization };
