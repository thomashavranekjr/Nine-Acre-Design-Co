const DAY = 86400e3;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** "Just now", "2 hours ago", "Today, 9:14 AM", "Yesterday", "Nov 24". */
export function when(iso: string, opts: { time?: boolean } = {}) {
  const t = Date.parse(iso), now = Date.now(), diff = now - t;
  if (diff < 60e3) return 'Just now';
  if (diff < 12 * 3600e3 && !opts.time) {
    const h = Math.round(diff / 3600e3);
    return h < 1 ? `${Math.round(diff / 60e3)} min ago` : `${h} hour${h === 1 ? '' : 's'} ago`;
  }
  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  const clock = new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return opts.time ? `Today, ${clock}` : 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const firstName = (name: string) => (name.startsWith('Dr.') ? 'Dr. ' + name.split(' ').at(-1) : name.split(' ')[0]!);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
