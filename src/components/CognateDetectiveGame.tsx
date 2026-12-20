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
