import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

// NEURAL controls: pills. Primary is the CTA glass (gold-to-blue hairline); secondary is the
// hairline pill from the nav; ghost is bare text.
const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-[506] transition-[background,color,translate,filter,box-shadow] duration-200 select-none disabled:pointer-events-none disabled:opacity-45 active:translate-y-px [&_svg]:size-4 [&_svg]:shrink-0';

const variants: Record<Variant, string> = {
  primary: 'glass-cta text-white',
  accent: 'bg-accent text-accent-ink hover:bg-accent-hover',
  secondary: 'border border-hair-strong bg-white/[0.03] text-ink hover:bg-white/[0.07]',
  ghost: 'text-ink-2 hover:bg-white/[0.06] hover:text-ink',
  danger: 'border border-danger/35 text-danger hover:bg-danger-soft',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]',
};

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', className?: string): string {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, type = 'button', ...props },
  ref,
) {
  return <button ref={ref} type={type} className={buttonClasses(variant, size, className)} {...props} />;
});

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
