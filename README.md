<div align="center">

# AudioTwin

**Spotify gave you a twin. Then gave you no way to say hi.**

Find the stranger behind your Spotify Wrapped 2026 **Audio Twin** card—privately, safely, and without sharing your Spotify login.

[**Open AudioTwin Live →**](https://audiotwin-spotify.vercel.app/)

---

</div>

## Why this exists

Every Spotify Wrapped Audio Twin story pairs you with someone across the world who shares your exact listening DNA—showing only their **city**, **age**, **star sign**, **usual listening time**, **join month & year**, and **shared genre/artists**—with zero way to message them.

**AudioTwin** closes that loop symmetrically: you add your own card, upload or enter your twin's card clues, and unlock handles **only** when both sides accept.

---

## What makes it special

- **Screenshot Auto-Fill (Zero Typing)**
  Drop your *"Your audio twin is close to…"* and *"How you're connected"* screenshots straight into `/search`. OCR runs **100% locally in your browser**—your screenshots never leave your device.
- **3D Thermal Globe**
  Interactive WebGL globe with custom GLSL thermal continents and pulsing city hotspots, tuned for 60fps on both mobile and desktop.
- **Privacy First, Always**
  - **No public directory** — profiles are never browsable.
  - **Matched fields only** — search results never expose fields you didn't already know.
  - **Mutual reveal** — Instagram, Discord, Telegram, X, or Email handles stay locked behind Row Level Security until both people accept.
- **Twin Radar & Handshake Proof**
  Not on the site yet? Save your search to Twin Radar and get alerted when someone matching your card joins. Include your shared artists count or gifted song when requesting to connect so your twin knows it's really you.
- **1-Tap Start + Google Sync**
  Jump in instantly on your device with zero forms, or link Google anytime to sync your card and connections across devices.

---

## How it works

1. **Enter in 1 tap** — Start on your device or continue with Google.
2. **Add your card** — Mirror the details your twin sees about you (and skip your join date or listening time if you don't know them).
3. **Upload or search their card** — Get ranked **Strong** and **Possible** matches from highest to lowest.
4. **Verify & connect** — Send a request with your shared artists count; handles unlock the moment they accept.

---

## Disclaimer

AudioTwin is an independent community project for Spotify Wrapped users and is **not affiliated with, endorsed by, or connected to Spotify AB**. World city data is provided by [GeoNames](https://www.geonames.org/) (CC BY 4.0).

<details>
<summary>Running locally</summary>

```bash
cp .env.example .env.local   # Add your Supabase URL + keys
npm install
npm run dev
```

</details>
