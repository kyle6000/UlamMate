# 🍲 UlamMate

**UlamMate** is an offline-first Filipino meal-decision, recipe, and weekly *palengke* planning mobile application designed to eliminate daily *"Anong ulam natin?"* stress. Built with React Native, Expo, TypeScript, and SQLite, it combines warm *Kusina* aesthetics with 60fps UI-thread animations, smart ingredient aggregation, and realistic Philippine wet-market price estimates.

---

## ✨ Key Features

* **🎬 3-Stage 60fps Launch & Guided Tour**
  * Seamless native-to-UI-thread **60fps animated Palayok splash** (`react-native-reanimated`), followed by a welcome screen, personalized onboarding (name, cooking skill, and budget preference), and an interactive 5-step **Spotlight Tour**.
* **🏠 Kusina Home Dashboard**
  * **Time-Aware Filipino Greetings:** Updates automatically across the day (*Magandang umaga* at 6:00 AM, *Magandang hapon* at 2:00 PM, *Magandang gabi* at 6:00 PM).
  * **Daily Featured Ulam & Kusina Activity:** Highlights a time-appropriate dish pick alongside an interactive cooking log chart.
* **🎲 `#Decide` — Zero-Stress Ulam Picker**
  * Browse **35+ authentic Filipino recipes** with instant quick filters (**Budget**, **Prep Time**, and **Skill Level**) or spin the **Zero-Stress Picker** when you want the app to choose for you.
* **🧺 `#Pantry` Match**
  * Tap the ingredients you already have in your kitchen to immediately discover which *ulam* recipes you can cook right now.
* **📅 `#Plano` & Smart `Palengke List`**
  * **7-Day Meal & Baon Planner:** Plan *Almusal*, *Tanghalian*, and *Hapunan* across the week or auto-fill a balanced menu in one tap.
  * **Auto-Aggregated Palengke List:** Merges duplicate ingredients across planned dishes into practical wet-market units (`pcs`, `g`, `kg`, `tali`, `pack`, `whole bulb`), deducts items already in your Pantry, estimates costs in PHP (`~₱`), and live-decrements remaining items down to `0` as you shop.
* **❤️ `#Favorites` & Cooking Mode**
  * Save go-to dishes, track your cooking history, follow step-by-step instructions with built-in timers, and view local ingredient substitutes.
* **🔔 Dish-Specific Daily Meal Reminders**
  * Schedules local notifications with real dish picks at **6:00 AM (Almusal)**, **12:00 PM (Tanghalian)**, and **6:00 PM (Hapunan)**.
* **🌗 Warm Kusina Light & Dark Mode**
  * Switch seamlessly between a warm cream *Kusina* Light Mode (`#FAF6F0`) and an espresso Dark Mode (`#151210`) accented with terracotta (`#E05A2B`) and high-contrast neon green (`#39FF88`).
* **📱 Full Multi-Device Responsiveness**
  * Fluid full-bleed layouts across compact and large phones (portrait-locked) as well as tablets and wide screens (portrait & landscape multi-column grids and two-pane views).

---

## 🛠️ Tech Stack

* **Framework:** React Native & Expo (SDK 53) with Expo Router
* **Language:** TypeScript
* **Local Database:** `expo-sqlite` (100% offline-first storage for recipes, meal plans, pantry items, checklists, and cooking logs)
* **Animations:** `react-native-reanimated` (60fps native UI-thread animations)
* **Device & Notifications:** `expo-notifications`, `expo-screen-orientation`, `expo-device`, `expo-image`, `expo-splash-screen`

---

## 🚀 Getting Started

### Prerequisites
* Node.js (LTS)
* Android Studio / Android Emulator, or a physical Android device with USB Debugging enabled

### Installation & Local Development

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/isoldexyz/UlamMate.git](https://github.com/isoldexyz/UlamMate.git)
   cd UlamMate
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the Expo development server:**
   ```bash
   npx expo start
   ```
   * Press **`a`** to launch on a connected Android device or emulator.
   * Press **`w`** to preview in the browser.

4. **Build an Android Preview APK (EAS):**
   ```bash
   eas build -p android --profile preview
   ```

---

## 📂 Project Structure

```text
UlamMate/
├── app/                     # Expo Router screens & tab navigation
│   ├── (tabs)/              # Decide, Pantry, Kusina (Home), Plano, Favorites
│   └── _layout.tsx          # Root layout, theme provider, splash & orientation setup
├── assets/                  # Palayok mascot icons, splash artwork & dish imagery
├── src/
│   ├── components/          # AnimatedPalayokSplash, SpotlightTour, SideNav, OnboardingFlow, Charts
│   ├── context/             # ThemeContext & reactive user profile state
│   ├── db/                  # SQLite schema, seed recipes & async query helpers
│   ├── theme/               # Warm Kusina Light & Dark Mode color tokens
│   └── utils/               # Palengke unit aggregator, PHP price estimator & notification scheduler
├── app.json                 # Expo configuration, icons & splash settings
└── package.json
```

---

## 👤 Author

**Kyle Franco T. Benjamin** (`@isoldexyz`)
![Total Downloads](https://img.shields.io/github/downloads/kyle6000/UlamMate-app/total)

