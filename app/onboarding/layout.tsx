import { Atmosphere } from '@/components/theme/atmosphere';

/**
 * Onboarding sits outside the authenticated app shell so a brand-new account is
 * never redirected into the product before finishing it.
 */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <Atmosphere />
      {children}
    </div>
  );
}
