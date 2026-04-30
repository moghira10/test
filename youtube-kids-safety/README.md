# YouTube Kids Safety Rater — Chrome Extension

A Chrome extension that analyzes YouTube videos and displays child safety ratings directly under every video thumbnail. Helps parents quickly identify appropriate content and avoid harmful videos for their children.

## Features

- **Automatic ratings** on every YouTube page (homepage, search, related videos, watch page)
- **6 safety dimensions** scored 0–10:
  - 👁️ **Visual Safety** — fast cuts, flashing lights, overwhelming neon colors, strobing effects
  - 📋 **Content Appropriateness** — age-appropriate themes, no adult situations or scary content
  - 💬 **Language Safety** — profanity, bullying, aggressive language
  - 🛡️ **Safe Content** — absence of violence, jump scares, horror, disturbing imagery
  - 📚 **Educational Value** — learning outcomes, creativity, positive content
  - 🏷️ **Low Commercial Pressure** — no manipulative toy unboxing, FOMO tactics, disguised advertising
- **4 age groups** with progressively strict standards:
  - 🍼 Toddlers (0–2)
  - 🎒 Preschool (3–5)
  - 📖 Early Elementary (6–8)
  - 🎮 Tweens (9–12)
- **Expandable details panel** — click any rating badge to see the full breakdown
- **AI-powered analysis** via Claude API (optional) with heuristic fallback
- **24-hour cache** — videos are not re-analyzed on every page load
- **Strict mode** — extra conservative ratings when in doubt

## Rating Scale

| Badge | Meaning |
|-------|---------|
| ✅ **Safe** | Appropriate for the selected age group |
| ⚠️ **Caution** | Mostly fine; some elements to be aware of |
| 🔍 **Parent Review** | Preview before allowing your child to watch |
| 🚫 **Not Recommended** | Contains content unsuitable for this age group |

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer Mode** (toggle in the top right)
4. Click **Load unpacked** and select the `youtube-kids-safety/` folder
5. Navigate to YouTube — ratings appear automatically

## Setup

### Basic (No API Key Required)
The extension works immediately using keyword heuristics. Ratings are based on:
- Video title and channel name analysis
- Known safe/unsafe keyword matching
- Known kids channels list

### AI-Powered Analysis (Recommended)
For deeper, more accurate analysis:
1. Get a Claude API key from [console.anthropic.com](https://console.anthropic.com)
2. Click the extension icon in the Chrome toolbar
3. Paste your API key in the **AI Analysis** field
4. Click **Save Settings**

The extension uses `claude-haiku-4-5-20251001` for fast, cost-effective analysis (~$0.0001 per video rating).

## Generating Better Icons

The included icons are placeholders. To generate proper icons:

```bash
cd youtube-kids-safety
npm install canvas
node generate-icons.js
```

## Privacy

- No data is sent anywhere without your explicit API key configuration
- With Claude API enabled: only the video title, channel name, and duration are sent (never video content)
- Ratings are cached locally for 24 hours
- No user tracking or analytics

## Parameters Analyzed

### Visual Safety
- Rapid scene transitions (>3 cuts/second)
- Strobing or flashing visual effects
- Overwhelming neon/saturated color palettes
- Extreme close-ups and visual chaos
- High-stimulation content linked to attention issues

### Content Appropriateness
- Violence, fighting, weapons
- Death, injury, blood
- Adult relationships and sexuality
- Drug and alcohol references
- Gambling content
- Hate speech and discrimination

### Language Safety
- Profanity and obscenities
- Slurs and hate language
- Bullying and aggressive language
- Manipulation and threats

### Scary Content
- Horror themes and monsters
- Jump scares
- Psychological horror
- Disturbing imagery
- True crime content

### Educational Value
- STEM learning
- Creative activities
- Social-emotional learning
- Positive role models
- Cultural exposure

### Commercial Concerns
- Excessive toy unboxing targeting children
- FOMO (fear of missing out) tactics
- Products disguised as entertainment
- Parasocial relationship exploitation
- Unhealthy food promotion

## Architecture

```
manifest.json       Chrome Extension Manifest V3
content.js          Injected into YouTube pages; observes DOM, renders badges
content.css         Styles for injected rating badges
background.js       Service worker; handles Claude API calls & heuristics
popup.html          Settings popup UI
popup.js            Settings logic
popup.css           Settings popup styles
generate-icons.js   Helper to generate proper PNG icons (requires canvas)
icons/              Extension icons (replace placeholders with proper ones)
```
