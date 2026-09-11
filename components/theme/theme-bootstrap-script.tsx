import { getThemeBootstrapScript } from '@/lib/theme';

/**
 * Inline, render-blocking theme bootstrap.
 *
 * Placed first in `<head>` so the resolved atmosphere is on `<html>` before the
 * first paint — opening RUYA at midnight never flashes a daylight screen.
 * No network access and no dependency on the account, so it also works offline.
 */
export function ThemeBootstrapScript() {
  return (
    <script dangerouslySetInnerHTML={{ __html: getThemeBootstrapScript() }} />
  );
}
