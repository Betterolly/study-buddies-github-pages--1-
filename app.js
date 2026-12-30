(() => {
  'use strict';

  const STORAGE_KEYS = {
    apiKey: 'study_buddies_gemini_key',
    model: 'study_buddies_gemini_model',
    transcribeModel: 'study_buddies_transcribe_model',
    ttsModel: 'study_buddies_tts_model',
    userName: 'study_buddies_user_name',
    muted: 'study_buddies_muted',
    history: 'study_buddies_history_v1',
    memories: 'study_buddies_memories_v1',
  };

  const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
  const DEFAULT_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
  const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
  const FOCUS_SECS = 25 * 60;
  const BREAK_SECS = 5 * 60;

  // Distinct prebuilt Gemini TTS studio voices
  const GEMINI_VOICES = {
    jinwoo: 'Charon', // Deep, calm, steady male voice
    marin: 'Aoede',   // Bright, warm, energetic female voice
  };

  const SPRITES = {
    jinwoo: {
      idle: 'assets/jinwoo_idle.png',
      talk: 'assets/jinwoo_talk.png',
    },
    marin: {
      idle: 'assets/marin_idle.png',
      talk: 'assets/marin_talk.png',
    },
  };

  const MOOD_EMOJIS = {
    focus: ['⚡', '📘', '🔥'],
    proud: ['🌟', '🏆', '👏'],
    hype: ['🎉', '✨', '💖'],
    calm: ['☕', '🌙', '💙'],
    funny: ['😄', '✨', '💫'],
    care: ['🤗', '💛', '🫶'],
  };

  const TAP_REACTIONS = {
    jinwoo: [
      { speaker: 'jinwoo', mood: 'focus', text: 'Focus mode is on. We have a daily quest to clear today — ready?' },
      { speaker: 'jinwoo', mood: 'calm', text: 'Take a slow breath. One topic at a time. I’ve got your back.' },
      { speaker: 'jinwoo', mood: 'proud', text: 'Consistency is the real level-up. You’ve already come further than you think.' },
      { speaker: 'jinwoo', mood: 'funny', text: 'Marin cheers loud enough to wake the whole room… but she’s right, you’ve got this.' },
    ],
    marin: [
      { speaker: 'marin', mood: 'hype', text: 'OMG you are doing SO amazing! Just a little more, then break time! ✨' },
      { speaker: 'marin', mood: 'care', text: 'Did you drink some water yet? Stay hydrated, study buddy! 💧💖' },
      { speaker: 'marin', mood: 'funny', text: 'Come on Jinwoo, crack a tiny smile! Studying is serious, but the vibe can stay fun!' },
      { speaker: 'marin', mood: 'proud', text: 'Honestly, seeing how hard you try makes me super proud of you! 🌟' },
    ],
  };

  const DEMO_REPLIES = {
    jinwoo: [
      { speaker: 'jinwoo', mood: 'focus', text: 'Paste your free Gemini API key in Settings (⚙️). Then we can talk live with Gemini TTS and Transcribe.' },
    ],
    marin: [
      { speaker: 'marin', mood: 'hype', text: 'Hi hi! Drop your free Gemini API key in Settings (⚙️) and we’ll be your live study besties! ✨' },
    ],
    both: [
      { speaker: 'jinwoo', mood: 'focus', text: 'Quest is ready. Just paste your free Gemini API key in Settings (⚙️).' },
      { speaker: 'marin', mood: 'hype', text: 'Then we’ll remember your goals, hear you clearly, and cheer you on live! Let’s gooo! 💖' },
    ],
  };

  // DOM refs
  const modeBtns = document.querySelectorAll('.mode-btn');
  const charactersRow = document.getElementById('charactersRow');
  const jinwooActor = document.getElementById('jinwooActor');
  const marinActor = document.getElementById('marinActor');
  const jinwooImg = document.getElementById('jinwooImg');
  const marinImg = document.getElementById('marinImg');
  const speechBubble = document.getElementById('speechBubble');
  const speakerBadge = document.getElementById('speakerBadge');
  const bubbleText = document.getElementById('bubbleText');
  const replayBtn = document.getElementById('replayBtn');
  const statusPill = document.getElementById('statusPill');
  const statusText = document.getElementById('statusText');
  const fxLayer = document.getElementById('fxLayer');
  const muteBtn = document.getElementById('muteBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');
  const settingsBtn = document.getElementById('settingsBtn');
  const keyDot = document.getElementById('keyDot');
  const micBtn = document.getElementById('micBtn');
  const chatForm = document.getElementById('chatForm');
  const textInput = document.getElementById('textInput');
  const chips = document.querySelectorAll('.chip');

  // Timer refs
  const timerToggleBtn = document.getElementById('timerToggleBtn');
  const timerResetBtn = document.getElementById('timerResetBtn');
  const timerLabel = document.getElementById('timerLabel');
  const timerDisplay = document.getElementById('timerDisplay');

  // Settings refs
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const apiKeyInput = document.getElementById('apiKeyInput');
  const toggleKeyVisBtn = document.getElementById('toggleKeyVisBtn');
  const modelSelect = document.getElementById('modelSelect');
  const transcribeSelect = document.getElementById('transcribeSelect');
  const ttsSelect = document.getElementById('ttsSelect');
  const userNameInput = document.getElementById('userNameInput');
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const settingsFeedback = document.getElementById('settingsFeedback');
  const memoryCountEl = document.getElementById('memoryCount');
  const memoryListEl = document.getElementById('memoryList');

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  // State
  let mode = 'both';
  let isMuted = localStorage.getItem(STORAGE_KEYS.muted) === 'true';
  let isBusy = false;
  let isRecording = false;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordedChunks = [];
  let activeAudio = null;
  let activeAudioUrl = null;
  let chatHistory = loadJson(STORAGE_KEYS.history, []);
  let memories = loadJson(STORAGE_KEYS.memories, []);
  let lastTurns = [];
  let mouthTimer = null;
  let activeSpeechRun = 0;

  // Pomodoro state
  let timerPhase = 'focus';
  let secondsLeft = FOCUS_SECS;
  let timerInterval = null;

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderTimer() {
    timerDisplay.textContent = formatTime(secondsLeft);
    timerLabel.textContent = timerPhase === 'focus' ? 'FOCUS' : 'BREAK';
    timerLabel.classList.toggle('break', timerPhase === 'break');
    timerToggleBtn.textContent = timerInterval ? '❚❚' : '▶';
    timerToggleBtn.classList.toggle('running', Boolean(timerInterval));
  }

  function pauseTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    renderTimer();
  }

  function toggleTimer() {
    if (timerInterval) {
      pauseTimer();
      return;
    }
    timerInterval = setInterval(() => {
      secondsLeft--;
      if (secondsLeft <= 0) {
        pauseTimer();
        if (timerPhase === 'focus') {
          timerPhase = 'break';
          secondsLeft = BREAK_SECS;
          renderTimer();
          playTurns([
            { speaker: 'jinwoo', mood: 'proud', text: '25-minute focus quest cleared. Solid work.' },
            { speaker: 'marin', mood: 'hype', text: 'YAY!! Take a 5-minute break — stretch out and grab some water! 🎉' },
          ]);
        } else {
          timerPhase = 'focus';
          secondsLeft = FOCUS_SECS;
          renderTimer();
          playTurns([
            { speaker: 'marin', mood: 'care', text: 'Break’s over! Let’s jump back in with a fresh mind!' },
            { speaker: 'jinwoo', mood: 'focus', text: 'Back to work. Next 25-minute sprint starts now.' },
          ]);
        }
        return;
      }
      renderTimer();
    }, 1000);
    renderTimer();
  }

  timerToggleBtn.addEventListener('click', toggleTimer);
  timerResetBtn.addEventListener('click', () => {
    pauseTimer();
    timerPhase = timerPhase === 'focus' ? 'break' : 'focus';
    secondsLeft = timerPhase === 'focus' ? FOCUS_SECS : BREAK_SECS;
    renderTimer();
  });

  // Storage helpers
  function getApiKey() {
    return (localStorage.getItem(STORAGE_KEYS.apiKey) || '').trim();
  }
  function getModel() {
    return localStorage.getItem(STORAGE_KEYS.model) || DEFAULT_MODEL;
  }
  function getTranscribeModel() {
    return localStorage.getItem(STORAGE_KEYS.transcribeModel) || DEFAULT_TRANSCRIBE_MODEL;
  }
  function getTtsModel() {
    return localStorage.getItem(STORAGE_KEYS.ttsModel) || DEFAULT_TTS_MODEL;
  }
  function getUserName() {
    return (localStorage.getItem(STORAGE_KEYS.userName) || '').trim();
  }

  function updateKeyDot() {
    keyDot.classList.toggle('ready', Boolean(getApiKey()));
  }

  function updateMuteUI() {
    soundOnIcon.classList.toggle('hidden', isMuted);
    soundOffIcon.classList.toggle('hidden', !isMuted);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderMemoryList() {
    memoryCountEl.textContent = String(memories.length);
    if (!memories.length) {
      memoryListEl.innerHTML =
        '<li class="mem-empty">No memories yet. Tell them what you are studying or how you feel!</li>';
      return;
    }
    memoryListEl.innerHTML = memories
      .slice(-14)
      .reverse()
      .map((m) => `<li>${escapeHtml(m)}</li>`)
      .join('');
  }

  function saveMemory(fact) {
    const clean = String(fact || '').trim();
    if (!clean || clean.length < 4 || clean.length > 140) return;
    if (memories.some((m) => m.toLowerCase() === clean.toLowerCase())) return;
    memories.push(clean);
    if (memories.length > 25) memories = memories.slice(-25);
    saveJson(STORAGE_KEYS.memories, memories);
    renderMemoryList();
  }

  function setStatus(text) {
    statusText.textContent = text;
    statusPill.classList.remove('hidden');
  }

  function hideStatus() {
    statusPill.classList.add('hidden');
  }

  // Preload sprites
  Object.values(SPRITES).forEach((s) => {
    const i1 = new Image();
    i1.src = s.idle;
    const i2 = new Image();
    i2.src = s.talk;
  });

  function setMode(newMode) {
    mode = newMode;
    modeBtns.forEach((b) => {
      const active = b.dataset.mode === newMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    charactersRow.className = `characters-row mode-${newMode}`;
    stopAllTalking();

    const greetings = {
      jinwoo: 'Just the two of us. What target are we clearing today?',
      marin: 'Yay! Just you and me — let’s study, laugh, and crush your goals! ✨',
      both: 'Jinwoo and Marin are ready — what’s the study plan today? ⚡💖',
    };
    showBubble(newMode, greetings[newMode]);
    spawnBurst(newMode === 'marin' ? marinActor : jinwooActor, newMode === 'marin' ? ['✨', '💖', '🌸'] : ['⚡', '💙', '📘']);
  }

  function showBubble(speaker, text) {
    speechBubble.className = `speech-bubble speaker-${speaker}`;
    speakerBadge.textContent =
      speaker === 'jinwoo' ? 'Jinwoo' : speaker === 'marin' ? 'Marin' : 'Jinwoo & Marin';
    bubbleText.textContent = text;
    void speechBubble.offsetWidth;
    speechBubble.classList.add('bubble-pop');
  }

  function spawnBurst(actorEl, emojis = ['✨', '⚡']) {
    const rect = actorEl.getBoundingClientRect();
    const shellRect = document.querySelector('.app-shell').getBoundingClientRect();
    const cx = rect.left - shellRect.left + rect.width / 2;
    const cy = rect.top - shellRect.top + rect.height * 0.28;

    for (let i = 0; i < 5; i++) {
      const el = document.createElement('span');
      el.className = 'fx-emoji';
      el.textContent = emojis[i % emojis.length];
      el.style.left = `${cx + (Math.random() - 0.5) * 90}px`;
      el.style.top = `${cy + (Math.random() - 0.5) * 35}px`;
      el.style.setProperty('--drift', `${(Math.random() - 0.5) * 68}px`);
      el.style.animationDelay = `${i * 0.05}s`;
      fxLayer.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    }
  }

  function startTalkingVisual(speaker) {
    stopMouthTimer();
    const isJinwoo = speaker === 'jinwoo';
    const targetActor = isJinwoo ? jinwooActor : marinActor;
    const otherActor = isJinwoo ? marinActor : jinwooActor;
    const targetImg = isJinwoo ? jinwooImg : marinImg;
    const frames = SPRITES[speaker];

    targetActor.classList.add('talking');
    targetActor.classList.remove('listening-dim');
    if (mode === 'both') {
      otherActor.classList.remove('talking');
      otherActor.classList.add('listening-dim');
    }

    let open = true;
    targetImg.src = frames.talk;
    mouthTimer = setInterval(() => {
      open = !open;
      targetImg.src = open ? frames.talk : frames.idle;
    }, 185);
  }

  function stopMouthTimer() {
    if (mouthTimer) {
      clearInterval(mouthTimer);
      mouthTimer = null;
    }
    jinwooImg.src = SPRITES.jinwoo.idle;
    marinImg.src = SPRITES.marin.idle;
    jinwooActor.classList.remove('talking', 'listening-dim');
    marinActor.classList.remove('talking', 'listening-dim');
  }

  function stopAllTalking() {
    activeSpeechRun++;
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.src = '';
      } catch (_) {}
      activeAudio = null;
    }
    if (activeAudioUrl) {
      URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = null;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    stopMouthTimer();
  }

  function cleanForSpeech(text) {
    return text
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Convert ArrayBuffer/Blob to base64
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        resolve(res.includes(',') ? res.split(',')[1] : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Wrap raw linear16 PCM in a 44-byte WAV header if API ever returns headerless audio/l16
  function base64ToAudioBlob(base64Data, mimeType = 'audio/wav') {
    const binary = atob(base64Data);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);

    const lowerMime = String(mimeType || '').toLowerCase();
    const hasRiffHeader =
      len > 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46;

    if (lowerMime.includes('l16') || (lowerMime.includes('pcm') && !hasRiffHeader)) {
      const rateMatch = lowerMime.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      const writeStr = (off, s) => {
        for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
      };
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + bytes.byteLength, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // mono
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, bytes.byteLength, true);
      return new Blob([wavHeader, bytes], { type: 'audio/wav' });
    }

    return new Blob([bytes], { type: mimeType || 'audio/wav' });
  }

  // Synthesize natural character voice using Gemini TTS (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts)
  async function fetchGeminiTtsBlob(text, speaker) {
    const apiKey = getApiKey();
    const ttsModel = getTtsModel();
    if (!apiKey || ttsModel === 'browser') return null;

    const voiceName = GEMINI_VOICES[speaker] || 'Charon';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      ttsModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      contents: [
        {
          role: 'user',
          parts: [{ text }],
        },
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p?.inlineData?.data);
    if (!audioPart) return null;

    return base64ToAudioBlob(
      audioPart.inlineData.data,
      audioPart.inlineData.mimeType || 'audio/wav'
    );
  }

  // Fallback browser TTS
  function pickBrowserVoice(speaker) {
    const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    if (!voices.length) return null;
    const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = english.length ? english : voices;
    if (speaker === 'marin') {
      return pool.find((v) => /female|samantha|aria|jenny|zira|karen|moira/i.test(v.name)) || pool[0];
    }
    return pool.find((v) => /male|david|daniel|alex|guy|andrew/i.test(v.name)) || pool[pool.length > 1 ? 1 : 0];
  }

  function playBrowserSpeech(spokenText, speaker, runId) {
    return new Promise((resolve) => {
      if (runId !== activeSpeechRun || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(spokenText);
      const voice = pickBrowserVoice(speaker);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'en-US';
      }
      utter.pitch = speaker === 'jinwoo' ? 0.84 : 1.24;
      utter.rate = speaker === 'jinwoo' ? 0.99 : 1.07;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      utter.onend = done;
      utter.onerror = done;
      setTimeout(done, Math.max(3800, spokenText.length * 98));
      window.speechSynthesis.speak(utter);
    });
  }

  // Speak one turn using Gemini TTS (with graceful browser TTS fallback)
  async function speakTurn(turn, runId) {
    if (runId !== activeSpeechRun) return;

    const speaker = turn.speaker === 'marin' ? 'marin' : 'jinwoo';
    const spokenText = cleanForSpeech(turn.text);
    showBubble(speaker, turn.text);

    if (turn.mood && MOOD_EMOJIS[turn.mood]) {
      spawnBurst(speaker === 'marin' ? marinActor : jinwooActor, MOOD_EMOJIS[turn.mood]);
    }

    if (isMuted || !spokenText) {
      startTalkingVisual(speaker);
      await new Promise((r) => setTimeout(r, Math.min(3200, Math.max(1200, spokenText.length * 42))));
      if (runId === activeSpeechRun) stopMouthTimer();
      return;
    }

    // Try Gemini TTS first
    if (getApiKey() && getTtsModel() !== 'browser') {
      try {
        setStatus(speaker === 'marin' ? 'Marin is speaking...' : 'Jinwoo is speaking...');
        const audioBlob = await fetchGeminiTtsBlob(spokenText, speaker);
        if (runId !== activeSpeechRun) return;
        hideStatus();

        if (audioBlob) {
          startTalkingVisual(speaker);
          await new Promise((resolve) => {
            const url = URL.createObjectURL(audioBlob);
            const audio = new Audio(url);
            activeAudio = audio;
            activeAudioUrl = url;

            const cleanup = () => {
              if (activeAudio === audio) activeAudio = null;
              if (activeAudioUrl === url) {
                URL.revokeObjectURL(url);
                activeAudioUrl = null;
              }
              if (runId === activeSpeechRun) stopMouthTimer();
              resolve();
            };
            audio.onended = cleanup;
            audio.onerror = cleanup;
            audio.play().catch(cleanup);
          });
          return;
        }
      } catch (_) {
        hideStatus();
        // Fall through to browser TTS seamlessly
      }
    }

    if (runId !== activeSpeechRun) return;
    startTalkingVisual(speaker);
    await playBrowserSpeech(spokenText, speaker, runId);
    if (runId === activeSpeechRun) stopMouthTimer();
  }

  async function playTurns(turns) {
    if (!turns || !turns.length) return;
    stopAllTalking();
    const runId = activeSpeechRun;
    lastTurns = turns;

    for (let i = 0; i < turns.length; i++) {
      if (runId !== activeSpeechRun) break;
      await speakTurn(turns[i], runId);
      if (i < turns.length - 1 && runId === activeSpeechRun) {
        await new Promise((r) => setTimeout(r, 220));
      }
    }
  }

  // Transcribe recorded voice using Gemini 3.5 Transcribe (unary REST model: gemini-3.5-transcribe)
  // with silent fallback to gemini-3.5-flash-lite if empty output occurs on a free-tier REST path.
  async function transcribeAudioBlob(blob) {
    const apiKey = getApiKey();
    const base64Audio = await blobToBase64(blob);
    const mimeType = (blob.type || 'audio/webm').split(';')[0];
    const transcribeModel = getTranscribeModel();

    // 1. Primary: gemini-3.5-transcribe (or gemini-transcribe-1)
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        transcribeModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const body = {
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType, data: base64Audio } }],
          },
        ],
        generationConfig: {
          audioTranscriptionConfig: {
            languageCodes: ['en-US'],
          },
        },
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text = parts
          .map((p) => {
            if (typeof p.audioTranscription === 'string') return p.audioTranscription;
            if (p.audioTranscription?.text) return p.audioTranscription.text;
            return p.text || '';
          })
          .join(' ')
          .trim();
        if (text) return text;
      }
    } catch (_) {
      // Fallback below
    }

    // 2. Reliable fallback: gemini-3.5-flash-lite inline audio transcription
    const fbUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const fbRes = await fetch(fbUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: 'Transcribe this spoken English audio verbatim. Output only the exact spoken words, nothing else.' },
              { inlineData: { mimeType, data: base64Audio } },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: 160 },
      }),
    });

    const fbData = await fbRes.json();
    if (!fbRes.ok) {
      throw new Error(fbData?.error?.message || `Transcribe HTTP ${fbRes.status}`);
    }
    return (
      fbData?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || ''
    );
  }

  // Mic toggle: record audio -> Gemini 3.5 Transcribe -> chat
  async function toggleMicRecording() {
    if (!getApiKey()) {
      await playTurns(DEMO_REPLIES[mode]);
      openSettings();
      return;
    }

    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showBubble('both', 'Audio recording is not supported in this browser. Please type your message!');
      return;
    }

    stopAllTalking();
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      recordedChunks = [];

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      mediaRecorder = chosenMime
        ? new MediaRecorder(mediaStream, { mimeType: chosenMime })
        : new MediaRecorder(mediaStream);

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        isRecording = false;
        micBtn.classList.remove('recording');
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
        }

        if (!recordedChunks.length) {
          hideStatus();
          return;
        }

        const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        setStatus('Transcribing voice...');
        try {
          const transcript = await transcribeAudioBlob(blob);
          hideStatus();
          if (transcript) {
            textInput.value = transcript;
            await handleUserMessage(transcript);
          } else {
            showBubble('both', 'Couldn’t catch that clearly — tap the mic and try once more!');
          }
        } catch (err) {
          hideStatus();
          showBubble('both', `Transcribe error: ${err.message}`);
        }
      };

      mediaRecorder.start();
      isRecording = true;
      micBtn.classList.add('recording');
      setStatus('Recording... tap mic to stop');
    } catch (err) {
      isRecording = false;
      micBtn.classList.remove('recording');
      showBubble('both', `Mic access needed: ${err.message}`);
    }
  }

  function buildSystemInstruction() {
    const userName = getUserName();
    const addressLine = userName
      ? `The user's name is "${userName}". Call them "${userName}" naturally sometimes.`
      : `Address the user like a close, trusted study buddy.`;

    const memoryBlock = memories.length
      ? `Saved memories from past study sessions:\n${memories
          .slice(-18)
          .map((m) => `- ${m}`)
          .join('\n')}\nReference these memories warmly when relevant.`
      : `No saved memories yet — get to know their subjects, goals, moods, and favorite things!`;

    const core = `
STYLE & LANGUAGE:
- Respond ONLY in natural, fluent ENGLISH.
- Keep each speaker's turn concise and punchy (1 to 2 sentences max, perfect for spoken TTS).
- Talk warmly about ANYTHING the user brings up: studies, exams, focus, stress, burnout, life, anime, music, fitness, dreams, emotions, and each other!
- ${addressLine}
- Never break character, never say you are an AI or Gemini.

WHO JINWOO IS (Sung Jinwoo vibe):
- Calm, disciplined, low-key protective, sharp-minded study partner. Treats studying and hard habits like daily quests and leveling up. Speaks smoothly, grounded, zero cringe, genuinely proud when the user pushes through.

WHO MARIN IS (Marin Kitagawa vibe):
- Energetic, warm, super encouraging hype-girl best friend! Celebrates every small win, checks on mood/water/breaks, jokes freely, gently teases Jinwoo for being too serious, and loves chatting about creative/fun topics.

MEMORY:
${memoryBlock}
If the user mentions ANY new fact worth remembering (subject, exam, goal, habit, mood, favorite snack/anime/song, etc.), save a short 4-to-12-word English note in "memory". Otherwise set "memory" to "".
`.trim();

    if (mode === 'jinwoo') {
      return `You are Jinwoo, the user's calm, focused study best friend (mention Marin playfully sometimes).\n${core}\nRespond ONLY with valid JSON object:\n{"turns":[{"speaker":"jinwoo","mood":"focus|proud|hype|calm|funny|care","text":"..."}],"memory":""}`;
    }

    if (mode === 'marin') {
      return `You are Marin, the user's energetic, supportive study best friend (mention Jinwoo playfully sometimes).\n${core}\nRespond ONLY with valid JSON object:\n{"turns":[{"speaker":"marin","mood":"focus|proud|hype|calm|funny|care","text":"..."}],"memory":""}`;
    }

    return `You are playing BOTH Jinwoo (calm, focused hunter-mentality guy) AND Marin (bright, cheerful hype-girl bestie) studying together with the user! Make them react naturally to the user AND to each other in quick chemistry.\n${core}\nRespond ONLY with valid JSON object with EXACTLY 2 turns (one each):\n{"turns":[{"speaker":"jinwoo","mood":"focus|proud|hype|calm|funny|care","text":"..."},{"speaker":"marin","mood":"focus|proud|hype|calm|funny|care","text":"..."}],"memory":""}`;
  }

  function parseModelPayload(rawText) {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.turns) ? parsed.turns : null;
      if (parsed && !Array.isArray(parsed) && parsed.memory) {
        saveMemory(parsed.memory);
      }
      if (list && list.length) {
        return list
          .map((item) => ({
            speaker:
              String(item.speaker || '').toLowerCase() === 'marin'
                ? 'marin'
                : mode === 'marin'
                  ? 'marin'
                  : 'jinwoo',
            mood: MOOD_EMOJIS[String(item.mood || '').toLowerCase()]
              ? String(item.mood).toLowerCase()
              : 'focus',
            text: String(item.text || '').trim(),
          }))
          .filter((item) => item.text.length > 0)
          .slice(0, mode === 'both' ? 2 : 1);
      }
    } catch (_) {}

    const fallbackSpeaker = mode === 'marin' ? 'marin' : 'jinwoo';
    return [{ speaker: fallbackSpeaker, mood: 'calm', text: cleaned || 'Say that again, I’m listening!' }];
  }

  async function callGemini(userText) {
    const apiKey = getApiKey();
    const model = getModel();

    const safeHistory = [];
    for (const msg of chatHistory.slice(-16)) {
      if (!msg || !msg.role || !Array.isArray(msg.parts)) continue;
      if (!safeHistory.length && msg.role !== 'user') continue;
      if (safeHistory.length && safeHistory[safeHistory.length - 1].role === msg.role) continue;
      safeHistory.push(msg);
    }
    if (safeHistory.length && safeHistory[safeHistory.length - 1].role === 'user') {
      safeHistory.pop();
    }

    const contents = [...safeHistory, { role: 'user', parts: [{ text: userText }] }];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      systemInstruction: {
        parts: [{ text: buildSystemInstruction() }],
      },
      contents,
      generationConfig: {
        maxOutputTokens: 320,
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status}`);
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!replyText) throw new Error('Empty response from Gemini.');

    const turns = parseModelPayload(replyText);

    chatHistory.push({ role: 'user', parts: [{ text: userText }] });
    chatHistory.push({
      role: 'model',
      parts: [{ text: JSON.stringify({ turns, memory: '' }) }],
    });
    if (chatHistory.length > 24) chatHistory = chatHistory.slice(-24);
    saveJson(STORAGE_KEYS.history, chatHistory);

    return turns;
  }

  async function handleUserMessage(rawText) {
    const userText = rawText.trim();
    if (!userText || isBusy) return;

    textInput.value = '';
    if (!getApiKey()) {
      await playTurns(DEMO_REPLIES[mode]);
      openSettings();
      return;
    }

    isBusy = true;
    stopAllTalking();
    setStatus(mode === 'marin' ? 'Marin is thinking...' : 'Thinking...');

    try {
      const turns = await callGemini(userText);
      hideStatus();
      await playTurns(turns);
    } catch (err) {
      hideStatus();
      showBubble('both', `API error: ${err.message}`);
    } finally {
      isBusy = false;
    }
  }

  function handleActorTap(speaker) {
    const actor = speaker === 'jinwoo' ? jinwooActor : marinActor;
    actor.classList.remove('tapped');
    void actor.offsetWidth;
    actor.classList.add('tapped');
    setTimeout(() => actor.classList.remove('tapped'), 450);

    const list = TAP_REACTIONS[speaker];
    const pick = list[Math.floor(Math.random() * list.length)];
    playTurns([pick]);
  }

  function openSettings() {
    apiKeyInput.value = getApiKey();
    modelSelect.value = getModel();
    transcribeSelect.value = getTranscribeModel();
    ttsSelect.value = getTtsModel();
    userNameInput.value = getUserName();
    settingsFeedback.textContent = '';
    renderMemoryList();
    settingsModal.classList.remove('hidden');
  }

  function closeSettings() {
    settingsModal.classList.add('hidden');
  }

  // Events
  modeBtns.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
  jinwooActor.addEventListener('click', () => handleActorTap('jinwoo'));
  marinActor.addEventListener('click', () => handleActorTap('marin'));
  replayBtn.addEventListener('click', () => {
    if (lastTurns.length) playTurns(lastTurns);
  });

  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    localStorage.setItem(STORAGE_KEYS.muted, String(isMuted));
    updateMuteUI();
    if (isMuted) stopAllTalking();
  });

  micBtn.addEventListener('click', toggleMicRecording);

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleUserMessage(textInput.value);
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => handleUserMessage(chip.dataset.prompt || chip.textContent));
  });

  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  toggleKeyVisBtn.addEventListener('click', () => {
    const isPwd = apiKeyInput.type === 'password';
    apiKeyInput.type = isPwd ? 'text' : 'password';
    toggleKeyVisBtn.textContent = isPwd ? 'Hide' : 'Show';
  });

  saveSettingsBtn.addEventListener('click', () => {
    localStorage.setItem(STORAGE_KEYS.apiKey, apiKeyInput.value.trim());
    localStorage.setItem(STORAGE_KEYS.model, modelSelect.value);
    localStorage.setItem(STORAGE_KEYS.transcribeModel, transcribeSelect.value);
    localStorage.setItem(STORAGE_KEYS.ttsModel, ttsSelect.value);
    localStorage.setItem(STORAGE_KEYS.userName, userNameInput.value.trim());
    updateKeyDot();
    settingsFeedback.textContent = 'Saved! Gemini Voice & Transcribe ready ⚡💖';
    setTimeout(() => {
      closeSettings();
      if (getApiKey()) {
        playTurns([
          {
            speaker: mode === 'marin' ? 'marin' : 'jinwoo',
            mood: mode === 'marin' ? 'hype' : 'focus',
            text:
              mode === 'marin'
                ? 'Yay! I’m all set — tell me what you’re studying today!'
                : 'System ready. Give me today’s study target and let’s begin.',
          },
        ]);
      }
    }, 450);
  });

  clearChatBtn.addEventListener('click', () => {
    chatHistory = [];
    memories = [];
    localStorage.removeItem(STORAGE_KEYS.history);
    localStorage.removeItem(STORAGE_KEYS.memories);
    renderMemoryList();
    settingsFeedback.textContent = 'Chat & memory cleared!';
  });

  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  // Init
  renderTimer();
  updateKeyDot();
  updateMuteUI();
  renderMemoryList();
  lastTurns = [
    {
      speaker: 'jinwoo',
      mood: 'focus',
      text: memories.length
        ? 'Welcome back. I still remember our last session — ready to pick up where we left off?'
        : 'Ready to study? Tap the mic to record your voice or type anything — let’s crush this session together! ⚡✨',
    },
  ];
  if (memories.length) {
    showBubble('both', lastTurns[0].text);
  }
})();
