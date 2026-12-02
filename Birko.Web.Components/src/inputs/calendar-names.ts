import { getI18n } from 'birko-web-core';

/**
 * Month and weekday names for the date pickers, in the app's locale (TASK-1026).
 *
 * The pickers took their names from English arrays unless the app called `setLocale` or set `label-months` /
 * `label-days`, and no `bwc.*` key reached them, so a Slovak or Czech app still showed "January" and "Mo Tu We".
 * They now come from `Intl.DateTimeFormat` in `getI18n().locale`, which a picker reads at every render, so a locale
 * switch re-renders them in the new language. `setLocale` and the `label-*` attributes still win.
 *
 * Shape, the user's choice of a preview (2026-12-02): names are capitalized ("Január", "Po Ut St"); weekday headers
 * are two letters, Monday first; the month grid uses Intl's short form ("Čvn" / "Čvc" for Czech June / July, which the
 * first three letters of the long names could not tell apart). English is unchanged: "January", "Mo Tu We", "Jan".
 */
export interface CalendarNames {
  /** Standalone month names, January first ("Január", not the genitive "januára"). */
  months: string[];
  /** Short month names for the month grid. */
  monthsShort: string[];
  /** Two-letter weekday headers, Monday first. */
  days: string[];
}

export const ENGLISH_NAMES: CalendarNames = {
  months: ['January', 'February', 'March', 'April', 'May', 'June',
           'July', 'August', 'September', 'October', 'November', 'December'],
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
};

const cache = new Map<string, CalendarNames>();

function capitalize(s: string, locale: string): string {
  return s ? s.charAt(0).toLocaleUpperCase(locale) + s.slice(1) : s;
}

/** The names for `locale`; English when Intl cannot answer for it. */
export function namesFor(locale: string): CalendarNames {
  const cached = cache.get(locale);
  if (cached) return cached;
  let names: CalendarNames;
  // English stays exactly what the pickers always showed, whatever the browser's ICU says ("Sept" in en-GB).
  if (/^en(-|$)/i.test(locale)) names = ENGLISH_NAMES;
  else try {
    const long = new Intl.DateTimeFormat(locale, { month: 'long' });
    const short = new Intl.DateTimeFormat(locale, { month: 'short' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    // Mid-month at noon, so no zone puts the date in a neighbouring month or day. 2024-01-01 was a Monday.
    names = {
      months: Array.from({ length: 12 }, (_, i) => capitalize(long.format(new Date(2024, i, 15, 12)), locale)),
      monthsShort: Array.from({ length: 12 }, (_, i) =>
        capitalize(short.format(new Date(2024, i, 15, 12)).replace(/\.$/, ''), locale)),
      days: Array.from({ length: 7 }, (_, i) =>
        capitalize(Array.from(weekday.format(new Date(2024, 0, 1 + i, 12))).slice(0, 2).join(''), locale)),
    };
  } catch {
    names = ENGLISH_NAMES;
  }
  cache.set(locale, names);
  return names;
}

/** The names for the app's current locale. */
export function calendarNames(): CalendarNames {
  let locale = 'en';
  try { locale = getI18n().locale || 'en'; } catch { /* no i18n: English */ }
  return namesFor(locale);
}
