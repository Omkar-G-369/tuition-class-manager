import { Check, Languages, SunMoon, Monitor, Moon, Sun, Globe } from 'lucide-react';
import { cookies } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { setLocale, setTheme } from '@/actions/preference-actions';
import { THEME_COOKIE } from '@/lib/preferences/preferences';
import { LOCALES, THEMES, LOCALE_NAMES, parseTheme } from '@/lib/preferences/preference-schemas';
import { FormPanel } from '@/components/ui/FormPanel';

const optionClass = [
  'tap group relative flex min-w-0 flex-col items-center justify-center gap-1.5',
  'break-words rounded-xl border border-line-strong bg-field px-2 py-3',
  'text-sm font-medium text-ink',
  'transition-all duration-150 motion-reduce:transition-none',
  'hover:border-brand/40 hover:bg-brand-tint/40',
  'active:scale-[0.97]',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2',
  'aria-pressed:border-brand aria-pressed:bg-brand-tint aria-pressed:font-semibold aria-pressed:text-brand',
  'aria-pressed:shadow-[inset_0_0_0_1px_var(--color-brand)]',
].join(' ');

const themeIcons = {
  light: Sun,
  dark: Moon,
  system: Monitor,
} as const;

const localeIcons = {
  en: Globe,
  hi: Globe,
} as const;

export async function PreferenceSwitchers() {
  const t = await getTranslations('Common');
  const locale = await getLocale();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const themeLabels = {
    light: t('themeLight'),
    dark: t('themeDark'),
    system: t('themeSystem'),
  } as const;

  return (
    <div className="flex flex-col gap-4">
      {/* Language */}
      <FormPanel action={setLocale}>
        <fieldset className="flex min-w-0 flex-col gap-3 border-0 p-0">
          <legend className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-soft">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <Languages className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            {t('language')}
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {LOCALES.map((l) => {
              const active = locale === l;
              return (
                <button
                  key={l}
                  type="submit"
                  name="locale"
                  value={l}
                  lang={l}
                  aria-pressed={active}
                  className={optionClass}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-ink-soft transition-colors group-aria-pressed:bg-brand/15 group-aria-pressed:text-brand">
                    <span className="text-sm font-bold uppercase">{l}</span>
                  </span>
                  <span className="truncate text-xs">{LOCALE_NAMES[l]}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-ink"
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      </FormPanel>

      {/* Theme */}
      <FormPanel action={setTheme}>
        <fieldset className="flex min-w-0 flex-col gap-3 border-0 p-0">
          <legend className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-soft">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <SunMoon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            {t('theme')}
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((value) => {
              const active = theme === value;
              const Icon = themeIcons[value];
              return (
                <button
                  key={value}
                  type="submit"
                  name="theme"
                  value={value}
                  aria-pressed={active}
                  className={optionClass}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-ink-soft transition-colors group-aria-pressed:bg-brand/15 group-aria-pressed:text-brand">
                    <Icon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="truncate text-xs">{themeLabels[value]}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-ink"
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      </FormPanel>
    </div>
  );
}