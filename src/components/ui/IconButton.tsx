import type { ComponentProps } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from './Button';

type Props = Omit<ComponentProps<'button'>, 'aria-label'> & {
  'aria-label': string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function IconButton({ className = '', size = 'md', ...props }: Props) {
  const dimensions: Record<ButtonSize, string> = { sm: 'size-11', md: 'size-12', lg: 'size-14' };
  return <Button {...props} size={size} className={`${dimensions[size]} shrink-0 p-0! ${className}`} />;
}
