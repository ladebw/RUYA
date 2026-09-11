import { Atmosphere } from '@/components/theme/atmosphere';

/**
 * Welcome sits outside the authenticated shell, so a new account is never
 * dropped into the product before it has said hello.
 */
export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <Atmosphere />
      {children}
    </div>
  );
}
