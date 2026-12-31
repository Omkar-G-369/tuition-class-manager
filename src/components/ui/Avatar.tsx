import type { ComponentProps } from 'react';

const colors = ['bg-brand-tint text-brand', 'bg-accent-tint text-accent', 'bg-info-tint text-info', 'avatar-rose', 'avatar-amber', 'avatar-teal'] as const;
const sizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg' } as const;

export function Avatar({ name, size = 'md', className = '', ...props }: Omit<ComponentProps<'span'>, 'children'> & {
  name: string; size?: keyof typeof sizes;
}) {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  const initial = (part: string) => segmenter
    ? Array.from(segmenter.segment(part))[0]?.segment ?? ''
    : part.match(/^.\p{M}*/u)?.[0] ?? '';
  const initials = parts.length > 1 ? initial(parts[0]) + initial(parts[parts.length - 1]) : initial(parts[0] ?? '');
  const color = colors[Array.from(name.normalize()).reduce((hash, char) => (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0, 0) % colors.length];
  return <span {...props} aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizes[size]} ${color} ${className}`}>{initials.toUpperCase()}</span>;
}
