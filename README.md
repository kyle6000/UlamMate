<div align="center">
  <img src="./assets/images/logo.png" alt="UlamMate Logo" width="120" style="border-radius: 24px;" />
  <h1>UlamMate 🍲</h1>
  <p><strong>Your 100% offline-first Filipino cooking companion for beginners.</strong></p>
  <p>No Wi-Fi. No accounts. Just straightforward, step-by-step Filipino <em>ulam</em> recipes right in your kitchen.</p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Android%20%7C%20iOS%20%7C%20Web-D95D39?style=flat-square" alt="Platform" />
    <img src="https://img.shields.io/badge/Offline--First-100%25%20Local%20SQLite-4A7C59?style=flat-square" alt="Offline-First" />
    <img src="https://img.shields.io/badge/Built%20With-Expo%20SDK%2058%20%2B%20TypeScript-1F2937?style=flat-square" alt="Tech Stack" />
  </p>
</div>

---

## ✨ Features

* **🎲 Decide For Me ("Pick My Ulam"):** Filter by budget (`Under ₱150`, `₱150–₱300`, `₱300+`), cooking time (`15m`, `30m`, `45m+`), or skill level (`Zero Experience`, `Beginner`, `Confident`) and get an instant dish recommendation.
* **🧺 What's in My Kitchen (Pantry Matcher):** Select the ingredients you already have on hand to find matching Filipino dishes and see what's missing.
* **⏱️ Beginner-Friendly Cooking Mode:** Step-by-step instructions paired with built-in countdown timers, sensory cues (*"sauté until onions are translucent"*), and troubleshooting tips if something goes wrong.
* **📖 Cooking Basics Guide:** Quick offline reference cards for kitchen fundamentals (measuring, knife prep, rice-to-water ratios, and pantry staples).
* **📴 Zero Network Dependencies:** All 35 authentic Filipino recipes, icons, and guides are bundled locally and seeded into SQLite on first launch.

---

## 📸 Screenshots

| Home (35 Dishes) | Pantry Matcher | Cooking Mode & Timers | Kitchen Skills | About UlamMate |
| :---: | :---: | :---: | :---: | :---: |
| <img src="./docs/screenshots/home.png" width="180" alt="Home Screen" /> | <img src="./docs/screenshots/pantry.png" width="180" alt="Pantry Matcher" /> | <img src="./docs/screenshots/cook.png" width="180" alt="Cooking Mode" /> | <img src="./docs/screenshots/skills.png" width="180" alt="Kitchen Skills" /> | <img src="./docs/screenshots/about.png" width="180" alt="About Screen" /> |

---

## 🛠️ Tech Stack

* **Framework:** React Native + Expo (SDK 58 / TypeScript)
* **Local Database:** `expo-sqlite` (automatic first-launch migration from bundled JSON)
* **User State & Bookmarks:** `@react-native-async-storage/async-storage`
* **Navigation:** Expo Router (file-based tab & stack navigation)
* **Build Pipeline:** EAS Build (`preview` APK profile)

---

## 📂 Project Structure

```text
UlamMate/
├── app/                  # Expo Router screens & tab layouts
├── assets/
│   ├── data/             # Bundled recipes.json & basics.json
│   ├── icon.jpg          # App icon & header mascot
│   └── splash-icon.jpg   # Terracotta (#D95D39) splash screen
├── docs/
│   └── screenshots/      # App screenshots for README
├── src/
│   ├── components/       # Reusable UI cards, filters, & timer widgets
│   ├── db/               # SQLite initialization & migration helpers
│   └── types/            # TypeScript interfaces for recipes & steps
├── app.json              # Expo app & icon configuration
├── eas.json              # EAS Build profiles (APK / production)
└── package.json
