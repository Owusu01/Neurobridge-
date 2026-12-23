const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
/** Date-only strings are read as local dates, so they never slip by a day. */
export const formatDate = (value) => day.format(new Date(value.length === 10 ? `${value}T12:00` : value));
export const formatTime = (value) => time.format(new Date(value));
export const cedis = (n) => (n ? `GH₵ ${Number(n).toLocaleString('en-GH', { minimumFractionDigits: 2 })}` : 'Free');
export const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);
};
export const place = (x) => [x.town, x.region].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "A verified donor" becomes "a verified donor" mid-sentence. Real names keep their capital. */
export const midway = (label) => label.replace(/^A (?=[a-z])/, 'a ');
export const lower = (name) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
