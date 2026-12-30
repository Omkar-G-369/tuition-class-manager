import Link from 'next/link';
import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet';
const variants: Record<Variant, string> = {
  primary: 'border-brand bg-brand text-brand-ink hover:brightness-105',
  secondary: 'border-line-strong bg-surface text-ink hover:bg-brand-tint',
  danger: 'border-danger bg-danger text-bg hover:brightness-105',
  quiet: 'border-transparent text-brand hover:bg-brand-tint',
};
const base = 'tap focus-ring inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-center text-base font-semibold leading-snug whitespace-normal transition duration-150 motion-reduce:transition-none active:opacity-75 disabled:cursor-not-allowed disabled:opacity-50';

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; href?: never };
type LinkProps = Omit<ComponentProps<typeof Link>, 'className'> & {
  variant?: Variant; className?: string;
};

// Render a native button for actions or a Next.js link for navigation.
export function Button(props: ButtonProps | LinkProps) {
  if (props.href !== undefined) {
    const { variant = 'primary', className = '', ...rest } = props;
    return <Link {...rest} className={`${base} ${variants[variant]} ${className}`} />;
  }
  const { variant = 'primary', className = '', href: _href, type = 'button', ...rest } = props;
  void _href;
  return <button {...rest} type={type} className={`${base} ${variants[variant]} ${className}`} />;
}
