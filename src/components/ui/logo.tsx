import { cn } from '@/lib/cn';
import { BrandMark } from '@/components/neural/BrandMark';

/** The NEURAL wordmark: the double-slash mark and the brand word in wide tracking. */
export function Wordmark({ size = 'lg', className }: { size?: 'lg' | 'sm'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-ink-display', className)}>
      <BrandMark className={size === 'lg' ? 'h-[17px] w-[23px]' : 'h-[14px] w-[19px]'} />
      <span className={cn('brand-word', size === 'lg' ? 'text-[20px]' : 'text-[16px]')}>Praxis</span>
    </span>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return <BrandMark className={cn('h-[17px] w-[23px] text-ink-display', className)} />;
}
