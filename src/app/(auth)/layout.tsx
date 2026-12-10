import { HeroVideo } from '@/components/marketing/HeroVideo';
import { SiteHeader } from '@/components/marketing/SiteHeader';

/** Motionsites auth shell: typed headline and form on the left, the chrome-figure panel on the right. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="light-scope flex min-h-dvh flex-col antialiased lg:grid lg:grid-cols-2">
      <SiteHeader links={[]} cta={{ label: 'Home', href: '/' }} />
      <div className="relative z-10 flex flex-col justify-center px-6 pt-28 pb-12 sm:px-10 lg:px-16 lg:py-24">
        <div className="w-full max-w-md">{children}</div>
      </div>
      <HeroVideo variant="panel" />
    </div>
  );
}
