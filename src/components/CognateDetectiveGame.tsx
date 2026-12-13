import React, { useMemo, useState } from 'react';
import { ArrowRight, Earth, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { CountryFlag } from './CountryFlag';
import { useGameAdvance } from '../lib/useSwipe';

interface CognateOption {
  code: string;
  lang: string;
  word: string;
  trueMeaning: string;
  isFalseFriend: boolean;
}

interface CognateChallenge {
  id: string;
  english: string;
  englishHint: string;
  options: CognateOption[];
  explanation: string;
}

const CHALLENGES: CognateChallenge[] = [
  {
    id: 'gift',
    english: 'gift',
    englishHint: 'a present freely given',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'gift', trueMeaning: 'donation, gift', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'gåva', trueMeaning: 'gift, present', isFalseFriend: false },
      { code: 'DA', lang: 'Danish', word: 'gave', trueMeaning: 'gift, present', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Gift', trueMeaning: 'poison', isFalseFriend: true },
    ],
    explanation: 'German “Gift” shifted from “something given” (a dose) to specifically mean “poison” — though it shares the same Proto-Germanic root *gebaną (“to give”)!',
  },
  {
    id: 'embarrass',
    english: 'embarrass',
    englishHint: 'to make self-conscious or ashamed',
    options: [
      { code: 'FR', lang: 'French', word: 'embarrasser', trueMeaning: 'to embarrass, encumber', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'imbarazzare', trueMeaning: 'to embarrass', isFalseFriend: false },
      { code: 'PT', lang: 'Portuguese', word: 'embaraçar', trueMeaning: 'to embarrass, tangle', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'embarazar', trueMeaning: 'to impregnate', isFalseFriend: true },
    ],
    explanation: 'Spanish “embarazar” / “embarazada” shifted from “to encumber” to “to impregnate / pregnant”, whereas French, Italian, and Portuguese match English “embarrass”.',
  },
  {
    id: 'library',
    english: 'library',
    englishHint: 'a place to borrow books',
    options: [
      { code: 'FR', lang: 'French', word: 'bibliothèque', trueMeaning: 'library', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Bibliothek', trueMeaning: 'library', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'biblioteca', trueMeaning: 'library', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'librería', trueMeaning: 'bookstore (shop)', isFalseFriend: true },
    ],
    explanation: 'Spanish “librería” (like French “librairie”) is a bookstore where you buy books, NOT a lending library (“biblioteca”).',
  },
  {
    id: 'actually',
    english: 'actually',
    englishHint: 'in truth, in reality',
    options: [
      { code: 'DE', lang: 'German', word: 'eigentlich', trueMeaning: 'actually, really', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'eigenlijk', trueMeaning: 'actually, really', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'egentligen', trueMeaning: 'actually', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'actuellement', trueMeaning: 'currently, right now', isFalseFriend: true },
    ],
    explanation: 'French “actuellement” (and Spanish “actualmente” / German “aktuell”) means “currently, at the moment” — not “in fact”!',
  },
  {
    id: 'sensible',
    english: 'sensible',
    englishHint: 'practical, level-headed, wise',
    options: [
      { code: 'DE', lang: 'German', word: 'vernünftig', trueMeaning: 'sensible, reasonable', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'verstandig', trueMeaning: 'sensible, prudent', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'förnuftig', trueMeaning: 'sensible, rational', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'sensible', trueMeaning: 'sensitive, easily hurt', isFalseFriend: true },
    ],
    explanation: 'French “sensible” (and Spanish/German “sensible/sensibel”) means “sensitive” — English split the two meanings into “sensible” vs. “sensitive”.',
  },
  {
    id: 'fabric',
    english: 'fabric',
    englishHint: 'woven cloth or textile',
    options: [
      { code: 'FR', lang: 'French', word: 'tissu', trueMeaning: 'fabric, cloth', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'tessuto', trueMeaning: 'fabric, textile', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'tejido', trueMeaning: 'fabric, weave', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Fabrik', trueMeaning: 'factory', isFalseFriend: true },
    ],
    explanation: 'German “Fabrik” (like French “fabrique” and Spanish “fábrica”) kept Latin fabrica’s meaning of “workshop / factory”, while English narrowed it to cloth.',
  },
  {
    id: 'eventually',
    english: 'eventually',
    englishHint: 'in the end, finally',
    options: [
      { code: 'FR', lang: 'French', word: 'finalement', trueMeaning: 'finally, eventually', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'finalmente', trueMeaning: 'eventually, finally', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'alla fine', trueMeaning: 'in the end, eventually', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'eventuell', trueMeaning: 'possibly, maybe', isFalseFriend: true },
    ],
    explanation: 'German “eventuell” (and French “éventuellement”) means “possibly / perhaps” — never “in the end”!',
  },
  {
    id: 'sympathetic',
    english: 'sympathetic',
    englishHint: 'compassionate, feeling pity or concern',
    options: [
      { code: 'DE', lang: 'German', word: 'mitfühlend', trueMeaning: 'compassionate, sympathetic', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'meelevend', trueMeaning: 'sympathetic, caring', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'compatissant', trueMeaning: 'compassionate, sympathetic', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'simpático', trueMeaning: 'nice, likeable, friendly', isFalseFriend: true },
    ],
    explanation: 'Spanish “simpático” (and French “sympathique” / Italian “simpatico”) means “likeable, charming, friendly” rather than feeling sorrow for someone.',
  },
  {
    id: 'become',
    english: 'become',
    englishHint: 'to grow or turn into',
    options: [
      { code: 'FR', lang: 'French', word: 'devenir', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'diventare', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'worden', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'bekommen', trueMeaning: 'to receive, get', isFalseFriend: true },
    ],
    explanation: 'German “bekommen” means “to get / receive” (causing the famous traveler slip “I become a steak”!), whereas German for “become” is “werden”.',
  },
  {
    id: 'bald',
    english: 'bald',
    englishHint: 'lacking hair on the head',
    options: [
      { code: 'FR', lang: 'French', word: 'chauve', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'calvo', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'calvo', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'bald', trueMeaning: 'soon', isFalseFriend: true },
    ],
    explanation: 'German “bald” means “soon” (cognate with English “bold” — quick, eager!), not hairless (“kahl” / “glatzköpfig”).',
  },
  {
    id: 'pretend',
    english: 'pretend',
    englishHint: 'to make believe or act as if',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'fingir', trueMeaning: 'to pretend, feign', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'fingere', trueMeaning: 'to pretend', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'vortäuschen', trueMeaning: 'to pretend, feign', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'prétendre', trueMeaning: 'to claim, assert', isFalseFriend: true },
    ],
    explanation: 'French “prétendre” means “to claim or maintain” (closer to Latin praetendere, “stretch forth”), rather than playfully making believe.',
  },
  {
    id: 'mist',
    english: 'mist',
    englishHint: 'light fog or fine water droplets',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'mist', trueMeaning: 'fog, mist', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'brume', trueMeaning: 'mist, haze', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'niebla', trueMeaning: 'mist, fog', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Mist', trueMeaning: 'manure, rubbish', isFalseFriend: true },
    ],
    explanation: 'German “Mist” means “manure, dung, or nonsense” — completely unrelated to Dutch and English “mist” (fine fog)!',
  },
  {
    id: 'brave',
    english: 'brave',
    englishHint: 'courageous, fearless in danger',
    options: [
      { code: 'FR', lang: 'French', word: 'courageux', trueMeaning: 'brave, courageous', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'valiente', trueMeaning: 'brave, valiant', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'coraggioso', trueMeaning: 'brave, courageous', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'brav', trueMeaning: 'well-behaved, obedient', isFalseFriend: true },
    ],
    explanation: 'German “brav” means “good, obedient, well-behaved” (used for children or dogs), not fearless in battle (“mutig / tapfer”).',
  },
  {
    id: 'attend',
    english: 'attend',
    englishHint: 'to be present at an event',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'asistir', trueMeaning: 'to attend an event', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'teilnehmen', trueMeaning: 'to attend, take part', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'partecipare', trueMeaning: 'to attend, participate', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'attendre', trueMeaning: 'to wait for', isFalseFriend: true },
    ],
    explanation: 'French “attendre” means “to wait” (both descend from Latin attendere, “to stretch one’s mind toward” — waiting vs. paying attention!).',
  },
  {
    id: 'deception',
    english: 'deception',
    englishHint: 'trickery, deliberate misleading',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'engaño', trueMeaning: 'deception, trick', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Täuschung', trueMeaning: 'deception, illusion', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'inganno', trueMeaning: 'deception, fraud', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'déception', trueMeaning: 'disappointment', isFalseFriend: true },
    ],
    explanation: 'French “déception” (and Spanish “decepción”) means “disappointment”, not deceit or fraud (“tromperie”).',
  },
  {
    id: 'chef',
    english: 'chef',
    englishHint: 'a professional head cook',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'cocinero', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'cuoco', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'EL', lang: 'Greek', word: 'μάγειρας', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Chef', trueMeaning: 'boss, manager (any field)', isFalseFriend: true },
    ],
    explanation: 'German “Chef” (borrowed from French chef, “head / chief”) simply means “boss” in any office — English kept only the culinary “chef de cuisine” sense!',
  },
  {
    id: 'preservative',
    english: 'preservative',
    englishHint: 'substance keeping food fresh',
    options: [
      { code: 'DE', lang: 'German', word: 'Konservierungsmittel', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'conservante', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'conservante', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'préservatif', trueMeaning: 'condom', isFalseFriend: true },
    ],
    explanation: 'French “préservatif” (and Spanish “preservativo”) means “condom” — food preservatives are “conservateurs”!',
  },
  {
    id: 'fast',
    english: 'fast',
    englishHint: 'moving quickly, swift',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'snel', trueMeaning: 'fast, quick', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'rapide', trueMeaning: 'fast, rapid', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'rápido', trueMeaning: 'fast, quick', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'fast', trueMeaning: 'almost, nearly', isFalseFriend: true },
    ],
    explanation: 'German “fast” means “almost / nearly” (evolved from “firmly, very close to”), whereas English “fast” shifted from “firmly” to “vigorously / swiftly”.',
  },
  {
    id: 'lecture',
    english: 'lecture',
    englishHint: 'an educational talk or speech',
    options: [
      { code: 'DE', lang: 'German', word: 'Vorlesung', trueMeaning: 'university lecture', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'conferencia', trueMeaning: 'lecture, talk', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'lezione', trueMeaning: 'lecture, lesson', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'lecture', trueMeaning: 'reading (silent or aloud)', isFalseFriend: true },
    ],
    explanation: 'French “lecture” (and Spanish “lectura”) kept Latin lectura’s original meaning of “reading”, while English shifted it in the 1530s to a professor’s spoken talk.',
  },
  {
    id: 'camera',
    english: 'camera',
    englishHint: 'a device for taking photographs',
    options: [
      { code: 'FR', lang: 'French', word: 'appareil photo', trueMeaning: 'photo camera', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Kamera', trueMeaning: 'camera', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'cámara', trueMeaning: 'camera, chamber', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'camera', trueMeaning: 'room, bedroom', isFalseFriend: true },
    ],
    explanation: 'Italian “camera” simply means “room / bedroom” — English “camera” clipped Latin camera obscura (“darkened chamber”) down to its first word!',
  },
  {
    id: 'morbid',
    english: 'morbid',
    englishHint: 'grisly, unhealthy, fixated on death',
    options: [
      { code: 'FR', lang: 'French', word: 'morbide', trueMeaning: 'morbid, diseased', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'morbid', trueMeaning: 'morbid, decaying', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'mórbido', trueMeaning: 'morbid, diseased', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'morbido', trueMeaning: 'soft, tender, fluffy', isFalseFriend: true },
    ],
    explanation: 'Italian “morbido” shifted from “delicate / languid” to mean pleasantly “soft, plush, or tender” (like a pillow or cake!), unlike Latin morbus (“disease”).',
  },
  {
    id: 'gymnasium',
    english: 'gymnasium',
    englishHint: 'an indoor sports and fitness hall',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'gimnasio', trueMeaning: 'sports gym', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'palestra', trueMeaning: 'sports gym', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'gymnase', trueMeaning: 'sports hall', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Gymnasium', trueMeaning: 'academic high school', isFalseFriend: true },
    ],
    explanation: 'In German (and Dutch/Scandinavian), a “Gymnasium” is a college-preparatory secondary school, honoring ancient Athens’s philosophical gymnasia rather than exercise rooms.',
  },
  {
    id: 'assist',
    english: 'assist',
    englishHint: 'to help or lend a hand',
    options: [
      { code: 'DE', lang: 'German', word: 'helfen', trueMeaning: 'to help, assist', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'assisteren', trueMeaning: 'to assist, help', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'aiutare', trueMeaning: 'to help, assist', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'assister (à)', trueMeaning: 'to attend, witness', isFalseFriend: true },
    ],
    explanation: 'French “assister à” (and Spanish “asistir a”) primarily means “to attend or witness” (literally “stand beside”, Latin assistere) rather than actively helping.',
  },
  {
    id: 'collar',
    english: 'collar',
    englishHint: 'neckband of a shirt or coat',
    options: [
      { code: 'FR', lang: 'French', word: 'col', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'colletto', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Kragen', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'collar', trueMeaning: 'necklace', isFalseFriend: true },
    ],
    explanation: 'Spanish “collar” (like French “collier”) means a piece of jewelry (“necklace”), whereas a shirt collar in Spanish is “cuello”.',
  },
  {
    id: 'carpet',
    english: 'carpet',
    englishHint: 'thick woven floor covering',
    options: [
      { code: 'DE', lang: 'German', word: 'Teppich', trueMeaning: 'carpet, rug', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'tappeto', trueMeaning: 'carpet, rug', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'tapijt', trueMeaning: 'carpet', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'carpeta', trueMeaning: 'file folder, binder', isFalseFriend: true },
    ],
    explanation: 'Centuries ago “carpet” meant a woolen table-cloth on a writing desk — Spanish “carpeta” kept the desk sense (“portfolio / folder”), while English moved it to the floor!',
  },
  {
    id: 'novel',
    english: 'novel',
    englishHint: 'a full-length work of fiction',
    options: [
      { code: 'FR', lang: 'French', word: 'roman', trueMeaning: 'novel', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'romanzo', trueMeaning: 'novel', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'novela', trueMeaning: 'novel', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Novelle', trueMeaning: 'short novella (or legal amendment)', isFalseFriend: true },
    ],
    explanation: 'German “Novelle” (like French “nouvelle”) means a short story or novella — a full-length novel is a “Roman”!',
  },
  {
    id: 'cartoon',
    english: 'cartoon',
    englishHint: 'comic drawing or animated film',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'dibujo animado', trueMeaning: 'animated cartoon', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'cartone animato', trueMeaning: 'animated cartoon', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Zeichentrick', trueMeaning: 'animated cartoon', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'carton', trueMeaning: 'cardboard box', isFalseFriend: true },
    ],
    explanation: 'French “carton” (and German “Karton” / Spanish “cartón”) means stiff “cardboard” — Renaissance painters drew preliminary fresco sketches on heavy pasteboard (“cartone”)!',
  },
  {
    id: 'conductor',
    english: 'conductor',
    englishHint: 'maestro leading an orchestra',
    options: [
      { code: 'DE', lang: 'German', word: 'Dirigent', trueMeaning: 'orchestra conductor', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'direttore', trueMeaning: 'orchestra conductor', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'dirigent', trueMeaning: 'orchestra conductor', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'conducteur', trueMeaning: 'driver (of a car or bus)', isFalseFriend: true },
    ],
    explanation: 'French “conducteur” and Spanish “conductor” mean a vehicle “driver” (Latin conducere, “lead / steer”), whereas an orchestra leader is a “chef d’orchestre”!',
  },
  {
    id: 'argument',
    english: 'argument',
    englishHint: 'a heated quarrel or verbal dispute',
    options: [
      { code: 'DE', lang: 'German', word: 'Streit', trueMeaning: 'quarrel, argument', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'dispute', trueMeaning: 'quarrel, argument', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'litigio', trueMeaning: 'quarrel, fight', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'argumento', trueMeaning: 'storyline / plot of a film or book', isFalseFriend: true },
    ],
    explanation: 'Spanish “argumento” means the “plot” of a movie or novel (or a logical point), never an angry fight (“discusión / pelea”)!',
  },
  {
    id: 'coin',
    english: 'coin',
    englishHint: 'a round piece of metal money',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'moneda', trueMeaning: 'coin, currency', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Münze', trueMeaning: 'coin', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'moneta', trueMeaning: 'coin', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'coin', trueMeaning: 'corner, wedge', isFalseFriend: true },
    ],
    explanation: 'French “coin” kept Latin cuneus’s literal meaning of “wedge / street corner” — English “coin” evolved from the wedge-shaped iron die used to stamp metal money!',
  },
  {
    id: 'arena',
    english: 'arena',
    englishHint: 'a stadium or amphitheater',
    options: [
      { code: 'DE', lang: 'German', word: 'Arena', trueMeaning: 'stadium, arena', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'arène', trueMeaning: 'amphitheater, ring', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'arena', trueMeaning: 'amphitheater', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'arena', trueMeaning: 'sand', isFalseFriend: true },
    ],
    explanation: 'Spanish “arena” preserved Latin harena’s original meaning of “sand” — Roman gladiatorial floors were strewn with sand to soak up blood!',
  },
  {
    id: 'avocado',
    english: 'avocado',
    englishHint: 'creamy green pear-shaped fruit',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'aguacate', trueMeaning: 'avocado', isFalseFriend: false },
      { code: 'PT', lang: 'Portuguese', word: 'abacate', trueMeaning: 'avocado', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Avocado', trueMeaning: 'avocado', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'avocat', trueMeaning: 'lawyer (AND avocado!)', isFalseFriend: true },
    ],
    explanation: 'Folk etymology reshaped Nahuatl ahuacatl into Spanish “aguacate” and French “avocat” — making French for “lawyer” (Latin advocatus) identical to the fruit!',
  },
  {
    id: 'bizarre',
    english: 'bizarre',
    englishHint: 'strange, weird, outlandish',
    options: [
      { code: 'FR', lang: 'French', word: 'bizarre', trueMeaning: 'strange, odd', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'bizarr', trueMeaning: 'strange, grotesque', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'bizar', trueMeaning: 'weird, bizarre', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'bizarro', trueMeaning: 'gallant, brave, generous', isFalseFriend: true },
    ],
    explanation: 'Traditional Spanish “bizarro” (like early Italian bizzarro, “fiery / spirited”) means “dashing, brave, and chivalrous” rather than weird!',
  },
  {
    id: 'blank',
    english: 'blank',
    englishHint: 'empty, unmarked, unwritten',
    options: [
      { code: 'FR', lang: 'French', word: 'vierge', trueMeaning: 'blank (page or tape)', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'en blanco', trueMeaning: 'blank, unwritten', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'in bianco', trueMeaning: 'blank', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'blank', trueMeaning: 'shiny, polished, bare', isFalseFriend: true },
    ],
    explanation: 'German “blank” kept Proto-Germanic *blankaz’s original sense of “gleaming, polished bright” (which Romance borrowed to mean “white”, and English shifted to “empty white space”).',
  },
  {
    id: 'bribe',
    english: 'bribe',
    englishHint: 'illicit money paid to corrupt an official',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'soborno', trueMeaning: 'bribe', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Bestechung', trueMeaning: 'bribe, bribery', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'tangente', trueMeaning: 'bribe, kickback', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'bribe', trueMeaning: 'scrap, fragment, snippet', isFalseFriend: true },
    ],
    explanation: 'Old French “bribe” meant a “scrap of bread given to a beggar” — French kept “tiny fragment”, while English evolved from “beggar’s handout” to “theatrical theft / payoff”!',
  },
  {
    id: 'cave',
    english: 'cave',
    englishHint: 'natural underground cavern in rock',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'cueva', trueMeaning: 'cave, cavern', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'grotta', trueMeaning: 'cave, grotto', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Höhle', trueMeaning: 'cave', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'cave', trueMeaning: 'wine cellar / basement', isFalseFriend: true },
    ],
    explanation: 'In French, a “cave” is a house’s underground cellar (especially a wine cellar!), whereas a natural rock cave is a “grotte” or “caverne”.',
  },
  {
    id: 'college',
    english: 'college',
    englishHint: 'university or higher-education institution',
    options: [
      { code: 'DE', lang: 'German', word: 'Hochschule', trueMeaning: 'college, university', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'hogeschool', trueMeaning: 'university college', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'università', trueMeaning: 'university, college', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'collège', trueMeaning: 'middle school (ages 11–15)', isFalseFriend: true },
    ],
    explanation: 'In France, “collège” is junior high / middle school (ages 11–15), followed by “lycée” (high school) and “université”!',
  },
  {
    id: 'compromise',
    english: 'compromise',
    englishHint: 'mutual middle-ground agreement',
    options: [
      { code: 'DE', lang: 'German', word: 'Kompromiss', trueMeaning: 'mutual compromise', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'compromis', trueMeaning: 'compromise', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'compromis', trueMeaning: 'compromise', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'compromiso', trueMeaning: 'obligation, commitment, engagement', isFalseFriend: true },
    ],
    explanation: 'Spanish “compromiso” means a “binding commitment, appointment, or wedding engagement” (Latin compromittere, “promise together”) rather than meeting halfway.',
  },
  {
    id: 'confetti',
    english: 'confetti',
    englishHint: 'tiny bits of colored paper thrown at parades',
    options: [
      { code: 'FR', lang: 'French', word: 'confettis', trueMeaning: 'paper confetti', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'confeti', trueMeaning: 'paper confetti', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Konfetti', trueMeaning: 'paper confetti', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'confetti', trueMeaning: 'sugared almonds (wedding candy)', isFalseFriend: true },
    ],
    explanation: 'In Italy, “confetti” are sugar-coated almonds tossed at weddings (cognate with English “confection”); paper confetti are called “coriandoli”!',
  },
  {
    id: 'constipate',
    english: 'constipate',
    englishHint: 'to cause difficulty in bowel movement',
    options: [
      { code: 'FR', lang: 'French', word: 'constiper', trueMeaning: 'to constipate', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'stiticizzare', trueMeaning: 'to constipate', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'verstopfen', trueMeaning: 'to clog, constipate', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'constipar', trueMeaning: 'to give a head cold / stuffy nose', isFalseFriend: true },
    ],
    explanation: 'In Spanish, “estar constipado” usually means having a stuffy nose or common cold (Latin constipare, “cram / congest”)!',
  },
  {
    id: 'crayon',
    english: 'crayon',
    englishHint: 'colored wax stick used by children',
    options: [
      { code: 'DE', lang: 'German', word: 'Wachsmalstift', trueMeaning: 'wax crayon', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'crayón', trueMeaning: 'wax crayon', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'pastello a cera', trueMeaning: 'wax crayon', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'crayon', trueMeaning: 'ordinary graphite pencil', isFalseFriend: true },
    ],
    explanation: 'French “crayon” (from craie, “chalk”, < Latin creta) simply means any ordinary “pencil” — wax crayons are “crayons de cire”!',
  },
  {
    id: 'curate',
    english: 'curate',
    englishHint: 'to select and organize an exhibition',
    options: [
      { code: 'DE', lang: 'German', word: 'kuratieren', trueMeaning: 'to curate an exhibit', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'cureren', trueMeaning: 'to curate', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'kurera', trueMeaning: 'to cure / curate', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'curare', trueMeaning: 'to heal, treat medically, care for', isFalseFriend: true },
    ],
    explanation: 'Italian “curare” (from Latin cura, “care”) primarily means “to treat or heal a patient”, sharing its root with English “cure” and “curious”!',
  },
  {
    id: 'demand',
    english: 'demand',
    englishHint: 'to insist forcefully or command',
    options: [
      { code: 'DE', lang: 'German', word: 'fordern', trueMeaning: 'to demand', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'exigir', trueMeaning: 'to demand', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'eisen', trueMeaning: 'to demand', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'demander', trueMeaning: 'to politely ask or request', isFalseFriend: true },
    ],
    explanation: 'French “demander” (and Italian “domandare”) simply means “to ask” — forceful English “demand” translates to French “exiger”!',
  },
  {
    id: 'disgrace',
    english: 'disgrace',
    englishHint: 'shame, dishonor, loss of respect',
    options: [
      { code: 'DE', lang: 'German', word: 'Schande', trueMeaning: 'shame, disgrace', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'honte', trueMeaning: 'shame, disgrace', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'schande', trueMeaning: 'disgrace', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'disgrazia', trueMeaning: 'misfortune, tragic accident', isFalseFriend: true },
    ],
    explanation: 'Italian “disgrazia” (and Spanish “desgracia”) means an unlucky “accident or misfortune” rather than moral shame (“vergogna”).',
  },
  {
    id: 'disgust',
    english: 'disgust',
    englishHint: 'strong revulsion or nausea',
    options: [
      { code: 'FR', lang: 'French', word: 'dégoût', trueMeaning: 'disgust, revulsion', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'disgusto', trueMeaning: 'disgust, distaste', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Ekel', trueMeaning: 'disgust', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'disgusto', trueMeaning: 'annoyance, upset, quarrel', isFalseFriend: true },
    ],
    explanation: 'Spanish “disgusto” is much milder — “displeasure, disappointment, or a family spat” — whereas visceral revulsion is “asco”!',
  },
  {
    id: 'diversion',
    english: 'diversion',
    englishHint: 'a detour or tactical distraction',
    options: [
      { code: 'FR', lang: 'French', word: 'détournement', trueMeaning: 'diversion, detour', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Ablenkung', trueMeaning: 'distraction, diversion', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'omleiding', trueMeaning: 'traffic diversion', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'diversión', trueMeaning: 'fun, entertainment, merriment', isFalseFriend: true },
    ],
    explanation: 'Spanish “diversión” (and Italian “divertimento”) evolved from “turning the mind away from toil” into everyday “fun and entertainment”!',
  },
  {
    id: 'douche',
    english: 'douche',
    englishHint: 'a medical rinsing jet (or slang insult)',
    options: [
      { code: 'FR', lang: 'French', word: 'douche', trueMeaning: 'everyday bathroom shower', isFalseFriend: true },
      { code: 'ES', lang: 'Spanish', word: 'irrigación', trueMeaning: 'medical rinse', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'lavanda', trueMeaning: 'medical wash', isFalseFriend: false },
      { code: 'EL', lang: 'Greek', word: 'πλύση', trueMeaning: 'rinse, washing', isFalseFriend: false },
    ],
    explanation: 'In French, German (“Dusche”), Dutch (“douche”), and Russian (“душ”), this word simply means an ordinary morning “shower” (ultimately from Latin ductus, “water pipe”)!',
  },
  {
    id: 'educate',
    english: 'educate',
    englishHint: 'to school or instruct academically',
    options: [
      { code: 'DE', lang: 'German', word: 'ausbilden', trueMeaning: 'to educate, train', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'instruire', trueMeaning: 'to educate, teach', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'onderwijzen', trueMeaning: 'to teach, educate', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'educato', trueMeaning: 'polite, well-mannered', isFalseFriend: true },
    ],
    explanation: 'In Italian (“educato”) and Spanish (“educado”), the adjective means “polite and courteous” — calling someone “maleducado” means “rude”, not unschooled!',
  },
  {
    id: 'envy',
    english: 'envy',
    englishHint: 'jealous resentment of another’s fortune',
    options: [
      { code: 'DE', lang: 'German', word: 'Neid', trueMeaning: 'envy, jealousy', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'envidia', trueMeaning: 'envy', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'invidia', trueMeaning: 'envy', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'envie', trueMeaning: 'craving, desire, urge (“avoir envie”)', isFalseFriend: true },
    ],
    explanation: 'While French “envie” can mean envy, in everyday speech “j’ai envie de…” simply means “I feel like / I want” (from Latin invidia, “looking askance upon”)!',
  },
  {
    id: 'excite',
    english: 'excite',
    englishHint: 'to thrill with happy enthusiasm',
    options: [
      { code: 'DE', lang: 'German', word: 'begeistern', trueMeaning: 'to thrill, excite', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'emocionar', trueMeaning: 'to thrill, excite', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'entusiasmare', trueMeaning: 'to excite', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'exciter', trueMeaning: 'to arouse sexually or agitate', isFalseFriend: true },
    ],
    explanation: 'Saying “Je suis excité” in French (or “excitado” in Spanish/Portuguese) carries strong sexual connotations — use “avoir hâte” or “être ravi” instead!',
  },
  {
    id: 'exit',
    english: 'exit',
    englishHint: 'way out of a building or highway',
    options: [
      { code: 'FR', lang: 'French', word: 'sortie', trueMeaning: 'exit, way out', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Ausgang', trueMeaning: 'exit, way out', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'uscita', trueMeaning: 'exit', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'éxito', trueMeaning: 'success, triumph, hit', isFalseFriend: true },
    ],
    explanation: 'Spanish “éxito” evolved from Latin exitus (“outcome / result”) to mean “great success” — the door out is “salida”!',
  },
  {
    id: 'experience',
    english: 'experience',
    englishHint: 'lived knowledge gained over time',
    options: [
      { code: 'DE', lang: 'German', word: 'Erfahrung', trueMeaning: 'life experience', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'esperienza', trueMeaning: 'experience', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'experiencia', trueMeaning: 'experience', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'expérience', trueMeaning: 'laboratory experiment (as well as experience)', isFalseFriend: true },
    ],
    explanation: 'In French, “faire une expérience” means conducting a scientific “experiment” — both English words split from Latin experientia (“trying / testing”)!',
  },
  {
    id: 'firm',
    english: 'firm',
    englishHint: 'a business company or partnership',
    options: [
      { code: 'DE', lang: 'German', word: 'Firma', trueMeaning: 'business company', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'firma', trueMeaning: 'commercial firm', isFalseFriend: false },
      { code: 'PL', lang: 'Polish', word: 'firma', trueMeaning: 'company, firm', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'firma', trueMeaning: 'handwritten signature', isFalseFriend: true },
    ],
    explanation: 'Italian and Spanish “firma” mean a “signature” (making a document binding / firm) — Italian merchants’ trading houses took their name from the partners’ “firma”!',
  },
  {
    id: 'formidable',
    english: 'formidable',
    englishHint: 'intimidating, fearsome, hard to defeat',
    options: [
      { code: 'IT', lang: 'Italian', word: 'temibile', trueMeaning: 'fearsome, formidable', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'furchterregend', trueMeaning: 'fearsome', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'geducht', trueMeaning: 'formidable, feared', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'formidable', trueMeaning: 'wonderful, fantastic, terrific', isFalseFriend: true },
    ],
    explanation: 'Just as English “terrific” shifted from “causing terror” to “great!”, French “formidable” (from Latin formido, “dread”) now means “wonderful / marvelous”!',
  },
  {
    id: 'gentile',
    english: 'gentile',
    englishHint: 'non-Jewish person',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'gentil', trueMeaning: 'gentile (or courteous)', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Nichtjude', trueMeaning: 'gentile', isFalseFriend: false },
      { code: 'EL', lang: 'Greek', word: 'εθνικός', trueMeaning: 'gentile, of the nations', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'gentile', trueMeaning: 'kind, polite, gentle', isFalseFriend: true },
    ],
    explanation: 'Italian “gentile” and French “gentil” simply mean “kind / nice” — Latin gentilis (“of the same clan”) branched into “gentile”, “gentle”, “genteel”, and “jaunty”!',
  },
  {
    id: 'gross',
    english: 'gross',
    englishHint: 'disgusting, repulsive (or total before tax)',
    options: [
      { code: 'FR', lang: 'French', word: 'dégoûtant', trueMeaning: 'gross, disgusting', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'asqueroso', trueMeaning: 'gross, disgusting', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'schifoso', trueMeaning: 'gross, disgusting', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'groß', trueMeaning: 'tall, large, great', isFalseFriend: true },
    ],
    explanation: 'German “groß” simply means “big, tall, or great” (cognate with French “gros”, “large/fat”), without English’s modern slang sense of repulsive.',
  },
  {
    id: 'habit',
    english: 'habit',
    englishHint: 'a regular behavioral routine',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'hábito', trueMeaning: 'habit, custom', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'abitudine', trueMeaning: 'habit, routine', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Gewohnheit', trueMeaning: 'habit', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'habit', trueMeaning: 'suit of clothes, garment', isFalseFriend: true },
    ],
    explanation: 'In French, “habits” means “clothes” (preserved in English only in “monk’s habit” or “riding habit”), whereas a behavioral habit is “habitude”!',
  },
  {
    id: 'hazard',
    english: 'hazard',
    englishHint: 'danger, peril, or safety risk',
    options: [
      { code: 'DE', lang: 'German', word: 'Gefahr', trueMeaning: 'danger, hazard', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'peligro', trueMeaning: 'danger, hazard', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'pericolo', trueMeaning: 'danger, hazard', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'hasard', trueMeaning: 'chance, coincidence, luck', isFalseFriend: true },
    ],
    explanation: 'French “par hasard” means “by chance / coincidence” (from Arabic az-zahr, “the gaming die”) — English emphasized the danger of gambling!',
  },
  {
    id: 'horn',
    english: 'horn',
    englishHint: 'curved animal horn or brass instrument',
    options: [
      { code: 'DE', lang: 'German', word: 'Horn', trueMeaning: 'animal or musical horn', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'hoorn', trueMeaning: 'horn', isFalseFriend: false },
      { code: 'DA', lang: 'Danish', word: 'horn', trueMeaning: 'horn', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'hörn', trueMeaning: 'street or room corner', isFalseFriend: true },
    ],
    explanation: 'With umlaut, Swedish “hörn” means “corner” (an angled projection, from the same Proto-Germanic *hurną as un-umlauted Swedish “horn”)!',
  },
  {
    id: 'idiom',
    english: 'idiom',
    englishHint: 'figurative expression (“spill the beans”)',
    options: [
      { code: 'FR', lang: 'French', word: 'expression idiomatique', trueMeaning: 'figurative idiom', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Redewendung', trueMeaning: 'idiom, figure of speech', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'idioom', trueMeaning: 'idiom', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'idioma', trueMeaning: 'language (such as Spanish or Japanese)', isFalseFriend: true },
    ],
    explanation: 'Spanish and Portuguese “idioma” mean an entire “language” (from Greek idioma, “distinctive speech”), whereas a figurative idiom is “modismo”!',
  },
  {
    id: 'ignore',
    english: 'ignore',
    englishHint: 'to deliberately pay no attention to',
    options: [
      { code: 'DE', lang: 'German', word: 'ignorieren', trueMeaning: 'to deliberately ignore', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'negeren', trueMeaning: 'to ignore', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'ignorera', trueMeaning: 'to ignore', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'ignorer', trueMeaning: 'to be unaware of / not know', isFalseFriend: true },
    ],
    explanation: 'Traditionally in French (“Je l’ignore”) and Spanish (“ignorar”), the verb keeps Latin ignorare’s meaning “to not know”, rather than snubbing someone!',
  },
  {
    id: 'injure',
    english: 'injure',
    englishHint: 'to wound or physically hurt',
    options: [
      { code: 'DE', lang: 'German', word: 'verletzen', trueMeaning: 'to injure, hurt', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'herir', trueMeaning: 'to wound, injure', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'ferire', trueMeaning: 'to wound, injure', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'injurier', trueMeaning: 'to hurl verbal insults at', isFalseFriend: true },
    ],
    explanation: 'French “injure” / “injurier” (and Spanish “injuriar”) means verbal “insult / slander” (Latin iniuria, “wrong / injustice”), whereas physical injury is “blesser”!',
  },
  {
    id: 'intoxicate',
    english: 'intoxicate',
    englishHint: 'to make drunk with alcohol',
    options: [
      { code: 'DE', lang: 'German', word: 'berauschen', trueMeaning: 'to intoxicate', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'berusa', trueMeaning: 'to intoxicate', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'bedwelmen', trueMeaning: 'to intoxicate', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'intoxiquer', trueMeaning: 'to poison (e.g. food poisoning)', isFalseFriend: true },
    ],
    explanation: 'French “intoxiquer” and Spanish “intoxicar” keep the literal Greek toxikon (“arrow poison”) sense — “food or chemical poisoning”, not tipsiness!',
  },
  {
    id: 'introduce',
    english: 'introduce',
    englishHint: 'to present two people to each other',
    options: [
      { code: 'DE', lang: 'German', word: 'vorstellen', trueMeaning: 'to introduce people', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'presentar', trueMeaning: 'to introduce people', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'presentare', trueMeaning: 'to introduce people', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'introduire', trueMeaning: 'to insert inside', isFalseFriend: true },
    ],
    explanation: 'In French and Spanish, “introduire / introducir” literally means “to insert” (like a key in a lock) — you always “présenter” people!',
  },
  {
    id: 'journey',
    english: 'journey',
    englishHint: 'a long trip or voyage',
    options: [
      { code: 'DE', lang: 'German', word: 'Reise', trueMeaning: 'journey, trip', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'viaggio', trueMeaning: 'journey, voyage', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'viaje', trueMeaning: 'journey, trip', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'journée', trueMeaning: 'daytime / a single day’s span', isFalseFriend: true },
    ],
    explanation: 'French “journée” (and Spanish “jornada” / Italian “giornata”) means “a day’s span” (from Latin diurnus) — English shifted it to “a day’s travel”!',
  },
  {
    id: 'large',
    english: 'large',
    englishHint: 'big in overall size or scale',
    options: [
      { code: 'DE', lang: 'German', word: 'groß', trueMeaning: 'large, big', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'grande', trueMeaning: 'large, big', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'groot', trueMeaning: 'large, big', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'largo', trueMeaning: 'long in length', isFalseFriend: true },
    ],
    explanation: 'Spanish “largo” means “long” (whereas French “large” and Italian “largo” mean “wide”) — none of them mean general English “big” (“grande”)!',
  },
  {
    id: 'location',
    english: 'location',
    englishHint: 'a place, site, or position',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'ubicación', trueMeaning: 'location, site', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Standort', trueMeaning: 'location, site', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'posizione', trueMeaning: 'location, position', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'location', trueMeaning: 'rental / lease (car or apartment)', isFalseFriend: true },
    ],
    explanation: 'In French, “location de voitures” means “car rental” (from Latin locare, “to place out for hire”), not geographical coordinates!',
  },
  {
    id: 'magazine',
    english: 'magazine',
    englishHint: 'glossy periodical publication',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'revista', trueMeaning: 'magazine', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'rivista', trueMeaning: 'magazine', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Zeitschrift', trueMeaning: 'magazine', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'magasin', trueMeaning: 'retail shop or store', isFalseFriend: true },
    ],
    explanation: 'Arabic makhāzin (“storehouses”) became French “magasin” (a shop) and Russian “магазин” (grocery store), while English made it a “storehouse of articles”!',
  },
  {
    id: 'marmalade',
    english: 'marmalade',
    englishHint: 'bitter-orange citrus peel preserve',
    options: [
      { code: 'FR', lang: 'French', word: 'marmelade', trueMeaning: 'citrus marmalade / compote', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'marmelade', trueMeaning: 'citrus marmalade', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'marmelad', trueMeaning: 'marmalade', isFalseFriend: false },
      { code: 'PT', lang: 'Portuguese', word: 'marmelada', trueMeaning: 'firm quince paste', isFalseFriend: true },
    ],
    explanation: 'Portuguese “marmelada” comes from “marmelo” (quince, from Greek melimelon, “honey-apple”) and still means thick quince paste, while German/Spanish apply it to any fruit jam!',
  },
  {
    id: 'molest',
    english: 'molest',
    englishHint: 'to sexually assault or abuse',
    options: [
      { code: 'DE', lang: 'German', word: 'missbrauchen', trueMeaning: 'to abuse, molest', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'agresser', trueMeaning: 'to assault', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'misbruiken', trueMeaning: 'to abuse', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'molestar', trueMeaning: 'to bother, annoy, inconvenience', isFalseFriend: true },
    ],
    explanation: 'Spanish “molestar” (and Italian “molestare” in mild contexts) keeps Latin molestus’s everyday sense: “No molestar” on a hotel door simply means “Do not disturb”!',
  },
  {
    id: 'mundane',
    english: 'mundane',
    englishHint: 'humdrum, dull, everyday',
    options: [
      { code: 'DE', lang: 'German', word: 'alltäglich', trueMeaning: 'everyday, mundane', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'alledaags', trueMeaning: 'everyday, mundane', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'vardaglig', trueMeaning: 'everyday, mundane', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'mondain', trueMeaning: 'glamorous, high-society, jet-setting', isFalseFriend: true },
    ],
    explanation: 'Latin mundanus (“of the world” vs. the monastery) became drab “ordinary” in English, but chic “high-society” in French “mondain” and German “mondän”!',
  },
  {
    id: 'notorious',
    english: 'notorious',
    englishHint: 'infamous for something bad',
    options: [
      { code: 'DE', lang: 'German', word: 'berüchtigt', trueMeaning: 'infamous, notorious', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'berucht', trueMeaning: 'notorious, infamous', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'ökänd', trueMeaning: 'notorious', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'notoire', trueMeaning: 'well-known, evident (neutral or positive)', isFalseFriend: true },
    ],
    explanation: 'French “notoire” and Spanish “notorio” simply mean “widely known / prominent” (Latin notorius) without English’s criminal stigma!',
  },
  {
    id: 'pain',
    english: 'pain',
    englishHint: 'physical ache or suffering',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'dolor', trueMeaning: 'pain, ache', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Schmerz', trueMeaning: 'pain', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'dolore', trueMeaning: 'pain', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'pain', trueMeaning: 'bread', isFalseFriend: true },
    ],
    explanation: 'French “pain” comes from Latin panis (“bread”, cognate with “companion”), completely unrelated to English “pain” (from Latin poena, “penalty”)!',
  },
  {
    id: 'parent',
    english: 'parent',
    englishHint: 'a mother or father',
    options: [
      { code: 'FR', lang: 'French', word: 'parent', trueMeaning: 'parent (or relative)', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Elternteil', trueMeaning: 'parent', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'ouder', trueMeaning: 'parent', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'parente', trueMeaning: 'any extended relative (cousin, uncle, in-law)', isFalseFriend: true },
    ],
    explanation: 'Italian “parenti” and Spanish “parientes” mean all your “relatives” — mothers and fathers specifically are “genitori” (IT) or “padres” (ES)!',
  },
  {
    id: 'pepperoni',
    english: 'pepperoni',
    englishHint: 'spicy cured salami slices on pizza',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'salami picante', trueMeaning: 'spicy salami', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'salami piquant', trueMeaning: 'spicy salami', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Peperonisalami', trueMeaning: 'pepperoni sausage', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'peperoni', trueMeaning: 'sweet bell peppers', isFalseFriend: true },
    ],
    explanation: 'Ordering “pizza ai peperoni” in Italy gets you sliced bell peppers! Italian-Americans coined “pepperoni” sausage in early-1900s New York; in Italy ask for “salame piccante”.',
  },
  {
    id: 'physician',
    english: 'physician',
    englishHint: 'a medical doctor',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'médico', trueMeaning: 'medical doctor', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Arzt', trueMeaning: 'medical doctor', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'medico', trueMeaning: 'medical doctor', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'physicien', trueMeaning: 'physicist (quantum / particle scientist)', isFalseFriend: true },
    ],
    explanation: 'French “physicien” (like German “Physiker”) is a scientist who studies physics — a medical doctor is a “médecin”!',
  },
  {
    id: 'prune',
    english: 'prune',
    englishHint: 'a dried wrinkled plum',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'ciruela pasa', trueMeaning: 'dried prune', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'prugna secca', trueMeaning: 'dried prune', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Backpflaume', trueMeaning: 'dried prune', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'prune', trueMeaning: 'fresh juicy plum', isFalseFriend: true },
    ],
    explanation: 'In French, a “prune” is a fresh plum off the tree, whereas a dried prune is its diminutive, “pruneau”!',
  },
  {
    id: 'raisin',
    english: 'raisin',
    englishHint: 'a sweet dried grape',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'pasa', trueMeaning: 'dried raisin', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Rosine', trueMeaning: 'dried raisin', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'uvetta', trueMeaning: 'dried raisin', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'raisin', trueMeaning: 'fresh grape on the vine', isFalseFriend: true },
    ],
    explanation: 'Anglo-Norman grocers imported dried French grapes as “raisins”, while in France “raisin” still means fresh grapes (and dried ones are “raisins secs”)!',
  },
  {
    id: 'realize',
    english: 'realize',
    englishHint: 'to suddenly become aware of',
    options: [
      { code: 'DE', lang: 'German', word: 'bemerken', trueMeaning: 'to realize, notice', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'beseffen', trueMeaning: 'to realize', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'inse', trueMeaning: 'to realize', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'realizar', trueMeaning: 'to carry out, accomplish, make real', isFalseFriend: true },
    ],
    explanation: 'Spanish “realizar” (and traditional French “réaliser”) means “to make real / accomplish” — “suddenly realizing” something in Spanish is “darse cuenta”!',
  },
  {
    id: 'resume',
    english: 'resume',
    englishHint: 'to start again after a pause',
    options: [
      { code: 'IT', lang: 'Italian', word: 'riprendere', trueMeaning: 'to resume, continue', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'reanudar', trueMeaning: 'to resume', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'fortsetzen', trueMeaning: 'to resume, continue', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'résumer', trueMeaning: 'to summarize briefly', isFalseFriend: true },
    ],
    explanation: 'French “résumer” (and Spanish “resumir”) means “to summarize” — which is why American English borrowed the noun “résumé” for a one-page career summary!',
  },
  {
    id: 'retire',
    english: 'retire',
    englishHint: 'to permanently stop working in old age',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'jubilarse', trueMeaning: 'to retire from work', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'in Rente gehen', trueMeaning: 'to retire', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'andare in pensione', trueMeaning: 'to retire', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'retirer', trueMeaning: 'to pull out, remove, withdraw cash', isFalseFriend: true },
    ],
    explanation: 'In French, “retirer de l’argent” means withdrawing money from an ATM (“pulling back”) — retiring from your career is “prendre sa retraite”!',
  },
  {
    id: 'robe',
    english: 'robe',
    englishHint: 'loose bathrobe or ceremonial gown',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'bata', trueMeaning: 'bathrobe, dressing gown', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Bademantel', trueMeaning: 'bathrobe', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'vestaglia', trueMeaning: 'dressing gown, robe', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'robe', trueMeaning: 'woman’s dress', isFalseFriend: true },
    ],
    explanation: 'French “robe” means any woman’s “dress” (originally Frankish *rauba, “booty / garments stripped in battle” — the exact doublet of English “rob”!).',
  },
  {
    id: 'smoking',
    english: 'smoking',
    englishHint: 'inhaling tobacco smoke',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'roken', trueMeaning: 'smoking tobacco', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'rökning', trueMeaning: 'smoking tobacco', isFalseFriend: false },
      { code: 'DA', lang: 'Danish', word: 'rygning', trueMeaning: 'smoking tobacco', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'smoking', trueMeaning: 'black-tie tuxedo jacket', isFalseFriend: true },
    ],
    explanation: 'Across French, German (“Smoking”), Italian, Spanish (“esmoquin”), and Russian (“смокинг”), this pseudo-anglicism clipped Victorian gentlemen’s “smoking jacket” to mean a formal tuxedo!',
  },
];

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildShuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface CognateDetectiveGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const CognateDetectiveGame: React.FC<CognateDetectiveGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const deckRef = React.useRef<number[]>(buildShuffledIndices(CHALLENGES.length));
  const [idx, setIdx] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [wrongClicks, setWrongClicks] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const handleNext = React.useCallback(() => {
    setIdx((cur) => {
      if (deckRef.current.length === 0) {
        deckRef.current = buildShuffledIndices(CHALLENGES.length);
      }
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && CHALLENGES.length > 1) {
        if (deckRef.current.length === 0) {
          deckRef.current = buildShuffledIndices(CHALLENGES.length);
        }
        next = deckRef.current.pop() ?? ((cur + 1) % CHALLENGES.length);
      }
      return next;
    });
    setWrongClicks([]);
    setSolved(false);
  }, []);

  const handleReveal = React.useCallback(() => {
    setSolved(true);
  }, []);

  React.useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  React.useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  React.useEffect(() => {
    onStatusChange?.({
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, handleNext]);

  const challenge = CHALLENGES[idx % CHALLENGES.length];
  const options = useMemo(() => seededShuffle(challenge.options, idx * 31 + 17), [challenge, idx]);

  const handlePick = (opt: CognateOption) => {
    if (solved) return;
    if (opt.isFalseFriend) {
      setSolved(true);
    } else if (!wrongClicks.includes(opt.code + opt.word)) {
      setWrongClicks((prev) => [...prev, opt.code + opt.word]);
    }
  };

  const advanceSwipe = useGameAdvance(solved, handleNext);

  return (
    <div
      className="card"
      {...advanceSwipe.bindings}
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.05rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Earth size={15} style={{ color: 'var(--origin-greek)' }} />
            <span className="eyebrow" style={{ color: 'var(--origin-greek)' }}>Cognate Detective</span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button className="bare-icon-btn" onClick={handleNext} aria-label="Next cognate puzzle" title="New puzzle">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <p className="game-instruction">Spot the false friend</p>
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '0.2rem',
          }}
        >
          <button
            type="button"
            onClick={() => onSelectWord(challenge.english === 'embarrassed' ? 'embarrass' : challenge.english)}
            className="word-specimen"
            style={{ fontSize: '1.55rem', fontWeight: 500, color: 'var(--ink-primary)', padding: 0, lineHeight: 1.2 }}
          >
            {challenge.english}
          </button>
          <span style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
            “{challenge.englishHint}”
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '0.65rem' }}>
        {options.map((opt) => {
          const key = opt.code + opt.word;
          const wasWrong = wrongClicks.includes(key);
          const isWinner = solved && opt.isFalseFriend;

          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';

          if (isWinner) {
            bg = 'var(--accent-sage-soft)';
            border = 'var(--accent-sage)';
            color = 'var(--accent-sage)';
          } else if (wasWrong) {
            bg = 'var(--accent-amber-soft)';
            border = 'var(--accent-amber)';
            color = 'var(--accent-amber)';
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => handlePick(opt)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.25rem',
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-md)',
                background: bg,
                border: `1.5px solid ${border}`,
                textAlign: 'left',
                transition: 'all 140ms ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.6rem' }}>
                <span className="word-specimen" style={{ fontSize: '1.25rem', fontWeight: 500, color, lineHeight: 1.25, overflowWrap: 'anywhere', minWidth: 0 }}>
                  {opt.word}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>{opt.lang}</span>
                  <CountryFlag code={opt.code} title={opt.lang} size={22} />
                </span>
              </div>
              {(solved || wasWrong) && (
                <span style={{ fontSize: '0.86rem', color: isWinner ? 'var(--accent-sage)' : 'var(--ink-secondary)' }}>
                  “{opt.trueMeaning}”
                </span>
              )}
            </button>
          );
        })}
      </div>

      {solved && !stickyFooter && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary game-next-btn" onClick={handleNext}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
