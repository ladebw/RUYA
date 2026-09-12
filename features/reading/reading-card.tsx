import {
  Bird,
  Compass,
  DoorOpen,
  Droplet,
  Eye,
  Feather,
  Flame,
  Heart,
  Home,
  Key,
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
import type { ReadingCardData } from '@/services/reading/service';

export interface ReadingCardProps {
  card: ReadingCardData;
  createdAt: Date;
  locale?: string;
}

/**
 * A restrained vocabulary of marks for the "what stands out" cards.
 *
 * Chosen by looking for a familiar word in the card's own label and falling
 * back to a neutral mark. This is deliberately a small table rather than a
 * generated illustration: it keeps the reading to typography, spacing and
 * shape, which is what the page is for.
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

/**
 * Neutral marks for labels the vocabulary above does not recognise.
 *
 * Several at once so a reading whose cards are all abstract does not render
 * three identical glyphs, which reads as a placeholder rather than a choice.
 */
const NEUTRAL: LucideIcon[] = [Sparkles, Moon, Feather, Star];

function iconFor(label: string, index: number): LucideIcon {
  for (const entry of ICONS) {
    if (entry.match.test(label)) return entry.icon;
  }
  return NEUTRAL[index % NEUTRAL.length] ?? Sparkles;
}

/**
 * The reading.
 *
 * The reader sees the reading and nothing about how it was produced. There is
 * no source line, no attribution, no count of anything: the type carries a
 * title, the paragraphs, a handful of things worth noticing, and one closing
 * thought. Grounding is recorded in the database and never travels to this
 * component — `ReadingCardData` has no field for it.
 */
export async function ReadingCard({ card, createdAt, locale = 'en' }: ReadingCardProps) {
  const t = await getTranslator();
  const standOut = card.standOut.slice(0, 3);

  return (
    <article className="animate-ruya-rise">
      <header>
        <h1 className="ruya-serif text-title text-foreground">{card.title}</h1>
        <p className="ruya-eyebrow mt-3">
          {formatDate(createdAt, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </header>

      <div className="mt-7 space-y-4 text-body leading-relaxed text-foreground">
        {card.paragraphs.length > 0 ? (
          card.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
        ) : (
          <p className="text-muted">{t('reading.incompleteBody')}</p>
        )}
      </div>

      {standOut.length > 0 ? (
        <section className="mt-11 border-t border-border pt-8">
          <h2 className="ruya-eyebrow mb-4">{t('reading.standsOut')}</h2>
          <ul className="space-y-3">
            {standOut.map((item, index) => {
              const Icon = iconFor(item.label, index);
              return (
                <li
                  key={item.label}
                  className="flex items-start gap-3.5 rounded-ruya-lg border border-border bg-surface p-4"
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/25 bg-accent-soft text-accent-strong"
                    aria-hidden="true"
                  >
                    <Icon className="size-[1.15rem]" strokeWidth={1.6} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-subheading font-medium leading-snug text-foreground">
                      {item.label}
                    </span>
                    {item.note ? (
                      <span className="mt-1 block text-small leading-relaxed text-muted">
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
        <section className="mt-9">
          <div className="flex items-start gap-3.5 rounded-ruya-lg border border-accent/30 bg-accent-soft/55 p-4">
            <span
              className="mt-0.5 shrink-0 text-accent-strong"
              aria-hidden="true"
            >
              <Leaf className="size-[1.15rem]" strokeWidth={1.6} />
            </span>
            <div className="min-w-0">
              <p className="ruya-eyebrow mb-1.5">{t('reading.gentlePerspective')}</p>
              <p className="ruya-serif text-subheading leading-relaxed text-foreground">
                {card.gentlePerspective}
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
