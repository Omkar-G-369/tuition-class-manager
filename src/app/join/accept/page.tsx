import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { acceptInvite } from '@/actions/team-actions';
import { requireUser } from '@/lib/auth/auth';
import { INVITE_COOKIE } from '@/lib/team/invite-cookie';
import { parseAcceptError } from '@/lib/team/invite-rpc';
import { parseInviteToken } from '@/lib/team/invite-schemas';
import { FieldError } from '@/components/ui/FieldError';

type Props = { searchParams: Promise<{ error?: string | string[] }> };

// Nothing is claimed by opening this page. Only the button does it (a POST), so a link someone merely
// opens or a browser that pre-loads pages can never join a class by itself.
export default async function AcceptInvitePage({ searchParams }: Props) {
  const { user } = await requireUser();
  const t = await getTranslations('Join');
  const error = parseAcceptError((await searchParams).error);
  const hasInvite = parseInviteToken((await cookies()).get(INVITE_COOKIE)?.value) !== null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 py-8">
      <h1 className="text-3xl font-bold text-brand">{t('title')}</h1>

      {error && (
        <FieldError id="join-error" message={t(`errors.${error}`)} />
      )}

      {hasInvite ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <p className="text-base">{t('signedInAs')}</p>
          <p className="break-all text-lg font-semibold">{user.email}</p>
          <p className="text-base text-ink-soft">{t('emailMustMatch')}</p>
          <form action={acceptInvite}>
            <button type="submit" className="tap w-full rounded-xl bg-brand px-4 py-3 text-lg font-semibold text-brand-ink">
              {t('accept')}
            </button>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <p className="text-base">{t('noInvite')}</p>
          <p className="text-base text-ink-soft">{t('askOwner')}</p>
        </section>
      )}
    </main>
  );
}
