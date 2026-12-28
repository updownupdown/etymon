import formsJson from '../data/everyday-forms.json';
import type { FormKind } from './lexiconStore';

/**
 * Spellings that are nearly always a form of another word, though a rarer word is spelled the same: "made"
 * is a past form of make, and once in a while a grub. An address or a search for one leads to the everyday
 * word. The page of its own keeps the same address with OWN after it.
 */
const FORMS: Record<string, string[]> = Object.assign(Object.create(null), formsJson.forms);

const OWN = '~';

export interface EverydayForm {
  /** The word people mean. */
  of: string;
  kind: FormKind;
  /** What the page of its own is about, in short. */
  also?: string;
}

export function everydayForm(id: string): EverydayForm | null {
  const f = FORMS[id];
  return f ? { of: f[0], kind: f[1] as FormKind, also: f[2] } : null;
}

/** The address of exactly this entry, for taps on a word already shown in the app. */
export const ownAddress = (id: string): string => (id in FORMS ? id + OWN : id);

/** The entry an address is about, and whether it asks for that spelling's own page. */
export function readAddress(address: string): { id: string; own: boolean } {
  return address.endsWith(OWN) ? { id: address.slice(0, -OWN.length), own: true } : { id: address, own: false };
}
