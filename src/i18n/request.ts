// Tells next-intl which language to use for THIS request. It runs on the server for every page.
import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, localeFromAcceptLanguage } from '@/lib/preferences/preferences';
import { localeSchema } from '@/lib/preferences/preference-schemas';

export default getRequestConfig(async () => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const parsed = localeSchema.safeParse(saved);
  // 1. the language the user picked (cookie), 2. else what their phone asks for, 3. else English
  const locale = parsed.success
    ? parsed.data
    : localeFromAcceptLanguage((await headers()).get('accept-language'));

  return {
    locale,
    timeZone: 'Asia/Kolkata', // dates and times are always shown in Indian time
    // `locale` was checked against a fixed list above, so it cannot contain "../" or anything else odd.
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
