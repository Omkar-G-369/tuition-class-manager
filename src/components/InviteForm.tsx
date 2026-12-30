"use client";

import { useState, useActionState } from "react";
import {
  EMPTY_INVITE_FORM,
  type InviteFormState,
} from "@/lib/team/invite-form-state";
import { whatsappShareUrl } from "@/lib/team/invite-schemas";
import { Button } from '@/components/ui/Button';
import { FieldError } from '@/components/ui/FieldError';
import { Banner } from '@/components/ui/Banner';

export type InviteFormLabels = {
  email: string;
  submit: string;
  saving: string;
  linkTitle: string;
  linkWarning: string;
  copy: string;
  copied: string;
  whatsapp: string;
  another: string;
  shareMessage: string;
  errors: Record<string, string>;
};

export const InviteForm = ({
  action,
  labels,
}: {
  action: (
    previous: InviteFormState,
    formData: FormData,
  ) => Promise<InviteFormState>;
  labels: InviteFormLabels;
}) => {
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_INVITE_FORM,
  );

  const [copied, setCopied] = useState(false);
  const [dismissedLink, setDismissedLink] = useState<string | null>(null);
  const field = "field-control focus-ring text-ink";
  const message = state.error
    ? (labels.errors[state.error] ?? labels.errors.unknown)
    : null;

  const link = state.link && state.link !== dismissedLink ? state.link : null;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(true);
    }
  }

  if (link) {
    return (
      <section className="surface-card flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-xl font-semibold">{labels.linkTitle}</h2>
        <Banner tone="warning">{labels.linkWarning}</Banner>
        <input
          readOnly
          value={link}
          aria-label={labels.linkTitle}
          className={field}
          onFocus={(e) => e.currentTarget.select()}
        />
        <button
          type="button"
          onClick={() => copy(link)}
          className="tap focus-ring self-start rounded-xl bg-brand px-4 py-2 font-medium text-brand-ink"
        >
          {copied ? labels.copied : labels.copy}
        </button>
        <a
          href={whatsappShareUrl(labels.shareMessage, link)}
          target="_blank"
          rel="noopener noreferrer"
          className="tap focus-ring flex self-start items-center justify-center rounded-xl border border-line-strong bg-surface px-4 py-2 font-medium text-ink"
        >
          {labels.whatsapp}
        </a>
        <button
          type="button"
          onClick={() => {
            setDismissedLink(link);
            setCopied(false);
          }}
          className="tap focus-ring self-start rounded-xl border border-line-strong bg-surface px-4 py-2 font-medium text-ink"
        >
          {labels.another}
        </button>
      </section>
    );
  }

  return (
    <form action={formAction} className="surface-card flex flex-col gap-5 p-5 sm:p-6">
      {message && <FieldError id="form-error" message={message} occurrence={state} />}

      <div className="flex flex-col gap-3">
        <label htmlFor="email" className="font-semibold text-ink">{labels.email}</label>

        <input
          type="email"
          name="email"
          id="email"
          required
          maxLength={254}
          autoComplete="off"
          inputMode="email"
          defaultValue={state.email}
          aria-describedby={message ? "form-error" : undefined}
          className={field}
        />
      </div>

      <Button
        type="submit"
        loading={pending}
        className="self-start"
      >
        { pending ? labels.saving : labels.submit }
      </Button>
    </form>
  );
};
