import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import type { ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'quiet' | 'outline' | 'ghost';
type Variant = ButtonVariant;
export type ButtonSize = 'sm' | 'md' | 'lg';
const variants: Record<Variant, string> = {
  primary: 'border-brand bg-brand text-brand-ink hover:brightness-105',
  secondary: 'border-transparent bg-brand-tint text-brand hover:brightness-95',
  danger: 'border-danger bg-danger text-bg hover:brightness-105',
  quiet: 'border-transparent text-brand hover:bg-brand-tint',
  outline: 'border-line-strong bg-transparent text-ink hover:bg-surface',
  ghost: 'border-transparent text-ink-soft hover:bg-brand-tint hover:text-brand',
};
const base = 'tap focus-ring inline-flex items-center justify-center gap-2 rounded-xl border text-center font-medium leading-snug transition duration-150 motion-reduce:transition-none motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
const sizes: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 py-2 text-sm',
  md: 'min-h-12 px-4 py-3 text-base',
  lg: 'min-h-14 px-5 py-3.5 text-base',
};

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; size?: ButtonSize; loading?: boolean; href?: never };
type LinkProps = Omit<ComponentProps<typeof Link>, 'className'> & {
  variant?: Variant; size?: ButtonSize; className?: string;
};

// Render a native button for actions or a Next.js link for navigation.
export function Button(props: ButtonProps | LinkProps) {
  if (props.href !== undefined) {
    const { variant = 'primary', size = 'md', className = '', ...rest } = props;
    return <Link {...rest} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} />;
  }
  const { variant = 'primary', size = 'md', loading = false, disabled, children, className = '', href: _href, type = 'button', ...rest } = props;
  void _href;
  return <button {...rest} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}>
    {loading && <Loader2 className="size-5 shrink-0 motion-safe:animate-spin" strokeWidth={2} aria-hidden="true" />}
    {children}
  </button>;
}
