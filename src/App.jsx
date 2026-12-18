import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
  getDocs,
  runTransaction,
} from 'firebase/firestore';
import {
  AlertCircle,
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  Eraser,
  Eye,
  Grid,
  Layers,
  Link as LinkIcon,
  Loader2,
  LogOut,
  MessageSquare,
  PenTool,
  Pencil,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Stamp,
  Trash2,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

// =============================================================================
// FIREBASE INITIALIZATION & GLOBAL CONFIG
// =============================================================================
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'fold-and-ink';

// Strict Firestore paths:
// Rooms:  /artifacts/{appId}/public/data/fi_rooms/{roomCode}
// Panels: /artifacts/{appId}/public/data/fi_panels/{roomCode}__r{round}_c{comicIndex}
const getRoomDocRef = (roomCode) =>
  doc(db, 'artifacts', appId, 'public', 'data', 'fi_rooms', roomCode.toUpperCase());

const getPanelsCollectionRef = () =>
  collection(db, 'artifacts', appId, 'public', 'data', 'fi_panels');

const getPanelDocId = (roomCode, round, comicIndex) =>
  `${roomCode.toUpperCase()}__r${round}_c${comicIndex}`;

const getPanelDocRef = (roomCode, round, comicIndex) =>
  doc(db, 'artifacts', appId, 'public', 'data', 'fi_panels', getPanelDocId(roomCode, round, comicIndex));

// =============================================================================
// CONSTANTS & STUDIO DATA
// =============================================================================
const CANVAS_WIDTH = 560;
const CANVAS_HEIGHT = 420;
const MAX_PLAYERS = 8;

const INK_PALETTE = [
  { name: 'Sumi Ink', hex: '#1F211E' },
  { name: 'Royal Cobalt', hex: '#284B9B' },
  { name: 'Berry Magenta', hex: '#C92C6D' },
  { name: 'Emerald Teal', hex: '#128C7E' },
  { name: 'Vermilion Press', hex: '#D4472F' },
  { name: 'Ochre Gold', hex: '#D99B26' },
  { name: 'Graphite', hex: '#57534E' },
  { name: 'Cream Paper', hex: '#FBF7EE' },
];

const AVATAR_INKS = ['#C92C6D', '#284B9B', '#128C7E', '#D4472F', '#D99B26', '#6D28D9', '#0F766E', '#334155'];

const BRUSH_SIZES = [
  { label: 'Fine', value: 3 },
  { label: 'Med', value: 7 },
  { label: 'Bold', value: 15 },
];

const TIMER_OPTIONS = [
  { label: 'Untimed', value: 0 },
  { label: '45s', value: 45 },
  { label: '60s', value: 60 },
  { label: '90s', value: 90 },
  { label: '120s', value: 120 },
];

const PANEL_BEATS = {
  1: { label: 'Start', code: 'PANEL 1', color: '#284B9B', hint: 'Draw how the story starts.' },
  2: { label: 'Then...', code: 'PANEL 2', color: '#D99B26', hint: 'Something funny or weird happens.' },
  3: { label: 'Big Twist', code: 'PANEL 3', color: '#C92C6D', hint: 'Flip the story in a crazy way!' },
  4: { label: 'Ending', code: 'PANEL 4', color: '#128C7E', hint: 'Draw the funny ending.' },
};

// 20 simple, drawable prompt categories for both Solo and Multiplayer
const PROMPT_CATEGORIES = [
  {
    id: 'animals',
    name: 'Animals',
    emoji: '🐾',
    prompts: [
      'A cat wearing tiny sunglasses.',
      'Two squirrels fighting over a giant acorn.',
      'A frog sitting on a pancake.',
      'A sleepy bear looking for coffee.',
      'A dog driving a tiny car.',
    ],
  },
  {
    id: 'school',
    name: 'School',
    emoji: '🎒',
    prompts: [
      'Your backpack sneezes during a quiet test.',
      'A paper airplane hits the wrong desk.',
      'Opening a weird mystery lunch box.',
      'Running super late for the school bus.',
      'The whiteboard starts drawing by itself.',
    ],
  },
  {
    id: 'food',
    name: 'Food',
    emoji: '🍕',
    prompts: [
      'A slice of pizza running away.',
      'Stacking the tallest burger ever made.',
      'A talking banana with a big secret.',
      'Dropping the very last cookie.',
      'A toaster launching toast to the moon.',
    ],
  },
  {
    id: 'space',
    name: 'Space',
    emoji: '🚀',
    prompts: [
      'An alien trying ice cream for the first time.',
      'A cat astronaut chasing a glowing star.',
      'Parking a rocket next to a tiny planet.',
      'Two aliens playing catch with a moon.',
      'Waving at a super friendly UFO.',
    ],
  },
  {
    id: 'sports',
    name: 'Sports',
    emoji: '⚽',
    prompts: [
      'Kicking a soccer ball way too high.',
      'A tiny penguin playing basketball.',
      'Rolling on a skateboard into a bush.',
      'Winning a race by tripping across the line.',
      'A tennis ball that refuses to bounce.',
    ],
  },
  {
    id: 'gaming',
    name: 'Games',
    emoji: '🎮',
    prompts: [
      'Your controller dies right at the boss.',
      'Jumping straight into a video game world.',
      'Opening a chest that holds a rubber duck.',
      'A hero forgetting their sword at home.',
      'Glitching and floating upside down.',
    ],
  },
  {
    id: 'fantasy',
    name: 'Magic',
    emoji: '✨',
    prompts: [
      'A wizard casting the totally wrong spell.',
      'A tiny dragon sneezing little sparks.',
      'Finding a glowing door inside a tree.',
      'A unicorn stuck in a spinning door.',
      'A frog who refuses to turn into a prince.',
    ],
  },
  {
    id: 'scifi',
    name: 'Robots',
    emoji: '🤖',
    prompts: [
      'A robot trying to walk a bouncy dog.',
      'A time machine landing in the backyard.',
      'Your shoes start floating off the floor.',
      'A silly robot mixing up salt and sugar.',
      'Talking to your future self in a mirror.',
    ],
  },
  {
    id: 'superheroes',
    name: 'Heroes',
    emoji: '🦸',
    prompts: [
      'A hero with a really goofy superpower.',
      'A cape getting stuck in a closing door.',
      'Saving a sandwich instead of the city.',
      'Flying right into a wall of bubbles.',
      'Putting on a hero suit backwards.',
    ],
  },
  {
    id: 'nature',
    name: 'Nature',
    emoji: '🌲',
    prompts: [
      'Camping when it starts raining frogs.',
      'A tent blowing away like a huge kite.',
      'Meeting a polite raccoon on a hike.',
      'Finding a glowing rock by a river.',
      'Spotting a tiny doorknob on a tree.',
    ],
  },
  {
    id: 'ocean',
    name: 'Beach',
    emoji: '🌊',
    prompts: [
      'A crab stealing someone’s flip-flop.',
      'Building a sandcastle for a tiny seagull.',
      'An octopus trying to juggle seashells.',
      'Surfing with a very excited dog.',
      'Finding a funny message in a bottle.',
    ],
  },
  {
    id: 'city',
    name: 'City',
    emoji: '🏙️',
    prompts: [
      'A pigeon acting like boss of the street.',
      'An elevator that suddenly goes sideways.',
      'Chasing your hat on a super windy day.',
      'Riding a bike through a giant puddle.',
      'A traffic light showing a smiley face.',
    ],
  },
  {
    id: 'music',
    name: 'Music',
    emoji: '🎵',
    prompts: [
      'A hamster playing tiny little drums.',
      'A guitar string snapping mid-song.',
      'Singing into a brush when someone walks in.',
      'A rock band made of woodland animals.',
      'Headphones playing music way too loud.',
    ],
  },
  {
    id: 'pets',
    name: 'Pets',
    emoji: '🐶',
    prompts: [
      'A dog pretending it didn’t eat the shoe.',
      'A cat slowly pushing a cup off a table.',
      'A goldfish staring hard at the room.',
      'Bath time turning into a splash fight.',
      'A pet hiding in a way-too-small box.',
    ],
  },
  {
    id: 'party',
    name: 'Parties',
    emoji: '🎉',
    prompts: [
      'Accidentally letting go of every balloon.',
      'A birthday cake leaning way to one side.',
      'A snowman trying to stay cool in summer.',
      'Opening a gift box that jumps out.',
      'Confetti stuck in someone’s hair.',
    ],
  },
  {
    id: 'mystery',
    name: 'Mystery',
    emoji: '🔍',
    prompts: [
      'Following giant muddy footprints inside.',
      'Finding a tiny key taped under a chair.',
      'Your shadow doing a totally different pose.',
      'Hearing a strange knock inside a locker.',
      'Opening a secret box with a map inside.',
    ],
  },
  {
    id: 'pirates',
    name: 'Pirates',
    emoji: '🏴‍☠️',
    prompts: [
      'A treasure map leading to a donut shop.',
      'A parrot shouting the wrong password.',
      'Digging up a giant boot instead of gold.',
      'Sailing a bathtub like a pirate ship.',
      'A friendly shark giving directions.',
    ],
  },
  {
    id: 'dinosaurs',
    name: 'Dinos',
    emoji: '🦕',
    prompts: [
      'A T-Rex trying to grab a tiny cupcake.',
      'A dinosaur riding a kick scooter.',
      'A dino wearing a puffy winter jacket.',
      'Finding a giant dino egg in the fridge.',
      'Playing hide and seek with a huge dino.',
    ],
  },
  {
    id: 'jobs',
    name: 'Jobs',
    emoji: '🧑‍🍳',
    prompts: [
      'A chef flipping a pancake onto the ceiling.',
      'A driver carrying way too many boxes.',
      'A zookeeper chased by a baby penguin.',
      'An astronaut trying to sweep in space.',
      'A barber giving a super silly haircut.',
    ],
  },
  {
    id: 'everyday',
    name: 'Oops!',
    emoji: '😅',
    prompts: [
      'Walking outside with two different shoes.',
      'Your umbrella flipping inside out.',
      'Spilling cereal right before you leave.',
      'Pulling a push door three times.',
      'Tripping over totally flat ground.',
    ],
  },
];

const ALL_CATEGORY_PROMPTS = PROMPT_CATEGORIES.flatMap((c) => c.prompts);

function getCategoryInfo(categoryId) {
  if (!categoryId || categoryId === 'all') {
    return { id: 'all', name: 'Mix All', emoji: '🎲', prompts: ALL_CATEGORY_PROMPTS };
  }
  return (
    PROMPT_CATEGORIES.find((c) => c.id === categoryId) || {
      id: 'all',
      name: 'Mix All',
      emoji: '🎲',
      prompts: ALL_CATEGORY_PROMPTS,
    }
  );
}

function getPromptsForCategory(categoryId) {
  return getCategoryInfo(categoryId).prompts;
}

// =============================================================================
// FRESH AI PROMPT GENERATOR (Gemini API with Structured JSON + Safe Fallback)
// =============================================================================
const GEMINI_PROMPT_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';

const AI_PROMPT_SYSTEM_INSTRUCTION = [
  'You write Panel 1 starter prompts for a lighthearted 4-panel drawing game played by teens and families.',
  'Every prompt MUST follow these rules:',
  '- 100% wholesome, safe for players under 18, and family-friendly (no violence, weapons, danger, romance, scary themes, or gross-out humor).',
  '- Easy and fun to sketch with simple shapes in 45–60 seconds (clear characters, objects, or silly actions).',
  '- Short and punchy: 6 to 12 words, ending with a period.',
  '- Visual, playful, and open-ended so the next player can easily draw a funny twist.',
].join('\n');

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetches fresh, category-matched Panel 1 prompts from Gemini.
// Uses exponential backoff on rate limits/server errors and returns [] on failure so callers fall back cleanly.
async function fetchAiPrompts({ categoryId, count = 1, excludePrompts = [] }) {
  const safeCount = Math.max(1, Math.min(8, count));
  const category = getCategoryInfo(categoryId);
  const allCategoryNames = PROMPT_CATEGORIES.map((c) => c.name).join(', ');
  const styleSamples = [...category.prompts].sort(() => Math.random() - 0.5).slice(0, 3);
  const avoidList = excludePrompts.filter(Boolean).slice(-20);

  const topicInstruction =
    category.id === 'all'
      ? `Pick varied, distinct topics spread across these 20 categories: ${allCategoryNames}.`
      : `Every single prompt must clearly match the "${category.name}" category.`;

  const userQuery = [
    `Generate exactly ${safeCount} brand-new, unique Panel 1 comic drawing prompt${safeCount === 1 ? '' : 's'}.`,
    topicInstruction,
    `Match this short, visual style (do NOT copy these examples): ${styleSamples.map((p) => `"${p}"`).join('; ')}.`,
    avoidList.length > 0
      ? `Do NOT repeat or closely paraphrase these recent prompts: ${avoidList.map((p) => `"${p}"`).join('; ')}.`
      : '',
    'Make each prompt specific, funny, and easy to doodle.',
  ]
    .filter(Boolean)
    .join('\n');

  const apiKey = ''; // Provided automatically at runtime
  const apiUrl = `${GEMINI_PROMPT_URL}?key=${apiKey}`;

  const payload = {
    systemInstruction: {
      parts: [{ text: AI_PROMPT_SYSTEM_INSTRUCTION }],
    },
    contents: [{ parts: [{ text: userQuery }] }],
    generationConfig: {
      temperature: 1.0,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'ARRAY',
        items: { type: 'STRING' },
      },
    },
  };

  const retryDelays = [1000, 2000, 4000];
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.status === 429 || response.status >= 500) {
        if (attempt < retryDelays.length) {
          await waitMs(retryDelays[attempt]);
          continue;
        }
        return [];
      }

      if (!response.ok) return [];

      const result = await response.json();
      const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return [];

      const parsed = JSON.parse(rawText);
      if (!Array.isArray(parsed)) return [];

      const avoidSet = new Set(avoidList.map((p) => p.toLowerCase().trim()));
      const seen = new Set();
      const cleanedList = [];

      for (const item of parsed) {
        if (typeof item !== 'string') continue;
        const cleaned = item
          .replace(/^["'\s-]+|["'\s]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned.length < 10 || cleaned.length > 110) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key) || avoidSet.has(key)) continue;
        seen.add(key);
        cleanedList.push(cleaned);
        if (cleanedList.length >= safeCount) break;
      }

      return cleanedList;
    } catch (err) {
      clearTimeout(timeoutId);
      // Avoid hanging the game if the request timed out
      if (err?.name === 'AbortError') return [];
      if (attempt < retryDelays.length) {
        await waitMs(retryDelays[attempt]);
        continue;
      }
      return [];
    }
  }
  return [];
}

const CHAOS_SLIPS = [
  'Hide a tiny duck somewhere.',
  'Add lots of action lines.',
  'No bubbles — just draw!',
  'Give everyone a silly hat.',
  'Sneak a sandwich in the picture.',
  'Draw a big shocked face.',
  'Draw one thing upside down.',
  'Add a tiny plant watching.',
];

const SFX_PRESETS = ['WHOOSH!', 'BONK!', 'GASP!', 'ZAP!', 'POP!', 'PLOP!'];

const REACTION_STAMPS = [
  { label: 'BIG TWIST!', color: '#C92C6D' },
  { label: 'SO GOOD!', color: '#284B9B' },
  { label: 'WILD!', color: '#D4472F' },
  { label: 'LOVE IT!', color: '#128C7E' },
  { label: 'LOL', color: '#D99B26' },
];

// =============================================================================
// SYNTHESIZED STUDIO AUDIO (Zero External Files)
// =============================================================================
class StudioAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  ensureCtx() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  playClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.045);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.055);
    } catch {
      // ignore audio errors
    }
  }

  playStamp() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(58, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    } catch {
      // ignore audio errors
    }
  }
}

const studioAudio = new StudioAudioEngine();

// =============================================================================
// UTILITY HELPERS
// =============================================================================
function getOrCreateTabPlayerId() {
  try {
    let pid = sessionStorage.getItem('fi_player_id');
    if (!pid) {
      pid = `fi_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
      sessionStorage.setItem('fi_player_id', pid);
    }
    return pid;
  } catch {
    return `fi_${Math.random().toString(36).slice(2, 8)}`;
  }
}

function generateRoomCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += letters[Math.floor(Math.random() * letters.length)];
  }
  return out;
}

function formatTimer(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function drawRoundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = (text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

function createHatchPattern(ctx, color) {
  const tile = document.createElement('canvas');
  tile.width = 12;
  tile.height = 12;
  const tctx = tile.getContext('2d');
  tctx.strokeStyle = color;
  tctx.lineWidth = 2;
  tctx.beginPath();
  tctx.moveTo(-2, 10);
  tctx.lineTo(10, -2);
  tctx.moveTo(2, 14);
  tctx.lineTo(14, 2);
  tctx.stroke();
  return ctx.createPattern(tile, 'repeat');
}

function exportCompressedCanvas(canvas) {
  try {
    const webp = canvas.toDataURL('image/webp', 0.74);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch {
    // fallback below
  }
  try {
    return canvas.toDataURL('image/jpeg', 0.74);
  } catch {
    return canvas.toDataURL('image/png');
  }
}

function createBlankFallbackDataUrl(name) {
  const c = document.createElement('canvas');
  c.width = CANVAS_WIDTH;
  c.height = CANVAS_HEIGHT;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FBF7EE';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#1F211E';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
  ctx.setLineDash([]);
  ctx.fillStyle = '#57534E';
  ctx.textAlign = 'center';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('TIME IS UP!', c.width / 2, c.height / 2 - 12);
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(`(${name || 'Player'} left panel blank)`, c.width / 2, c.height / 2 + 20);
  return exportCompressedCanvas(c);
}

// =============================================================================
// CUSTOM STUDIO STYLES (Bricolage Grotesque + Space Grotesk + JetBrains Mono)
// =============================================================================
const STUDIO_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500;600;700&display=swap');

  .fi-desk {
    background-color: #162038;
    background-image:
      radial-gradient(circle at 20% 15%, rgba(40, 75, 155, 0.35), transparent 50%),
      radial-gradient(circle at 80% 85%, rgba(201, 44, 109, 0.2), transparent 50%),
      radial-gradient(rgba(114, 239, 221, 0.08) 1.25px, transparent 1.25px);
    background-size: 100% 100%, 100% 100%, 22px 22px;
    font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif;
  }

  .fi-title-font {
    font-family: 'Bricolage Grotesque', system-ui, sans-serif;
    font-weight: 800;
    letter-spacing: -0.025em;
  }

  .fi-title-shadow {
    text-shadow: 3px 3px 0px #FF6B9D;
  }

  .fi-title-dark-shadow {
    text-shadow: 3px 3px 0px #284B9B;
  }

  .fi-btn-font {
    font-family: 'Space Grotesk', system-ui, sans-serif;
    letter-spacing: 0.025em;
  }

  .fi-mono {
    font-family: 'JetBrains Mono', ui-monospace, monospace;
  }

  .fi-paper {
    position: relative;
    background-color: #FBF7EE;
    color: #1F211E;
    border: 2px solid #1F211E;
    box-shadow: 5px 5px 0px rgba(10, 14, 24, 0.45);
  }

  .fi-paper-lined {
    background-image: repeating-linear-gradient(
      to bottom,
      transparent 0px,
      transparent 23px,
      rgba(40, 75, 155, 0.09) 23px,
      rgba(40, 75, 155, 0.09) 24px
    );
  }

  .fi-btn {
    border: 2px solid #1F211E;
    transition: transform 0.1s ease, background-color 0.12s ease, box-shadow 0.1s ease;
    cursor: pointer;
  }
  .fi-btn:hover:not(:disabled) {
    transform: translate(-1px, -1px);
  }
  .fi-btn:active:not(:disabled) {
    transform: translate(1px, 1px);
  }
  .fi-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .fi-stamp {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border: 2px solid currentColor;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    transform: rotate(-2deg);
    background-color: rgba(251, 247, 238, 0.9);
  }

  .fi-pop {
    animation: fiPopIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  @keyframes fiPopIn {
    0% { opacity: 0; transform: translateY(6px) scale(0.97); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  .fi-stamp-slam {
    animation: fiStampSlam 0.32s cubic-bezier(0.2, 1.5, 0.4, 1) forwards;
  }
  @keyframes fiStampSlam {
    0% { opacity: 0; transform: scale(2.2) rotate(-18deg); }
    100% { opacity: 1; transform: scale(1) rotate(-8deg); }
  }
`;

// =============================================================================
// REUSABLE SUB-COMPONENTS
// =============================================================================
function CropMarks() {
  return (
    <>
      <span className="pointer-events-none absolute -top-1.5 -left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#284B9B]/55" />
      <span className="pointer-events-none absolute -top-1.5 -right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#284B9B]/55" />
      <span className="pointer-events-none absolute -bottom-1.5 -left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#284B9B]/55" />
      <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#284B9B]/55" />
    </>
  );
}

// Small subtle creator credit pinned to the bottom-left corner on every screen
function MadeByCredit() {
  return (
    <div className="fixed bottom-2.5 left-3.5 z-40 pointer-events-none select-none fi-mono text-[10px] sm:text-[11px] font-medium tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
      Made by _rohith
    </div>
  );
}

function CountdownDial({ secondsLeft, totalSeconds, untimed }) {
  if (untimed) {
    return (
      <div className="px-3 py-1 rounded-[2px] bg-[#223054] border border-[#72EFDD]/40 text-[#72EFDD] fi-mono text-xs font-bold tracking-wider flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5" />
        UNTIMED
      </div>
    );
  }
  const safeTotal = Math.max(1, totalSeconds || 60);
  const pct = Math.max(0, Math.min(1, secondsLeft / safeTotal));
  const r = 13;
  const circ = 2 * Math.PI * r;
  const urgent = secondsLeft <= 12;
  const stroke = urgent ? '#FF6B9D' : secondsLeft <= safeTotal * 0.35 ? '#D99B26' : '#72EFDD';

  return (
    <div
      className={`px-2.5 py-1 rounded-[2px] border flex items-center gap-2 ${
        urgent ? 'bg-[#C92C6D]/25 border-[#FF6B9D] text-[#FFE0EC]' : 'bg-[#223054] border-[#72EFDD]/35 text-[#FBF7EE]'
      }`}
    >
      <svg width="32" height="32" viewBox="0 0 32 32" className="-rotate-90 shrink-0">
        <circle cx="16" cy="16" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3.5" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round"
        />
      </svg>
      <span className="fi-mono text-sm font-bold tabular-nums">{formatTimer(secondsLeft)}</span>
    </div>
  );
}

function MiniDoodlePad() {
  const ref = useRef(null);
  const drawingRef = useRef(false);
  const lastRef = useRef(null);
  const [ink, setInk] = useState('#1F211E');

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, c.width, c.height);
  }, []);

  const getPt = (e) => {
    const c = ref.current;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const down = (e) => {
    e.preventDefault();
    drawingRef.current = true;
    lastRef.current = getPt(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const move = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const pt = getPt(e);
    const ctx = ref.current.getContext('2d');
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastRef.current.x, lastRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastRef.current = pt;
  };

  const up = () => {
    drawingRef.current = false;
    lastRef.current = null;
  };

  const clear = () => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, c.width, c.height);
  };

  return (
    <div className="fi-paper rounded-sm p-3.5 space-y-2.5">
      <CropMarks />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="fi-mono text-[11px] font-bold uppercase tracking-wider text-[#284B9B] flex items-center gap-1.5">
          <Pencil className="w-3.5 h-3.5" /> Extra Doodle Pad
        </span>
        <div className="flex items-center gap-1.5">
          {['#1F211E', '#284B9B', '#C92C6D', '#128C7E', '#D99B26'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setInk(hex)}
              className={`w-5 h-5 rounded-full border-2 border-[#1F211E] cursor-pointer ${
                ink === hex ? 'scale-125 ring-2 ring-[#72EFDD]' : ''
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Ink ${hex}`}
            />
          ))}
          <button
            type="button"
            onClick={clear}
            className="fi-btn fi-btn-font ml-1 px-2.5 py-0.5 bg-[#EEF2FF] text-[#284B9B] text-xs font-bold uppercase rounded-[2px]"
          >
            Clear
          </button>
        </div>
      </div>
      <canvas
        ref={ref}
        width={480}
        height={170}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ touchAction: 'none' }}
        className="w-full h-auto border-2 border-[#1F211E] bg-[#FBF7EE] cursor-crosshair block"
      />
    </div>
  );
}

// =============================================================================
// MAIN APP COMPONENT
// =============================================================================
export default function App() {
  // Identity & Auth
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const playerId = useMemo(() => getOrCreateTabPlayerId(), []);

  // Room & Realtime Data State
  const [isSolo, setIsSolo] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [roomData, setRoomData] = useState(null);
  const [panelsMap, setPanelsMap] = useState({}); // { `r${round}_c${comicIndex}`: panel }

  // Home / Lobby Inputs
  const [nickname, setNickname] = useState(() => {
    try {
      return sessionStorage.getItem('fi_nickname') || '';
    } catch {
      return '';
    }
  });
  const [avatarInk, setAvatarInk] = useState(AVATAR_INKS[0]);
  const [joinCodeInput, setJoinCodeInput] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    } catch {
      return '';
    }
  });
  const [soundOn, setSoundOn] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [copiedType, setCopiedType] = useState('');

  // Round & Timer State
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [submittingPanel, setSubmittingPanel] = useState(false);
  const [showPassedStamp, setShowPassedStamp] = useState(false);
  const [showRoundBanner, setShowRoundBanner] = useState(false);
  const [promptLoading, setPromptLoading] = useState(false);
  const lastRoundRef = useRef(0);
  const autoSubmitRef = useRef('');
  const soloTimerRef = useRef(null);
  const usedPromptsRef = useRef([]);
  const promptReqIdRef = useRef(0);
  const sessionTokenRef = useRef(0); // Incremented on leave/reset to ignore stale AI fetches

  // Drawing Canvas & Overlay State
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef(null);
  const historyRef = useRef([]);
  const [historyLen, setHistoryLen] = useState(1);
  const [tool, setTool] = useState('pen'); // 'pen' | 'hatch' | 'eraser'
  const [brushColor, setBrushColor] = useState(INK_PALETTE[0].hex);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].value);
  const [overlays, setOverlays] = useState([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState(null);
  const dragOverlayRef = useRef(null);

  // Reveal Screen State
  const [revealLayout, setRevealLayout] = useState('storyboard'); // 'storyboard' | 'grid'
  const [exportingPng, setExportingPng] = useState(false);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  const rememberPrompts = useCallback((list) => {
    const clean = (list || []).filter(Boolean);
    if (clean.length === 0) return;
    usedPromptsRef.current = [...usedPromptsRef.current, ...clean].slice(-40);
  }, []);

  useEffect(() => {
    studioAudio.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    try {
      sessionStorage.setItem('fi_nickname', nickname);
    } catch {
      // ignore
    }
  }, [nickname]);

  useEffect(() => {
    const id = 'fold-and-ink-styles';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = STUDIO_CSS;
      document.head.appendChild(style);
    }
    return () => {
      if (soloTimerRef.current) clearTimeout(soloTimerRef.current);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // 1. Firebase Auth Initialization
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Auth skipped or failed (Solo Studio remains fully available):', err);
        if (active) setAuthReady(true);
      }
    };
    init();
    const unsub = onAuthStateChanged(auth, (u) => {
      if (active) {
        setAuthUser(u);
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // 2. Real-time Firestore Subscriptions (Room + Panels)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!authUser || !roomCode || isSolo) return;

    const unsubRoom = onSnapshot(
      getRoomDocRef(roomCode),
      (snap) => {
        if (!snap.exists()) {
          setRoomData(null);
          setRoomCode('');
          setPanelsMap({});
          setErrorMsg('That press room was closed or no longer exists.');
          return;
        }
        setRoomData(snap.data());
      },
      (err) => {
        console.error('Room snapshot error:', err);
        setErrorMsg('Lost connection to the room.');
      }
    );

    const unsubPanels = onSnapshot(
      getPanelsCollectionRef(),
      (snap) => {
        const prefix = `${roomCode.toUpperCase()}__`;
        const nextMap = {};
        snap.forEach((d) => {
          if (d.id.startsWith(prefix)) {
            const data = d.data();
            nextMap[`r${data.round}_c${data.comicIndex}`] = data;
          }
        });
        setPanelsMap(nextMap);
      },
      (err) => {
        console.error('Panels snapshot error:', err);
      }
    );

    return () => {
      unsubRoom();
      unsubPanels();
    };
  }, [authUser, roomCode, isSolo]);

  // ---------------------------------------------------------------------------
  // 3. Derived Round & Circular Assignment Values
  // ---------------------------------------------------------------------------
  const players = roomData?.players || [];
  const playerCount = players.length;
  const isHost = Boolean(roomData && roomData.hostId === playerId);
  const myIndex = players.findIndex((p) => p.id === playerId);
  const mePlayer = myIndex >= 0 ? players[myIndex] : null;
  const currentRound = roomData?.currentRound || 1;
  const comicsMeta = roomData?.comicsMeta || [];

  const myComicIndex = useMemo(() => {
    if (!roomData || roomData.status !== 'drawing' || myIndex < 0 || playerCount === 0) return -1;
    return (myIndex + currentRound - 1) % playerCount;
  }, [roomData, myIndex, playerCount, currentRound]);

  const myComicMeta = myComicIndex >= 0 ? comicsMeta[myComicIndex] || null : null;
  const hasSubmittedThisRound = Boolean(
    myComicIndex >= 0 && panelsMap[`r${currentRound}_c${myComicIndex}`]
  );

  const previousPanel = useMemo(() => {
    if (myComicIndex < 0 || currentRound <= 1) return null;
    return panelsMap[`r${currentRound - 1}_c${myComicIndex}`] || null;
  }, [myComicIndex, currentRound, panelsMap]);

  const blindPeekSide = useMemo(() => {
    if (roomData?.settings?.passingMode !== 'blind' || currentRound <= 1 || myComicIndex < 0) return null;
    const sides = ['left', 'right', 'top', 'bottom'];
    return sides[(myComicIndex * 3 + currentRound * 5) % sides.length];
  }, [roomData?.settings?.passingMode, currentRound, myComicIndex]);

  const activeChaosSlip = useMemo(() => {
    if (!roomData?.settings?.chaosSlips || myComicIndex < 0) return null;
    // Give chaos slip consistently per comic + round
    const idx = (myComicIndex * 7 + currentRound * 3) % CHAOS_SLIPS.length;
    return CHAOS_SLIPS[idx];
  }, [roomData?.settings?.chaosSlips, myComicIndex, currentRound]);

  const totalDoneCount = useMemo(() => {
    if (!roomData || roomData.status !== 'drawing') return 0;
    return Array.from({ length: playerCount }).filter((_, c) => Boolean(panelsMap[`r${currentRound}_c${c}`])).length;
  }, [roomData, playerCount, panelsMap, currentRound]);

  // ---------------------------------------------------------------------------
  // 4. Canvas Initialization & Round Reset
  // ---------------------------------------------------------------------------
  const initBlankCanvas = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, c.width, c.height);
    const snap = ctx.getImageData(0, 0, c.width, c.height);
    historyRef.current = [snap];
    setHistoryLen(1);
  }, []);

  useEffect(() => {
    if (roomData?.status === 'drawing') {
      const roundChanged = lastRoundRef.current !== currentRound;
      if (roundChanged) {
        const isNext = lastRoundRef.current > 0;
        lastRoundRef.current = currentRound;
        setOverlays([]);
        setSelectedOverlayId(null);
        setTool('pen');
        setSubmittingPanel(false);
        setShowPassedStamp(false);
        setPromptLoading(false);
        autoSubmitRef.current = '';
        if (isNext) {
          setShowRoundBanner(true);
          const t = setTimeout(() => setShowRoundBanner(false), 1250);
          requestAnimationFrame(() => initBlankCanvas());
          return () => clearTimeout(t);
        }
      }
      if (!hasSubmittedThisRound) {
        requestAnimationFrame(() => initBlankCanvas());
      }
    } else {
      lastRoundRef.current = 0;
      setShowRoundBanner(false);
      setShowPassedStamp(false);
      setPromptLoading(false);
    }
  }, [roomData?.status, currentRound, hasSubmittedThisRound, initBlankCanvas]);

  // ---------------------------------------------------------------------------
  // 5. Bake Drawing + Overlays & Submit Panel
  // ---------------------------------------------------------------------------
  const bakeCanvasDataUrl = useCallback(() => {
    const src = canvasRef.current;
    if (!src) {
      return createBlankFallbackDataUrl(mePlayer?.name || nickname || 'Artist');
    }
    const out = document.createElement('canvas');
    out.width = CANVAS_WIDTH;
    out.height = CANVAS_HEIGHT;
    const ctx = out.getContext('2d');

    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.drawImage(src, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    overlays.forEach((ov) => {
      const cleanText = (ov.text || '').trim();
      if (!cleanText) return;
      const x = ov.x * CANVAS_WIDTH;
      const y = ov.y * CANVAS_HEIGHT;

      ctx.save();
      if (ov.type === 'sfx') {
        ctx.translate(x + 48, y + 18);
        ctx.rotate(-0.12);
        ctx.font = '800 28px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#1F211E';
        ctx.strokeText(cleanText, 0, 0);
        ctx.fillStyle = ov.color || '#C92C6D';
        ctx.fillText(cleanText, 0, 0);
        ctx.restore();
        return;
      }

      const maxWidth = 190;
      ctx.font =
        ov.type === 'caption'
          ? '700 13px "JetBrains Mono", monospace'
          : '700 14px "Space Grotesk", system-ui, sans-serif';
      const lines = wrapCanvasText(ctx, cleanText, maxWidth - 22);
      const lineH = 18;
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 52);
      const boxW = Math.min(maxWidth, maxLineW + 24);
      const boxH = lines.length * lineH + 16;

      ctx.strokeStyle = '#1F211E';
      ctx.lineWidth = 2.5;

      if (ov.type === 'caption') {
        ctx.fillStyle = '#1F211E';
        ctx.fillRect(x + 3, y + 3, boxW, boxH);
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(x, y, boxW, boxH);
        ctx.strokeRect(x, y, boxW, boxH);
      } else {
        ctx.fillStyle = '#1F211E';
        drawRoundRectPath(ctx, x + 2, y + 2, boxW, boxH, 11);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        drawRoundRectPath(ctx, x, y, boxW, boxH, 11);
        ctx.fill();
        ctx.stroke();

        const tx = ov.tailSide === 'right' ? x + boxW - 22 : x + 22;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(tx - 8, y + boxH - 2);
        ctx.lineTo(tx + (ov.tailSide === 'right' ? 8 : -8), y + boxH + 11);
        ctx.lineTo(tx + 8, y + boxH - 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tx - 8, y + boxH - 1);
        ctx.lineTo(tx + (ov.tailSide === 'right' ? 8 : -8), y + boxH + 11);
        ctx.lineTo(tx + 8, y + boxH - 1);
        ctx.stroke();
      }

      ctx.fillStyle = '#1F211E';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + boxW / 2, y + 9 + idx * lineH + lineH / 2 - 1);
      });
      ctx.restore();
    });

    return exportCompressedCanvas(out);
  }, [overlays, mePlayer?.name, nickname]);

  const submitCurrentPanel = useCallback(
    async (isAuto = false) => {
      if ((!isSolo && !authUser) || !roomData || myComicIndex < 0 || hasSubmittedThisRound || submittingPanel) return;
      setSubmittingPanel(true);
      studioAudio.playStamp();
      setShowPassedStamp(true);
      if (isAuto) {
        showToast(isSolo ? 'Time is up! Saving your panel!' : 'Time is up! Sending your panel!');
      }

      if (isSolo) {
        const imageData = bakeCanvasDataUrl();
        const beat = PANEL_BEATS[currentRound] || PANEL_BEATS[1];
        const roundToFinish = currentRound;
        const panelDoc = {
          roomCode: 'SOLO',
          comicIndex: 0,
          round: roundToFinish,
          authorId: playerId,
          authorName: mePlayer?.name || nickname.trim() || 'Solo Artist',
          beatLabel: beat.label,
          promptText: myComicMeta?.prompt || '',
          imageData,
          createdAt: Date.now(),
        };
        if (soloTimerRef.current) clearTimeout(soloTimerRef.current);
        soloTimerRef.current = setTimeout(() => {
          soloTimerRef.current = null;
          setPanelsMap((prev) => ({ ...prev, [`r${roundToFinish}_c0`]: panelDoc }));
          setRoomData((prev) => {
            if (!prev || prev.status !== 'drawing' || prev.currentRound !== roundToFinish) return prev;
            if (roundToFinish < 4) {
              const durSec = prev.settings?.timerSeconds ?? 0;
              return {
                ...prev,
                currentRound: roundToFinish + 1,
                roundEndsAt: durSec > 0 ? Date.now() + durSec * 1000 + 1500 : null,
                updatedAt: Date.now(),
              };
            }
            return {
              ...prev,
              status: 'reveal',
              roundEndsAt: null,
              revealState: { comicIndex: 0, panelsRevealed: 1 },
              updatedAt: Date.now(),
            };
          });
          setShowPassedStamp(false);
          setSubmittingPanel(false);
        }, 600);
        return;
      }

      try {
        const imageData = bakeCanvasDataUrl();
        const beat = PANEL_BEATS[currentRound] || PANEL_BEATS[1];
        const pRef = getPanelDocRef(roomCode, currentRound, myComicIndex);
        await setDoc(pRef, {
          roomCode: roomCode.toUpperCase(),
          comicIndex: myComicIndex,
          round: currentRound,
          authorId: playerId,
          authorName: mePlayer?.name || nickname.trim() || 'Artist',
          beatLabel: beat.label,
          promptText: myComicMeta?.prompt || '',
          imageData,
          createdAt: Date.now(),
        });
      } catch (err) {
        console.error('Panel submit error:', err);
        showToast('Could not save panel. Try again.');
        setShowPassedStamp(false);
        setSubmittingPanel(false);
      }
    },
    [
      isSolo,
      authUser,
      roomData,
      myComicIndex,
      hasSubmittedThisRound,
      submittingPanel,
      bakeCanvasDataUrl,
      currentRound,
      roomCode,
      playerId,
      mePlayer?.name,
      nickname,
      myComicMeta?.prompt,
      showToast,
    ]
  );

  // Safe atomic round advancement + 3.5s grace period AFK fallback
  const advanceRoundIfReady = useCallback(
    async (force = false) => {
      if (isSolo || !authUser || !roomData || roomData.status !== 'drawing' || !roomCode) return;
      const round = roomData.currentRound;
      const count = players.length;
      if (count === 0) return;

      const missingComics = [];
      for (let c = 0; c < count; c++) {
        if (!panelsMap[`r${round}_c${c}`]) missingComics.push(c);
      }

      if (force && missingComics.length > 0) {
        for (const c of missingComics) {
          const ownerIdx = (c - (round - 1) + count * 4) % count;
          const fallbackArtist = players[ownerIdx]?.name || 'Artist';
          try {
            await setDoc(getPanelDocRef(roomCode, round, c), {
              roomCode: roomCode.toUpperCase(),
              comicIndex: c,
              round,
              authorId: players[ownerIdx]?.id || 'timeout',
              authorName: fallbackArtist,
              beatLabel: (PANEL_BEATS[round] || PANEL_BEATS[1]).label,
              promptText: roomData.comicsMeta?.[c]?.prompt || '',
              imageData: createBlankFallbackDataUrl(fallbackArtist),
              createdAt: Date.now(),
            });
          } catch {
            // ignore race
          }
        }
      }

      if (missingComics.length > 0 && !force) return;

      try {
        await runTransaction(db, async (tx) => {
          const rRef = getRoomDocRef(roomCode);
          const snap = await tx.get(rRef);
          if (!snap.exists()) return;
          const latest = snap.data();
          if (latest.status !== 'drawing' || latest.currentRound !== round) return;
          if (round < 4) {
            const durSec = latest.settings?.timerSeconds ?? 60;
            tx.update(rRef, {
              currentRound: round + 1,
              roundEndsAt: durSec > 0 ? Date.now() + durSec * 1000 + 1500 : null,
              updatedAt: Date.now(),
            });
          } else {
            tx.update(rRef, {
              status: 'reveal',
              roundEndsAt: null,
              revealState: { comicIndex: 0, panelsRevealed: 1 },
              updatedAt: Date.now(),
            });
          }
        });
      } catch (err) {
        console.error('Advance round tx error:', err);
      }
    },
    [isSolo, authUser, roomData, roomCode, players, panelsMap]
  );

  useEffect(() => {
    if (isSolo || !roomData || roomData.status !== 'drawing') return;
    const count = players.length;
    if (count === 0) return;

    const allDone = Array.from({ length: count }).every((_, c) => Boolean(panelsMap[`r${currentRound}_c${c}`]));
    if (allDone && isHost) {
      advanceRoundIfReady(false);
    }
  }, [isSolo, roomData, players.length, panelsMap, currentRound, isHost, advanceRoundIfReady]);

  // Live Synchronized Countdown Timer
  useEffect(() => {
    if (!roomData || roomData.status !== 'drawing') return;
    if (!roomData.roundEndsAt) {
      setSecondsLeft(0);
      return;
    }

    const tick = () => {
      const rem = (roomData.roundEndsAt - Date.now()) / 1000;
      setSecondsLeft(Math.max(0, rem));

      const key = `${roomCode}_r${currentRound}`;
      if (rem <= 0 && !hasSubmittedThisRound && autoSubmitRef.current !== key) {
        autoSubmitRef.current = key;
        submitCurrentPanel(true);
      }

      // 3.5s grace period fallback by host
      if (rem <= -3.5 && isHost && !isSolo) {
        advanceRoundIfReady(true);
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [isSolo, roomData, roomCode, currentRound, hasSubmittedThisRound, isHost, submitCurrentPanel, advanceRoundIfReady]);

  // ---------------------------------------------------------------------------
  // 6. Room Management Actions
  // ---------------------------------------------------------------------------
  const handleStartSolo = () => {
    const clean = nickname.trim().slice(0, 18) || 'Player 1';
    studioAudio.playStamp();
    setErrorMsg('');
    sessionTokenRef.current += 1;
    setPromptLoading(false);
    if (soloTimerRef.current) {
      clearTimeout(soloTimerRef.current);
      soloTimerRef.current = null;
    }
    const now = Date.now();
    setIsSolo(true);
    setPanelsMap({});
    setRoomCode('SOLO');
    setRevealLayout('storyboard');
    setRoomData({
      code: 'SOLO',
      hostId: playerId,
      status: 'lobby',
      currentRound: 1,
      roundEndsAt: null,
      settings: {
        timerSeconds: 0, // Untimed by default for relaxed solo drawing
        passingMode: 'classic', // 'classic' | 'blind'
        chaosSlips: false,
        categoryId: 'all', // 'all' or one of the 20 category IDs
        aiPrompts: true, // Fresh AI-generated Panel 1 prompts
      },
      players: [{ id: playerId, name: clean, color: avatarInk, joinedAt: now }],
      comicsMeta: [],
      issueTitles: {},
      recentReactions: [],
      revealState: { comicIndex: 0, panelsRevealed: 1 },
      updatedAt: now,
    });
  };

  const handleCreateRoom = async () => {
    const clean = nickname.trim().slice(0, 18);
    if (!clean) {
      setErrorMsg('Please enter your name first.');
      return;
    }
    if (!authUser) {
      setErrorMsg('Still connecting — try again or tap Play Solo!');
      return;
    }
    studioAudio.playStamp();
    setErrorMsg('');
    sessionTokenRef.current += 1;
    setPromptLoading(false);
    setBusyAction(true);
    try {
      let code = generateRoomCode();
      const existing = await getDoc(getRoomDocRef(code));
      if (existing.exists()) code = generateRoomCode();

      const now = Date.now();
      const newRoom = {
        code,
        hostId: playerId,
        status: 'lobby',
        currentRound: 1,
        roundEndsAt: null,
        settings: {
          timerSeconds: 60,
          passingMode: 'classic',
          chaosSlips: false,
          categoryId: 'all',
          aiPrompts: true,
        },
        players: [{ id: playerId, name: clean, color: avatarInk, joinedAt: now }],
        comicsMeta: [],
        issueTitles: {},
        recentReactions: [],
        revealState: { comicIndex: 0, panelsRevealed: 1 },
        updatedAt: now,
      };
      await setDoc(getRoomDocRef(code), newRoom);
      setIsSolo(false);
      setPanelsMap({});
      setRevealLayout('storyboard');
      setRoomCode(code);
      setRoomData(newRoom);
    } catch (err) {
      console.error('Create room error:', err);
      setErrorMsg('Could not create room. You can still play Solo!');
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e?.preventDefault();
    const clean = nickname.trim().slice(0, 18);
    const code = joinCodeInput.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (!clean) {
      setErrorMsg('Please enter an artist nickname first.');
      return;
    }
    if (code.length !== 4) {
      setErrorMsg('Press code must be exactly 4 letters.');
      return;
    }
    if (!authUser) {
      setErrorMsg('Still connecting to online rooms — please try again in a second.');
      return;
    }
    studioAudio.playClick();
    setErrorMsg('');
    setBusyAction(true);
    try {
      const rRef = getRoomDocRef(code);
      const snap = await getDoc(rRef);
      if (!snap.exists()) {
        setErrorMsg(`No room found for code "${code}".`);
        setBusyAction(false);
        return;
      }
      const data = snap.data();
      const existingIdx = (data.players || []).findIndex((p) => p.id === playerId);
      if (existingIdx < 0) {
        if (data.status !== 'lobby') {
          setErrorMsg('That issue is already on the press!');
          setBusyAction(false);
          return;
        }
        if ((data.players || []).length >= MAX_PLAYERS) {
          setErrorMsg(`Studio table is full (max ${MAX_PLAYERS} artists).`);
          setBusyAction(false);
          return;
        }
        await updateDoc(rRef, {
          players: [
            ...(data.players || []),
            { id: playerId, name: clean, color: avatarInk, joinedAt: Date.now() },
          ],
          updatedAt: Date.now(),
        });
      }
      setIsSolo(false);
      setPanelsMap({});
      setRevealLayout('storyboard');
      setRoomCode(code);
    } catch (err) {
      console.error('Join room error:', err);
      setErrorMsg('Could not join room. Check the code and try again.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveRoom = async () => {
    studioAudio.playClick();
    sessionTokenRef.current += 1;
    setPromptLoading(false);
    if (soloTimerRef.current) {
      clearTimeout(soloTimerRef.current);
      soloTimerRef.current = null;
    }
    if (isSolo || !roomCode || !roomData) {
      setIsSolo(false);
      setRoomCode('');
      setRoomData(null);
      setPanelsMap({});
      setErrorMsg('');
      return;
    }
    const remaining = (roomData.players || []).filter((p) => p.id !== playerId);
    try {
      if (remaining.length === 0) {
        await deleteDoc(getRoomDocRef(roomCode));
      } else {
        await updateDoc(getRoomDocRef(roomCode), {
          players: remaining,
          hostId: roomData.hostId === playerId ? remaining[0].id : roomData.hostId,
          updatedAt: Date.now(),
        });
      }
    } catch (err) {
      console.error('Leave room error:', err);
    }
    setIsSolo(false);
    setRoomCode('');
    setRoomData(null);
    setPanelsMap({});
    setErrorMsg('');
  };

  const handleUpdateSettings = async (patch) => {
    if (!isHost || !roomCode || !roomData) return;
    studioAudio.playClick();
    if (isSolo) {
      setRoomData((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, ...patch }, updatedAt: Date.now() } : prev
      );
      return;
    }
    try {
      await updateDoc(getRoomDocRef(roomCode), {
        settings: { ...roomData.settings, ...patch },
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error('Settings update error:', err);
    }
  };

  const handleStartPress = async () => {
    if (!isHost || !roomData || players.length < (isSolo ? 1 : 2)) return;
    studioAudio.playStamp();
    setBusyAction(true);

    const startToken = sessionTokenRef.current;
    const targetRoomCode = roomCode;
    const categoryId = roomData.settings?.categoryId || 'all';
    const useAi = roomData.settings?.aiPrompts !== false;
    const pool = getPromptsForCategory(categoryId);
    const shuffledFallback = [...pool].sort(() => Math.random() - 0.5);

    let aiList = [];
    if (useAi) {
      aiList = await fetchAiPrompts({
        categoryId,
        count: players.length,
        excludePrompts: usedPromptsRef.current,
      });
      // Abort cleanly if the user left or reset while waiting
      if (sessionTokenRef.current !== startToken) {
        setBusyAction(false);
        return;
      }
      if (aiList.length === 0) {
        showToast('AI unavailable — using built-in prompts.');
      }
    }

    let fallbackIdx = 0;
    const comicsMeta = players.map((p, idx) => {
      const freshPrompt = aiList[idx];
      if (freshPrompt) {
        return {
          index: idx,
          ownerId: p.id,
          ownerName: p.name,
          prompt: freshPrompt,
          isAi: true,
        };
      }
      const fallbackPrompt = shuffledFallback[fallbackIdx % shuffledFallback.length];
      fallbackIdx += 1;
      return {
        index: idx,
        ownerId: p.id,
        ownerName: p.name,
        prompt: fallbackPrompt,
        isAi: false,
      };
    });

    rememberPrompts(comicsMeta.map((m) => m.prompt));

    const durSec = roomData.settings?.timerSeconds ?? (isSolo ? 0 : 60);

    if (isSolo) {
      setPanelsMap({});
      setRevealLayout('storyboard');
      setRoomData((prev) => ({
        ...prev,
        status: 'drawing',
        currentRound: 1,
        roundEndsAt: durSec > 0 ? Date.now() + durSec * 1000 : null,
        comicsMeta,
        issueTitles: {},
        recentReactions: [],
        revealState: { comicIndex: 0, panelsRevealed: 1 },
        updatedAt: Date.now(),
      }));
      setBusyAction(false);
      return;
    }

    try {
      await updateDoc(getRoomDocRef(targetRoomCode), {
        status: 'drawing',
        currentRound: 1,
        roundEndsAt: durSec > 0 ? Date.now() + durSec * 1000 : null,
        comicsMeta,
        issueTitles: {},
        recentReactions: [],
        revealState: { comicIndex: 0, panelsRevealed: 1 },
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error('Start press error:', err);
      showToast('Could not start the game.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleShuffleMyPrompt = async () => {
    if (currentRound !== 1 || myComicIndex < 0 || !roomData || promptLoading) return;
    studioAudio.playClick();

    const reqId = ++promptReqIdRef.current;
    const startToken = sessionTokenRef.current;
    const targetRoomCode = roomCode;
    const targetComicIdx = myComicIndex;
    const targetSolo = isSolo;
    const categoryId = roomData.settings?.categoryId || 'all';
    const useAi = roomData.settings?.aiPrompts !== false;
    const currentPrompt = roomData.comicsMeta?.[targetComicIdx]?.prompt;
    const excludePrompts = currentPrompt
      ? [...usedPromptsRef.current, currentPrompt]
      : [...usedPromptsRef.current];

    let nextPrompt = '';
    let nextIsAi = false;

    if (useAi) {
      setPromptLoading(true);
      try {
        const aiList = await fetchAiPrompts({
          categoryId,
          count: 1,
          excludePrompts,
        });
        if (sessionTokenRef.current !== startToken || promptReqIdRef.current !== reqId) {
          return;
        }
        if (aiList.length > 0) {
          nextPrompt = aiList[0];
          nextIsAi = true;
        } else {
          showToast('AI unavailable — picked a built-in prompt.');
        }
      } finally {
        if (sessionTokenRef.current === startToken && promptReqIdRef.current === reqId) {
          setPromptLoading(false);
        }
      }
    }

    if (!nextPrompt) {
      const pool = getPromptsForCategory(categoryId);
      const filtered = pool.length > 1 ? pool.filter((p) => p !== currentPrompt) : pool;
      nextPrompt = filtered[Math.floor(Math.random() * filtered.length)];
      nextIsAi = false;
    }

    rememberPrompts([nextPrompt]);

    if (targetSolo) {
      setRoomData((prev) => {
        if (!prev || prev.status !== 'drawing' || prev.currentRound !== 1) return prev;
        const updatedMeta = (prev.comicsMeta || []).map((m, idx) =>
          idx === targetComicIdx ? { ...m, prompt: nextPrompt, isAi: nextIsAi } : m
        );
        return { ...prev, comicsMeta: updatedMeta, updatedAt: Date.now() };
      });
      return;
    }

    // Use a transaction so simultaneous "New Prompt" clicks in multiplayer never overwrite each other
    try {
      await runTransaction(db, async (tx) => {
        const rRef = getRoomDocRef(targetRoomCode);
        const snap = await tx.get(rRef);
        if (!snap.exists()) return;
        const latest = snap.data();
        if (latest.status !== 'drawing' || latest.currentRound !== 1) return;
        const updatedMeta = (latest.comicsMeta || []).map((m, idx) =>
          idx === targetComicIdx ? { ...m, prompt: nextPrompt, isAi: nextIsAi } : m
        );
        tx.update(rRef, { comicsMeta: updatedMeta, updatedAt: Date.now() });
      });
    } catch {
      showToast('Could not update prompt. Try again.');
    }
  };

  const handleBackToLobby = async () => {
    if (!isHost || !roomCode) return;
    studioAudio.playClick();
    sessionTokenRef.current += 1;
    setPromptLoading(false);
    if (soloTimerRef.current) {
      clearTimeout(soloTimerRef.current);
      soloTimerRef.current = null;
    }
    if (isSolo) {
      setPanelsMap({});
      setRevealLayout('storyboard');
      setRoomData((prev) =>
        prev
          ? {
              ...prev,
              status: 'lobby',
              currentRound: 1,
              roundEndsAt: null,
              comicsMeta: [],
              issueTitles: {},
              recentReactions: [],
              revealState: { comicIndex: 0, panelsRevealed: 1 },
              updatedAt: Date.now(),
            }
          : prev
      );
      return;
    }
    setBusyAction(true);
    try {
      const snap = await getDocs(getPanelsCollectionRef());
      const prefix = `${roomCode.toUpperCase()}__`;
      const deletions = [];
      snap.forEach((d) => {
        if (d.id.startsWith(prefix)) deletions.push(deleteDoc(d.ref));
      });
      await Promise.all(deletions);

      await updateDoc(getRoomDocRef(roomCode), {
        status: 'lobby',
        currentRound: 1,
        roundEndsAt: null,
        comicsMeta: [],
        issueTitles: {},
        recentReactions: [],
        revealState: { comicIndex: 0, panelsRevealed: 1 },
        updatedAt: Date.now(),
      });
    } catch (err) {
      console.error('Back to lobby error:', err);
      showToast('Could not reset press room.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    studioAudio.playClick();
    try {
      navigator.clipboard?.writeText(roomCode).catch(() => {});
    } catch {
      // ignore
    }
    setCopiedType('code');
    showToast(`Copied code: ${roomCode}`);
    setTimeout(() => setCopiedType((p) => (p === 'code' ? '' : p)), 1800);
  };

  const handleCopyInviteLink = () => {
    if (!roomCode) return;
    studioAudio.playClick();
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      navigator.clipboard?.writeText(url.toString()).catch(() => {});
    } catch {
      // ignore
    }
    setCopiedType('link');
    showToast('Invite link copied!');
    setTimeout(() => setCopiedType((p) => (p === 'link' ? '' : p)), 1800);
  };

  const handleSendReaction = async (stamp) => {
    if (!roomCode || !roomData) return;
    studioAudio.playStamp();
    const newR = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: stamp.label,
      color: stamp.color,
      by: mePlayer?.name || 'Artist',
    };
    const nextList = [...(roomData.recentReactions || []).slice(-6), newR];
    if (isSolo) {
      setRoomData((prev) => (prev ? { ...prev, recentReactions: nextList } : prev));
      return;
    }
    try {
      await updateDoc(getRoomDocRef(roomCode), { recentReactions: nextList });
    } catch {
      // ignore
    }
  };

  const handleSaveIssueTitle = async (comicIdx, value) => {
    if (!roomCode || !roomData) return;
    const nextTitles = { ...(roomData.issueTitles || {}), [comicIdx]: value.slice(0, 48) };
    if (isSolo) {
      setRoomData((prev) => (prev ? { ...prev, issueTitles: nextTitles } : prev));
      return;
    }
    try {
      await updateDoc(getRoomDocRef(roomCode), { issueTitles: nextTitles });
    } catch {
      // ignore
    }
  };

  const updateReveal = async (patch) => {
    if (!isHost || !roomCode || !roomData) return;
    studioAudio.playClick();
    const currentReveal = roomData.revealState || { comicIndex: 0, panelsRevealed: 1 };
    if (isSolo) {
      setRoomData((prev) =>
        prev
          ? {
              ...prev,
              revealState: { ...(prev.revealState || { comicIndex: 0, panelsRevealed: 1 }), ...patch },
              updatedAt: Date.now(),
            }
          : prev
      );
      return;
    }
    try {
      await updateDoc(getRoomDocRef(roomCode), {
        revealState: { ...currentReveal, ...patch },
        updatedAt: Date.now(),
      });
    } catch {
      // ignore
    }
  };

  // ---------------------------------------------------------------------------
  // 7. Canvas Drawing (Ink Pen, Screentone Hatch, Speed Lines, Eraser)
  // ---------------------------------------------------------------------------
  const getCanvasPt = (e) => {
    const c = canvasRef.current;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  };

  const pushHistory = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const snap = ctx.getImageData(0, 0, c.width, c.height);
    historyRef.current = [...historyRef.current.slice(-24), snap];
    setHistoryLen(historyRef.current.length);
  };

  const handleCanvasDown = (e) => {
    if (hasSubmittedThisRound || submittingPanel) return;
    e.preventDefault();
    setSelectedOverlayId(null);
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const pt = getCanvasPt(e);
    drawingRef.current = true;
    lastPtRef.current = pt;

    const strokeStyle =
      tool === 'eraser'
        ? '#FBF7EE'
        : tool === 'hatch'
        ? createHatchPattern(ctx, brushColor) || brushColor
        : brushColor;

    const lw = tool === 'hatch' ? Math.max(18, brushSize * 2.5) : brushSize;
    ctx.strokeStyle = strokeStyle;
    ctx.fillStyle = strokeStyle;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, lw / 2, 0, Math.PI * 2);
    ctx.fill();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleCanvasMove = (e) => {
    if (!drawingRef.current || hasSubmittedThisRound || submittingPanel) return;
    e.preventDefault();
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    const pt = getCanvasPt(e);

    const strokeStyle =
      tool === 'eraser'
        ? '#FBF7EE'
        : tool === 'hatch'
        ? createHatchPattern(ctx, brushColor) || brushColor
        : brushColor;

    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = tool === 'hatch' ? Math.max(18, brushSize * 2.5) : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handleCanvasUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    pushHistory();
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1 || hasSubmittedThisRound || submittingPanel) return;
    studioAudio.playClick();
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    canvasRef.current?.getContext('2d').putImageData(prev, 0, 0);
    setHistoryLen(historyRef.current.length);
  };

  const handleClearCanvas = () => {
    const c = canvasRef.current;
    if (!c || hasSubmittedThisRound || submittingPanel) return;
    studioAudio.playClick();
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FBF7EE';
    ctx.fillRect(0, 0, c.width, c.height);
    pushHistory();
  };

  const handleStampSpeedLines = () => {
    const c = canvasRef.current;
    if (!c || hasSubmittedThisRound || submittingPanel) return;
    studioAudio.playStamp();
    const ctx = c.getContext('2d');
    const cx = c.width / 2;
    const cy = c.height / 2;
    ctx.save();
    ctx.strokeStyle = brushColor === '#FBF7EE' ? '#1F211E' : brushColor;
    ctx.lineCap = 'round';
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      const innerR = 135 + Math.random() * 55;
      const outerR = Math.max(c.width, c.height);
      ctx.lineWidth = 1.5 + Math.random() * 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      ctx.stroke();
    }
    ctx.restore();
    pushHistory();
  };

  // Overlay Management (Speech Bubbles, Narrator Captions, SFX Stamps)
  const addOverlay = (type, presetText) => {
    if (hasSubmittedThisRound || submittingPanel) return;
    studioAudio.playClick();
    const id = `ov_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const ov = {
      id,
      type,
      text: presetText || (type === 'caption' ? 'MEANWHILE...' : type === 'sfx' ? 'WHOOSH!' : 'Whoa!'),
      x: type === 'caption' ? 0.04 : type === 'sfx' ? 0.6 : 0.3,
      y: type === 'caption' ? 0.05 : type === 'sfx' ? 0.1 : 0.14,
      tailSide: 'left',
      color: type === 'sfx' ? brushColor : '#1F211E',
    };
    setOverlays((prev) => [...prev, ov]);
    setSelectedOverlayId(id);
  };

  const handleOverlayDown = (e, ov) => {
    if (hasSubmittedThisRound || submittingPanel) return;
    e.stopPropagation();
    setSelectedOverlayId(ov.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    dragOverlayRef.current = { id: ov.id, offX: px - ov.x, offY: py - ov.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleOverlayMove = (e) => {
    if (!dragOverlayRef.current) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const { id, offX, offY } = dragOverlayRef.current;
    const nx = Math.max(0.01, Math.min(0.72, px - offX));
    const ny = Math.max(0.01, Math.min(0.78, py - offY));
    setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, x: nx, y: ny } : o)));
  };

  const handleOverlayUp = () => {
    dragOverlayRef.current = null;
  };

  // ---------------------------------------------------------------------------
  // 8. Export High-Resolution 2×2 Zine PNG
  // ---------------------------------------------------------------------------
  // 8. Export High-Resolution 2×2 Comic PNG
  // ---------------------------------------------------------------------------
  const handleExportPng = async (comicIdx) => {
    const meta = comicsMeta[comicIdx];
    if (!meta) return;
    setExportingPng(true);
    studioAudio.playStamp();
    try {
      const issueNum = String(comicIdx + 1).padStart(2, '0');
      const customTitle = (roomData?.issueTitles?.[comicIdx] || '').trim() || `${meta.ownerName}'s Comic`;
      const categoryInfo = getCategoryInfo(roomData?.settings?.categoryId);
      const panelW = 560;
      const panelH = 420;
      const gutter = 28;
      const headerH = 128;
      const creditH = 38;
      const footerH = 48;
      const totalW = panelW * 2 + gutter * 3;
      const totalH = headerH + panelH * 2 + creditH * 2 + gutter * 3 + footerH;

      const out = document.createElement('canvas');
      out.width = totalW;
      out.height = totalH;
      const ctx = out.getContext('2d');

      // Cream sheet
      ctx.fillStyle = '#FBF7EE';
      ctx.fillRect(0, 0, totalW, totalH);
      ctx.strokeStyle = '#1F211E';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, totalW - 8, totalH - 8);

      // Header
      ctx.textAlign = 'center';
      ctx.fillStyle = '#284B9B';
      ctx.font = '800 46px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.fillText(customTitle, totalW / 2, 58);

      ctx.fillStyle = '#C92C6D';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText(`COMIC #${issueNum}  ·  ${categoryInfo.name.toUpperCase()}  ·  FOLD & INK`, totalW / 2, 86);

      ctx.fillStyle = '#57534E';
      ctx.font = '600 16px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(`Prompt: "${meta.prompt}"`, totalW / 2, 112);

      const slots = [
        { x: gutter, y: headerH + gutter },
        { x: gutter * 2 + panelW, y: headerH + gutter },
        { x: gutter, y: headerH + gutter * 2 + panelH + creditH },
        { x: gutter * 2 + panelW, y: headerH + gutter * 2 + panelH + creditH },
      ];

      for (let r = 1; r <= 4; r++) {
        const pDoc = panelsMap[`r${r}_c${comicIdx}`];
        const pos = slots[r - 1];
        const beat = PANEL_BEATS[r];

        ctx.fillStyle = '#1F211E';
        ctx.fillRect(pos.x + 5, pos.y + 5, panelW, panelH);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(pos.x, pos.y, panelW, panelH);

        if (pDoc?.imageData) {
          await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, pos.x, pos.y, panelW, panelH);
              resolve();
            };
            img.onerror = resolve;
            img.src = pDoc.imageData;
          });
        }

        ctx.strokeStyle = '#1F211E';
        ctx.lineWidth = 4;
        ctx.strokeRect(pos.x, pos.y, panelW, panelH);

        ctx.fillStyle = beat.color;
        ctx.fillRect(pos.x + 12, pos.y + 12, 92, 26);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(beat.code, pos.x + 58, pos.y + 30);

        ctx.fillStyle = '#1F211E';
        ctx.textAlign = 'left';
        ctx.font = '700 15px "Space Grotesk", system-ui, sans-serif';
        ctx.fillText(
          `${beat.label.toUpperCase()}  —  BY ${pDoc?.authorName || 'PLAYER'}`,
          pos.x + 2,
          pos.y + panelH + 25
        );
      }

      // Footer
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8C8577';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillText(
        isSolo
          ? 'SOLO MODE  ·  4-PANEL COMIC  ·  FOLD & INK'
          : `ROOM ${roomCode}  ·  4-PANEL COMIC  ·  FOLD & INK`,
        totalW / 2,
        totalH - 22
      );

      const link = document.createElement('a');
      link.download = isSolo
        ? `fold-and-ink-comic-${issueNum}-solo.png`
        : `fold-and-ink-comic-${issueNum}-${roomCode}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
      showToast('Saved comic as PNG!');
    } catch (err) {
      console.error('Export PNG error:', err);
      showToast('Could not save PNG.');
    } finally {
      setExportingPng(false);
    }
  };

  // ===========================================================================
  // SCREEN 1: HOME SCREEN
  // ===========================================================================
  if (!roomCode || !roomData) {
    return (
      <div className="min-h-screen fi-desk flex flex-col items-center justify-center p-4 sm:p-6">
        <MadeByCredit />
        {toastMsg && (
          <div className="fixed top-4 right-4 z-50 fi-paper px-4 py-2 fi-mono text-xs font-bold text-[#1F211E] fi-pop">
            {toastMsg}
          </div>
        )}

        <div className="w-full max-w-md fi-paper fi-paper-lined rounded-sm p-6 sm:p-8 space-y-6 fi-pop">
          <CropMarks />

          {/* Title & Badges */}
          <div className="text-center space-y-2 border-b-2 border-[#1F211E]/15 pb-5">
            <div className="flex items-center justify-center gap-2">
              <span className="fi-stamp text-[10px]" style={{ color: '#284B9B' }}>
                4 PANELS
              </span>
              <span className="fi-stamp text-[10px]" style={{ color: '#C92C6D' }}>
                20 CATEGORIES
              </span>
            </div>
            <h1 className="fi-title-font fi-title-shadow font-extrabold text-5xl sm:text-6xl leading-none text-[#284B9B]">
              FOLD <span className="text-[#C92C6D]">&amp;</span> INK
            </h1>
            <p className="fi-mono text-[11px] uppercase tracking-[0.2em] text-[#57534E]">
              Pass-Along Comic Game
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 bg-[#FFF0F6] border-2 border-[#C92C6D] rounded-[2px] flex items-start gap-2 text-xs font-bold text-[#A92059]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Player Name & Color */}
          <div className="space-y-3">
            <div>
              <label className="fi-mono text-[10px] font-bold uppercase tracking-widest text-[#57534E] block mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. InkWizard"
                className="w-full px-3.5 py-2.5 bg-white border-2 border-[#1F211E] rounded-[2px] text-sm font-bold text-[#1F211E] focus:outline-none focus:ring-2 focus:ring-[#284B9B]"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="fi-mono text-[10px] font-bold uppercase tracking-widest text-[#57534E]">
                Your Color
              </span>
              <div className="flex items-center gap-1.5">
                {AVATAR_INKS.slice(0, 6).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      studioAudio.playClick();
                      setAvatarInk(hex);
                    }}
                    className={`w-6 h-6 rounded-full border-2 border-[#1F211E] cursor-pointer transition ${
                      avatarInk === hex ? 'scale-125 ring-2 ring-[#284B9B]' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Main Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleCreateRoom}
              disabled={busyAction}
              className="fi-btn fi-btn-font w-full py-3 rounded-[3px] bg-[#C92C6D] text-white text-lg font-bold uppercase flex items-center justify-center gap-2 shadow-[3px_3px_0px_#284B9B] hover:bg-[#A92059]"
            >
              {busyAction ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stamp className="w-4 h-4" />}
              Create Room
            </button>

            <button
              type="button"
              onClick={handleStartSolo}
              disabled={busyAction}
              className="fi-btn fi-btn-font w-full py-2.5 rounded-[3px] bg-[#128C7E] text-white text-lg font-bold uppercase flex items-center justify-center gap-2 shadow-[3px_3px_0px_#284B9B] hover:bg-[#0D6E63]"
            >
              <PenTool className="w-4 h-4" />
              Play Solo
            </button>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-px flex-1 bg-[#1F211E]/20" />
              <span className="fi-mono text-[10px] uppercase tracking-widest text-[#8C8577]">Or Join Room</span>
              <div className="h-px flex-1 bg-[#1F211E]/20" />
            </div>

            <form onSubmit={handleJoinRoom} className="grid grid-cols-5 gap-2">
              <input
                type="text"
                maxLength={4}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                placeholder="CODE"
                className="col-span-3 fi-mono text-center text-lg font-bold tracking-[0.26em] uppercase px-3 py-2 bg-white border-2 border-[#1F211E] rounded-[2px] text-[#1F211E] focus:outline-none focus:ring-2 focus:ring-[#284B9B]"
              />
              <button
                type="submit"
                disabled={busyAction}
                className="col-span-2 fi-btn fi-btn-font rounded-[3px] bg-[#284B9B] text-white text-base font-bold uppercase hover:bg-[#1E3A7A]"
              >
                Join
              </button>
            </form>
          </div>

          {/* Footer Bar */}
          <div className="pt-2 border-t border-[#1F211E]/15 flex items-center justify-between text-[11px]">
            <span className="fi-mono text-[#8C8577]">
              {authReady && authUser ? 'Online Ready' : 'Solo Ready'}
            </span>
            <button
              type="button"
              onClick={() => setSoundOn((prev) => !prev)}
              className="fi-btn fi-btn-font px-2.5 py-1 rounded-[2px] bg-[#EEF2FF] text-[#284B9B] text-xs font-bold uppercase flex items-center gap-1 hover:bg-[#DCE4FF]"
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundOn ? 'Sound On' : 'Sound Off'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // SCREEN 2: LOBBY SCREEN
  // ===========================================================================
  if (roomData.status === 'lobby') {
    const s = roomData.settings || {};
    const activeCategoryId = s.categoryId || 'all';
    const activeCategoryInfo = getCategoryInfo(activeCategoryId);

    return (
      <div className="min-h-screen fi-desk p-4 sm:p-6 pb-10">
        <MadeByCredit />
        {toastMsg && (
          <div className="fixed top-4 right-4 z-50 fi-paper px-4 py-2 fi-mono text-xs font-bold text-[#1F211E] fi-pop">
            {toastMsg}
          </div>
        )}

        <div className="max-w-5xl mx-auto space-y-5 fi-pop">
          {/* Lobby Header Bar */}
          <div className="fi-paper rounded-sm p-4 flex flex-wrap items-center justify-between gap-3">
            <CropMarks />
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <div className="fi-mono text-[10px] font-bold uppercase tracking-widest text-[#8C8577]">
                  {isSolo ? 'Solo Studio' : 'Game Lobby'}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <h1 className="fi-title-font text-2xl sm:text-3xl text-[#284B9B]">
                    FOLD <span className="text-[#C92C6D]">&amp;</span> INK
                  </h1>
                  <span className="fi-stamp text-[10px]" style={{ color: isSolo ? '#128C7E' : '#C92C6D' }}>
                    {isSolo ? 'SOLO' : `ROOM ${roomCode}`}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isSolo && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="fi-btn fi-btn-font px-3.5 py-2 border border-[#284B9B]/40 rounded-[2px] bg-[#EEF2FF] text-[#284B9B] text-sm font-bold uppercase flex items-center gap-1.5 hover:bg-[#DCE4FF]"
                  >
                    {copiedType === 'code' ? (
                      <Check className="w-3.5 h-3.5 text-[#128C7E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Code
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="fi-btn fi-btn-font px-3.5 py-2 border border-[#284B9B]/40 rounded-[2px] bg-[#EEF2FF] text-[#284B9B] text-sm font-bold uppercase flex items-center gap-1.5 hover:bg-[#DCE4FF]"
                  >
                    {copiedType === 'link' ? (
                      <Check className="w-3.5 h-3.5 text-[#128C7E]" />
                    ) : (
                      <LinkIcon className="w-3.5 h-3.5" />
                    )}
                    Copy Link
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleLeaveRoom}
                className="fi-btn fi-btn-font px-3.5 py-2 rounded-[2px] border border-[#C92C6D]/50 bg-[#FFF0F6] text-[#C92C6D] text-sm font-bold uppercase flex items-center gap-1.5 hover:bg-[#FFE0EC]"
              >
                <LogOut className="w-3.5 h-3.5" /> Leave
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Players List */}
            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-[#E6DEC8] px-1">
                <span className="fi-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#D99B26]" />{' '}
                  {isSolo ? 'Solo Setup' : `Players (${players.length}/${MAX_PLAYERS})`}
                </span>
                <span className="fi-mono text-[10px] uppercase tracking-wider text-[#8C8577]">
                  {isSolo ? '4 Panels' : '4+ Players Best'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {players.map((p, idx) => (
                  <div key={p.id} className="fi-paper rounded-sm p-4 flex items-center justify-between gap-3">
                    <CropMarks />
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-full border-2 border-[#1F211E] flex items-center justify-center text-white font-bold text-sm shrink-0"
                        style={{ backgroundColor: p.color || AVATAR_INKS[idx % AVATAR_INKS.length] }}
                      >
                        {(p.name || '?')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1F211E] truncate">
                          {p.name}
                          {p.id === playerId && (
                            <span className="ml-1.5 fi-mono text-[10px] text-[#8C8577]">(you)</span>
                          )}
                        </div>
                        <div className="fi-mono text-[10px] uppercase text-[#8C8577]">
                          {p.id === roomData.hostId ? 'Host' : `Player #${idx + 1}`}
                        </div>
                      </div>
                    </div>
                    {p.id === roomData.hostId && (
                      <span className="fi-stamp text-[9px] shrink-0" style={{ color: '#284B9B' }}>
                        HOST
                      </span>
                    )}
                  </div>
                ))}

                {isSolo && (
                  <div className="fi-paper fi-paper-lined rounded-sm p-4 space-y-1.5 sm:col-span-2">
                    <CropMarks />
                    <div className="fi-mono text-[10px] font-bold uppercase tracking-widest text-[#128C7E]">
                      How It Works
                    </div>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      Pick a category below, then draw all 4 panels one by one. Each time you only see your last
                      panel (or half of it in Half Peek mode!). Add bubbles, sound words, and save your comic.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Game Settings Card */}
            <div className="md:col-span-5 fi-paper rounded-sm p-5 space-y-4 h-fit">
              <CropMarks />
              <div className="flex items-center justify-between border-b border-[#1F211E]/15 pb-3">
                <h2 className="fi-mono text-xs font-bold uppercase tracking-widest text-[#284B9B]">
                  Game Settings
                </h2>
                {!isHost && (
                  <span className="fi-mono text-[10px] text-[#8C8577]">Host picks</span>
                )}
              </div>

              {/* Timer Selector */}
              <div className="space-y-2">
                <div className="fi-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Timer
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TIMER_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleUpdateSettings({ timerSeconds: opt.value })}
                      className={`fi-btn fi-btn-font px-3 py-1.5 rounded-[2px] text-sm font-bold uppercase ${
                        s.timerSeconds === opt.value
                          ? 'bg-[#284B9B] text-white'
                          : 'bg-[#EEF2FF] text-[#284B9B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* See Last Panel Mode */}
              <div className="space-y-2">
                <div className="fi-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" /> See Last Panel
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'classic', label: 'Full Panel' },
                    { id: 'blind', label: 'Half Peek' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleUpdateSettings({ passingMode: m.id })}
                      className={`fi-btn fi-btn-font py-2 rounded-[2px] text-sm font-bold uppercase ${
                        (s.passingMode || 'classic') === m.id
                          ? 'bg-[#128C7E] text-white'
                          : 'bg-white text-[#1F211E]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bonus Twist Toggle */}
              <button
                type="button"
                disabled={!isHost}
                onClick={() => handleUpdateSettings({ chaosSlips: !s.chaosSlips })}
                className={`w-full text-left p-3 rounded-[2px] border-2 border-[#1F211E] flex items-center justify-between gap-2 transition ${
                  s.chaosSlips ? 'bg-[#FFF0F6]' : 'bg-white'
                } ${isHost ? 'cursor-pointer hover:bg-[#FFF7FA]' : 'cursor-default'}`}
              >
                <div className="flex items-start gap-2">
                  <Zap className="w-4 h-4 shrink-0 mt-0.5 text-[#C92C6D]" />
                  <div>
                    <div className="fi-btn-font text-sm font-bold uppercase text-[#1F211E]">Bonus Twist</div>
                    <div className="text-[11px] text-[#57534E]">Fun random rule on each panel.</div>
                  </div>
                </div>
                <span
                  className={`fi-mono px-2 py-0.5 text-[10px] font-bold rounded-[2px] border border-[#1F211E] ${
                    s.chaosSlips ? 'bg-[#C92C6D] text-white' : 'bg-[#EEF2FF] text-[#57534E]'
                  }`}
                >
                  {s.chaosSlips ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Fresh AI Prompts Toggle */}
              <button
                type="button"
                disabled={!isHost}
                onClick={() => handleUpdateSettings({ aiPrompts: !(s.aiPrompts !== false) })}
                className={`w-full text-left p-3 rounded-[2px] border-2 border-[#1F211E] flex items-center justify-between gap-2 transition ${
                  s.aiPrompts !== false ? 'bg-[#EEF2FF]' : 'bg-white'
                } ${isHost ? 'cursor-pointer hover:bg-[#DCE4FF]' : 'cursor-default'}`}
              >
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#284B9B]" />
                  <div>
                    <div className="fi-btn-font text-sm font-bold uppercase text-[#1F211E]">Fresh AI Prompts</div>
                    <div className="text-[11px] text-[#57534E]">Brand-new prompts for the picked category.</div>
                  </div>
                </div>
                <span
                  className={`fi-mono px-2 py-0.5 text-[10px] font-bold rounded-[2px] border border-[#1F211E] ${
                    s.aiPrompts !== false ? 'bg-[#284B9B] text-white' : 'bg-[#EEF2FF] text-[#57534E]'
                  }`}
                >
                  {s.aiPrompts !== false ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Active Category Summary + Start Button */}
              <div className="pt-1 border-t border-[#1F211E]/15 flex items-center justify-between text-xs">
                <span className="fi-mono text-[10px] uppercase text-[#57534E]">Category</span>
                <span className="fi-btn-font text-sm font-bold uppercase text-[#C92C6D]">
                  {activeCategoryInfo.emoji} {activeCategoryInfo.name}
                </span>
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={players.length < (isSolo ? 1 : 2) || busyAction}
                  onClick={handleStartPress}
                  className={`fi-btn fi-btn-font w-full py-3.5 rounded-[3px] text-white text-lg font-bold uppercase flex items-center justify-center gap-2 shadow-[3px_3px_0px_#284B9B] ${
                    isSolo ? 'bg-[#128C7E] hover:bg-[#0D6E63]' : 'bg-[#C92C6D] hover:bg-[#A92059]'
                  }`}
                >
                  {busyAction ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  {busyAction
                    ? s.aiPrompts !== false
                      ? isSolo
                        ? 'Writing AI Prompt...'
                        : 'Writing AI Prompts...'
                      : 'Starting...'
                    : isSolo
                    ? 'Start Solo Game'
                    : players.length < 2
                    ? 'Need 2+ Players'
                    : 'Start Game'}
                </button>
              ) : (
                <div className="p-3 bg-[#EEF2FF] border-2 border-dashed border-[#284B9B]/50 text-center fi-mono text-xs text-[#284B9B]">
                  Waiting for host to start...
                </div>
              )}
            </div>
          </div>

          {/* 20-Category Prompt Picker (Works in Both Solo & Multiplayer) */}
          <div className="fi-paper rounded-sm p-4 sm:p-5 space-y-3">
            <CropMarks />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F211E]/15 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C92C6D]" />
                <h2 className="fi-mono text-xs font-bold uppercase tracking-widest text-[#284B9B]">
                  Pick a Category
                </h2>
                <span className="fi-stamp text-[9px]" style={{ color: '#128C7E' }}>
                  20 TOPICS
                </span>
              </div>
              <span className="fi-mono text-[10px] text-[#57534E]">
                {isHost
                  ? `Selected: ${activeCategoryInfo.emoji} ${activeCategoryInfo.name}`
                  : `Host picked: ${activeCategoryInfo.emoji} ${activeCategoryInfo.name}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
              <button
                type="button"
                disabled={!isHost}
                onClick={() => handleUpdateSettings({ categoryId: 'all' })}
                className={`fi-btn fi-btn-font px-2 py-2 rounded-[2px] text-xs font-bold uppercase flex items-center justify-center gap-1 ${
                  activeCategoryId === 'all'
                    ? 'bg-[#128C7E] text-white shadow-[2px_2px_0px_#284B9B]'
                    : 'bg-[#E6F7F5] text-[#0F766E]'
                }`}
              >
                <span aria-hidden="true">🎲</span>
                <span>Mix All</span>
              </button>

              {PROMPT_CATEGORIES.map((cat) => {
                const selected = activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => handleUpdateSettings({ categoryId: cat.id })}
                    className={`fi-btn fi-btn-font px-2 py-2 rounded-[2px] text-xs font-bold uppercase flex items-center justify-center gap-1 truncate ${
                      selected
                        ? 'bg-[#C92C6D] text-white shadow-[2px_2px_0px_#284B9B]'
                        : 'bg-[#EEF2FF] text-[#284B9B] hover:bg-[#DCE4FF]'
                    }`}
                  >
                    <span aria-hidden="true">{cat.emoji}</span>
                    <span className="truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // SCREEN 3 & 4: DRAWING SCREEN OR WAITING SCREEN
  // ===========================================================================
  if (roomData.status === 'drawing') {
    const beat = PANEL_BEATS[currentRound] || PANEL_BEATS[1];
    const activeCategoryInfo = getCategoryInfo(roomData.settings?.categoryId);

    return (
      <div className="min-h-screen fi-desk p-3 sm:p-5 pb-10">
        <MadeByCredit />
        {toastMsg && (
          <div className="fixed top-4 right-4 z-50 fi-paper px-4 py-2 fi-mono text-xs font-bold text-[#1F211E] fi-pop">
            {toastMsg}
          </div>
        )}

        {/* Round Transition Banner */}
        {showRoundBanner && (
          <div className="fixed inset-0 z-50 bg-[#162038]/80 flex items-center justify-center p-4">
            <div className="fi-paper px-8 py-6 text-center fi-pop">
              <CropMarks />
              <div className="fi-mono text-xs font-bold uppercase tracking-widest text-[#C92C6D]">
                {beat.code} OF 4
              </div>
              <div className="fi-title-font text-3xl text-[#284B9B] mt-1">{beat.label}</div>
              <div className="fi-mono text-[11px] text-[#57534E] mt-1.5">
                {isSolo ? 'Next panel coming up...' : 'Passing comics to the next player...'}
              </div>
            </div>
          </div>
        )}

        {/* Top Bar */}
        <div className="max-w-6xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 bg-[#1F2A44] border-2 border-[#72EFDD]/25 px-4 py-2.5 rounded-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="px-2.5 py-1 rounded-[2px] fi-mono text-[11px] font-bold uppercase text-white"
              style={{ backgroundColor: beat.color }}
            >
              {beat.code} · {beat.label}
            </span>
            <span className="px-2.5 py-1 rounded-[2px] bg-[#223054] border border-[#72EFDD]/30 fi-mono text-[10px] font-bold uppercase text-[#72EFDD]">
              {activeCategoryInfo.emoji} {activeCategoryInfo.name}
            </span>
            {activeChaosSlip && !hasSubmittedThisRound && (
              <span className="px-2.5 py-1 rounded-[2px] bg-[#FDE68A] border border-[#1F211E] fi-mono text-[10px] font-bold text-[#1F211E] flex items-center gap-1">
                <Zap className="w-3 h-3 text-[#C92C6D]" /> {activeChaosSlip}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <CountdownDial
              secondsLeft={secondsLeft}
              totalSeconds={roomData.settings?.timerSeconds || 60}
              untimed={!roomData.roundEndsAt}
            />
            <span className="fi-mono text-[11px] text-[#E6DEC8]/80 hidden sm:inline">
              {isSolo ? 'SOLO' : `${totalDoneCount}/${playerCount} DONE`}
            </span>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="fi-btn fi-btn-font px-3 py-1.5 rounded-[2px] border border-[#C92C6D]/50 bg-[#FFF0F6] text-[#C92C6D] text-xs font-bold uppercase hover:bg-[#FFE0EC]"
            >
              Leave
            </button>
          </div>
        </div>

        {/* SCREEN 4: WAITING SCREEN */}
        {hasSubmittedThisRound ? (
          <div className="max-w-2xl mx-auto space-y-5 pt-4 fi-pop">
            <div className="bg-[#121A2D] border-2 border-[#72EFDD]/35 rounded-sm p-6 text-center space-y-4">
              <div className="fi-title-font fi-title-dark-shadow text-3xl text-[#72EFDD]">
                WAITING...
              </div>
              <p className="fi-mono text-xs text-[#E6EEFF]/80">
                {beat.code} is done! Waiting for the other players to finish...
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left pt-2">
                {players.map((p, idx) => {
                  const targetComic = (idx + currentRound - 1) % playerCount;
                  const done = Boolean(panelsMap[`r${currentRound}_c${targetComic}`]);
                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-[2px] border flex items-center justify-between ${
                        done
                          ? 'bg-[#128C7E]/25 border-[#72EFDD] text-[#CCF5EE]'
                          : 'bg-[#1B2640] border-white/15 text-[#E6EEFF]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full border border-white/50 flex items-center justify-center text-white text-[11px] font-bold shrink-0"
                          style={{ backgroundColor: p.color || '#284B9B' }}
                        >
                          {(p.name || '?')[0].toUpperCase()}
                        </span>
                        <span className="text-sm font-bold truncate">{p.name}</span>
                      </div>
                      {done ? (
                        <Check className="w-4 h-4 text-[#72EFDD] shrink-0" />
                      ) : (
                        <Loader2 className="w-4 h-4 animate-spin text-[#FF6B9D] shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <MiniDoodlePad />
          </div>
        ) : (
          /* SCREEN 3: DRAWING SCREEN */
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Prompt / Last Panel Column */}
            <div className="lg:col-span-4 fi-paper fi-paper-lined rounded-sm p-4 space-y-3">
              <CropMarks />
              <div className="flex items-center justify-between">
                <span className="fi-mono text-[10px] font-bold uppercase tracking-widest text-[#284B9B]">
                  {currentRound === 1 ? 'Your Prompt' : `Last Panel (${currentRound - 1})`}
                </span>
                {currentRound === 1 && myComicMeta?.isAi && (
                  <span className="fi-stamp text-[9px]" style={{ color: '#284B9B' }}>
                    AI FRESH
                  </span>
                )}
                {blindPeekSide && (
                  <span className="fi-stamp text-[9px]" style={{ color: '#C92C6D' }}>
                    HALF PEEK
                  </span>
                )}
              </div>

              {currentRound === 1 ? (
                <div className="p-4 bg-[#EEF2FF] border-2 border-[#284B9B] rounded-[2px] space-y-3">
                  <p className="font-bold text-base sm:text-lg text-[#1F211E] leading-snug">
                    &ldquo;{myComicMeta?.prompt || 'Draw how your story starts!'}&rdquo;
                  </p>
                  <button
                    type="button"
                    disabled={promptLoading}
                    onClick={handleShuffleMyPrompt}
                    className="fi-btn fi-btn-font px-3 py-1.5 rounded-[2px] bg-white text-[#284B9B] text-xs font-bold uppercase flex items-center gap-1.5 hover:bg-[#DCE4FF]"
                  >
                    {promptLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : roomData.settings?.aiPrompts !== false ? (
                      <Sparkles className="w-3.5 h-3.5" />
                    ) : (
                      <Shuffle className="w-3.5 h-3.5" />
                    )}
                    {promptLoading
                      ? 'Writing...'
                      : roomData.settings?.aiPrompts !== false
                      ? 'New AI Prompt'
                      : 'New Prompt'}
                  </button>
                </div>
              ) : previousPanel?.imageData ? (
                <div className="relative aspect-[4/3] bg-white border-2 border-[#1F211E] overflow-hidden">
                  <img
                    src={previousPanel.imageData}
                    alt={`Panel ${currentRound - 1}`}
                    className="w-full h-full object-contain select-none pointer-events-none"
                    style={
                      blindPeekSide === 'left'
                        ? { clipPath: 'inset(0 50% 0 0)' }
                        : blindPeekSide === 'right'
                        ? { clipPath: 'inset(0 0 0 50%)' }
                        : blindPeekSide === 'top'
                        ? { clipPath: 'inset(0 0 50% 0)' }
                        : blindPeekSide === 'bottom'
                        ? { clipPath: 'inset(50% 0 0 0)' }
                        : undefined
                    }
                  />
                  {blindPeekSide && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="px-2.5 py-1 bg-[#1F211E]/80 text-[#72EFDD] fi-mono text-[10px] font-bold uppercase">
                        Half Peek
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="aspect-[4/3] bg-[#EEF2FF] border-2 border-dashed border-[#284B9B]/40 flex items-center justify-center p-4 text-center fi-mono text-xs text-[#57534E]">
                  Loading last panel...
                </div>
              )}

              <p className="text-xs text-[#57534E] leading-relaxed">{beat.hint}</p>

              {/* Quick Sound Words */}
              <div className="pt-2 border-t border-[#1F211E]/15 space-y-1.5">
                <div className="fi-mono text-[10px] font-bold uppercase tracking-wider text-[#8C8577]">
                  Sound Words
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SFX_PRESETS.map((txt) => (
                    <button
                      key={txt}
                      type="button"
                      onClick={() => addOverlay('sfx', txt)}
                      className="fi-btn fi-btn-font px-2 py-0.5 bg-[#FFF0F6] text-[#C92C6D] text-xs font-bold uppercase rounded-[2px] hover:bg-[#FFE0EC]"
                    >
                      {txt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Canvas Column */}
            <div className="lg:col-span-8 fi-paper rounded-sm p-3.5 sm:p-4 space-y-3">
              <CropMarks />

              <div className="relative w-full aspect-[4/3] border-2 border-[#1F211E] bg-[#FBF7EE] overflow-hidden select-none">
                <canvas
                  ref={canvasRef}
                  width={CANVAS_WIDTH}
                  height={CANVAS_HEIGHT}
                  onPointerDown={handleCanvasDown}
                  onPointerMove={handleCanvasMove}
                  onPointerUp={handleCanvasUp}
                  onPointerCancel={handleCanvasUp}
                  style={{ touchAction: 'none' }}
                  className="w-full h-full cursor-crosshair block"
                />

                {/* Draggable Bubbles & Captions */}
                {overlays.map((ov) => (
                  <div
                    key={ov.id}
                    onPointerDown={(e) => handleOverlayDown(e, ov)}
                    onPointerMove={handleOverlayMove}
                    onPointerUp={handleOverlayUp}
                    style={{
                      left: `${ov.x * 100}%`,
                      top: `${ov.y * 100}%`,
                      touchAction: 'none',
                    }}
                    className={`absolute z-10 cursor-move ${
                      ov.type === 'sfx'
                        ? 'px-1.5 py-0.5'
                        : ov.type === 'caption'
                        ? 'p-2 bg-[#FDE68A] border-2 border-[#1F211E] shadow-[2px_2px_0px_#1F211E] max-w-[195px]'
                        : 'p-2 bg-white border-2 border-[#1F211E] rounded-xl shadow-[2px_2px_0px_#1F211E] max-w-[195px]'
                    } ${selectedOverlayId === ov.id ? 'ring-2 ring-[#284B9B]' : ''}`}
                  >
                    <input
                      type="text"
                      maxLength={54}
                      value={ov.text}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        setOverlays((prev) =>
                          prev.map((o) => (o.id === ov.id ? { ...o, text: e.target.value } : o))
                        )
                      }
                      className={
                        ov.type === 'sfx'
                          ? 'fi-title-font text-lg sm:text-xl font-extrabold bg-transparent text-center w-32 focus:outline-none'
                          : 'w-full bg-transparent text-xs sm:text-sm font-bold text-[#1F211E] text-center focus:outline-none'
                      }
                      style={ov.type === 'sfx' ? { color: ov.color || '#C92C6D' } : undefined}
                      placeholder="Text..."
                    />
                    {selectedOverlayId === ov.id && (
                      <div className="flex items-center justify-center gap-1 mt-1 pt-1 border-t border-[#1F211E]/20">
                        {ov.type === 'speech' && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() =>
                              setOverlays((prev) =>
                                prev.map((o) =>
                                  o.id === ov.id
                                    ? { ...o, tailSide: o.tailSide === 'left' ? 'right' : 'left' }
                                    : o
                                )
                              )
                            }
                            className="px-1.5 py-0.5 text-[10px] font-bold bg-[#EEF2FF] text-[#284B9B] border border-[#1F211E] cursor-pointer"
                          >
                            Flip
                          </button>
                        )}
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setOverlays((prev) => prev.filter((o) => o.id !== ov.id))}
                          className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FFF0F6] text-[#C92C6D] border border-[#1F211E] cursor-pointer"
                        >
                          Del
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {/* Saved Overlay */}
                {showPassedStamp && (
                  <div className="absolute inset-0 bg-[#FBF7EE]/60 flex items-center justify-center z-20 pointer-events-none">
                    <div className="fi-stamp fi-stamp-slam text-3xl px-5 py-2" style={{ color: '#C92C6D' }}>
                      {isSolo && currentRound === 4 ? 'DONE!' : 'SENT!'}
                    </div>
                  </div>
                )}
              </div>

              {/* Tools Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTool('pen')}
                    className={`fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] text-xs font-bold uppercase flex items-center gap-1 ${
                      tool === 'pen' ? 'bg-[#284B9B] text-white' : 'bg-[#EEF2FF] text-[#284B9B]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Pen
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('hatch')}
                    className={`fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] text-xs font-bold uppercase flex items-center gap-1 ${
                      tool === 'hatch' ? 'bg-[#284B9B] text-white' : 'bg-[#EEF2FF] text-[#284B9B]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" /> Shade
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('eraser')}
                    className={`fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] text-xs font-bold uppercase flex items-center gap-1 ${
                      tool === 'eraser' ? 'bg-[#284B9B] text-white' : 'bg-[#EEF2FF] text-[#284B9B]'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" /> Erase
                  </button>
                  <button
                    type="button"
                    onClick={handleStampSpeedLines}
                    className="fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] bg-[#EEF2FF] text-[#284B9B] text-xs font-bold uppercase flex items-center gap-1 hover:bg-[#DCE4FF]"
                    title="Add action lines"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Lines
                  </button>
                  <button
                    type="button"
                    onClick={() => addOverlay('speech')}
                    className="fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] bg-white text-[#1F211E] text-xs font-bold uppercase flex items-center gap-1 hover:bg-[#EEF2FF]"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Bubble
                  </button>
                  <button
                    type="button"
                    onClick={() => addOverlay('caption')}
                    className="fi-btn fi-btn-font px-2.5 py-1.5 rounded-[2px] bg-[#FDE68A] text-[#1F211E] text-xs font-bold uppercase flex items-center gap-1"
                  >
                    <AlignLeft className="w-3.5 h-3.5" /> Text Box
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={historyLen <= 1}
                    onClick={handleUndo}
                    className="fi-btn p-1.5 rounded-[2px] bg-[#EEF2FF] text-[#284B9B]"
                    title="Undo"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="fi-btn p-1.5 rounded-[2px] bg-[#FFF0F6] text-[#C92C6D]"
                    title="Clear"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Colors, Brush Sizes & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#1F211E]/15">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    {INK_PALETTE.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => {
                          setBrushColor(sw.hex);
                          if (tool === 'eraser') setTool('pen');
                        }}
                        title={sw.name}
                        className={`w-7 h-7 rounded-full border-2 border-[#1F211E] cursor-pointer transition ${
                          tool !== 'eraser' && brushColor === sw.hex ? 'scale-125 ring-2 ring-[#284B9B]' : ''
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1 pl-1">
                    {BRUSH_SIZES.map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        onClick={() => setBrushSize(b.value)}
                        className={`fi-btn fi-btn-font px-2 py-0.5 rounded-[2px] text-xs font-bold uppercase ${
                          brushSize === b.value ? 'bg-[#128C7E] text-white' : 'bg-white text-[#1F211E]'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submittingPanel}
                  onClick={() => submitCurrentPanel(false)}
                  className="fi-btn fi-btn-font ml-1 px-5 py-2 rounded-[3px] bg-[#C92C6D] text-white text-base font-bold uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_#72EFDD] hover:bg-[#A92059]"
                >
                  <Stamp className="w-4 h-4" />{' '}
                  {isSolo && currentRound === 4 ? 'Finish Comic' : 'Done & Next'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // SCREEN 5: REVEAL GALLERY
  // ===========================================================================
  const revealState = roomData.revealState || { comicIndex: 0, panelsRevealed: 1 };
  const safeIdx = Math.min(revealState.comicIndex || 0, Math.max(0, comicsMeta.length - 1));
  const activeMeta = comicsMeta[safeIdx];
  const activeCategoryInfo = getCategoryInfo(roomData.settings?.categoryId);
  const panelsRevealed = revealState.panelsRevealed || 1;
  const activeTitle = roomData.issueTitles?.[safeIdx] ?? '';
  const recentReactions = roomData.recentReactions || [];

  return (
    <div className="min-h-screen fi-desk p-4 sm:p-6 pb-10">
      <MadeByCredit />
      {toastMsg && (
        <div className="fixed top-4 right-4 z-50 fi-paper px-4 py-2 fi-mono text-xs font-bold text-[#1F211E] fi-pop">
          {toastMsg}
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-5 fi-pop">
        {/* Reveal Header */}
        <div className="fi-paper rounded-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <CropMarks />
          <div className="space-y-1 flex-1 min-w-[220px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="fi-stamp text-[9px]" style={{ color: isSolo ? '#128C7E' : '#D4472F' }}>
                {isSolo ? 'SOLO COMIC' : 'COMIC REVEAL'}
              </span>
              <span className="fi-mono text-[11px] font-bold text-[#8C8577]">
                #{safeIdx + 1} OF {comicsMeta.length} · {activeCategoryInfo.emoji} {activeCategoryInfo.name}
              </span>
            </div>
            <input
              type="text"
              maxLength={48}
              disabled={!isHost}
              value={activeTitle}
              onChange={(e) => handleSaveIssueTitle(safeIdx, e.target.value)}
              placeholder={`${activeMeta?.ownerName || 'Player'}'s Comic`}
              className="w-full max-w-md fi-title-font font-extrabold text-2xl sm:text-3xl text-[#284B9B] bg-transparent border-b-2 border-dashed border-[#284B9B]/35 focus:border-[#C92C6D] focus:outline-none py-0.5"
            />
            {activeMeta?.prompt && (
              <p className="text-xs text-[#57534E]">Prompt: &ldquo;{activeMeta.prompt}&rdquo;</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingPng}
              onClick={() => handleExportPng(safeIdx)}
              className="fi-btn fi-btn-font px-4 py-2 rounded-[3px] bg-[#284B9B] text-white text-sm font-bold uppercase flex items-center gap-1.5 hover:bg-[#1E3A7A]"
            >
              {exportingPng ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Save PNG
            </button>
            {isHost && (
              <button
                type="button"
                disabled={busyAction}
                onClick={handleBackToLobby}
                className="fi-btn fi-btn-font px-4 py-2 rounded-[3px] bg-[#128C7E] text-white text-sm font-bold uppercase flex items-center gap-1.5 hover:bg-[#0D6E63]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {isSolo ? 'Play Again' : 'Back to Lobby'}
              </button>
            )}
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="fi-btn fi-btn-font px-3.5 py-2 rounded-[3px] border border-[#C92C6D]/50 bg-[#FFF0F6] text-[#C92C6D] text-sm font-bold uppercase hover:bg-[#FFE0EC]"
            >
              Leave
            </button>
          </div>
        </div>

        {/* Comic Picker + View Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {isSolo ? (
              <span className="px-3.5 py-1.5 rounded-[2px] fi-btn-font text-sm font-bold uppercase bg-[#128C7E] text-white">
                #1 {activeMeta?.ownerName || 'Player 1'}
              </span>
            ) : (
              comicsMeta.map((c, idx) => (
                <button
                  key={c.index}
                  type="button"
                  disabled={!isHost}
                  onClick={() => updateReveal({ comicIndex: idx, panelsRevealed: 1 })}
                  className={`px-3.5 py-1.5 rounded-[2px] fi-btn-font text-sm font-bold uppercase transition ${
                    idx === safeIdx
                      ? 'bg-[#C92C6D] text-white'
                      : 'bg-[#223054] text-[#E6EEFF] border border-[#72EFDD]/25'
                  } ${!isHost ? 'cursor-default opacity-85' : 'cursor-pointer hover:border-[#FF6B9D]'}`}
                >
                  #{idx + 1} {c.ownerName}
                </button>
              ))
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                studioAudio.playClick();
                setRevealLayout('storyboard');
              }}
              className={`fi-btn fi-btn-font px-3 py-1.5 rounded-[2px] text-xs font-bold uppercase ${
                revealLayout === 'storyboard' ? 'bg-[#72EFDD] text-[#162038]' : 'bg-[#223054] text-[#E6EEFF]'
              }`}
            >
              One by One
            </button>
            <button
              type="button"
              onClick={() => {
                studioAudio.playClick();
                setRevealLayout('grid');
              }}
              className={`fi-btn fi-btn-font px-3 py-1.5 rounded-[2px] text-xs font-bold uppercase flex items-center gap-1 ${
                revealLayout === 'grid' ? 'bg-[#72EFDD] text-[#162038]' : 'bg-[#223054] text-[#E6EEFF]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> All 4 Panels
            </button>
          </div>
        </div>

        {/* Reactions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1F2A44] border border-[#72EFDD]/25 px-3.5 py-2 rounded-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="fi-mono text-[10px] uppercase text-[#72EFDD] mr-1">React:</span>
            {REACTION_STAMPS.map((st) => (
              <button
                key={st.label}
                type="button"
                onClick={() => handleSendReaction(st)}
                className="fi-btn fi-btn-font px-2.5 py-0.5 rounded-[2px] text-xs font-bold uppercase text-white"
                style={{ backgroundColor: st.color }}
              >
                {st.label}
              </button>
            ))}
          </div>
          {recentReactions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {recentReactions.slice(-3).map((r) => (
                <span key={r.id} className="fi-stamp text-[9px] fi-pop" style={{ color: r.color }}>
                  {r.label} ({r.by})
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Panels Display */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((r) => {
            if (revealLayout === 'storyboard' && r > panelsRevealed) return null;
            const pDoc = panelsMap[`r${r}_c${safeIdx}`];
            const beat = PANEL_BEATS[r];
            return (
              <div key={r} className="fi-paper rounded-sm p-3 space-y-2 fi-pop">
                <CropMarks />
                <div className="flex items-center justify-between">
                  <span
                    className="px-2 py-0.5 fi-mono text-[10px] font-bold uppercase text-white"
                    style={{ backgroundColor: beat.color }}
                  >
                    {beat.code} · {beat.label}
                  </span>
                  <span className="fi-mono text-[11px] text-[#57534E]">
                    by <strong className="text-[#1F211E]">{pDoc?.authorName || 'Player'}</strong>
                  </span>
                </div>
                <div className="aspect-[4/3] border-2 border-[#1F211E] bg-[#FBF7EE] overflow-hidden">
                  {pDoc?.imageData ? (
                    <img
                      src={pDoc.imageData}
                      alt={`Panel ${r}`}
                      className="w-full h-full object-contain block"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center fi-mono text-xs text-[#8C8577]">
                      (Blank panel)
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Controls */}
        <div className="bg-[#1F2A44] border border-[#72EFDD]/25 px-4 py-3 rounded-sm flex flex-wrap items-center justify-between gap-3">
          {isHost ? (
            <div className="flex flex-wrap items-center gap-2">
              {!isSolo && (
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => updateReveal({ comicIndex: safeIdx - 1, panelsRevealed: 1 })}
                  className="fi-btn fi-btn-font px-3.5 py-1.5 rounded-[2px] bg-[#223054] text-[#E6EEFF] text-sm font-bold uppercase flex items-center gap-1 hover:bg-[#2F4170]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
              )}
              {revealLayout === 'storyboard' && panelsRevealed < 4 ? (
                <button
                  type="button"
                  onClick={() => updateReveal({ panelsRevealed: panelsRevealed + 1 })}
                  className="fi-btn fi-btn-font px-4 py-1.5 rounded-[2px] bg-[#C92C6D] text-white text-sm font-bold uppercase flex items-center gap-1 hover:bg-[#A92059]"
                >
                  Show Panel {panelsRevealed + 1} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : isSolo ? (
                <button
                  type="button"
                  onClick={handleBackToLobby}
                  className="fi-btn fi-btn-font px-4 py-1.5 rounded-[2px] bg-[#128C7E] text-white text-sm font-bold uppercase flex items-center gap-1 hover:bg-[#0D6E63]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Play Again
                </button>
              ) : (
                <button
                  type="button"
                  disabled={safeIdx >= comicsMeta.length - 1}
                  onClick={() => updateReveal({ comicIndex: safeIdx + 1, panelsRevealed: 1 })}
                  className="fi-btn fi-btn-font px-4 py-1.5 rounded-[2px] bg-[#284B9B] text-white text-sm font-bold uppercase flex items-center gap-1 hover:bg-[#1E3A7A]"
                >
                  Next Comic <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="fi-mono text-xs text-[#E6EEFF]/80">
              Host flips through the comics — react or save any PNG!
            </div>
          )}

          <div className="fi-mono text-[10px] text-[#72EFDD]/75 uppercase">
            {isSolo ? 'Solo Mode' : `Room ${roomCode}`}
          </div>
        </div>
      </div>
    </div>
  );
}