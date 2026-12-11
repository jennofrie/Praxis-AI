import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

// NEURAL inputs: dark glass pills with a steel hairline and the sky focus ring.
const control =
  'w-full border border-hair bg-white/[0.035] text-[15px] text-ink placeholder:text-ink-3 transition-[border,box-shadow,background] outline-none hover:border-hair-strong focus:border-sky/60 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky/25 disabled:opacity-60 aria-[invalid=true]:border-danger/70 aria-[invalid=true]:ring-danger/25';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(control, 'h-12 rounded-full px-5', className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(control, 'min-h-28 rounded-2xl px-5 py-3 leading-relaxed', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        control,
        'h-12 appearance-none rounded-full px-5 pr-10',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export function Label({ htmlFor, children, className }: { htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn('block text-[13.5px] font-[506] text-feat', className)}>
      {children}
    </label>
  );
}

/** A labelled control with hint and error text. The error is announced to screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="pl-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="pl-1 text-xs text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
