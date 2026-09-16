// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from '@/components/ui/button';

/**
 * Icon-only buttons must show one glyph at a time.
 *
 * A labelled button showing a spinner beside its word is right. An icon-only
 * button doing the same renders two glyphs inside one small circle, which is
 * what the chat composer was doing while RUYA was thinking.
 */
describe('button loading states', () => {
  const SendIcon = () => <svg data-testid="send-icon" />;

  it('shows only the icon when idle', () => {
    render(
      <Button type="submit" iconOnly aria-label="Send">
        <SendIcon />
      </Button>,
    );

    expect(screen.getByTestId('send-icon')).toBeTruthy();
    expect(document.querySelectorAll('svg[data-testid="send-icon"]')).toHaveLength(1);
    // No spinner glyph.
    expect(document.querySelectorAll('.animate-spin')).toHaveLength(0);
  });

  it('replaces the icon with a spinner while loading, rather than adding one', () => {
    render(
      <Button type="submit" iconOnly loading aria-label="Send">
        <SendIcon />
      </Button>,
    );

    // The arrow is gone: not hidden, not merely transparent — not rendered.
    expect(screen.queryByTestId('send-icon')).toBeNull();
    expect(document.querySelectorAll('.animate-spin')).toHaveLength(1);
  });

  it('never renders a spinner and the icon together', () => {
    const { rerender } = render(
      <Button type="submit" iconOnly aria-label="Send">
        <SendIcon />
      </Button>,
    );

    rerender(
      <Button type="submit" iconOnly loading aria-label="Send">
        <SendIcon />
      </Button>,
    );

    const spinners = document.querySelectorAll('.animate-spin').length;
    const icons = screen.queryAllByTestId('send-icon').length;
    expect(spinners + icons).toBe(1);
  });

  it('disables the button while loading, so a second press cannot fire', () => {
    render(
      <Button type="submit" iconOnly loading aria-label="Send">
        <SendIcon />
      </Button>,
    );

    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true');
  });

  it('announces the busy state instead of leaving it silent', () => {
    render(
      <Button type="submit" iconOnly loading loadingLabel="Working" aria-label="Send">
        <SendIcon />
      </Button>,
    );

    expect(screen.getByText('Working')).toBeTruthy();
  });

  it('keeps a labelled button showing its word beside the spinner', () => {
    // The icon-only behaviour must not leak into ordinary buttons.
    render(
      <Button type="submit" loading>
        Save
      </Button>,
    );

    expect(screen.getByText('Save')).toBeTruthy();
    expect(document.querySelectorAll('.animate-spin')).toHaveLength(1);
  });
});

/**
 * Double submission.
 *
 * The screen refuses a second turn from the transition flag it already has,
 * rather than from a second boolean that could drift out of step with it.
 */
describe('composer submit guarding', () => {
  it('registers the busy flag as the single source of truth', async () => {
    const source = await import('node:fs').then((fs) =>
      fs.readFileSync('features/reading/chat/reading-chat-screen.tsx', 'utf8'),
    );

    // The guard exists, and keys off the same flag the button uses.
    expect(source).toMatch(/if \(trimmed\.length === 0 \|\| pending\) return;/);
    expect(source).toMatch(/const canSend = question\.trim\(\)\.length > 0 && !pending;/);
    // No second, unsynchronised loading boolean.
    expect(source).not.toMatch(/const \[(sending|isSending|submitting|busy)/i);
  });

  it('resets the question and restores it on failure', async () => {
    const source = await import('node:fs').then((fs) =>
      fs.readFileSync('features/reading/chat/reading-chat-screen.tsx', 'utf8'),
    );

    expect(source).toMatch(/setQuestion\(''\);/);
    // On error the text comes back and the optimistic row is removed, so the
    // field is usable again rather than stuck.
    expect(source).toMatch(/setQuestion\(trimmed\);/);
    expect(source).toMatch(/previous\.filter\(\(message\) => message\.id !== optimisticId\)/);
  });

  it('keeps the field enabled while thinking so the keyboard stays up', async () => {
    const source = await import('node:fs').then((fs) =>
      fs.readFileSync('features/reading/chat/reading-chat-screen.tsx', 'utf8'),
    );

    // Just the textarea element, not everything that follows it.
    const start = source.indexOf('<textarea');
    const element = source.slice(start, source.indexOf('/>', start));
    expect(element).not.toMatch(/disabled=/);
  });
});
