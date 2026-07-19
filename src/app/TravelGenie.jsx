import { useEffect, useMemo, useRef, useState } from "react";
import {
  DATA_MODE,
  buildPersonalization,
  calculateDuration,
  extractTripIntent,
  formatDateRange,
  formatMoney,
  travelServices,
} from "../services/travel-services.js";
import "../styles/travel-genie.css";

const INTERESTS = ["Food", "Nightlife", "Shopping", "Culture", "Exploration", "Beaches", "Architecture", "Museums", "Nature"];
const DESTINATION_EXAMPLES = ["Paris", "Iceland", "New York", "Bangkok"];
const COUNTRY_ONLY_LOCATIONS = new Set(["india", "sri lanka", "usa", "united states", "uk", "united kingdom", "france", "japan", "china", "australia", "canada", "germany"]);
const emptyTrip = () => ({
  name: "",
  origin: "",
  originCandidates: [],
  destination: "",
  departureDate: "",
  returnDate: "",
  duration: 0,
  requestedDuration: 0,
  tripType: "",
  itineraryRequested: false,
  travelers: 1,
  travelerComposition: "",
  ageProfile: "",
  interests: [],
  purpose: "",
  travelPurpose: "",
  foodPreferences: [],
  budget: 0,
  currency: "INR",
  flightPreferences: { cheapestOnly: false, directOnly: false },
  selectedFlight: null,
  selectedHotel: null,
  bookingStatus: "",
});

const normalizeName = (input) => {
  const clean = input.trim().replace(/^(hi|hello|hey)[,!\s]*/i, "").replace(/^(i['’]?m|i am|my name is)\s+/i, "").trim();
  return clean ? clean.split(/\s+/)[0].replace(/^./, (letter) => letter.toUpperCase()) : "Traveler";
};
const extractExplicitName = (input) => input.match(/\b(?:my name is|i['’]?m|i am)\s+([a-z][a-z'-]{1,30})\b/i)?.[1]?.replace(/^./, (letter) => letter.toUpperCase()) || "";
const parseDateRange = (value) => {
  const dates = value.match(/\d{4}-\d{2}-\d{2}/g) || [];
  if (dates.length !== 2 || !calculateDuration(dates[0], dates[1])) return null;
  return { departureDate: dates[0], returnDate: dates[1], duration: calculateDuration(dates[0], dates[1]) };
};
const parseBudget = (value) => Number(String(value).replace(/[^0-9.]/g, ""));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tripLabel = (trip) => `${trip.origin || "Origin"} → ${trip.destination || "Destination"}`;
const isCountryOnlyLocation = (value) => COUNTRY_ONLY_LOCATIONS.has(value.trim().toLowerCase());
const parseOriginCandidates = (value) => value.split(/,|\bor\b|\//i).map((item) => item.trim()).filter(Boolean);
const looksLikeLocationCandidate = (value) => {
  const normalized = value.trim();
  return /^[a-z][a-z\s-]{1,35}$/i.test(normalized)
    && normalized.split(/\s+/).length <= 3
    && !/\b(i|would|need|flight|itinerary|affordable|week|trip|travel|going|want|from|for|and|to)\b/i.test(normalized);
};
const isOriginCandidateList = (value) => {
  const candidates = parseOriginCandidates(value);
  return candidates.length > 1 && candidates.every(looksLikeLocationCandidate);
};
const isNamePrivacyQuestion = (value) => /\bwhy\b.*\bname\b|\b(?:do|don't|do not|not)\b.*\b(?:need|want|ask(?:ing)?|share|give)\b.*\bname\b/i.test(value);
const isDiscoveryRequest = (value, intent) => /\b(where should i go|where can i go|suggest (?:a )?destination|recommend (?:a )?destination)\b/i.test(value)
  || (!intent.destination && Boolean(intent.composition || intent.interests.length || intent.budget));
const formatAgeProfile = (value) => {
  const raw = value.trim();
  if (/^(skip|none|no)$/i.test(raw)) return "";
  const intent = extractTripIntent(raw);
  const age = raw.match(/^\d{1,2}$/)?.[0];
  const ageRange = raw.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})$/);
  const preferences = [intent.ageProfile, age ? `${age}-year-old traveler` : "", ageRange ? `${ageRange[1]}–${ageRange[2]}-year-old travelers` : "", /\brelax|slow pace\b/i.test(raw) ? "relaxed pace" : "", /\baccessib|mobility\b/i.test(raw) ? "accessible planning" : "", /\bexplor|active\b/i.test(raw) ? "active exploration" : ""].filter(Boolean);
  return preferences.length ? [...new Set(preferences)].join(" · ") : raw;
};

export default function TravelGenie() {
  const [trip, setTrip] = useState(emptyTrip);
  const [messages, setMessages] = useState([]);
  const [phase, setPhase] = useState("intro");
  const [input, setInput] = useState({ type: "none" });
  const [draft, setDraft] = useState("");
  const [pendingBudget, setPendingBudget] = useState(null);
  const [dateDraft, setDateDraft] = useState({ departureDate: "", returnDate: "" });
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [typing, setTyping] = useState(false);
  const [flightResults, setFlightResults] = useState([]);
  const [hotelResults, setHotelResults] = useState([]);
  const [facts, setFacts] = useState(null);
  const [places, setPlaces] = useState(null);
  const [products, setProducts] = useState([]);
  const [aiMessage, setAiMessage] = useState("");
  const [showPlatforms, setShowPlatforms] = useState(false);
  const [showMobileCanvas, setShowMobileCanvas] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const bottomRef = useRef(null);
  const started = useRef(false);

  const personalization = useMemo(() => trip.destination && facts && places ? buildPersonalization(trip, facts, places) : null, [trip, facts, places]);
  const addMessage = (message) => setMessages((previous) => [...previous, { id: `${Date.now()}-${Math.random()}`, ...message }]);
  const addUser = (text) => addMessage({ role: "user", text });
  const say = async (lines) => {
    for (const line of lines) {
      setTyping(true);
      await sleep(Math.min(350 + line.length * 3, 850));
      setTyping(false);
      addMessage({ role: "ai", text: line });
    }
  };
  const sayCard = async (card, intro = []) => { if (intro.length) await say(intro); addMessage(card); };

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => { await say(["Hey 👋 I’m your personal travel guide. Tell me where you’d like to go, share departure options, or describe your trip—such as ‘solo food trip from Chennai to Colombo’."]); setInput({ type: "text", field: "name", placeholder: "Tell me about your trip…" }); })();
  }, []);

  // Any search-input change invalidates selected inventory, preventing stale route/date/traveler data.
  const updateTrip = (patch, resetInventory = false) => {
    setTrip((previous) => ({
      ...previous,
      ...patch,
      ...(resetInventory ? { selectedFlight: null, selectedHotel: null, bookingStatus: "" } : {}),
    }));
    if (resetInventory) { setFlightResults([]); setHotelResults([]); }
  };

  const loadContext = async (nextTrip) => {
    const [nextFacts, nextPlaces, nextProducts] = await Promise.all([
      travelServices.facts.get(nextTrip), travelServices.places.recommend(nextTrip), travelServices.products.recommend(nextTrip),
    ]);
    setFacts(nextFacts); setPlaces(nextPlaces); setProducts(nextProducts);
    const enhancement = await travelServices.ai.personalize(nextTrip);
    setAiMessage(enhancement || "");
  };

  const openDatePicker = async (nextTrip) => {
    setDateDraft({ departureDate: nextTrip.departureDate || "", returnDate: nextTrip.returnDate || "" });
    const [suggestions, timingAdvice] = await Promise.all([
      travelServices.dateIdeas.suggest(nextTrip), travelServices.timingAdvisor.advise(nextTrip),
    ]);
    setInput({ type: "dates", suggestions, timingAdvice, businessTrip: nextTrip.travelPurpose === "Business" });
  };

  const finishTripProfile = async (nextTrip) => {
    setPhase("planning");
    await loadContext(nextTrip).catch(() => {});
    await sayCard({ role: "summary" }, [nextTrip.name ? `Here’s the trip I’m building for you, ${nextTrip.name}.` : "Here’s the trip profile I’m building from the details you shared."]);
    const itineraryNote = nextTrip.itineraryRequested ? " I’ll add a simulated end-to-end itinerary outline after your flight and stay choices." : "";
    await say([`All recommendations are clearly simulated until a live provider is connected.${itineraryNote} Ready to search flight options? You can prioritize the lowest fare or direct routes.`]);
    const options = nextTrip.flightPreferences?.cheapestOnly ? ["Cheapest only", "Best match", "Direct only"] : ["Best match", "Cheapest only", "Direct only"];
    setInput({ type: "chips", step: "flightSearch", options });
  };

  const askAfterDates = async (nextTrip) => {
    if (nextTrip.interests.length) {
      await say([`I’ll use the interests you already shared: ${nextTrip.interests.join(" + ")}. Any trip focus or food preference to add? You can type skip.`]);
      setInput({ type: "text", field: "purpose", placeholder: "Optional: trip purpose or food preferences" });
      return;
    }
    await say([`What would make ${nextTrip.destination} feel most worthwhile? Pick as many as you like.`]);
    setSelectedInterests([]);
    setInput({ type: "multi", step: "interests", options: INTERESTS });
  };

  const askDatesOrContinue = async (nextTrip) => {
    if (nextTrip.departureDate && nextTrip.returnDate) {
      await loadContext(nextTrip).catch(() => {});
      await say([`I’ve got your travel dates: ${formatDateRange(nextTrip)}.`]);
      await askAfterDates(nextTrip);
      return;
    }
    if (nextTrip.departureDate) {
      await say([`You mentioned ${formatDateRange({ ...nextTrip, returnDate: nextTrip.departureDate })}. Is this one-way, or when would you return?`]);
      await openDatePicker(nextTrip);
      return;
    }
    await say(["When are you thinking of traveling? Pick a range, or choose one of the flexible windows below."]);
    await openDatePicker(nextTrip);
  };

  const askAfterOrigin = async (nextTrip) => {
    if (!nextTrip.travelerComposition) {
      await say(["Who is joining this trip? You can also type something like ‘solo’ or ‘two friends’. "]);
      setInput({ type: "chips", step: "composition", options: ["Solo", "Couple", "Friends", "Family"] });
      return;
    }
    if (nextTrip.travelerComposition !== "Solo" && nextTrip.travelers < 2) {
      await say(["How many travelers are in the group?"]);
      setInput({ type: "text", field: "travelers", placeholder: "For example: 2" });
      return;
    }
    if (!nextTrip.ageProfile) {
      await say(["Any age-group, accessibility, or pacing preference? You can type skip."]);
      setInput({ type: "text", field: "profile", placeholder: "Optional: e.g. relaxed pace, accessible walking" });
      return;
    }
    await askDatesOrContinue(nextTrip);
  };

  const startDestination = async (destination, { alreadyAdded = false, namePatch = {} } = {}) => {
    const intent = extractTripIntent(destination, { destinationFallback: true });
    const value = intent.destination.trim();
    if (!value) return;
    if (!alreadyAdded) addUser(destination); const patch = {
      ...namePatch,
      destination: value,
      ...(intent.origin ? { origin: intent.origin } : {}),
      ...(intent.composition ? { travelerComposition: intent.composition } : {}),
      ...(intent.travelers ? { travelers: intent.travelers } : {}),
      ...(intent.ageProfile ? { ageProfile: intent.ageProfile } : {}),
      ...(intent.travelPurpose ? { travelPurpose: intent.travelPurpose, purpose: intent.travelPurpose } : {}),
      ...(intent.requestedDuration ? { requestedDuration: intent.requestedDuration } : {}),
      ...(intent.tripType ? { tripType: intent.tripType } : {}),
      ...(intent.itineraryRequested ? { itineraryRequested: true } : {}),
      ...(intent.flightPreferences ? { flightPreferences: { ...trip.flightPreferences, ...intent.flightPreferences } } : {}),
      ...(intent.interests.length ? { interests: intent.interests } : {}),
      ...(intent.dates?.duration ? intent.dates : {}),
      ...(intent.departureDate ? { departureDate: intent.departureDate } : {}),
      ...(intent.budget ? { budget: intent.budget } : {}),
    };
    const nextTrip = { ...trip, ...patch };
    updateTrip(patch, true); setInput({ type: "none" });
    if (nextTrip.origin) {
      await say([`Wonderful — I’ve captured ${tripLabel(nextTrip)} and the details you shared.`]);
      await askAfterOrigin(nextTrip);
    } else {
      await say([`Wonderful — ${value} is now the active destination. Where will you be flying from?`]);
      setInput({ type: "text", field: "origin", placeholder: "Enter your origin city or airport…" });
    }
  };
  const startOrigin = async (origin) => {
    const intent = extractTripIntent(origin);
    const value = intent.origin || origin.trim(); if (!value) return;
    if (isCountryOnlyLocation(value)) {
      await say(["To compare flights meaningfully, I need a departure city or airport—not only a country. For example: Bengaluru, Delhi, Chennai, or an airport code."]);
      setInput({ type: "text", field: "origin", placeholder: "Enter a departure city or airport…" });
      return;
    }
    addUser(origin); const patch = {
      origin: value,
      ...(intent.composition ? { travelerComposition: intent.composition } : {}),
      ...(intent.travelers ? { travelers: intent.travelers } : {}),
      ...(intent.ageProfile ? { ageProfile: intent.ageProfile } : {}),
      ...(intent.travelPurpose ? { travelPurpose: intent.travelPurpose, purpose: intent.travelPurpose } : {}),
      ...(intent.requestedDuration ? { requestedDuration: intent.requestedDuration } : {}),
      ...(intent.tripType ? { tripType: intent.tripType } : {}),
      ...(intent.itineraryRequested ? { itineraryRequested: true } : {}),
      ...(intent.flightPreferences ? { flightPreferences: { ...trip.flightPreferences, ...intent.flightPreferences } } : {}),
      ...(intent.interests.length ? { interests: [...new Set([...trip.interests, ...intent.interests])] } : {}),
      ...(intent.departureDate ? { departureDate: intent.departureDate } : {}),
    };
    const nextTrip = { ...trip, ...patch };
    updateTrip(patch, true); setInput({ type: "none" });
    await askAfterOrigin(nextTrip);
  };
  const startDiscovery = async (origin) => {
    const candidates = parseOriginCandidates(origin);
    const value = candidates[0];
    if (!value) return;
    if (candidates.some(isCountryOnlyLocation)) {
      await say(["I need a departure city or airport to compare options. A country such as India can have very different fares from Bengaluru, Delhi, Chennai, or Mumbai."]);
      setInput({ type: "text", field: "discoveryOrigin", placeholder: "Enter one or more departure cities or airports…" });
      return;
    }
    addUser(origin); setInput({ type: "none" });
    const nextTrip = { ...trip, origin: value, originCandidates: candidates };
    updateTrip({ origin: value, originCandidates: candidates }, true);
    const ideas = await travelServices.discovery.recommend(nextTrip);
    const comparisonNote = candidates.length > 1 ? ` You shared ${candidates.join(", ")}; the demo uses ${value} only.` : "";
    await say([`Here are a few ${DATA_MODE.toLowerCase()} ideas from ${value}. They are preference matches, not live cheapest-fare claims.${comparisonNote}`]);
    addMessage({ role: "discoveries", ideas });
  };
  const chooseDiscoveryDestination = async (idea) => {
    addUser(`Explore ${idea.destination}`); setInput({ type: "none" });
    const nextTrip = { ...trip, destination: idea.destination };
    updateTrip({ destination: idea.destination }, true);
    await say([`${idea.destination} is now your active destination. I’ll keep the preferences you already shared.`]);
    await askAfterOrigin(nextTrip);
  };
  const chooseComposition = async (composition) => {
    addUser(composition); setInput({ type: "none" });
    const solo = composition === "Solo";
    const travelers = solo ? 1 : composition === "Couple" ? 2 : trip.travelers;
    updateTrip({ travelerComposition: composition, travelers }, true);
    if (solo) { await say(["Great — I’ll tailor the pace for a solo trip. Any age-group, accessibility, or pacing preference? Type skip if none."]); setInput({ type: "text", field: "profile", placeholder: "Optional: e.g. relaxed pace, accessible walking" }); }
    else if (composition === "Couple") { await say(["Great — I’ll plan for two travelers. Any age-group, accessibility, or pacing preference? Type skip if none."]); setInput({ type: "text", field: "profile", placeholder: "Optional: e.g. relaxed pace, accessible walking" }); }
    else { await say(["How many travelers are in the group?"]); setInput({ type: "text", field: "travelers", placeholder: "For example: 2" }); }
  };
  const setTravelerCount = async (raw) => {
    const travelers = Math.max(1, Math.min(20, parseInt(raw, 10) || 0));
    if (!travelers) { await say(["Please enter a traveler count between 1 and 20."]); return; }
    addUser(String(travelers)); updateTrip({ travelers }, true); setInput({ type: "none" });
    await say(["Any age-group, accessibility, or pacing preference? Type skip if none."]);
    setInput({ type: "text", field: "profile", placeholder: "Optional: e.g. relaxed pace, accessible walking" });
  };
  const setProfile = async (raw) => {
    const ageProfile = formatAgeProfile(raw);
    addUser(ageProfile || "Skip"); updateTrip({ ageProfile }, true); setInput({ type: "none" });
    const nextTrip = { ...trip, ageProfile };
    await askDatesOrContinue(nextTrip);
  };
  const setDates = async (raw) => {
    const range = parseDateRange(raw);
    if (!range) { await say(["Choose a departure and return date, with the return after departure."]); return; }
    addUser(raw); const next = { ...trip, ...range, selectedFlight: null, selectedHotel: null, bookingStatus: "" };
    updateTrip(range, true); setInput({ type: "none" });
    loadContext(next).catch(() => {});
    await say([`That’s a ${range.duration}-night trip.`]);
    await askAfterDates(next);
  };
  const setInterests = async () => {
    const interests = selectedInterests.length ? selectedInterests : ["Exploration"];
    addUser(interests.join(", ")); updateTrip({ interests }, true); setInput({ type: "none" });
    await say(["Any trip focus or food preference? You can type something like ‘architecture and vegetarian food’, or skip it."]);
    setInput({ type: "text", field: "purpose", placeholder: "Optional: trip purpose or food preferences" });
  };
  const setPurpose = async (raw) => {
    const skipped = /^(skip|none|no)$/i.test(raw.trim());
    const value = skipped ? trip.purpose : raw.trim(); addUser(skipped ? "Skip" : value);
    const foodPreferences = value ? value.split(/,| and /i).map((item) => item.trim()).filter(Boolean).slice(0, 4) : [];
    const nextTrip = { ...trip, purpose: value, foodPreferences };
    updateTrip({ purpose: value, foodPreferences }, true); setInput({ type: "none" });
    if (nextTrip.budget) {
      await finishTripProfile(nextTrip);
      return;
    }
    await say(["What is your approximate budget per person, including flights? Use your preferred currency amount."]);
    setInput({ type: "text", field: "budget", placeholder: "For example: ₹60,000" });
  };
  const commitBudget = async (budget) => {
    const next = { ...trip, budget, selectedFlight: null, selectedHotel: null, bookingStatus: "" };
    updateTrip({ budget }, true); setInput({ type: "none" });
    await finishTripProfile(next);
  };
  const setBudget = async (raw) => {
    const budget = parseBudget(raw);
    if (!budget) { await say(["Please enter a budget amount, such as ₹60,000."]); return; }
    addUser(raw);
    if (budget < 1000) {
      setPendingBudget(budget); setInput({ type: "none" });
      await say([`${formatMoney(budget, trip.currency)} per person is unusually low for a trip that includes flights. Did you mean ${formatMoney(budget * 100, trip.currency)}?`]);
      setInput({ type: "chips", step: "budgetConfirm", options: [`Use ${formatMoney(budget * 100, trip.currency)}`, `Keep ${formatMoney(budget, trip.currency)}`, "Change budget"] });
      return;
    }
    await commitBudget(budget);
  };
  const confirmBudget = async (choice) => {
    if (!pendingBudget) return;
    if (choice === "Change budget") { addUser(choice); setPendingBudget(null); setInput({ type: "text", field: "budget", placeholder: "Enter your per-person budget…" }); return; }
    const budget = choice.startsWith("Use") ? pendingBudget * 100 : pendingBudget;
    addUser(choice); setPendingBudget(null);
    await commitBudget(budget);
  };
  const searchFlights = async (filter) => {
    addUser(filter); setInput({ type: "none" });
    const preferences = { cheapestOnly: filter === "Cheapest only", directOnly: filter === "Direct only" };
    const activeTrip = { ...trip, flightPreferences: preferences, selectedFlight: null, selectedHotel: null, bookingStatus: "" };
    updateTrip({ flightPreferences: preferences }, true); setPhase("flights");
    try {
      const results = await travelServices.flights.search(activeTrip);
      setFlightResults(results);
      await say([`I found ${results.length} ${DATA_MODE.toLowerCase()} option${results.length === 1 ? "" : "s"} for ${tripLabel(activeTrip)} on ${formatDateRange(activeTrip)} for ${activeTrip.travelers} traveler${activeTrip.travelers === 1 ? "" : "s"}.`]);
      await sayCard({ role: "flights", flights: results });
      const lowestFare = Math.min(...results.map((flight) => flight.perPerson));
      const budgetNote = activeTrip.budget && lowestFare > activeTrip.budget
        ? `The lowest simulated fare is ${formatMoney(lowestFare - activeTrip.budget, activeTrip.currency)} over your ${formatMoney(activeTrip.budget, activeTrip.currency)} per-person budget. A live provider could suggest nearby dates, alternate origins, or lower-cost destinations.`
        : "";
      await say([filter === "Cheapest only" ? `These results are sorted by lowest per-person fare. ${budgetNote}` : filter === "Direct only" ? `Only nonstop options are shown. ${budgetNote}` : `These are ranked for route fit, directness, and fare. ${budgetNote}`]);
    } catch {
      await say(["The simulated flight search could not load. Your trip details are safe—please try again."]);
      setInput({ type: "chips", step: "flightSearch", options: ["Best match", "Cheapest only", "Direct only"] });
    }
  };
  const selectFlight = async (flight) => {
    if (!flightResults.some((candidate) => candidate.id === flight.id)) return;
    addUser(`Choose ${flight.airline} · ${formatMoney(flight.perPerson, trip.currency)}/person`);
    updateTrip({ selectedFlight: flight, selectedHotel: null, bookingStatus: "" }); setInput({ type: "none" });
    const lowestFare = Math.min(...flightResults.map((candidate) => candidate.perPerson));
    const tradeoff = flight.perPerson > lowestFare
      ? ` It is ${formatMoney(flight.perPerson - lowestFare, trip.currency)} more per person than the lowest simulated fare, in exchange for ${flight.stopLabel.toLowerCase()} routing.`
      : " It is the lowest simulated fare in this result set.";
    await say([`Selected: ${flight.airline} on ${flight.route}.${tradeoff} The review will use this exact ${DATA_MODE.toLowerCase()} offer and your active traveler count.`]);
    await sayCard({ role: "travelers" });
    setInput({ type: "chips", step: "confirmTravelers", options: ["Continue to demo review"] });
  };
  const confirmTravelers = async () => {
    addUser("Continue to demo review"); setPhase("payment"); setInput({ type: "none" });
    await sayCard({ role: "review" }, ["Review your simulated booking. No payment is collected and no airline reservation is created."]);
    setInput({ type: "chips", step: "pay", options: ["Confirm demo booking"] });
  };
  const confirmDemoBooking = async () => {
    addUser("Confirm demo booking"); setInput({ type: "none" }); updateTrip({ bookingStatus: "simulated" }); setPhase("confirmed");
    await sayCard({ role: "confirmation" }, ["This is a simulated confirmation only. Let’s choose a stay that matches your active trip."]);
    const activeTrip = { ...trip, bookingStatus: "simulated" };
    const results = await travelServices.hotels.search(activeTrip);
    setHotelResults(results); await sayCard({ role: "hotels", hotels: results });
  };
  const selectHotel = async (hotel) => {
    if (!hotelResults.some((candidate) => candidate.id === hotel.id)) return;
    addUser(`Choose ${hotel.name} · ${formatMoney(hotel.nightlyRate, trip.currency)}/night`);
    updateTrip({ selectedHotel: hotel, bookingStatus: "simulated" }); setPhase("complete"); setInput({ type: "none" });
    await sayCard({ role: "hotelConfirmation", hotel }, ["Your simulated itinerary is complete. Ask about planning, packing, transport, or food."]);
    if (trip.itineraryRequested) {
      const itinerary = await travelServices.itinerary.build({ ...trip, selectedHotel: hotel });
      addMessage({ role: "itinerary", itinerary });
    }
    setInput({ type: "chips", step: "post", options: ["Packing suggestions", "Transport planning", "Food ideas"] });
  };
  const respondPost = async (choice) => {
    addUser(choice); setInput({ type: "none" });
    const answers = {
      "Packing suggestions": personalization?.packing || "Pack adaptable layers, comfortable shoes, and a compact day bag.",
      "Transport planning": personalization?.transport || "Compare official transit and airport transfer options before departure.",
      "Food ideas": personalization?.food?.join(" · ") || `Look for neighborhood dining and markets in ${trip.destination}.`,
    };
    await say([`${answers[choice]} (${DATA_MODE})`]);
    setInput({ type: "chips", step: "post", options: Object.keys(answers).filter((item) => item !== choice) });
  };
  const editTrip = async () => {
    addUser("Edit trip details"); setPhase("collecting"); setFacts(null); setPlaces(null); setProducts([]); setAiMessage("");
    updateTrip({ destination: "", origin: "", departureDate: "", returnDate: "", duration: 0, interests: [], purpose: "", foodPreferences: [], budget: 0 }, true);
    await say(["Let’s start a fresh trip profile. Where would you like to go?"]);
    setInput({ type: "text", field: "destination", placeholder: "Enter any destination…" });
  };
  const onText = () => {
    const value = draft.trim(); setDraft("");
    if (input.field !== "purpose" && !value) return;
    if (input.field === "name") {
      const intent = extractTripIntent(value);
      addUser(value);
      if (isNamePrivacyQuestion(value)) {
        setInput({ type: "none" });
        say(["You don’t need to share your name. I only use it to make the conversation friendlier; you can plan a trip anonymously. Where would you like to go?"])
          .then(() => setInput({ type: "text", field: "destination", placeholder: "Enter a destination or describe your trip…" }));
      } else if (isOriginCandidateList(value)) {
        const candidates = parseOriginCandidates(value);
        updateTrip({ origin: candidates[0], originCandidates: candidates }, true); setInput({ type: "none" });
        say([`I’ve saved ${candidates.join(" and ")} as departure options. Where would you like to go, or describe the kind of trip you want and I’ll suggest demo ideas.`])
          .then(() => setInput({ type: "text", field: "destination", placeholder: "Enter a destination or describe your trip…" }));
      } else if (isDiscoveryRequest(value, intent)) {
        const patch = {
          ...(intent.composition ? { travelerComposition: intent.composition } : {}),
          ...(intent.travelers ? { travelers: intent.travelers } : {}),
          ...(intent.ageProfile ? { ageProfile: intent.ageProfile } : {}),
          ...(intent.travelPurpose ? { travelPurpose: intent.travelPurpose, purpose: intent.travelPurpose } : {}),
          ...(intent.requestedDuration ? { requestedDuration: intent.requestedDuration } : {}),
          ...(intent.tripType ? { tripType: intent.tripType } : {}),
          ...(intent.itineraryRequested ? { itineraryRequested: true } : {}),
          ...(intent.flightPreferences ? { flightPreferences: { ...trip.flightPreferences, ...intent.flightPreferences } } : {}),
          ...(intent.interests.length ? { interests: intent.interests } : {}),
          ...(intent.budget ? { budget: intent.budget } : {}),
        };
        updateTrip(patch, true); setInput({ type: "none" });
        say(["I can help compare destination ideas. Which city or airport could you depart from? You can enter several options, such as ‘Chennai, Bengaluru’, for a future live fare comparison."])
          .then(() => setInput({ type: "text", field: "discoveryOrigin", placeholder: "Enter one or more departure cities or airports…" }));
      } else if (intent.destination) {
        const name = extractExplicitName(value);
        startDestination(value, { alreadyAdded: true, namePatch: name ? { name } : {} });
      } else {
        const name = extractExplicitName(value);
        if (name) {
          updateTrip({ name }); setInput({ type: "none" });
          say([`Nice to meet you, ${name}. Where would you like to go?`]).then(() => setInput({ type: "text", field: "destination", placeholder: "Enter any city, country, or region…" }));
        } else if (DESTINATION_EXAMPLES.some((destination) => destination.toLowerCase() === value.toLowerCase())) {
          startDestination(value, { alreadyAdded: true });
        } else {
          setInput({ type: "none" });
          say(["I couldn’t identify a trip detail in that yet. Try a destination such as ‘I want to go to Paris’, a route such as ‘Bengaluru to Tokyo’, or use one of the ideas above."])
            .then(() => setInput({ type: "text", field: "name", placeholder: "Tell me about your trip…" }));
        }
      }
    }
    else if (input.field === "destination") startDestination(value);
    else if (input.field === "origin") startOrigin(value);
    else if (input.field === "discoveryOrigin") startDiscovery(value);
    else if (input.field === "travelers") setTravelerCount(value);
    else if (input.field === "profile") setProfile(value);
    else if (input.field === "purpose") setPurpose(value);
    else if (input.field === "budget") setBudget(value);
  };
  const submitDatePicker = () => setDates(`${dateDraft.departureDate} to ${dateDraft.returnDate}`);
  const chooseDateIdea = (idea) => {
    setDateDraft({ departureDate: idea.departureDate, returnDate: idea.returnDate });
    setDates(`${idea.departureDate} to ${idea.returnDate}`);
  };
  const onChip = (option) => ({ composition: chooseComposition, flightSearch: searchFlights, confirmTravelers, pay: confirmDemoBooking, post: respondPost, budgetConfirm: confirmBudget }[input.step]?.(option));
  const openTripField = async (field) => {
    setShowAddMenu(false);
    if (field === "dates") { await openDatePicker(trip); return; }
    if (field === "preferences") { setSelectedInterests(trip.interests); setInput({ type: "multi", step: "interests", options: INTERESTS }); return; }
    const prompts = {
      origin: "Enter your departure city or airport…",
      destination: "Enter a destination…",
      travelers: "How many travelers?",
      budget: "Enter your per-person budget…",
    };
    const inputField = field === "travelers" ? "travelers" : field;
    setInput({ type: "text", field: inputField, placeholder: prompts[field] });
  };
  const useWelcomePrompt = async (prompt) => {
    if (prompt === "japan") {
      await startDestination("I want to go to Japan for 5 days");
      return;
    }
    const presets = {
      beach: { text: "Find a budget beach getaway", patch: { interests: ["Beaches"], budget: 50000, flightPreferences: { cheapestOnly: true, directOnly: false } }, message: "Let’s find a beach escape that fits your budget. Which city or airport would you depart from?" },
      romantic: { text: "Plan a romantic weekend", patch: { travelerComposition: "Couple", travelers: 2, requestedDuration: 2 }, message: "A romantic weekend sounds lovely. Which city or airport would you depart from?" },
      surprise: { text: "Surprise me under ₹50,000", patch: { budget: 50000, flightPreferences: { cheapestOnly: true, directOnly: false } }, message: "I’ll help find an affordable surprise trip. Which city or airport would you depart from?" },
    };
    const preset = presets[prompt];
    if (!preset) return;
    addUser(preset.text); updateTrip(preset.patch, true); setInput({ type: "none" });
    await say([preset.message]);
    setInput({ type: "text", field: "discoveryOrigin", placeholder: "Enter one or more departure cities or airports…" });
  };

  return <div className="tg-root">
    <header className="tg-header">
      <div className="tg-brand"><div className="tg-brand-mark">✦</div><span>Travel Genie</span><span className="tg-demo-pill">DEMO DATA</span></div>
      <div className="tg-header-actions"><button onClick={() => setShowMobileCanvas(true)} className="tg-text-button tg-mobile-canvas">View trip</button><button onClick={editTrip} className="tg-text-button">New trip</button></div>
    </header>
    <div className="tg-shell">
      <main className="tg-chat">
        <div className="tg-chat-feed tg-scroll" aria-live="polite">
          {!trip.destination && messages.length <= 1 && <WelcomeHero onPrompt={useWelcomePrompt} />}
          {trip.destination && <TripUnderstanding trip={trip} onEdit={openTripField} />}
          {messages.map((message) => <Message key={message.id} message={message} trip={trip} onSelectFlight={selectFlight} onSelectHotel={selectHotel} onSelectDestination={chooseDiscoveryDestination} />)}
          {typing && <Typing />}
          <div ref={bottomRef} />
        </div>
        <Composer input={input} draft={draft} setDraft={setDraft} onText={onText} onChip={onChip} dateDraft={dateDraft} setDateDraft={setDateDraft} onDateSubmit={submitDatePicker} onDateIdea={chooseDateIdea} onDestinationExample={startDestination} selected={selectedInterests} setSelected={setSelectedInterests} onInterests={setInterests} showAddMenu={showAddMenu} setShowAddMenu={setShowAddMenu} onAddAction={openTripField} />
      </main>
      <RightPanel trip={trip} phase={phase} personalization={personalization} facts={facts} products={products} aiMessage={aiMessage} showPlatforms={showPlatforms} setShowPlatforms={setShowPlatforms} onFlights={() => searchFlights("Best match")} onEdit={editTrip} onEditField={openTripField} mobileOpen={showMobileCanvas} onCloseMobile={() => setShowMobileCanvas(false)} />
    </div>
  </div>;
}

function WelcomeHero({ onPrompt }) {
  const prompts = [
    ["✈️", "Plan a 5-day Japan trip", "A complete city break", "japan"],
    ["🏖️", "Find a budget beach getaway", "Flexible and affordable", "beach"],
    ["💑", "Plan a romantic weekend", "For two travelers", "romantic"],
    ["🎒", "Surprise me under ₹50,000", "Tell us your departure city", "surprise"],
  ];
  return <section className="tg-welcome"><div className="tg-eyebrow">YOUR AI TRAVEL AGENT</div><h1>Where are you dreaming of going?</h1><p>Tell me anything — a destination, budget, dates, or even just the kind of trip you want. Your trip will build itself as we chat.</p><div className="tg-prompt-grid">{prompts.map(([icon, title, detail, action]) => <button key={title} onClick={() => onPrompt(action)} className="tg-prompt-card">{icon} {title}<span>{detail}</span></button>)}</div></section>;
}

function TripUnderstanding({ trip, onEdit }) {
  const items = [
    ["destination", "Destination", trip.destination],
    ["origin", "Origin", trip.origin],
    ["dates", "Dates", trip.departureDate && trip.returnDate ? formatDateRange(trip) : trip.departureDate ? `${trip.departureDate} · return needed` : "Add dates"],
    ["travelers", "Travelers", trip.travelerComposition ? `${trip.travelers} · ${trip.travelerComposition}` : "Add travelers"],
    ["budget", "Budget", trip.budget ? `${formatMoney(trip.budget, trip.currency)}/person` : "Add budget"],
  ];
  const complete = items.filter(([, , value]) => !String(value).startsWith("Add") && !String(value).includes("return needed")).length;
  return <section className="tg-understanding tg-card-in"><div className="tg-understanding-head"><div><div className="tg-card-label">TRIP UNDERSTANDING</div><strong>I’ve got {complete} of {items.length} key details</strong></div><span className="tg-status">LIVE DRAFT</span></div><div className="tg-understanding-grid">{items.map(([field, label, value]) => <button key={field} onClick={() => onEdit(field)} className={`tg-understanding-item ${String(value).startsWith("Add") || String(value).includes("return needed") ? "tg-understanding-item--missing" : ""}`}><span>{label}</span><b>{value}</b></button>)}</div></section>;
}

function Composer({ input, draft, setDraft, onText, onChip, dateDraft, setDateDraft, onDateSubmit, onDateIdea, onDestinationExample, selected, setSelected, onInterests, showAddMenu, setShowAddMenu, onAddAction }) {
  const sendDisabled = !draft.trim() && input.field !== "purpose";
  return <div className="tg-composer-wrap">
    {input.type === "chips" && <div className="tg-choice-row">{input.options.map((option) => <button key={option} onClick={() => onChip(option)} className="tg-choice">{option}</button>)}</div>}
    {input.type === "multi" && <div className="tg-choice-row">{input.options.map((option) => { const active = selected.includes(option); return <button key={option} onClick={() => setSelected(active ? selected.filter((item) => item !== option) : [...selected, option])} className={`tg-choice ${active ? "tg-choice--active" : ""}`}>{option}</button>; })}<button onClick={onInterests} className="tg-primary-button">Continue</button></div>}
    {input.type === "dates" && <div className="tg-date-panel"><div className="tg-card-label">CHOOSE YOUR DATES</div>{input.businessTrip && <div className="tg-helper">Business trip noted — choose the dates you need; leisure timing ideas are hidden.</div>}{input.timingAdvice?.summary && <div className="tg-helper">{input.timingAdvice.summary}</div>}<div className="tg-date-grid"><label className="tg-date-label">Departure<input aria-label="Departure date" type="date" value={dateDraft.departureDate} onChange={(event) => setDateDraft({ ...dateDraft, departureDate: event.target.value })} /></label><label className="tg-date-label">Return<input aria-label="Return date" type="date" min={dateDraft.departureDate || undefined} value={dateDraft.returnDate} onChange={(event) => setDateDraft({ ...dateDraft, returnDate: event.target.value })} /></label><button onClick={onDateSubmit} disabled={!dateDraft.departureDate || !dateDraft.returnDate} className="tg-primary-button">Use dates</button></div>{!input.businessTrip && input.suggestions?.length > 0 && <div className="tg-inline-actions">{input.suggestions.map((idea) => <button key={idea.id} onClick={() => onDateIdea(idea)} className="tg-action-chip">{idea.label}</button>)}</div>}</div>}
    {input.type === "text" && <div className="tg-composer"><div className="tg-composer-main"><button type="button" onClick={() => setShowAddMenu(!showAddMenu)} className="tg-icon-button" aria-label="Add trip details" aria-expanded={showAddMenu}>+</button><label className="sr-only" htmlFor="trip-answer">{input.placeholder}</label><textarea id="trip-answer" value={draft} rows="1" onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); onText(); } }} placeholder={input.placeholder || "Ask Travel Genie anything..."} /><button aria-label="Send message" onClick={onText} disabled={sendDisabled} className="tg-send-button">↑</button></div>{showAddMenu && <div className="tg-add-menu"><span>Add to trip</span>{[["dates", "Add dates"], ["travelers", "Add travelers"], ["budget", "Add budget"], ["preferences", "Add preferences"]].map(([field, label]) => <button key={field} onClick={() => onAddAction(field)}>{label}</button>)}</div>}<div className="tg-composer-footer"><span>Shift + Enter for a new line</span><span>AI travel planning</span></div></div>}
    {input.type === "text" && input.field === "destination" && <div className="tg-inline-actions"><button onClick={() => setDraft("I want to travel solo to Japan for 5 days")} className="tg-action-chip">Plan a Japan trip</button>{DESTINATION_EXAMPLES.map((example) => <button key={example} onClick={() => onDestinationExample(example)} className="tg-action-chip">{example}</button>)}</div>}
  </div>;
}
function Message({ message, trip, onSelectFlight, onSelectHotel, onSelectDestination }) {
  if (message.role === "user" || message.role === "ai") return <div className={`tg-msg-in tg-message-row ${message.role === "user" ? "tg-message-row--user" : ""}`}><div className={`tg-message ${message.role === "user" ? "tg-message--user" : "tg-message--assistant"}`}>{message.text}</div></div>;
  if (message.role === "summary") return <Card><h2 className="tg-display font-bold text-base mb-2">Trip snapshot <DemoBadge /></h2><div className="text-sm space-y-1 text-gray-600"><div>📍 {tripLabel(trip)}</div><div>📅 {formatDateRange(trip)} · {trip.duration || "—"} nights {trip.tripType ? `· ${trip.tripType}` : ""}</div><div>👥 {trip.travelers} traveler{trip.travelers === 1 ? "" : "s"} · {trip.travelerComposition || "traveler"}</div><div>💰 {trip.budget ? `${formatMoney(trip.budget, trip.currency)}/person` : "Budget pending"}</div>{trip.interests.length > 0 && <div>✨ {trip.interests.join(" • ")}</div>}</div></Card>;
  if (message.role === "discoveries") return <div className="tg-card-in max-w-[90%] space-y-2">{message.ideas.map((idea) => <button key={idea.id} onClick={() => onSelectDestination(idea)} className="w-full text-left rounded-2xl p-4 hover:shadow-md transition-shadow" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}><div className="flex items-center justify-between gap-2"><div className="tg-display font-bold text-base">{idea.destination}</div><DemoBadge /></div><div className="text-sm mt-1">{idea.title}</div><div className="text-xs mt-1" style={{ color: "#0B6B5D" }}>{idea.rationale}</div><div className="text-[10px] text-gray-400 mt-2">{idea.fareStatus}</div></button>)}</div>;
  if (message.role === "flights") return <div className="tg-card-in max-w-[90%] space-y-2">{message.flights.map((flight) => <button key={flight.id} onClick={() => onSelectFlight(flight)} className="w-full text-left rounded-2xl p-4 hover:shadow-md transition-shadow" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}><div className="flex items-center justify-between mb-1"><span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${flight.tagColor}20`, color: flight.tagColor }}>{flight.tag} · DEMO</span><span className="tg-display font-bold text-lg">{formatMoney(flight.perPerson, trip.currency)}</span></div><div className="font-semibold text-sm">{flight.airline} · {flight.flightNumber}</div><div className="text-gray-500 text-xs mt-0.5">{flight.route} · {flight.departureDate} · {flight.stopLabel}</div><div className="text-xs mt-1" style={{ color: "#0B6B5D" }}>{flight.rationale}</div><div className="text-xs text-gray-500 mt-1">{flight.baggage} · {formatMoney(flight.total, trip.currency)} for {trip.travelers} traveler{trip.travelers === 1 ? "" : "s"}</div>{trip.budget > 0 && <div className="text-[10px] mt-1" style={{ color: flight.withinBudget ? "#0B6B5D" : "#A04A21" }}>{flight.withinBudget ? "Within stated per-person budget" : `${formatMoney(Math.abs(flight.budgetDelta), trip.currency)} over stated per-person budget`}</div>}<div className="text-[10px] text-gray-400 mt-1">{flight.scheduleStatus}.</div></button>)}</div>;
  if (message.role === "travelers") return <Card><div className="text-xs font-bold text-gray-400 tracking-widest mb-2">TRAVELER SUMMARY · DEMO</div><div className="text-sm font-semibold">{trip.travelers} traveler{trip.travelers === 1 ? "" : "s"} included in this simulated total</div><div className="text-xs text-gray-500 mt-1">Passenger details are intentionally not collected in the demo. A connected booking provider would request them only when needed.</div></Card>;
  if (message.role === "review") { const flight = trip.selectedFlight; return <Card><h2 className="tg-display font-bold text-base mb-2">Demo booking review <DemoBadge /></h2>{flight ? <div className="text-sm space-y-1 text-gray-600"><div>✈️ {flight.airline} · {flight.flightNumber} · {flight.stopLabel}</div><div>{flight.route} · {flight.departureDate}</div><div>👥 {trip.travelers} {trip.travelerComposition?.toLowerCase() || "travelers"}</div><div>💰 {formatMoney(flight.perPerson, trip.currency)}/person · Total {formatMoney(flight.total, trip.currency)}</div></div> : <div className="text-sm">Select a flight first.</div>}</Card>; }
  if (message.role === "confirmation") return <Card accent><div className="tg-display font-bold text-base" style={{ color: "#0B6B5D" }}>✓ Simulated flight confirmation</div><div className="text-sm text-gray-600 mt-1">No payment, reservation, PNR, or email was created. Connect a booking provider to complete a real transaction.</div></Card>;
  if (message.role === "hotels") return <div className="tg-card-in max-w-[90%] space-y-2">{message.hotels.map((hotel) => <button key={hotel.id} onClick={() => onSelectHotel(hotel)} className="w-full text-left rounded-2xl p-4 hover:shadow-md transition-shadow" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}><div className="flex justify-between gap-2"><span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#FDF3DC", color: "#8A6410" }}>{hotel.tag} · DEMO</span><span className="tg-display font-bold text-lg">{formatMoney(hotel.nightlyRate, trip.currency)}<span className="text-xs font-normal text-gray-400">/night</span></span></div><div className="text-sm font-semibold mt-1">{hotel.name}</div><div className="text-xs text-gray-500">{hotel.area} · ⭐ {hotel.rating} · {hotel.nights} nights</div><div className="text-xs mt-1.5" style={{ color: "#0B6B5D" }}>{hotel.why}</div><div className="text-xs text-gray-500 mt-1">Total stay: {formatMoney(hotel.total, trip.currency)}</div></button>)}</div>;
  if (message.role === "hotelConfirmation") return <Card accent><div className="tg-display font-bold text-base" style={{ color: "#0B6B5D" }}>✓ {message.hotel.name} selected</div><div className="text-sm text-gray-600 mt-1">Simulated stay selection · {formatMoney(message.hotel.total, trip.currency)} for {message.hotel.nights} nights. No hotel reservation was made.</div></Card>;
  if (message.role === "itinerary") return <Card><h2 className="tg-display font-bold text-base mb-2">Trip outline <DemoBadge /></h2><div className="text-xs text-gray-500 mb-2">A flexible simulated outline, not live place, reservation, or transport data.</div>{message.itinerary.map((item) => <div key={item.day} className="py-2 border-b last:border-0" style={{ borderColor: "#F0F3F1" }}><div className="text-sm font-semibold">Day {item.day} · {item.title}</div><div className="text-xs text-gray-500 mt-0.5">{item.detail}</div></div>)}</Card>;
  return null;
}

function RightPanel({ trip, phase, personalization, facts, products, aiMessage, showPlatforms, setShowPlatforms, onFlights, onEdit, onEditField, mobileOpen, onCloseMobile }) {
  const selectedFlight = trip.selectedFlight;
  const selectedHotel = trip.selectedHotel;
  const total = (selectedFlight?.total || 0) + (selectedHotel?.total || 0);
  const selectedPerPerson = (selectedFlight?.perPerson || 0) + (selectedHotel ? selectedHotel.total / Math.max(1, trip.travelers) : 0);
  const canvasClass = `tg-canvas tg-scroll ${mobileOpen ? "tg-canvas--mobile-open" : ""}`;
  return <aside className={canvasClass}>
    <div className="tg-canvas-head"><div><h2>Live Trip Canvas</h2><p>Your conversation builds the plan here.</p></div>{mobileOpen && <button onClick={onCloseMobile} className="tg-text-button">Close</button>}</div>
    {!trip.destination ? <div className="tg-canvas-empty"><div className="tg-canvas-orb">✦</div><h3>Your trip will take shape here.</h3><p>Share a destination, budget, dates, or simply the kind of trip you want. Travel Genie will build the details as you chat.</p></div> : <>
      <section className="tg-canvas-card tg-canvas-card--active"><div className="tg-canvas-label">TRIP OVERVIEW</div><div className="tg-canvas-route">{tripLabel(trip)}</div><div className="tg-canvas-meta">{formatDateRange(trip)} {trip.duration ? `· ${trip.duration} nights` : ""}<br />{trip.travelers} traveler{trip.travelers === 1 ? "" : "s"}{trip.travelerComposition ? ` · ${trip.travelerComposition}` : ""}{trip.budget ? ` · ${formatMoney(trip.budget, trip.currency)}/person` : ""}</div>{trip.originCandidates?.length > 1 && <div className="tg-canvas-meta">Comparing candidates later: {trip.originCandidates.join(" · ")}</div>}<button onClick={onEdit} className="tg-text-button">Edit trip</button></section>
      <section className="tg-canvas-card"><div className="tg-canvas-label">TRIP READINESS</div><div className="tg-readiness">{[["destination", "Destination", trip.destination], ["origin", "Origin", trip.origin], ["dates", "Dates", trip.departureDate && trip.returnDate], ["travelers", "Travelers", trip.travelerComposition], ["budget", "Budget", trip.budget]].map(([field, label, ready]) => <button key={field} onClick={() => onEditField(field)} className={ready ? "tg-readiness-item" : "tg-readiness-item tg-readiness-item--missing"}><span>{ready ? "✓" : "○"}</span>{label}</button>)}</div></section>
      <section className="tg-canvas-card"><div className="tg-canvas-label">STATUS</div><span className="tg-status">DEMO / SIMULATED DATA</span><div className="tg-canvas-meta">Live providers can replace these planning outputs without changing your trip profile.</div></section>
      {personalization && <><section className="tg-canvas-card tg-canvas-card--active"><div className="tg-canvas-label">WEATHER & PACKING</div><h3>{personalization.weather}</h3><div className="tg-canvas-meta">{personalization.packing}</div></section><section className="tg-canvas-card"><div className="tg-canvas-label">THINGS TO DO</div><div className="tg-canvas-list">{personalization.activity.slice(0, 3).map((item) => <div key={item}>{item}</div>)}{personalization.food.map((item) => <div key={item}>{item}</div>)}</div></section><section className="tg-canvas-card"><div className="tg-canvas-label">LOCAL MOVEMENT</div><div className="tg-canvas-meta">{personalization.transport}</div></section></>}
      {phase === "planning" && <section className="tg-canvas-card tg-canvas-card--active"><div className="tg-canvas-label">NEXT STEP</div><h3>Find your flight</h3><div className="tg-canvas-meta">Compare affordable, direct, and best-match options.</div><button onClick={onFlights} className="tg-primary-button">Show flights</button></section>}
      {(phase === "flights" || selectedFlight) && <section className="tg-canvas-card tg-canvas-card--active"><div className="tg-canvas-label">FLIGHTS</div>{selectedFlight ? <><h3>{selectedFlight.airline} · {selectedFlight.stopLabel}</h3><div className="tg-canvas-meta">{formatMoney(selectedFlight.perPerson, trip.currency)}/person · {formatMoney(selectedFlight.total, trip.currency)} group total</div></> : <><h3>Flight options are in chat</h3><div className="tg-canvas-meta">Select an offer to pin it here.</div></>}</section>}
      {selectedHotel && <section className="tg-canvas-card tg-canvas-card--active"><div className="tg-canvas-label">STAY</div><h3>{selectedHotel.name}</h3><div className="tg-canvas-meta">{selectedHotel.area} · {formatMoney(selectedHotel.total, trip.currency)} total simulated stay</div></section>}
      {trip.itineraryRequested && phase === "complete" && <section className="tg-canvas-card"><div className="tg-canvas-label">ITINERARY</div><h3>Outline added in chat</h3><div className="tg-canvas-meta">Your flexible day-by-day simulated plan is ready to review.</div></section>}
      {personalization && <section className="tg-canvas-card"><div className="tg-canvas-label">BUDGET</div><div className="tg-canvas-meta">{personalization.budget}</div>{total > 0 && <div className="tg-canvas-update">{selectedHotel ? `Selected total: ${formatMoney(total, trip.currency)}` : `Flight-only total: ${formatMoney(total, trip.currency)}`}</div>}{trip.budget > 0 && total > 0 && <div className="tg-canvas-meta">Remaining per person: {formatMoney(Math.max(0, trip.budget - selectedPerPerson), trip.currency)}</div>}</section>}
      {facts && <section className="tg-canvas-card"><div className="tg-canvas-label">TRAVEL TIPS</div><div className="tg-canvas-list">{facts.travelScope !== "domestic" && <div>{facts.entry}</div>}<div>{facts.arrival}</div>{facts.travelScope === "domestic" && <div>Domestic route detected in demo mode — focus on local transport and arrival plans.</div>}</div></section>}
      {products.length > 0 && <section className="tg-canvas-card"><div className="tg-canvas-label">PACKING PICK</div><h3>{products[0].name}</h3><div className="tg-canvas-meta">{products[0].detail}</div></section>}
    </>}
  </aside>;
}
function Card({ title, children, accent = false }) { return <div className={`tg-card-in tg-chat-card ${accent ? "tg-chat-card--accent" : ""}`}>{title && <div className="tg-card-label">{title}</div>}{children}</div>; }
const PLine = ({ children }) => <div className="text-sm py-0.5">{children}</div>;
const PButton = ({ children, onClick }) => <button onClick={onClick} className="mt-2 px-3 py-1.5 rounded-full text-[11px] font-bold border" style={{ borderColor: "#0B6B5D", color: "#0B6B5D" }}>{children}</button>;
const DemoBadge = () => <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#FDF3DC", color: "#8A6410" }}>DEMO / SIMULATED</span>;
const Typing = () => <div className="tg-msg-in flex items-center gap-1.5 px-4 py-3 rounded-2xl w-fit" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}><span className="w-1.5 h-1.5 rounded-full tg-dot" style={{ background: "#8FA69C" }} /><span className="w-1.5 h-1.5 rounded-full tg-dot2" style={{ background: "#8FA69C" }} /><span className="w-1.5 h-1.5 rounded-full tg-dot3" style={{ background: "#8FA69C" }} /></div>;
