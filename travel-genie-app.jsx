import { useState, useRef, useEffect, useCallback } from "react";

/* ============================================================
   TRAVEL GENIE — HACKATHON POC (fully scripted demo)
   Left: conversation + booking. Right: live trip intelligence.
   All data is mock/demo. Payment & PNR are clearly sandboxed.
   ============================================================ */

const FONT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');
.tg-root { font-family: 'Inter', system-ui, sans-serif; color:#16232B; }
.tg-display { font-family:'Space Grotesk', sans-serif; }
@keyframes tgSlideIn { from { opacity:0; transform:translateY(10px);} to { opacity:1; transform:translateY(0);} }
@keyframes tgFadeIn { from { opacity:0;} to { opacity:1;} }
@keyframes tgPulse { 0%,100%{opacity:.35} 50%{opacity:1} }
.tg-card-in { animation: tgSlideIn .4s ease both; }
.tg-msg-in { animation: tgSlideIn .3s ease both; }
.tg-dot { animation: tgPulse 1.2s infinite; }
.tg-dot2 { animation: tgPulse 1.2s .2s infinite; }
.tg-dot3 { animation: tgPulse 1.2s .4s infinite; }
.tg-scroll::-webkit-scrollbar { width:6px; }
.tg-scroll::-webkit-scrollbar-thumb { background:#CBD5D1; border-radius:3px; }
`;

/* ---------------- demo data ---------------- */

const FLIGHTS = [
  { id: "tg", tag: "BEST OVERALL", tagColor: "#0B6B5D", airline: "Thai Airways", code: "TG 326",
    dep: "01:10", arr: "06:20", dur: "3h 40m", stops: "Direct", price: 18450, bag: "25kg checked bag included",
    note: "₹2,500 more than the cheapest option but saves almost 5 hours of travel." },
  { id: "6e", tag: "CHEAPEST", tagColor: "#7C5C10", airline: "IndiGo", code: "6E 1053",
    dep: "22:40", arr: "07:25 +1", dur: "8h 15m", stops: "1 stop · CCU", price: 15950, bag: "Cabin bag only",
    note: "Lowest fare, but a long overnight layover and no checked baggage." },
  { id: "ai", tag: "BEST TIMINGS", tagColor: "#4A5568", airline: "Air India", code: "AI 2354",
    dep: "10:45", arr: "16:05", dur: "3h 50m", stops: "Direct", price: 19900, bag: "25kg checked bag included",
    note: "Comfortable daytime departure — land, check in, head straight out for dinner." },
];

const HOTELS = [
  { id: "h1", tag: "⭐ BEST MATCH", area: "Sukhumvit (Asok)", name: "Solaria Nikko Bangkok", price: 6200, rating: 4.5,
    why: "350m from BTS Asok. Best access to nightlife, street food and easy transit for a friends trip.", dist: "350m from BTS" },
  { id: "h2", tag: "💰 BEST VALUE", area: "Pratunam", name: "Amara Bangkok", price: 4800, rating: 4.3,
    why: "Strong value near markets and food streets. Slightly further from nightlife hubs.", dist: "600m from BTS" },
  { id: "h3", tag: "📍 BEST LOCATION", area: "Thonglor", name: "Akyra Thonglor", price: 6800, rating: 4.6,
    why: "In the middle of Bangkok's bar and restaurant district. Walk home after midnight.", dist: "Nightlife district" },
];

const PLATFORMS = [
  { name: "Decathlon", price: 2299, url: "https://www.decathlon.in/search?query=water%20resistant%20travel%20backpack" },
  { name: "Amazon", price: 2499, url: "https://www.amazon.in/s?k=lightweight+water+resistant+travel+backpack+30l" },
  { name: "Flipkart", price: 2599, url: "https://www.flipkart.com/search?q=water%20resistant%20travel%20backpack" },
  { name: "Myntra", price: 2799, url: "https://www.myntra.com/travel-backpack" },
];

const BACKPACK_OPTIONS = [
  { name: "Quechua NH100 30L", detail: "Water-repellent · 780g · rain-flap zips", price: "₹2,299", platform: "Decathlon" },
  { name: "Wildcraft Evo 35L", detail: "Rain cover included · laptop sleeve", price: "₹2,499", platform: "Amazon" },
  { name: "American Tourister Jet 32L", detail: "Water-resistant coating · 3 compartments", price: "₹2,599", platform: "Flipkart" },
];

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const inr = (n) => "₹" + n.toLocaleString("en-IN");

/* ---------------- root component ---------------- */

export default function TravelGenie() {
  const [msgs, setMsgs] = useState([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState({ type: "none" });
  const [text, setText] = useState("");
  const [multiSel, setMultiSel] = useState([]);
  const [ctx, setCtx] = useState({});
  const [phase, setPhase] = useState("intro"); // intro→profile→planning→flights→payment→confirmed→complete
  const [platformIdx, setPlatformIdx] = useState(0);
  const [showPlatforms, setShowPlatforms] = useState(false);
  const bottomRef = useRef(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const started = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, typing]);

  const addMsg = (m) => setMsgs((p) => [...p, m]);
  const addUser = (t) => addMsg({ role: "user", text: t });

  const say = useCallback(async (lines) => {
    for (const line of lines) {
      setTyping(true);
      await delay(Math.min(500 + line.length * 6, 1300));
      setTyping(false);
      addMsg({ role: "ai", text: line });
      await delay(200);
    }
  }, []);

  const sayCard = async (card, pre = []) => {
    if (pre.length) await say(pre);
    setTyping(true);
    await delay(700);
    setTyping(false);
    addMsg(card);
  };

  /* ---------------- scripted flow ---------------- */

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      await delay(500);
      await say(["Hey 👋 I'm your personal travel guide. What should I call you?"]);
      setInput({ type: "text", placeholder: "Type your name…" });
    })();
  }, [say]);

  const onName = async (name) => {
    addUser(name);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, name }));
    await say([`Nice to meet you, ${name}! Where are we heading?`]);
    setInput({ type: "chips", step: "destination", options: ["Bangkok", "Dubai", "Tokyo", "✨ Surprise me"] });
  };

  const onDestination = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    if (choice !== "Bangkok") {
      await say(["Nice pick — for this demo my richest data is Bangkok, so let's head there. The full build supports any destination. 🇹🇭"]);
    }
    setCtx((c) => ({ ...c, destination: "Bangkok" }));
    setPhase("profile");
    await say(["Great choice! And you're flying from Bengaluru, right?"]);
    setInput({ type: "chips", step: "origin", options: ["Yes, Bengaluru ✓", "Somewhere else"] });
  };

  const onOrigin = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    if (choice === "Somewhere else") {
      await say(["For this demo I'll keep Bengaluru as the origin — the full build lets you pick any city."]);
    }
    setCtx((c) => ({ ...c, origin: "Bengaluru" }));
    await say(["Who's joining you?"]);
    setInput({ type: "chips", step: "companions", options: ["Solo", "Couple", "Friends", "Family"] });
  };

  const onCompanions = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, companionType: choice }));
    if (choice === "Solo") {
      setCtx((c) => ({ ...c, travelers: 1 }));
      await askDates();
    } else {
      await say(["How many of you are traveling?"]);
      setInput({ type: "chips", step: "count", options: ["2", "3", "4", "5+"] });
    }
  };

  const onCount = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, travelers: choice === "5+" ? 5 : parseInt(choice) }));
    await askDates();
  };

  const askDates = async () => {
    await say(["When are we going? Here are some good windows in August:"]);
    setInput({ type: "chips", step: "dates", options: ["12 – 17 Aug", "19 – 24 Aug", "26 – 31 Aug"] });
  };

  const onDates = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, dates: choice, duration: 5 }));
    await say([
      "Locked in ✓ Heads up — that's monsoon season in Bangkok, so expect some rain. I'll factor that in.",
      "What kind of trip is this? Pick everything that sounds fun:",
    ]);
    setMultiSel([]);
    setInput({ type: "multi", step: "interests", options: ["🍜 Food", "🌙 Nightlife", "🛍 Shopping", "🏛 Culture", "🧭 Exploration", "🏖 Beaches"] });
  };

  const onInterestsDone = async () => {
    const sel = multiSel.length ? multiSel : ["🍜 Food"];
    addUser(sel.join(", "));
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, interests: sel.map((s) => s.replace(/^\S+\s/, "")) }));
    await say(["And roughly what's the budget per person, flights included?"]);
    setInput({ type: "chips", step: "budget", options: ["₹40,000", "₹60,000", "₹80,000+"] });
  };

  const onBudget = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    const budget = choice === "₹40,000" ? 40000 : choice === "₹60,000" ? 60000 : 80000;
    setCtx((c) => ({ ...c, budget }));
    setPhase("planning");
    const c = { ...ctxRef.current, budget };
    await sayCard(
      { role: "summary", ctx: c },
      [
        `Perfect, I think I understand your trip now, ${c.name}. 👇`,
      ]
    );
    await say([
      "I've added weather, packing and local intel to your trip panel on the right — rain is expected, so I found you a water-resistant backpack. →",
      "Ready when you are — want me to find the best flights?",
    ]);
    setInput({ type: "chips", step: "flightSearch", options: ["✈️ Find Best Flights", "Cheapest only", "Direct only"] });
  };

  const onFlightSearch = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    setPhase("flights");
    await say(["Searching Bengaluru → Bangkok for 12 Aug, 4 travelers… ✈️"]);
    await sayCard({ role: "flights" });
    await say(["My take: Thai Airways costs ₹2,500 more than the cheapest option but saves almost 5 hours and includes checked bags — worth it for a 5-day trip."]);
    setInput({ type: "flightSelect" });
  };

  const onSelectFlight = async (f) => {
    addUser(`Select ${f.airline} · ${inr(f.price)}/person`);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, flight: f }));
    await say(["Solid choice ✓ I need traveler details next. For this demo I've pre-filled sample passengers — in the real build this is a secure form."]);
    await sayCard({ role: "travelers" });
    setInput({ type: "chips", step: "confirmTravelers", options: ["Confirm details ✓"] });
  };

  const onConfirmTravelers = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    setPhase("payment");
    await say(["Here's your final review. The panel on the right is now tracking your booking checklist. →"]);
    await sayCard({ role: "review" });
    await say(["How would you like to pay? (Sandbox — no real money moves.)"]);
    setInput({ type: "chips", step: "pay", options: ["UPI", "Credit / Debit Card", "Net Banking"] });
  };

  const onPay = async (method) => {
    addUser(method + " · Pay & Confirm");
    setInput({ type: "none" });
    await say(["Processing demo payment… 🔒", "Confirming with airline (sandbox)…"]);
    await delay(600);
    setPhase("confirmed");
    setCtx((c) => ({ ...c, booked: true }));
    await sayCard({ role: "confirmation" }, [
      `🎉 Your flight is booked, ${ctxRef.current.name}! Your Bangkok trip is officially taking shape.`,
    ]);
    await say([
      "Your flight is sorted ✈️ Now let's find somewhere great to stay.",
      "Based on your budget, 6:20 AM arrival, and your food + nightlife interests, these are my top matches:",
    ]);
    await sayCard({ role: "hotels" });
    setInput({ type: "hotelSelect" });
  };

  const onSelectHotel = async (h) => {
    addUser(`Book ${h.name} · ${inr(h.price)}/night`);
    setInput({ type: "none" });
    setCtx((c) => ({ ...c, hotel: h }));
    setPhase("complete");
    await sayCard({ role: "hotelConfirm", hotel: h }, ["Booking your stay… (sandbox)"]);
    await say([
      `That's your whole trip planned, ${ctxRef.current.name} — flight, stay, packing and local intel, all from one conversation. 🇹🇭`,
      "Ask me anything else about Bangkok, or explore the panel on the right.",
    ]);
    setInput({ type: "chips", step: "post", options: ["🍜 Best street food near my hotel", "🚕 Airport transfer options", "💱 How much cash to carry?"] });
  };

  const onPost = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    const answers = {
      "🍜 Best street food near my hotel": "Around Sukhumvit Asok you're 10 min from Soi 38 night stalls — try the mango sticky rice and boat noodles. Chinatown (Yaowarat) is a 20-min Metro ride for the full street-food crawl.",
      "🚕 Airport transfer options": "You land at 6:20 AM — the Airport Rail Link starts 6:00 AM (₹120/person, 30 min to Phaya Thai, then BTS to Asok). A Grab taxi for 4 people costs about ₹900 total and is door-to-door. With 4 friends and luggage, take the Grab.",
      "💱 How much cash to carry?": "Bangkok is card-friendly but street food and markets are cash-only. For 5 days on your budget, carry roughly ฿4,000–5,000 (~₹10–12K) per person in cash and top up at Superrich exchange counters — better rates than the airport.",
    };
    await say([answers[choice]]);
    setInput({ type: "chips", step: "post", options: Object.keys(answers).filter((k) => k !== choice) });
  };

  /* right panel → left chat interlink */
  const onPanelBackpack = async () => {
    if (typing) return;
    addUser("Show me backpack options");
    await sayCard({ role: "products" }, [
      "I found a few backpack options that fit your trip. Since rain is expected and you'll be moving around a lot, I prioritized water resistance and light weight:",
    ]);
  };

  const onPanelFood = async () => {
    if (typing) return;
    addUser("Explore Bangkok food");
    await say(["You selected food experiences 🍜 What sounds best?"]);
    setInput({ type: "chips", step: "food", options: ["Street food", "Night markets", "Food tour", "Desserts"] });
  };

  const onFood = async (choice) => {
    addUser(choice);
    setInput({ type: "none" });
    await say([`Great — I've noted "${choice}" as a priority. Once your hotel is set I'll map the best ${choice.toLowerCase()} spots near it.`]);
    if (!ctxRef.current.booked) {
      setInput({ type: "chips", step: "flightSearch", options: ["✈️ Find Best Flights"] });
    }
  };

  /* free text fallback */
  const onFreeText = async (t) => {
    addUser(t);
    if (/rain|weather/i.test(t)) {
      await say(["August is monsoon season in Bangkok — short heavy showers most afternoons, ~28–33°C. That's why I recommended the water-resistant backpack in your panel. →"]);
    } else if (/visa|entry/i.test(t)) {
      await say(["Indian passport holders currently get visa-free entry to Thailand for short tourist stays — always verify on the official Thai immigration site before flying. I've kept an Entry card in your panel as a reminder. →"]);
    } else {
      await say(["Good question — in the full build I'd answer that with live data. For this demo, try the suggested options below or the cards in your trip panel. →"]);
    }
  };

  const handleSend = () => {
    const t = text.trim();
    if (!t || typing) return;
    setText("");
    if (input.type === "text") onName(t);
    else onFreeText(t);
  };

  const chipRouter = { destination: onDestination, origin: onOrigin, companions: onCompanions, count: onCount, dates: onDates, budget: onBudget, flightSearch: onFlightSearch, confirmTravelers: onConfirmTravelers, pay: onPay, post: onPost, food: onFood };

  /* ================= RENDER ================= */

  return (
    <div className="tg-root h-screen flex flex-col" style={{ background: "#F5F7F4" }}>
      <style>{FONT_CSS}</style>

      {/* header */}
      <header className="flex items-center justify-between px-6 py-3 border-b" style={{ background: "#FFFFFF", borderColor: "#E3E9E4" }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-sm font-bold" style={{ background: "#0B6B5D" }}>✈</div>
          <span className="tg-display font-bold text-lg tracking-tight">Travel Genie</span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full ml-1" style={{ background: "#FDF3DC", color: "#8A6410" }}>HACKATHON DEMO</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-500">
          <span className="cursor-default">My Trips</span>
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold" style={{ background: "#E7EFEA", color: "#0B6B5D" }}>
            {ctx.name ? ctx.name[0].toUpperCase() : "?"}
          </div>
        </div>
      </header>

      {/* body */}
      <div className="flex flex-1 min-h-0">
        {/* LEFT — conversation ~67% */}
        <main className="flex flex-col min-h-0" style={{ width: "67%" }}>
          <div className="tg-scroll flex-1 overflow-y-auto px-8 py-6 space-y-4">
            {msgs.map((m, i) => <Message key={i} m={m} onSelectFlight={onSelectFlight} onSelectHotel={onSelectHotel} />)}
            {typing && (
              <div className="tg-msg-in flex items-center gap-1.5 px-4 py-3 rounded-2xl w-fit" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
                <span className="w-1.5 h-1.5 rounded-full tg-dot" style={{ background: "#8FA69C" }} />
                <span className="w-1.5 h-1.5 rounded-full tg-dot2" style={{ background: "#8FA69C" }} />
                <span className="w-1.5 h-1.5 rounded-full tg-dot3" style={{ background: "#8FA69C" }} />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* input area */}
          <div className="px-8 py-4 border-t" style={{ borderColor: "#E3E9E4", background: "#FFFFFF" }}>
            {input.type === "chips" && (
              <div className="flex flex-wrap gap-2 mb-3">
                {input.options.map((o) => (
                  <button key={o} onClick={() => chipRouter[input.step](o)}
                    className="px-4 py-2 rounded-full text-sm font-semibold border transition-colors"
                    style={{ borderColor: "#0B6B5D", color: "#0B6B5D", background: "#FFFFFF" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#F0F7F4")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#FFFFFF")}>
                    {o}
                  </button>
                ))}
              </div>
            )}
            {input.type === "multi" && (
              <div className="mb-3">
                <div className="flex flex-wrap gap-2">
                  {input.options.map((o) => {
                    const sel = multiSel.includes(o);
                    return (
                      <button key={o} onClick={() => setMultiSel((p) => sel ? p.filter((x) => x !== o) : [...p, o])}
                        className="px-4 py-2 rounded-full text-sm font-semibold border"
                        style={sel ? { borderColor: "#0B6B5D", color: "#fff", background: "#0B6B5D" } : { borderColor: "#C6D2C9", color: "#4A5568", background: "#fff" }}>
                        {o}
                      </button>
                    );
                  })}
                </div>
                <button onClick={onInterestsDone} className="mt-3 px-4 py-2 rounded-full text-sm font-bold text-white" style={{ background: "#0B6B5D" }}>
                  Continue →
                </button>
              </div>
            )}
            {(input.type === "text" || input.type === "none") && (
              <div className="flex items-center gap-2">
                <input
                  value={text}
                  disabled={input.type === "none"}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder={input.type === "text" ? input.placeholder : "Ask me anything about your trip…"}
                  className="flex-1 px-4 py-2.5 rounded-full border text-sm outline-none disabled:opacity-50"
                  style={{ borderColor: "#C6D2C9" }}
                />
                <button onClick={handleSend} disabled={input.type === "none" || !text.trim()}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-40"
                  style={{ background: "#0B6B5D" }}>➤</button>
              </div>
            )}
          </div>
        </main>

        {/* RIGHT — intelligence panel ~33% */}
        <RightPanel
          ctx={ctx} phase={phase} platformIdx={platformIdx} showPlatforms={showPlatforms}
          setShowPlatforms={setShowPlatforms} setPlatformIdx={setPlatformIdx}
          onBackpack={onPanelBackpack} onFood={onPanelFood} onFlights={() => onFlightSearch("✈️ Find Best Flights")}
        />
      </div>
    </div>
  );
}

/* ---------------- message renderer ---------------- */

function Message({ m, onSelectFlight, onSelectHotel }) {
  if (m.role === "user") {
    return (
      <div className="tg-msg-in flex justify-end">
        <div className="max-w-[70%] px-4 py-2.5 rounded-2xl text-sm text-white" style={{ background: "#0B6B5D", borderBottomRightRadius: 4 }}>
          {m.text}
        </div>
      </div>
    );
  }
  if (m.role === "ai") {
    return (
      <div className="tg-msg-in flex justify-start">
        <div className="max-w-[75%] px-4 py-2.5 rounded-2xl text-sm" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4", borderBottomLeftRadius: 4 }}>
          {m.text}
        </div>
      </div>
    );
  }
  if (m.role === "summary") {
    const c = m.ctx;
    return (
      <div className="tg-card-in max-w-[85%] rounded-2xl p-4" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
        <div className="tg-display font-bold text-base mb-2">Trip snapshot</div>
        <div className="text-sm space-y-1 text-gray-600">
          <div>📍 {c.origin} → {c.destination}</div>
          <div>📅 {c.dates} · {c.duration} days</div>
          <div>👥 {c.travelers} {c.companionType?.toLowerCase()}</div>
          <div>💰 {inr(c.budget)}/person</div>
          {c.interests && <div>✨ {c.interests.join(" • ")}</div>}
        </div>
      </div>
    );
  }
  if (m.role === "flights") {
    return (
      <div className="tg-card-in max-w-[90%] space-y-2">
        {FLIGHTS.map((f) => (
          <button key={f.id} onClick={() => onSelectFlight(f)}
            className="w-full text-left rounded-2xl p-4 hover:shadow-md transition-shadow" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: f.tagColor + "20", color: f.tagColor }}>{f.tag}</span>
              <span className="tg-display font-bold text-lg">{inr(f.price)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <div>
                <div className="font-semibold">{f.airline} · {f.code}</div>
                <div className="text-gray-500 text-xs mt-0.5">{f.dep} → {f.arr} · {f.dur} · {f.stops}</div>
              </div>
            </div>
            <div className="text-xs text-gray-500 mt-2">{f.bag}</div>
            <div className="text-xs mt-1" style={{ color: "#0B6B5D" }}>{f.note}</div>
          </button>
        ))}
      </div>
    );
  }
  if (m.role === "travelers") {
    return (
      <div className="tg-card-in max-w-[85%] rounded-2xl p-4" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
        <div className="text-xs font-bold text-gray-400 tracking-widest mb-2">SAMPLE PASSENGERS (DEMO)</div>
        {["Traveler 1", "Traveler 2", "Traveler 3", "Traveler 4"].map((t) => (
          <div key={t} className="text-sm py-1 flex justify-between border-b last:border-0" style={{ borderColor: "#F0F3F1" }}>
            <span>{t}</span><span className="text-gray-400 text-xs">Pre-filled ✓</span>
          </div>
        ))}
      </div>
    );
  }
  if (m.role === "review") {
    return (
      <div className="tg-card-in max-w-[85%] rounded-2xl p-4" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
        <div className="tg-display font-bold text-base mb-2">Final review</div>
        <div className="text-sm space-y-1 text-gray-600">
          <div>✈️ Thai Airways TG 326 · Direct · 4 travelers</div>
          <div>💰 Total: {inr(18450 * 4)}</div>
        </div>
      </div>
    );
  }
  if (m.role === "confirmation") {
    return (
      <div className="tg-card-in max-w-[85%] rounded-2xl p-4" style={{ background: "#F0F7F4", border: "1px solid #0B6B5D" }}>
        <div className="tg-display font-bold text-base" style={{ color: "#0B6B5D" }}>✓ Booking confirmed</div>
        <div className="text-sm text-gray-600 mt-1">PNR: TGX8K2 (sandbox) · Confirmation sent to email</div>
      </div>
    );
  }
  if (m.role === "hotels") {
    return (
      <div className="tg-card-in max-w-[90%] space-y-2">
        {HOTELS.map((h) => (
          <button key={h.id} onClick={() => onSelectHotel(h)}
            className="w-full text-left rounded-2xl p-4 hover:shadow-md transition-shadow" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#FDF3DC", color: "#8A6410" }}>{h.tag}</span>
              <span className="tg-display font-bold text-lg">{inr(h.price)}<span className="text-xs font-normal text-gray-400">/night</span></span>
            </div>
            <div className="text-sm font-semibold">{h.name}</div>
            <div className="text-xs text-gray-500 mt-0.5">{h.area} · ⭐ {h.rating} · {h.dist}</div>
            <div className="text-xs mt-1.5" style={{ color: "#0B6B5D" }}>{h.why}</div>
          </button>
        ))}
      </div>
    );
  }
  if (m.role === "hotelConfirm") {
    return (
      <div className="tg-card-in max-w-[85%] rounded-2xl p-4" style={{ background: "#F0F7F4", border: "1px solid #0B6B5D" }}>
        <div className="tg-display font-bold text-base" style={{ color: "#0B6B5D" }}>✓ {m.hotel.name} booked</div>
        <div className="text-sm text-gray-600 mt-1">{m.hotel.area} · Confirmation sent to email (sandbox)</div>
      </div>
    );
  }
  if (m.role === "products") {
    return (
      <div className="tg-card-in max-w-[85%] space-y-2">
        {BACKPACK_OPTIONS.map((p) => (
          <div key={p.name} className="rounded-2xl p-3 flex items-center justify-between" style={{ background: "#FFFFFF", border: "1px solid #E3E9E4" }}>
            <div>
              <div className="text-sm font-semibold">{p.name}</div>
              <div className="text-xs text-gray-500">{p.detail} · {p.platform}</div>
            </div>
            <div className="text-sm font-bold">{p.price}</div>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

/* ---------------- right intelligence panel ---------------- */

function RightPanel({ ctx, phase, platformIdx, showPlatforms, setShowPlatforms, setPlatformIdx, onBackpack, onFood, onFlights }) {
  const has = (k) => Boolean(ctx[k]);
  const current = PLATFORMS[platformIdx];
  const best = PLATFORMS[0];

  return (
    <aside className="tg-scroll overflow-y-auto px-5 py-6" style={{ width: "33%", background: "#F5F7F4", borderLeft: "1px solid #E3E9E4" }}>
      {!has("destination") && (
        <PCard>
          <div className="text-sm text-gray-500 leading-relaxed">Tell me where you're going to start building your trip.<br /><br />✨ Your personalized travel insights will appear here.</div>
        </PCard>
      )}

      {/* trip summary — always pinned once destination known */}
      {has("destination") && (
        <PCard accent>
          <div className="tg-display font-bold text-lg">BLR → BKK</div>
          <div className="text-xs text-gray-500 mt-1 space-x-1">
            {has("dates") && <span>{ctx.dates} · 5 days</span>}
            {has("travelers") && <span>· {ctx.travelers} {ctx.companionType?.toLowerCase()}</span>}
            {has("budget") && <span>· {inr(ctx.budget)}/person</span>}
          </div>
          {has("interests") && <div className="text-[11px] mt-1.5 font-medium" style={{ color: "#0B6B5D" }}>{ctx.interests.join(" • ")}</div>}
        </PCard>
      )}

      {/* PAYMENT phase — booking checklist replaces shopping */}
      {phase === "payment" && (
        <>
          <PCard title="BOOKING SUMMARY">
            {["Flight selected", "Travelers confirmed", "Baggage included", "Price verified"].map((s) => (
              <div key={s} className="flex items-center gap-2 text-sm py-0.5"><span style={{ color: "#0B6B5D" }}>✓</span>{s}</div>
            ))}
          </PCard>
          <PCard title="⚠️ IMPORTANT">
            <PLine>Free cancellation within 24h (demo policy)</PLine>
            <PLine>Passport valid 6+ months required</PLine>
            <PLine>Verify Thai entry rules before travel</PLine>
          </PCard>
        </>
      )}

      {/* CONFIRMED phase — post-booking intelligence */}
      {(phase === "confirmed" || phase === "complete") && (
        <>
          {phase === "confirmed" && (
            <PCard title="✨ NEXT BEST ACTION" accent>
              <div className="text-sm font-semibold">Choose your hotel</div>
              <div className="text-xs text-gray-500 mt-1">3 matches found — ranked in chat ←</div>
            </PCard>
          )}
          {phase === "complete" && ctx.hotel && (
            <PCard title="🏨 YOUR HOTEL ✓">
              <div className="text-sm font-semibold">{ctx.hotel.name}</div>
              <div className="text-xs text-gray-500 mt-0.5">{ctx.hotel.area} · early check-in requested</div>
            </PCard>
          )}
          <PCard title="🚕 ARRIVAL">
            <div className="text-sm">Landing 6:20 AM · Aug 12</div>
            <div className="text-xs text-gray-500 mt-1">Airport Rail Link opens 6:00 AM · Grab ≈ ₹900 for 4</div>
            <PBtn>PLAN AIRPORT TRANSFER</PBtn>
          </PCard>
        </>
      )}

      {/* FLIGHT SEARCH phase */}
      {phase === "flights" && (
        <>
          <PCard title="✈️ FLIGHT INSIGHT">
            <PLine>Direct flights available — 3h 40m</PLine>
            <PLine>Best fares depart after midnight</PLine>
          </PCard>
          <PCard title="🌅 ARRIVAL NOTE" accent>
            <div className="text-sm">Top pick lands <b>6:20 AM</b> — hotel check-in is usually 2 PM.</div>
            <div className="text-xs text-gray-500 mt-1">I'll prioritize hotels with early check-in.</div>
          </PCard>
          <PCard title="💰 BUDGET">
            <div className="text-sm">Best flight uses <b>~31%</b> of your {inr(ctx.budget || 60000)} budget</div>
            <div className="mt-2 h-2 rounded-full" style={{ background: "#DCE4DD" }}>
              <div className="h-2 rounded-full" style={{ width: "31%", background: "#0B6B5D" }} />
            </div>
          </PCard>
        </>
      )}

      {/* PLANNING intelligence — weather, packing, food */}
      {(phase === "planning" || phase === "flights" || phase === "confirmed" || phase === "complete") && (
        <>
          {phase !== "payment" && (
            <PCard title="🌧 RAIN EXPECTED" accent={phase === "planning"}>
              <div className="text-sm">Monsoon season — short heavy afternoon showers likely, 28–33°C.</div>
            </PCard>
          )}
          <PCard title="🎒 PACK SMARTER">
            <div className="text-sm font-semibold">Water-resistant backpack</div>
            <div className="text-xs text-gray-500 mt-1">WHY? Rain + walking-heavy trip.</div>
            <div className="flex items-center justify-between mt-3 px-3 py-2 rounded-xl" style={{ background: "#F5F7F4" }}>
              <div>
                <div className="text-[10px] font-bold" style={{ color: "#8A6410" }}>{current.name === best.name ? "BEST OPTION" : "SELECTED"}</div>
                <div className="text-sm font-semibold">{current.name}</div>
              </div>
              <div className="text-sm font-bold">{inr(current.price)}</div>
            </div>
            <div className="flex gap-2 mt-2">
              <a href={current.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold text-white no-underline" style={{ background: "#0B6B5D" }}>VIEW</a>
              <button onClick={() => setShowPlatforms(!showPlatforms)} className="px-3 py-1.5 rounded-full text-[11px] font-bold border" style={{ borderColor: "#C6D2C9", color: "#4A5568" }}>CHANGE PLATFORM ▾</button>
            </div>
            {showPlatforms && (
              <div className="mt-2 space-y-1 tg-card-in">
                {PLATFORMS.map((p, i) => (
                  <button key={p.name} onClick={() => { setPlatformIdx(i); setShowPlatforms(false); }}
                    className="w-full flex justify-between text-xs px-3 py-1.5 rounded-lg hover:bg-white" style={i === platformIdx ? { background: "#fff" } : {}}>
                    <span>{p.name} {i === 0 && <span className="font-bold" style={{ color: "#8A6410" }}>· best</span>}</span>
                    <span className="font-semibold">{inr(p.price)}</span>
                  </button>
                ))}
              </div>
            )}
            <button onClick={onBackpack} className="text-[11px] mt-2 font-semibold underline" style={{ color: "#0B6B5D" }}>See options in chat ←</button>
            <div className="text-[10px] text-gray-400 mt-1.5">Demo comparison — live prices in production.</div>
          </PCard>
          <PCard title="🍜 YOU MAY LIKE">
            <PLine>Chinatown street food (Yaowarat)</PLine>
            <PLine>Night markets — Jodd Fairs</PLine>
            <PLine>Mango sticky rice</PLine>
            <PBtn onClick={onFood}>EXPLORE</PBtn>
          </PCard>
        </>
      )}

      {/* pre-planning basics once destination known */}
      {has("destination") && phase !== "payment" && (
        <>
          <PCard title="💱 MONEY">
            <div className="text-sm">Thai Baht · ₹1 ≈ ฿0.42</div>
            <div className="text-xs text-gray-500 mt-0.5">Demo rate — live FX in production</div>
          </PCard>
          <PCard title="🛂 ENTRY">
            <div className="text-sm">Visa-free short stays for Indian passports</div>
            <div className="text-xs text-gray-500 mt-0.5">Always verify official requirements</div>
          </PCard>
        </>
      )}

      {/* next best action — planning */}
      {phase === "planning" && (
        <PCard title="✨ NEXT BEST ACTION" accent>
          <div className="text-sm font-semibold">Find your flight</div>
          <PBtn onClick={onFlights}>SHOW FLIGHTS</PBtn>
        </PCard>
      )}

      {phase === "complete" && (
        <PCard title="✅ TRIP COMPLETE" accent>
          <div className="text-sm">Flight ✓ · Hotel ✓ · Packing ✓ · Local intel ✓</div>
          <div className="text-xs text-gray-500 mt-1">All from one conversation.</div>
        </PCard>
      )}
    </aside>
  );
}

function PCard({ title, children, accent }) {
  return (
    <div className="tg-card-in rounded-2xl p-4 mb-3 border"
      style={{ background: "#FFFFFF", borderColor: accent ? "#0B6B5D" : "#E1E8E2", boxShadow: "0 1px 2px rgba(22,35,43,.05)" }}>
      {title && <div className="text-[10px] font-bold tracking-widest text-gray-400 mb-2">{title}</div>}
      {children}
    </div>
  );
}

const PLine = ({ children }) => <div className="text-sm py-0.5">{children}</div>;
const PBtn = ({ children, onClick }) => (
  <button onClick={onClick} className="mt-2 px-3 py-1.5 rounded-full text-[11px] font-bold border w-fit"
    style={{ borderColor: "#0B6B5D", color: "#0B6B5D" }}>{children}</button>
);
