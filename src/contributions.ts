import { site } from './site';

export const contributionMonths = 4;
const profile = site.socials.find((social) => social.label === 'GitHub')?.href;

async function loadCalendar() {
  if (!profile) return;
  const user = new URL(profile).pathname.split('/')[1];
  const response = await fetch(`https://github.com/users/${user}/contributions`, {
    headers: { 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

  // GitHub groups cells by weekday and puts each count in the following tooltip.
  const html = await response.text();
  const cell = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"[^>]*><\/td>\s*<tool-tip[^>]*>(No|[\d,]+) contributions? on /g;
  const year = Array.from(html.matchAll(cell), ([, date, level, count]) => ({
    date, level, count: count === 'No' ? 0 : Number(count.replaceAll(',', '')),
  })).sort((a, b) => a.date.localeCompare(b.date));

  // End on GitHub's latest day and clamp the cutoff to the shorter month's last day.
  const latest = year.at(-1);
  if (!latest) throw new Error('Missing GitHub calendar');
  const end = new Date(latest.date);
  const month = end.getUTCMonth() - contributionMonths;
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), month + 1, 0)).getUTCDate();
  const cutoff = Date.UTC(end.getUTCFullYear(), month, Math.min(end.getUTCDate(), lastDay));
  const dayMs = 86_400_000;
  const days = year.slice(-(end.getTime() - cutoff) / dayMs);
  if (days.some(({ date }, i) => Date.parse(date) !== cutoff + (i + 1) * dayMs)) {
    throw new Error('Incomplete GitHub calendar');
  }
  return { profile, days };
}

// Home and the project routes share the same home view during a static build.
let calendar: ReturnType<typeof loadCalendar> | undefined;
export function getContributions() {
  return calendar ??= loadCalendar().catch((error) => {
    console.warn('Skipping GitHub activity', error);
    return undefined;
  });
}
