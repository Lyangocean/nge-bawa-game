// Who the player is: boy or girl, hair, skin, thanaka, bag, something to wear, and a name.
import { C } from './palette.js';
export const HAIR = [['sweep', 'short'], ['braids', 'pony', 'bun']];
export const BAGS = [null, '#35b3a4', '#8f7be0', '#4aa3e6', '#f4a52e', '#f48fb1']; // the first is the red Shan weave
const TINT = [C.red, C.teal, C.purple, C.blue, C.orange, C.pink];
// things to wear: found by exploring the yard (how many finds each one needs)
export const WEAR = [
  { id: 'none', need: 0, t: ['Nothing', 'မဝတ်ဘူး'] },
  { id: 'flower', need: 3, t: ['Padauk flower', 'ပိတောက်ပန်း'] },
  { id: 'khamauk', need: 7, t: ['Bamboo hat', 'ခမောက်'] },
  { id: 'crown', need: 12, t: ['Paper crown', 'စက္ကူသရဖူ'] },
  { id: 'wings', need: 16, t: ['Butterfly wings', 'လိပ်ပြာတောင်ပံ'] },
];
export const NAMES = [['Min Min', 'Thiha', 'Zaw Zaw', 'Htet Htet', 'Kyaw Kyaw', 'Nay Lin', 'Bo Bo', 'Wai Yan', 'Pyae Sone', 'Lin Lin'], ['Thiri', 'Hnin Hnin', 'Ei Ei', 'May Thu', 'Khin Khin', 'Yamin', 'Su Myat', 'Phyu Phyu', 'Nandar', 'Cherry']];
export const anyName = (girl, not) => { const L = NAMES[girl ? 1 : 0].filter(n => n !== not); return L[Math.floor(Math.random() * L.length)]; };
export const NAMELEN = 14;
// keep what people type short and tidy; whole letters only, so Burmese vowel signs are never cut off
const letters = s => typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('my', { granularity: 'grapheme' }).segment(s)].map(q => q.segment) : Array.from(s);
export const cleanName = s => letters(String(s || '').replace(/[\u0000-\u001f<>&"`\\]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NAMELEN).join('').trim();
export const newMe = () => ({ girl: 0, hair: 0, skin: 0, than: 0, bag: 0, wear: 0, name: '' });
export const fixMe = m => { const q = { ...newMe(), ...m }; q.girl = q.girl ? 1 : 0; q.hair %= HAIR[q.girl].length; q.skin %= 4; q.than %= 3; q.bag %= BAGS.length; q.wear %= WEAR.length; q.name = cleanName(q.name); return q; };
export function lookOf(me) { // -> options for a Kid
  const w = WEAR[me.wear]?.id; return { id: 'hero', en: me.name, my: me.name, girl: !!me.girl, style: HAIR[me.girl][me.hair], bow: me.girl ? (me.bag ? TINT[me.bag] : C.pink) : undefined, skin: C.skin[me.skin], bagTint: TINT[me.bag], bagCol: BAGS[me.bag], face: { thanaka: me.than, lash: !!me.girl }, flower: w === 'flower' ? '#ffcf3a' : undefined, khamauk: w === 'khamauk', crown: w === 'crown', wings: w === 'wings' };
}
