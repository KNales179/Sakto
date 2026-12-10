# Sakto — design

*9 December 2026 · status: approved by the owner (with the two additions marked above)*

## What it is, and why

Sakto ("Tamang pamasahe") tells a tricycle passenger in Lucena City what the fair fare is for a trip, before or during the ride. You set where the trip starts and where it's going. Sakto finds the road route, measures it, and works out the fare from the city's tricycle fare table. It shows how the fare was worked out and where the table comes from.

It is a rebuild of FareCheck Lucena, a React Native app the owner made while working at the Lucena TFRO. TFRO never used it. Sakto is the owner's own portfolio piece:

- It is a new app with a new name and brand.
- It has no ties to TFRO or the city government.
- It is built as a progressive web app (PWA), not a native app.

Success means the app does three things:

- It works anywhere in Lucena with no signal at all.
- It looks and moves like the owner's other portfolio work: FiCo, BEYA and Resolve UK.
- It gives a fare a passenger could show a driver, with its source.

## Goals

- A fair tricycle fare for any trip inside Lucena City, worked out from the road route, not a straight line.
- Fully offline after a one-time download of the Lucena pack. Nothing the app does needs a connection after that.
- A 3D map that can tilt, as in Resolve UK. Since 2026-12-11 (owner) it starts flat; a round button on the right side of the map tilts it (pitch 55°, bearing −17°) and back, and the choice is saved on the phone (`sakto.tilt`).
- The breakdown of the fare is one tap away. With a route showing, the sheet has three sizes (owner, 2026-12-11), set by dragging the bar on top of it: **everything**; **less** (details folded, From and To still showing); and **just the fare** (fare, distance, charged-as tag, Clear and Start trip). Down shrinks it and up grows it. A drag past 60 px or a quick flick moves one size, and a long drag moves two. A tap on the bar steps down, and from the smallest back to everything; the arrow keys step. "Details" / "Hide details" on the card switches between everything and less. The size is saved (`sakto.sheet`; the older `sakto.fare-details` = hidden is read as less), and the map re-frames the route when it changes. The breakdown has:
  - the base fare and the distance it covers
  - the rate per km after that, and the number of km charged
  - the 20% discount for students, seniors and PWDs, when it is switched on
- Every fare table shows four things:
  - its source (the ordinance or resolution number and title)
  - the year it was passed
  - the date it was last checked
  - a link to the public document
- A public web page that explains everything in detail. It is reachable only in a browser, never from the installed app.
- The brand, splash and loading motion as approved on the brand board (see Brand and motion).

## Non-goals (for this version)

- Any town other than Lucena. The data is organised per town so more can be added later, but other towns may price tricycles differently, so no other town is built now.
- "Enter your local fare" for places without a table. It was dropped with the Lucena-only scope.
- Jeepney, bus or ride-hailing fares.
- Accounts, sign-in, a backend server, or any data sent from the phone.
- Turn-by-turn navigation.

## Anti-goals: things that would make it a failure even if it works

- **Anything needing a connection after the first download.** This covers:
  - fonts loaded from Google
  - map tiles or a routing API
  - analytics
  - error reporting that phones home
- **A fare with no visible source,** or a fare built on numbers that can't be traced to a public document.
- **Looking like an official city or TFRO app.** That means no city seal, no "official" wording, and a clear note that it isn't affiliated.
- **Location switched on without the passenger choosing it,** or a location that leaves the device.
- **Motion that breaks the coin rules from the brand work:**
  - The coin never looks like it vanishes and reappears.
  - Flips run at a steady speed and stop exactly at the resting tilt.
  - The coin never settles edge-on.

## Constraints

- **PWA.** It installs to the home screen on Android and iPhone, and also runs fully in a mobile or desktop browser.
- **Offline.**
  - The app shell is precached by the service worker.
  - The Lucena pack is downloaded once and stored on the device, in Cache Storage or OPFS.
  - Fonts (Unbounded, DM Sans), map glyphs and sprites are bundled. Nothing loads from a CDN at run time.
- **Privacy.**
  - No account and no analytics.
  - The location switch is off by default.
  - A location fix is only ever used on the device.
- **Brand: locked.** It is on the brand board (link below). Colors (light / dark):

  | Role | Light | Dark |
  |---|---|---|
  | Background | #f6f5f2 | #0a1022 |
  | Ink | #0c1b3d | #eef1f8 |
  | Blue | #0038a8 | #6f95ff |
  | Red | #ce1126 | #ff4a5c |
  | Gold | #fcd116 | #ffd84a |

  Fonts: Unbounded for headlines and the fare, DM Sans for everything else.
- **Reduced motion.** Anyone who asks for less motion gets no splash and no decorative motion, only static states.
- **Map data is OpenStreetMap (ODbL).** Attribution is shown on the map and on the public page.
- **Expo's AGENTS.md note doesn't apply.** The old FareCheck folder carries a note about Expo versions. Sakto is a new repo with no Expo.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | **Everything on the phone, prepared ahead.** Scripts turn OpenStreetMap data into the Lucena pack: a map file, a compact road network, a places index and the fare table. The phone does routing in a Web Worker. | The routing and prep scripts are written by hand, and roads are only as good as OSM. Small, fast, fully offline, and repeatable for more towns. | **Chosen.** |
| B | Bundle a full routing engine (Valhalla) compiled to WebAssembly. | Turn restrictions and more, but a much bigger download and a hard build, for features one city's tricycle trips don't need. | Rejected |
| C | Online routing and map with caching. | Simplest, but needs a connection. | Rejected: breaks the offline goal |

FareCheck ran GraphHopper on the phone through native Android code. A web app can't do that. Lucena's whole road network was small: the old GraphHopper graph zips to about 360 KB. So a hand-built graph searched in JavaScript is plenty.

## What gets built

### Two surfaces, one web app

The installed-app check is the same one FiCo uses (`isRunningInstalled`): `display-mode: standalone`, or `navigator.standalone` on iPhone.

| Where | What you see |
|---|---|
| `/` in a browser | The public page |
| `/` in the installed app | Sent straight to `/app` |
| `/app` (browser or installed) | The app itself. It works fully in a browser too, so nobody has to install it. |

- The web app manifest uses `start_url: /app`.
- Inside the app there is no link to the public page.
- The public page is **not** precached, so it doesn't add to the offline download.

```
Browser:    sakto.<domain>/  → public page → [Open Sakto] → /app
Installed:  home-screen icon → splash → map    (no public page anywhere)
```

### The public page (web only)

It is a long, detailed page in the spirit of FiCo's landing page, with these sections in order:

1. **Hero:** what Sakto is, an "Open Sakto" button, an install button, and the logo animation.
2. **How it works:** set your start, set your destination, see the route, the fare and the other roads, then ride with trip mode or the meter.
3. **What Sakto can do** (added 2026-12-11): other roads with their fares, trip mode compared with the plan, the meter, search in English or Filipino, and the regular / special / discount switches. It is a plain two-column list with thin rules, not cards.
4. **How the fare is worked out:** base fare and the distance it covers, the rate per km after, what makes a trip regular or special, how km are rounded, and the discount, with a worked example.
5. **Where the fares come from:** the Lucena source document, its number, the year passed, the date checked, and a link.
6. **Offline and privacy:** one download, then no connection needed. No account. Location is off by default and stays on the phone.
7. **Coverage:** Lucena now, more towns later.
8. **Install:** the Android install prompt, and step-by-step iPhone help, as in FiCo.
9. **Questions and answers** (8), including what to do when the driver takes a different road or asks a different fare, and how updates arrive.
10. **Report & feedback** (see below).
11. **Disclaimer** (see below).
12. **Footer:** the logo, "Built by IBell (Ivhel)" with the portfolio and email, a link to Report & feedback, OSM attribution, and "© {year} IBell. All rights reserved."

On a phone the Filipino header button says "Buksan" (its full name stays "Buksan ang Sakto" for screen readers), so the header fits on one line at 360 px.

On a wide screen (1024 px and up, owner 2026-12-11) the page is up to 72 rem wide and each section is two columns: its heading on the left, which stays in view while the section scrolls, and its content on the right. Header, hero and footer share that width.

**Credit, disclaimer and feedback** (owner, 2026-12-11: "add a disclaimer and my name onto it and report and feedback somewhere", credited the way their other projects do it)

- The credit follows FiCo's Credits page: **Built by IBell (Ivhel)**, a link to the portfolio (https://nales-portfolio-v2.vercel.app/), the contact address ibelldev179@gmail.com, and "© {year} IBell. All rights reserved."
- The disclaimer, in five points:
  - Sakto is an independent project by IBell, not made by or connected with the City Government of Lucena or TFRO.
  - Fares are a guide; the posted fare matrix and the city's rules are what count.
  - Distances come from OpenStreetMap roads and GPS, and either can be off.
  - Fares change with new ordinances; Sakto shows when its table was last checked.
  - Sakto is provided as is, without warranty.
- **Report & feedback:** Sakto has no server, so a report is an email from the rider's own email app.
  - The form asks what it's about (wrong fare, road missing or wrong, something doesn't work, idea or suggestion) and for a message whose hint fits the choice.
  - "Send by email" opens the email ready to send. The subject is in English ("Sakto: Wrong fare"), and the app version, the Lucena map version and the language go under the message.
  - It says plainly that IBell will see the sender's email address. The address can be copied for phones with no email app.
- No privacy policy or terms pages: there are no accounts, no server and nothing collected. The "Offline and private" section and the disclaimer say what those pages would.
- No onboarding screens before the map. The owner later asked (2026-12-11) for a short tour after the first open, built the way FiCo's works: see **The tour and the manual** under The app.

### The app

**First open (setting up)**

1. The splash plays (see Brand and motion).
2. **Choose your language: English or Filipino.** The phone's language is preselected.
3. If the Lucena pack isn't on the device yet, the download screen says what is downloading and why (added 2026-12-10, at the owner's request):
   - Why, in one line: Sakto keeps Lucena on the phone, so fares, routes and search work with no signal or load, and it downloads once (with the size).
   - What, as a list that ticks off each part once its file has landed and passed its check: the map of Lucena, the roads (to measure each ride), the places to search, the fare table (City Ordinance No. 2914, s. 2025) and the city limits.
   - The loading bar below: "Downloading Lucena · 35%" with "1.0 of 2.9 MB" (Tagalog: "Dina-download ang Lucena", "1.0 sa 2.9 MB"). It ends with "Lucena is ready offline".
   - Then a **Start** button (Tagalog "Simulan na") opens the map. It no longer jumps in on its own, which the owner found too fast (2026-12-11). The button takes focus.
4. If there's no connection on first open, the same list shows, and the app says Sakto needs a connection once to download Lucena and starts on its own when the connection comes back.

**Settings**

Settings open from a small button on the map screen. They hold:
- **Language:** English / Filipino. It changes immediately, with no reload.
- **Lucena pack:** its version, size and date; "Check for update"; and "Delete" (which brings back the download step).
- **How Sakto works** (the manual): "Take the tour again", then seven short questions and answers that open in place (checking a fare, what the numbers mean, regular or special, another road, trip mode, tilt and hide details, internet).
- **Report & feedback:** the same form as the public page, with the phone's Lucena map version in the report.
- On a wide screen (1024 px and up) Settings is two columns: language, map, manual and About on the left; feedback and the disclaimer on the right.
- **About:** the fare source details, "Built by IBell (Ivhel)" with the portfolio and email, OSM attribution, and the app version (when the build was made), so anyone can tell whether their phone has the latest update.
- **Disclaimer**, and "© {year} IBell. All rights reserved." at the bottom. The installed app never shows the public page, so these must live here too.

**Language, everywhere**

- Every piece of text in the app is in English and Filipino. That covers:
  - fare card labels
  - errors
  - the loading lines
  - the "outside Lucena" message
  - settings
- The tagline "Tamang pamasahe" stays in Filipino in both languages.
- The public page has the same English / Filipino switch. It starts in the browser's language and shares the stored choice with the app when they're on the same site.
- Place names come from OSM as they are, in either language.
- Text lives in one dictionary per language, so a later language is just another file. The Filipino copy is reviewed by the owner.
- Since 2026-12-11 (owner) the Filipino copy is everyday Taglish, the way people in Lucena actually talk: English words riders already use stay English (location, map, route, trip, Start trip, Settings), the rest is Tagalog. It is still labelled "Tagalog" everywhere.

**The tour and the manual** (added 2026-12-11, after FiCo)

- The first time the map opens, a card offers a quick tour ("Take the tour" / "Skip for now"). Either answer is remembered (`sakto.tour`), so it never asks again.
- The tour is seven steps: a welcome, the location switch, the From and To fields, the meter, the tilt button, Settings, and a closing note on the fare card. Each step dims the screen except a gold-ringed spotlight on its control, with a bubble that has Skip, Back, Next (Done on the last) and "2 of 7". Escape closes it; the arrow keys step. A step whose control isn't on screen is left out.
- Settings → How Sakto works → "Take the tour again" replays it.

**The map screen**

This is the main screen. The only others are first setup and Settings. A 3D MapLibre map of Lucena (flat until the rider tilts it) sits behind floating controls:

- At the top: the **Use my location** switch.
- At the bottom: a sheet that starts as "Where to?" and becomes the fare card once there's a trip.

**Setting the trip**

- **Start:**
  - With the location switch on, the start is your position.
  - With it off, you tap the map or search.
  - The fare table that applies is the one for the place the trip starts.
- **Destination:** you search for a place (offline fuzzy search over Lucena places and barangays) or tap the map.
- **Moving the points:** either point can be dragged on the map to adjust it.

**The result**

- The route is drawn on the map in red and the camera fits it.
- The fare card shows:
  - the fare, large, in Unbounded
  - the distance
  - the breakdown
  - the Regular / Special trip switch (Regular, per passenger, by default)
- the discount switch (student / senior / PWD)
  - the source line: document, year, date checked
- Tapping the source line opens its details, with the link to the public document.

**Roads the driver may take** (owner, 2026-12-10: "what should we do when the driver takes a different path than the predetermined route?")

- Besides the usual route, the card lists up to two other roads a driver might take, each named by the street that sets it apart ("via Mangga Street"), with its length and fare. Picking one prices the card and draws it red; the others are grey on the map, each with a fare tag where it runs apart from the rest. Tapping a grey road or its tag picks it too.
- The list, the tags and the card all use the same Regular / Special and discount switches.
- **Start trip** plans the trip on the road picked.
- While a route is shown, the sheet is at most 60% of the screen and the camera frames every road in the map above it.

**Two ways to get a fare** (added by the owner on approval, 9 Dec 2026)

1. **Check before the ride** (the flow above): set a start and a destination, and get the planned route and fare.
2. **Trip mode: Start → End.** This measures the ride itself.
   It has two entry points (owner, 2026-12-10): **Start trip** on a planned route's fare card, and **Start meter** for someone with no set destination, who pays for the distance the GPS measures, like a taxi meter. Both measure the same way.
   1. The passenger taps **Start** when they get on.
   2. GPS records the path the tricycle actually takes.
   3. At drop-off they tap **End**.
   4. Sakto works out the fare from the distance actually travelled, using the same rounding and table.

   **It works fully offline.** GPS needs no connection, only satellites. The first fix can be slower without a signal, so the location warm-up matters here.

   **Keeping the recording going:** browsers pause web apps when the screen is off or the app is in the background, iPhones especially.
   - During a trip the app holds a **screen wake lock** and shows a simple trip screen: elapsed distance, running fare, and a large End button.
   - If the app is paused anyway and positions are missing, the gap is filled with the road route between the last good fix and the next one.
   - Poor fixes are dropped: low accuracy, or impossible jumps for a tricycle.
   - The recorded path is **snapped to the road network** (map matching), so GPS wobble doesn't add distance.

   **Pickup:** the trip's start point is snapped to the nearest pickup point (see below), the same as in check-before-the-ride.

   **Compared with the plan** (owner, 2026-12-10): a trip started from a planned route keeps that route on the map, dashed, under the road actually taken.
   - The trip screen shows "Planned ₱25" under the fare so far.
   - When two GPS fixes in a row are more than 75 m from the planned route, it says **Different road from the plan: the fare follows the road taken, as measured by GPS.** Fixes before the ride first reaches the planned route don't count (the plan starts on the main road; the rider may start in a lane). Once shown, it stays.
   - After End, the card adds the planned route's length and fare and the difference ("₱5 more than planned", "Same fare as planned"), priced with the same switches.
   - The meter has no plan, so none of this shows there.
   - GPS never gives up: with no connection the first fix can take a minute or two, so trip mode keeps waiting (after 20 s it says why it can be slow). Losing the signal mid-ride shows "GPS signal is weak", not an error.

   **After End:** the card shows the fare and the path actually taken on the map. The passenger can switch Regular / Special and apply the discount afterwards.

   **Privacy:** the path stays on the phone and is not stored once the trip card is closed. Keeping a trip history is a later feature, not this version.

**Pickup points and real tricycle routes** (added by the owner on approval)

- **Where the fare starts counting:** the place a tricycle actually picks the passenger up, **not** their exact location. Drivers don't go into lanes and alleys to fetch a passenger, except inside a village. The start is snapped to the nearest pickup point:
  - a known terminal or TODA stop, if the pack has them
  - otherwise, the nearest **main road** within 300 m: tertiary and up, unclassified, or any named street. Unnamed lanes, alleys, driveways and service roads don't count.
  - inside a village or subdivision (a named residential area in OSM; puroks excluded), any street there, because tricycles go in
  - with no main road within 300 m, the nearest road, so every trip still gets a fare
  (Corrected by the owner, 2026-12-10.)
- **Real routes:** routing should follow the roads tricycles in Lucena actually use, not just any drivable road. This covers:
  - the national highway rule
  - drivers keep to the main road when a cut through side streets is barely shorter: side streets cost 1.2× in routing (owner's example: into Barangay 6 from Dalahican Road, drivers go straight down P. Gomez and turn once onto Enriquez, not through Santo Rosario). The fare still uses the real distance.
  - one-ways and the city's current rerouting scheme for tricycles, if it's published
  - terminals and TODA zones where known

  The pack build gathers what is public (OSM tags, city traffic and rerouting advisories) and records its sources in the pack notes. The owner adds local knowledge (terminals, roads tricycles don't use) as a small hand-edited overrides file in the pack sources.
- **Jeepneys, for later:** the same pickup-point idea will apply to jeepneys, which run on fixed routes and pick up only along them. That is not built now. The pack format leaves room for a `routes` layer per mode.

**Outside Lucena**

If the start or the destination is outside the Lucena boundary, the app says Sakto covers Lucena only for now, and shows no fare.

**Location switch**

- Off by default, and remembered on the device.
- If the browser already has location permission, the app quietly gets a position in the background on open, so switching it on is instant.
- If permission hasn't been granted, it doesn't ask until the switch is turned on.
- It keeps looking for as long as it takes (no time limit): after 20 s without a fix it says GPS is still looking, that it can take a minute or two with no mobile data, and that it's faster outdoors. A moment without signal keeps the last position. Only a refusal, or no way to locate at all, shows an error, and the error says to check that Location is on (2026-12-10).

**Theme**

Light and dark follow the phone's setting.
- For now there is also a sun/moon switch next to Settings, so the owner can compare the two looks (added 2026-12-10). It is temporary: remove the button, and `setTheme` in `src/lib/theme.ts`, once the looks are settled.

**The map's look**

Zoomed out, the map shows the town's shape, not a pale sheet with white lines (added 2026-12-10, after the owner found the light map glaring and empty until zoomed in):
- Land is shaded by what it is used for: built-up barangays, schools, hospitals, parks, woods, farmland, mangroves and beaches each have their own tint.
- Trunk and primary roads (the Maharlika Highway, Quezon Avenue, the Diversion Road) are a pale gold with an amber edge. The other roads are white (blue-gray in dark) with an edge darker than the land, so every road shows against it.
- Rivers are a deeper blue and named from zoom 12. The railway and the ferry routes from Dalahican are drawn.
- Street names: main roads from zoom 12 where a name fits along the road, side streets and the railway from zoom 14. Names along a road keep one size: a size that grows with the zoom fits a third fewer of them.
- Place names: Lucena in capitals while zoomed out, gone from zoom 14, where it would push out barangay and landmark names. Barangays win over the puroks and subdivisions inside them, which are smaller and lighter.
- Buildings show flat from zoom 13 and rise to full height by zoom 15.
- The route goes over every road and under every name and marker.
- The colors live in `src/map/style.ts` (`MAP_GROUNDS`, and the inks for lines and lettering). The brand board's map mockup still shows the earlier, paler colors.

**Places on the map**

Shops, food places, banks, pharmacies, hospitals, schools, churches, fuel stations and the like show as small round markers with an icon and their name (added 2026-12-10).
- They come from the `pois` layer already in the town's map file, so they work offline and add nothing to the download.
- Benches, crossings, posts and other street furniture are left out.
- Each kind of place has a category: a color group (food, shops, health, money, schools, civic) and an icon. One table, `src/places/categories.ts`, holds it for the map and for search, with the category's name in English and Filipino.
- The icons are Sakto's own, drawn on a 24-unit grid (`src/places/glyphs.ts`). No brand logos: a Jollibee is a burger icon, not the Jollibee bee.
- Colors are chosen per theme: names at least 4.5:1 against every ground the map paints (open land, built-up areas, school grounds, woods, building roofs), circles at least 3:1, the icon at least 3:1 in its circle. None is close to the pickup blue or the destination red, so a shop never looks like a pin.
- When two names collide, landmarks win: markets, malls, hospitals, colleges and terminals, then supermarkets, schools, churches and fuel stations, then the rest.
- The route is drawn under the markers and names, so it never hides what it passes.
- A tap within a fingertip (14 px) of a marker or its name picks that place, like choosing it from search.

**Search results**

Each result says what the place is and where, so branches with one name can be told apart (added 2026-12-10):
- A row: the category icon, the name (up to two lines), then "Fast food · SM City Lucena", and how far it is ("590 m", "1.2 km").
- "Where" is the OSM branch, else its street address, else the nearest named street within 80 m, else a mall or market within 120 m. The pack build works this out.
- Distance and "nearest" are measured from the start of the ride for the destination, and from the rider's position for the start. Without either, results are ranked by what's on screen and show no distance.
- A place is found by its name, its other names, what it is in English or Filipino ("botika", "palengke", "gas station"), and where it is ("jollibee sm"). A word counts once wherever it's found, and among equal matches the nearest comes first.
- A picked place keeps its branch in the field: "Jollibee, Juarez Street".
- Keyboard: arrows move through results, Enter (or the keyboard's Search key) takes the top or chosen one, Escape closes the list. Screen readers get a combobox with a list of options.
- No match says so and how to recover: try another spelling, or tap the spot on the map.
- The phone's keyboard must not hide the results. `interactive-widget=resizes-content` in the viewport tag makes Android browsers shrink the page above the keyboard instead of covering it, and the field being typed in scrolls to the top of the sheet. Safari ignores that tag and still covers part of the sheet.

### The fare

**Source: City Ordinance No. 2914, Series of 2025.**
- **Published by:** the Lucena TFRO, as the "Tricycle Minimum Fare" matrix.
- **Copies in the old repo:** `Farecheck/assets/images/TFROFM1–3.jpg`.
- **Public post:** <https://www.facebook.com/share/p/1EgFmiEXDK/>, on the page <https://www.facebook.com/lucenacitytfro>. Both links come from FareCheck's code.
- **Checked:** 9 Dec 2026. The owner confirms it is unchanged.

**Regular vs special trip,** as the matrix defines them (FM1):

| Regular trip (*regular na byahe*) | Special trip (*espesyal na byahe / extra*) |
|---|---|
| Priced per passenger | Priced per trip |
| A shared ride, with other passengers | Starts from a terminal |
| Every roaming ("rumble") trip that doesn't start from a terminal | A hired or private trip |
| | Heavy or a lot of baggage, so other passengers can't share |

**Fares** (FM2):

| | Regular, per passenger | Special, per trip |
|---|---|---|
| First 2 km | ₱20.00 | ₱60.00 |
| Each km after | +₱5.00 | +₱10.00 |
| At 20 km (last row) | ₱110.00 | ₱240.00 |
| Senior / PWD / student | exactly 80% (20% off), e.g. ₱16.00, ₱48.00 | exactly 80%, e.g. ₱48.00, ₱192.00 |

**How km are counted:**
- The distance is **rounded to the nearest whole km, with .5 rounding up** (confirmed by the owner). So 2.3 km and 2.4 km count as 2 km (₱20), and 2.5 km counts as 3 km (₱25).
- Anything up to 2 km is the first-2-km fare.
- This rule isn't printed on the matrix. The public page and the source details state it as "how distances are rounded".

**How it's built:**
- **The matrix is the truth.** The Lucena fare record stores the published rows exactly as printed, for both regular and special trips, 2 to 20 km, full and discounted.
- **The calculator looks up the row** for the rounded distance. A test checks that the formula (base + per-km steps, 20% discount) reproduces every printed row. That way a typo in either one is caught.
- **Beyond 20 km:** the matrix stops at 20 km, and a trip that long is unlikely inside Lucena. The same per-km step continues, and the fare card says the trip is beyond the published table.

**A fare record holds:**
- `town` and `version`
- `rule_type` (`"km-table"`, so other towns' shapes can be added later)
- `rounding` (`"nearest-half-up"`)
- `rows` (regular / special × full / discounted)
- `source`: ordinance number and series, year passed, publisher, date checked, URL

**Reporting a driver:** the app does not list the drivers' penalties. The public page and the source details carry one note instead: if a rider is overcharged, the tricycle carries too many passengers, or no fare matrix is posted, they can report the driver to the TFRO, followed by the hotline.

**In the app:**
- The fare card has a **Regular / Special trip** switch. Regular is the default and is labelled "per passenger".
- A small "Which one?" opens the regular vs special explanation above.
- The source details show:
  - the ordinance
  - the note on reporting a driver to the TFRO
  - the TFRO hotline exactly as printed on the matrix: 0939 547 1681 / 0968 447 0556
  - the link to the post

  They do **not** show the matrix images themselves, because those carry the city seal and the TFRO logo, which would make Sakto look official (see Anti-goals). The app shows its own table built from the same numbers.

### Routing

The road network is built from OSM for the Lucena boundary (plus a small buffer):

- It includes the roads a tricycle can use.
- It excludes footways, steps and private or no-access roads.
- **Tricycles and national highways:** national rules generally keep tricycles off national highways, which in Lucena means the Maharlika Highway. The routing profile avoids national highway segments except where a route must cross one.
  - This is the builder's default.
  - The builder must check it against Lucena's own rules and record what was found in the pack's notes.

On the phone:

1. Both points are snapped to the nearest usable road.
2. A* runs in a Web Worker.
3. The route's length is the distance used for the fare.
4. Other roads the driver may take come from the same search, by the penalty method: each route found makes its roads cost 1.6× more in the next search. An alternative is kept if at most 70% of its length is on another option's roads, it costs at most 1.4× the usual route and is at most 1.35× as long. At most two are kept, shortest first.

Routes are only as accurate as OSM. Missing or wrong roads get fixed upstream in OSM, then the pack is rebuilt.

### The Lucena pack

The pack is one folder per town, built by scripts in the repo and served as static files:

| File | What it is |
|---|---|
| `manifest.json` | Pack version, files, sizes, hashes, build date, OSM data date, notes |
| `map.pmtiles` | Vector map tiles (Protomaps basemap schema), clipped to Lucena, with buildings for the 3D look |
| `roads.bin` | The compact road network for routing |
| `road-names.json` | The names of the network's roads by OSM way id, for "via …" labels (added 2026-12-10; packs without it still work, unnamed) |
| `places.json` | The search index: OSM places plus barangays, each with where it is (branch or street) |
| `boundary.geojson` | The Lucena city boundary, for the "outside Lucena" check |
| `fares.json` | The fare table record(s) |

**The build scripts:**
1. Take a Philippines OSM extract.
2. Clip it to Lucena.
3. Build the road network and places.
4. Extract the map tiles.
5. Copy in the fare table.
6. Write the manifest.

Re-running them updates the pack. Adding a town later means adding its boundary and fare table and running the same scripts.

**On the device:**
- The pack is stored once and checked against the manifest's hashes.
- When the app is open and online, it checks quietly for a newer pack version.
- A newer pack downloads in the background with the small loading bar. It is swapped in only once it is complete and verified. Updating never blocks using the app.
- After a download or an update, and on each open of the installed app, Sakto asks the browser to keep its storage (`navigator.storage.persist()`), so a phone low on space doesn't clear Lucena. Chrome answers on its own; Firefox may ask once.

### Brand and motion

**Brand board:** https://claude.ai/artifact/RNxyZXDW71CMZc6dYLGGd4. It has the brand sheet, the Splash board and the Loading board. It is the reference for the logo geometry, colors, type and timing.

**Logo:** the "Split S". It is two blue arcs, with a gold peso coin tilted 67° and turned 21.37° as the middle stroke.

**Splash: intro, idle, outro.** This is the same pattern as FiCo, BEYA and Resolve UK, built with GSAP.

- **Intro (about 3.2 s), the Toss:**
  1. The coin is flicked up and flips end over end three times.
  2. It lands and stops dead.
  3. The arcs twist into place, a glint flashes, and "Sakto" and "Tamang pamasahe" rise in.
- **Idle:**
  - A light sweeps across the coin.
  - The coin hops and does one full end-over-end flip, landing exactly in place.
  - This loops while the app is still loading, for at least 0.7 s.
- **Outro (about 1.6 s):**
  1. The name drops away and the arcs twist back out.
  2. The coin flips twice while the splash closes in a circle onto it.
  3. That opens onto the map.
- **Rules:**
  - It plays once per session.
  - A tap or key press skips to the hand-off.
  - There's no splash for anyone who asks for less motion.
  - The app loads underneath the whole time.

**Coin rules:**
- The coin may flip only at a steady speed while it is moving.
- It stops exactly at its resting tilt, with the ₱ face up.
- It never settles edge-on and never looks like it vanishes.
- The coin is a real 3D disc: its near face, edge band and far face, as on the brand board.

**Loading:** the Loader at about 40 px, beside a slim red progress bar, with a percentage and a status line.
- While loading, the arcs turn and the coin flips end over end.
- When done, the coin lands back in place and the line says it's ready.
- It is used for the pack download, pack updates, and any wait longer than about 300 ms, such as a slow route.
- There is no large loader anywhere.

**Elsewhere:** GSAP is also used for:
- the route line drawing in
- the camera easing to fit the route
- the fare counting up
- the bottom sheet's movement

All of it has reduced-motion fallbacks.

## Versions and What's new

Same as FiCo and Resolve. The release notes live in src/app/changelog.ts, newest first, in English and Tagalog; the newest entry is the app version, and package.json's version must match (a test checks).

- Every update gets a new entry at the top: x.y.Z for fixes and wording, x.Y.0 for something a rider would notice, X.0.0 for a big change such as a second city. Notes are written for riders, not about the code.
- After an update, the map shows a "What's new" card once per phone with every release that phone missed. A new rider gets the welcome card instead and starts on the current version; a phone from before release notes existed sees just the current release.
- Settings shows "Sakto 1.3.0 · built <date>" and a "What's new" link listing every release. The public page footer shows the version. Reports carry the version too.

## Stack (decided)

- **App:** React + Vite + TypeScript + Tailwind, the same stack as FiCo, BEYA and Resolve UK.
- **Motion:** GSAP.
- **Routing (pages):** React Router.
- **PWA:** `vite-plugin-pwa` (Workbox) for the app shell, plus a pack store for the town pack.
- **Map:** MapLibre GL JS with PMTiles. Map style, glyphs and sprites are local.
- **Search:** an offline fuzzy search library (e.g. MiniSearch). Which library is the builder's choice.
- **Routing (trips):** a Web Worker with A* over `roads.bin`.
- **Repo:** a new folder, `Desktop/Projects/Sakto`, with its own git repo. The old FareCheck folder stays as a reference: its fare calculation, places data and Lucena boundary are worth porting.

## Testing

- **Fare calculation:** unit tests covering three things:
  - every printed row of the matrix, regular and special, full and discounted
  - the formula reproducing those rows
  - the rounding edges: 0 km, 2.0, 2.49, 2.5, 19.5, 20.0 and 21 km
- **Routing:** a fixed set of Lucena trips with reference distances (checked by hand against the map), each within a set tolerance. Tests cover snapping and an "outside Lucena" case.
- **Pack build:** the scripts check their own output. Hashes match the manifest. The road network is connected across the city. Every place is snappable to a road.
- **Offline end to end:** Playwright with the network cut after the first load, covering four things:
  - the app opens
  - search works
  - a route and fare come back
  - the installed-mode redirect skips the public page
- **Motion:** reduced motion shows no splash and only static states. The splash never shows twice in one session.

## Left to the builder

- Exact map style colors, within the brand palette, for light and dark.
- How the road network is encoded in `roads.bin`, and the A* details.
- The search library, and how place names are normalised (for example "Brgy." / "Barangay").
- The storage choice for the pack: Cache Storage or OPFS.
- Static hosting, as long as it serves large files with range requests. Hosting is free-tier friendly.
- The app screen layout details, built from this document and the brand board. Mockups go on the brand board for the owner to react to before the screens are built.

## Open questions

None. Settled with the owner on 9 Dec 2026:
- **Language:** English and Filipino, chosen during first setup and changeable in Settings.
- **Fare source:** Ordinance No. 2914, Series of 2025.
- **Rounding:** to the nearest km, with .5 rounding up.

**Calls made while writing this doc, for the owner to check:**
- The Settings screen (language, Lucena pack, about).
- The public page's language switch.
- The highway-avoidance default for routing.
- Fares beyond 20 km continue the same per-km step.
- The matrix images aren't shown in the app.
- The repo lives at `Desktop/Projects/Sakto`.
