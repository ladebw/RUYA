import {
  Bird,
  Compass,
  DoorOpen,
  Droplet,
  Eye,
  Feather,
  Flame,
  Hash,
  Heart,
  Home,
  Key,
  Layers,
  Leaf,
  MessageCircle,
  Moon,
  Mountain,
  Repeat,
  Route,
  Sparkles,
  Star,
  Sun,
  TreePine,
  Waves,
  type LucideIcon,
} from 'lucide-react';

import { getTranslator } from '@/lib/i18n/translator';
import { formatDate } from '@/lib/utils';
import type { ReadingTopic } from '@/services/reading/intent';
import type { ReadingCardData } from '@/services/reading/service';

/**
 * The reading, as separate pieces of paper.
 *
 * It was one tall cream card holding everything, which buried its own structure:
 * the reading, what stood out and the closing thought all read as one block. Each
 * part is now its own card with the dark page showing between them, so the page
 * breathes and the reading can be taken in a piece at a time.
 *
 * The paper treatment is unchanged — no image, gradient or new colour anywhere.
 */

/** The shared paper surface, so every card in the set is unmistakably the same stock. */
const PAPER = 'ruya-paper rounded-ruya-xl border border-border shadow-ruya-lg';

/**
 * The mark beside the reading's kind.
 *
 * A small fixed vocabulary rather than generated artwork: the cards carry their
 * weight through typography, spacing and the paper itself.
 */
const TOPIC_ICONS: Record<ReadingTopic, LucideIcon> = {
  dream: Moon,
  symbolism: Sparkles,
  astrology: Star,
  numerology: Hash,
  tarot: Layers,
  omens: Eye,
  synchronicity: Repeat,
  intuition: Sparkles,
  fortune: Compass,
  spiritual: Feather,
  general: Moon,
};

/**
 * A restrained vocabulary of marks for the "what stands out" rows.
 *
 * Chosen by looking for a familiar word in the row's own label and falling back
 * to a neutral mark. Deliberately a small table rather than an illustration: it
 * keeps the reading to typography, spacing and shape.
 */
const ICONS: Array<{ match: RegExp; icon: LucideIcon }> = [
  { match: /water|sea|ocean|river|wave|flood|rain|lake|swim|drown|tide/i, icon: Waves },
  { match: /lost|direction|path|road|journey|travel|map|compass|wander|between/i, icon: Compass },
  { match: /shore|island|horizon|sun|dawn|morning|light|day|open/i, icon: Sun },
  { match: /night|moon|dark|star|sky|shadow/i, icon: Moon },
  { match: /star|hope|wish|guide|luck|fortune/i, icon: Star },
  { match: /door|gate|threshold|entrance|exit|corridor|hall/i, icon: DoorOpen },
  { match: /house|home|room|building|family|childhood/i, icon: Home },
  { match: /key|lock|secret|closed/i, icon: Key },
  { match: /fire|flame|burn|candle|heat|anger/i, icon: Flame },
  { match: /drop|tear|blood|cry/i, icon: Droplet },
  { match: /snake|serpent|animal|dog|cat|wolf|horse|creature/i, icon: Sparkles },
  { match: /bird|wing|fly|flying|owl/i, icon: Bird },
  { match: /feather|soft|gentle|quiet|still|calm|feel|emotion|mood/i, icon: Feather },
  { match: /tree|forest|wood|leaf|garden|plant|flower|root|grow/i, icon: TreePine },
  { match: /mountain|climb|hill|rock|stone|height|ground|solid/i, icon: Mountain },
  { match: /eye|watch|see|look|mirror|vision|attention|notice|aware/i, icon: Eye },
  { match: /heart|love|feeling|emotion|care/i, icon: Heart },
  { match: /route|bridge|crossing|step/i, icon: Route },
  { match: /again|repeat|recur|return|cycle|circle|pattern/i, icon: Repeat },
  { match: /question|ask|answer|word|voice|speak|tell/i, icon: MessageCircle },
];

/** Several neutral marks, so rows that match nothing do not render identically. */
const NEUTRAL: LucideIcon[] = [Sparkles, Moon, Feather, Star];

function iconFor(label: string, index: number): LucideIcon {
  for (const entry of ICONS) {
    if (entry.match.test(label)) return entry.icon;
  }
  return NEUTRAL[index % NEUTRAL.length] ?? Sparkles;
}

export interface ReadingCardProps {
  card: ReadingCardData;
  createdAt: Date;
  /** What RUYA decided this reading was, shown as the card's own label. */
  topic: ReadingTopic;
  locale?: string;
}

/**
 * The interpretation itself: what kind of reading this is, its name, its date,
 * and the reading. Nothing else lives here — what stood out and the closing
 * thought are cards of their own.
 */
export async function ReadingCard({
  card,
  createdAt,
  topic,
  locale = 'en',
}: ReadingCardProps) {
  const t = await getTranslator();
  const TopicIcon = TOPIC_ICONS[topic] ?? Moon;

  return (
    <article className={`${PAPER} animate-ruya-rise overflow-hidden`}>
      <div className="px-5 py-6 sm:px-7 sm:py-7">
        <header className="flex items-center gap-2.5">
          <span
            className="grid size-7 shrink-0 place-items-center rounded-full border border-accent/35 bg-accent-soft text-accent-strong"
            aria-hidden="true"
          >
            <TopicIcon className="size-3.5" strokeWidth={1.7} />
          </span>

          <p className="ruya-eyebrow text-accent-strong">{t(`reading.type.${topic}`)}</p>

          <Sparkles
            className="ms-auto size-3.5 shrink-0 text-accent/45"
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </header>

        <h1 className="ruya-serif mt-4 text-title text-foreground [text-wrap:balance]">
          {card.title}
        </h1>
        <p className="ruya-eyebrow mt-2">
          {formatDate(createdAt, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>

        <div className="ruya-prose mt-5">
          {card.paragraphs.length > 0 ? (
            card.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="text-muted">{t('reading.incompleteBody')}</p>
          )}
        </div>
      </div>
    </article>
  );
}

export interface ReadingStandOutCardProps {
  standOut: Array<{ label: string; note: string }>;
}

/** Up to three things worth noticing, on their own card. */
export async function ReadingStandOutCard({ standOut }: ReadingStandOutCardProps) {
  const t = await getTranslator();
  const items = standOut.slice(0, 3);
  if (items.length === 0) return null;

  return (
    <section className={`${PAPER} animate-ruya-rise overflow-hidden`}>
      <div className="px-5 py-5 sm:px-6">
        <h2 className="ruya-eyebrow">{t('reading.standsOut')}</h2>

        <ul className="mt-3.5 space-y-2.5">
          {items.map((item, index) => {
            const Icon = iconFor(item.label, index);
            return (
              <li key={item.label} className="flex items-start gap-3">
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-full border border-accent/25 bg-accent-soft text-accent-strong"
                  aria-hidden="true"
                >
                  <Icon className="size-4" strokeWidth={1.6} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium leading-snug text-foreground">
                    {item.label}
                  </span>
                  {item.note ? (
                    <span className="mt-0.5 block text-small leading-relaxed text-muted">
                      {item.note}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export interface ReadingPerspectiveCardProps {
  perspective: string;
}

/** The closing thought, on its own card, tinted warm so it reads as the last word. */
export async function ReadingPerspectiveCard({ perspective }: ReadingPerspectiveCardProps) {
  const t = await getTranslator();

  return (
    <section
      className={`${PAPER} animate-ruya-rise overflow-hidden border-accent/30 bg-accent-soft`}
    >
      <div className="px-5 py-5 sm:px-6">
        <span
          className="grid size-8 place-items-center rounded-full border border-accent/30 bg-surface text-accent-strong"
          aria-hidden="true"
        >
          <Leaf className="size-4" strokeWidth={1.6} />
        </span>

        <h2 className="ruya-eyebrow mt-3.5 text-accent-strong">
          {t('reading.gentlePerspective')}
        </h2>
        <p className="ruya-serif mt-1.5 text-subheading leading-relaxed text-foreground">
          {perspective}
        </p>
      </div>
    </section>
  );
}
