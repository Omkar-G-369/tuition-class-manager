import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { parseFormErrorCode } from "@/lib/classes/class-errors"
import { createClass } from "@/actions/class-actions";
import { getMyClass } from "@/lib/classes/classes";

type Props = { searchParams: Promise<{error?: string | string[]}>};

export default async function NewClassPage({
  searchParams
}: Props) {

  if(await getMyClass()) redirect('/app');

  const errorCode = parseFormErrorCode((await searchParams).error);
  const t = await getTranslations('CreateClass');

  const field = "border border-line-strong bg-bg w-full rounded-xl px-3  tap text-lg text-ink"

  return (
    <main className="mx-auto flex flex-col min-h-dvh w-full max-w-md gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-brand">{t('title')}</h1>
        <p className="text-lg text-ink-soft">{t('subtitle')}</p>
      </header>

      <form action={createClass} className="flex flex-col bg- border-brand border-4 rounded-2xl p-4 gap-5" >

        {errorCode && (
          <div className="mb-3 border border-rose-500 bg-rose-500/15 p-2 rounded-2xl">
            <p id="form-error" role="alert" className="text-base font-semibold text-danger">
              {t(`errors.${errorCode}`)}
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="name" className="text-base font-semibold">{t('nameLabel')}</label>

          <input 
            type="text"  
            name="name"
            id="name"
            required
            autoComplete="off"
            maxLength={120}
            min={3}
            placeholder={t('namePlaceholder')}
            aria-describedby={errorCode ? 'form-error' : undefined}
            className={field}
          />
        </div>

        <button 
          type="submit" 
          className="px-4 py-3 bg-brand rounded-xl tap w-full text-md font-semibold text-ink-brand"
        >
          {t('submit')}
        </button>
      </form>
    </main>
  )
}