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

export interface ReadingCardProps {
  card: ReadingCardData;
  createdAt: Date;
  /** What RUYA decided this reading was, shown as the card's own label. */
  topic: ReadingTopic;
  locale?: string;
}

/**
 * The mark beside the reading's kind.
 *
 * A small fixed vocabulary rather than generated artwork: the card carries its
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
 * keeps the reading to typography, spacing and shape, which is what the page is
 * for.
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
  { match: /feather|soft|gentle|quiet|still|calm/i, icon: Feather },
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

/**
 * The reading, as a single piece of paper.
 *
 * One cream card on RUYA's dark page: it is the only object on the screen, and
 * it is meant to be worth keeping. Everything the reader is owed lives inside
 * it — what kind of reading this is, its name, the date, the reading itself,
 * what stands out, and the closing thought — so nothing is left floating on the
 * page around it, competing with it.
 *
 * The reader sees the reading and nothing about how it was produced. There is no
 * source line, no attribution and no count of anything; `ReadingCardData` has no
 * field for grounding, so it cannot travel here even by accident.
 */
export async function ReadingCard({
  card,
  createdAt,
  topic,
  locale = 'en',
}: ReadingCardProps) {
  const t = await getTranslator();
  const standOut = card.standOut.slice(0, 3);
  const TopicIcon = TOPIC_ICONS[topic] ?? Moon;

  return (
    <article
      className={[
        'ruya-paper animate-ruya-rise overflow-hidden rounded-ruya-xl',
        'border border-border shadow-ruya-lg',
      ].join(' ')}
    >
      <div className="px-5 py-7 sm:px-8 sm:py-9">
        {/* What this is */}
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

        {/* What it is called */}
        <h1 className="ruya-serif mt-5 text-title text-foreground [text-wrap:balance]">
          {card.title}
        </h1>
        <p className="ruya-eyebrow mt-2.5">
          {formatDate(createdAt, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>

        {/* The reading */}
        <div className="ruya-prose mt-6">
          {card.paragraphs.length > 0 ? (
            card.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
          ) : (
            <p className="text-muted">{t('reading.incompleteBody')}</p>
          )}
        </div>

        {standOut.length > 0 ? (
          <section className="mt-8 border-t border-border pt-6">
            <h2 className="ruya-eyebrow mb-4">{t('reading.standsOut')}</h2>

            <ul className="space-y-2.5">
              {standOut.map((item, index) => {
                const Icon = iconFor(item.label, index);
                return (
                  <li
                    key={item.label}
                    className="flex items-start gap-3.5 rounded-ruya-lg border border-border bg-surface px-3.5 py-3.5"
                  >
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-full border border-accent/25 bg-accent-soft text-accent-strong"
                      aria-hidden="true"
                    >
                      <Icon className="size-[1.05rem]" strokeWidth={1.6} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-subheading font-medium leading-snug text-foreground">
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
          </section>
        ) : null}

        {card.gentlePerspective ? (
          <section className="mt-3.5 rounded-ruya-lg border border-accent/30 bg-accent-soft/70 px-3.5 py-3.5">
            <div className="flex items-start gap-3.5">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full border border-accent/25 bg-surface/70 text-accent-strong"
                aria-hidden="true"
              >
                <Leaf className="size-[1.05rem]" strokeWidth={1.6} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="ruya-eyebrow text-accent-strong">
                  {t('reading.gentlePerspective')}
                </p>
                <p className="ruya-serif mt-1 text-subheading leading-relaxed text-foreground">
                  {card.gentlePerspective}
                </p>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
