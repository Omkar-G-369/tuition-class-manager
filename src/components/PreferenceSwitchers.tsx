import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { setLocale, setTheme } from '@/actions/preference-actions';
import { THEME_COOKIE } from '@/lib/preferences/preferences';
import { LOCALES, THEMES, LOCALE_NAMES, parseTheme } from '@/lib/auth/schemas';

// Language names are always written in their own language, so a person can find theirs.

const buttonClass =
  'tap rounded-xl border border-line-strong bg-surface px-3 py-2 text-base font-medium text-ink ' +
  'aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-brand-ink';

// A server component: it sends no JavaScript to the phone. Each row is a plain HTML form
// whose button names the choice, so it works even on a very slow connection.
export async function PreferenceSwitchers() {
  const t = await getTranslations('Common');
  const locale = await getLocale();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  const themeLabels = { light: t('themeLight'), dark: t('themeDark'), system: t('themeSystem') } as const;

  return (
    <div className="flex flex-col gap-5">
      <form action={setLocale}>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-ink-soft">{t('language')}</legend>
          <div className="grid grid-cols-3 gap-2">
            {LOCALES.map((l) => (
              <button key={l} type="submit" name="locale" value={l} lang={l} aria-pressed={locale === l} className={buttonClass}>
                {LOCALE_NAMES[l]}
              </button>
            ))}
          </div>
        </fieldset>
      </form>

      <form action={setTheme}>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-ink-soft">{t('theme')}</legend>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((value) => (
              <button key={value} type="submit" name="theme" value={value} aria-pressed={theme === value} className={buttonClass}>
                {themeLabels[value]}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </div>
  );
}
