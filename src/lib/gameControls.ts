export interface GameStageStatus {
  /** Whether the active puzzle has an in-progress selection that can be cleared via the top-right Clear icon */
  canClear?: boolean;
  /** Whether the active puzzle can currently be revealed via the header Reveal icon */
  canReveal: boolean;
  /** Whether the active puzzle is complete and ready for the sticky Next button */
  solved: boolean;
  /** Handler invoked by the sticky footer Next button */
  onNext?: () => void;
}

const UNSUITABLE_GAME_WORD_RX =
  /^(?:fuck|fucker|fucking|fucked|motherfucker|shit|shitty|bullshit|horseshit|cunt|cock|cocksucker|dick|dickhead|pussy|twat|whore|slut|bitch|asshole|arsehole|bastard|piss|wank|wanker|dildo|jizz|cum|semen|penis|vagina|clitoris|scrotum|anus|fellatio|rape|rapist|raping|nigger|nigga|negro|faggot|fag|dyke|kike|spic|wetback|chink|gook|coon|tranny|retard|retarded)$/i;

const UNSUITABLE_GAME_GLOSS_RX =
  /\b(?:vulgar|profanity|ethnic slur|racial slur|homophobic slur|derogatory|pejorative|offensive|sexual intercourse|genitalia)\b/i;

/**
 * Filters slurs, explicit profanity, and offensive senses out of procedural game boards
 * and auto-ranked example lists while keeping the full Wiktionary lexicon searchable.
 */
export function isCleanGameWord(word: string, shortGloss?: string): boolean {
  if (!word || UNSUITABLE_GAME_WORD_RX.test(word)) return false;
  if (shortGloss && UNSUITABLE_GAME_GLOSS_RX.test(shortGloss)) return false;
  return true;
}

