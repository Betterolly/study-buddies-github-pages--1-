# Study Buddies — Jinwoo & Marin (Mobile Web App)

A mobile-first English AI study companion starring **Jinwoo** (calm, disciplined quest-mindset motivator) and **Marin** (energetic, warm hype-girl best friend), powered by **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`).

## Features
- **Jinwoo, Marin & Both Modes:** Study with Jinwoo, Marin, or both reacting together live.
- **Built-in Focus Timer:** Tap `▶` on the top pill for a `25:00` Focus / `5:00` Break Pomodoro sprint; both buddies automatically cheer you on when each round ends.
- **Distinct Voices & Moods:** Uses browser mic (`SpeechRecognition`) and distinct pitched TTS voices (`pitch: 0.84` for Jinwoo, `1.24` for Marin) with animated idle/talking sprites.
- **Persistent Study Memory Log:** Remembers your subjects, goals, moods, and chats across visits inside `localStorage`.

## Host on GitHub Pages
1. Create a public GitHub repository (e.g., `study-buddies-ai`).
2. Upload `index.html`, `style.css`, `app.js`, `README.md`, and the `assets/` folder.
3. Go to **Settings -> Pages -> Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. Open on your phone, tap **⚙️**, paste your free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey), and start studying!
