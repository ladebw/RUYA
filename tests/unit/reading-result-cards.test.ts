import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The reading result is four separate cards, not one.
 *
 * It was a single tall cream card holding the reading, what stood out and the
 * closing thought, which buried its own structure. These guard the split and
 * guard against the removed section creeping back.
 */

const card = readFileSync('features/reading/reading-card.tsx', 'utf8');
const chatCard = readFileSync('features/reading/reading-chat-card.tsx', 'utf8');
const page = readFileSync('app/(app)/reading/[id]/page.tsx', 'utf8');

describe('each part of the reading is its own card', () => {
  it('exports a card for each part', () => {
    expect(card).toMatch(/export async function ReadingCard\(/);
    expect(card).toMatch(/export async function ReadingStandOutCard\(/);
    expect(card).toMatch(/export async function ReadingPerspectiveCard\(/);
    expect(chatCard).toMatch(/export function ReadingChatCard\(/);
  });

  it('pages the reading as a stack of separate cards', () => {
    expect(page).toMatch(/<ReadingCard\b/);
    expect(page).toMatch(/<ReadingStandOutCard\b/);
    expect(page).toMatch(/<ReadingPerspectiveCard\b/);
    expect(page).toMatch(/<ReadingChatCard\b/);
  });

  it('does not nest the stand-out or perspective cards inside the reading card', () => {
    // The strongest guarantee is structural: the main card is not even handed
    // the data the other two render, so it cannot contain them.
    const props = card.slice(
      card.indexOf('export interface ReadingCardProps'),
      card.indexOf('export async function ReadingCard('),
    );
    expect(props).not.toMatch(/standOut|perspective/i);

    // And it renders none of their content.
    const mainCard = card.slice(
      card.indexOf('export async function ReadingCard('),
      card.indexOf('export interface ReadingStandOutCardProps'),
    );
    expect(mainCard).not.toMatch(/reading\.standsOut|reading\.gentlePerspective/);
    expect(mainCard).not.toMatch(/ReadingStandOutCard|ReadingPerspectiveCard/);
  });

  it('keeps the dark page visible between the cards', () => {
    // A stack with spacing, not one wrapper painted cream.
    expect(page).toMatch(/className="space-y-4 sm:space-y-5"/);
    // Every card takes the paper treatment on itself.
    const papers = card.match(/ruya-paper/g) ?? [];
    expect(papers.length).toBeGreaterThanOrEqual(1);
    expect(card).toMatch(/const PAPER = 'ruya-paper/);
  });

  it('keeps the chat card on the dark page, not on paper', () => {
    // It is the primary action, so it must not read as another piece of reading.
    expect(chatCard).not.toMatch(/ruya-paper/);
    expect(chatCard).toMatch(/bg-surface/);
  });

  it('adds no image or decorative artwork to any card', () => {
    for (const source of [card, chatCard]) {
      expect(source).not.toMatch(/<img|next\/image|backgroundImage|url\(/);
    }
  });
});

describe('the original words are not repeated on the result page', () => {
  it('renders no "Your words" section', () => {
    expect(page).not.toMatch(/reading\.yourWords/);
    expect(page).not.toMatch(/<details/);
    expect(page).not.toMatch(/<summary/);
  });

  it('removes it from the UI rather than collapsing it by default', () => {
    // A collapsed element would still be a <details>; there must be none at all.
    expect(page).not.toMatch(/details|summary/);
  });

  it('keeps the reading text available to the rest of the system', () => {
    // The page still loads it, because the conversation is built from it.
    expect(page).toMatch(/getReading\(user\.id, id\)/);
    expect(page).toMatch(/reading\.id/);
  });

  it('ends the page after the chat card', () => {
    const chatStart = page.indexOf('<ReadingChatCard');
    // Past the chat card's own element, to the end of the file.
    const afterChat = page.slice(page.indexOf('/>', chatStart) + 2);
    expect(afterChat).toMatch(/<\/div>\s*<\/Container>/);
    // Nothing else is rendered between the chat card and the end of the page.
    expect(afterChat).not.toMatch(/<[A-Z][A-Za-z]+/);
  });
});
