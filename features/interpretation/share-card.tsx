'use client';

import { AlertTriangle, Check, Copy, Download, ImageDown } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import { useTheme } from '@/features/theme/theme-provider';
import { cn } from '@/lib/utils';

type TemplateId = 'symbol' | 'recurring' | 'mood' | 'interpretation';

interface TemplateDefinition {
  id: TemplateId;
  label: string;
  /** Body text used on the card. */
  build: (input: ShareCardDialogProps) => { headline: string; body: string };
  /** True when the template may expose information the user should confirm. */
  sensitive?: boolean;
}

const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'symbol',
    label: 'Dream symbol',
    build: ({ topSymbol }) => ({
      headline: topSymbol?.name ?? 'A symbol',
      body: topSymbol?.description ?? 'A recurring image from my dream journal.',
    }),
  },
  {
    id: 'recurring',
    label: 'Recurring symbol',
    build: ({ topSymbol }) => ({
      headline: `My recurring dream symbol this month: ${(topSymbol?.name ?? 'WATER').toUpperCase()}`,
      body: topSymbol?.description ?? 'Tracked in my private RUYA journal.',
    }),
  },
  {
    id: 'mood',
    label: 'Dream mood',
    build: ({ topEmotion }) => ({
      headline: `My dream mood: ${(topEmotion ?? 'curious').toUpperCase()}`,
      body: 'The emotion RUYA found most often in my dreams lately.',
    }),
  },
  {
    id: 'interpretation',
    label: 'Interpretation',
    sensitive: true,
    build: ({ summary }) => ({
      headline: 'RUYA interpreted my dream as…',
      body: summary ?? 'A structured reading grounded in reference material.',
    }),
  },
];

export interface ShareCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dreamId: string;
  dreamTitle: string;
  topSymbol: { name: string; description: string } | null;
  topEmotion: string | null;
  summary: string | null;
}

/**
 * Share cards.
 *
 * Private dream text is never included automatically. The card is composed from
 * the symbol, mood or summary only, and including the dream itself requires an
 * explicit opt-in with a warning first.
 */
export function ShareCardDialog(props: ShareCardDialogProps) {
  const { open, onOpenChange } = props;
  const t = useT();
  const { toast } = useToast();
  const { theme } = useTheme();

  const [templateId, setTemplateId] = useState<TemplateId>('symbol');
  const [includeDreamText, setIncludeDreamText] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const template = TEMPLATES.find((entry) => entry.id === templateId) ?? TEMPLATES[0];
  const content = useMemo(() => template?.build(props) ?? { headline: '', body: '' }, [template, props]);

  const shareText = `${content.headline}\n\n${content.body}\n\nRUYA · ruya.app`;

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      toast({ title: t('common.copied'), variant: 'success' });
    } catch {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
    }
  }, [shareText, t, toast]);

  const onDownload = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isNight = theme === 'night';
    const ratio = window.devicePixelRatio || 1;
    const width = 1080;
    const height = 1350;

    canvas.width = width * ratio;
    canvas.height = height * ratio;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(ratio, ratio);
    ctx.fillStyle = isNight ? '#0D0E12' : '#FAF7F1';
    ctx.fillRect(0, 0, width, height);

    // Hairline frame
    ctx.strokeStyle = isNight ? 'rgba(201,169,97,0.35)' : 'rgba(176,138,70,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, width - 96, height - 96);

    const foreground = isNight ? '#F2EFE8' : '#16150F';
    const muted = isNight ? '#A9A79F' : '#56534A';
    const accent = isNight ? '#C9A961' : '#85652C';

    // Wordmark, letter-spaced like the app logo.
    ctx.fillStyle = foreground;
    ctx.font = '500 46px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'top';
    drawTracked(ctx, 'RUYA', 108, 132, 16);

    // Accent rule
    ctx.fillStyle = accent;
    ctx.fillRect(108, 224, 64, 3);

    // Headline
    ctx.fillStyle = foreground;
    ctx.font = '500 80px Georgia, "Times New Roman", serif';
    const headlineLines = wrapText(ctx, content.headline, width - 216);
    let cursorY = 340;
    for (const line of headlineLines.slice(0, 4)) {
      ctx.fillText(line, 108, cursorY);
      cursorY += 96;
    }

    // Body
    ctx.fillStyle = muted;
    ctx.font = '400 38px Inter, system-ui, sans-serif';
    const bodyLines = wrapText(ctx, content.body, width - 216);
    cursorY += 40;
    for (const line of bodyLines.slice(0, 6)) {
      ctx.fillText(line, 108, cursorY);
      cursorY += 54;
    }

    // Dream text is off by default and only drawn when the user opted in.
    if (includeDreamText) {
      ctx.fillStyle = muted;
      ctx.font = 'italic 400 32px Georgia, serif';
      const dreamLines = wrapText(ctx, props.dreamTitle, width - 216);
      cursorY += 24;
      for (const line of dreamLines.slice(0, 3)) {
        ctx.fillText(line, 108, cursorY);
        cursorY += 46;
      }
    }

    // Footer
    ctx.fillStyle = accent;
    ctx.font = '500 34px Inter, system-ui, sans-serif';
    ctx.fillText('ruya.app', 108, height - 148);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
      return;
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ruya-share-${templateId}.png`;
    anchor.click();
    URL.revokeObjectURL(url);

    toast({ title: t('common.download'), variant: 'success' });
  }, [content, includeDreamText, props.dreamTitle, t, templateId, theme, toast]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent placement="bottom" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('common.share')}</DialogTitle>
          <DialogDescription>
            {t('interpret.privacyNote')} {t('symbols.yourDreamsPrivate')}
          </DialogDescription>
        </DialogHeader>

        <div className="ruya-rail mb-4">
          {TEMPLATES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                setTemplateId(entry.id);
                if (!entry.sensitive) setIncludeDreamText(false);
              }}
              className={cn(
                'h-9 rounded-full border px-3.5 text-small font-medium transition-colors',
                templateId === entry.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-muted hover:text-foreground',
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {/* Card preview — mirrors what the canvas will draw. */}
        <div className="overflow-hidden rounded-ruya-lg border border-border bg-background p-6">
          <p className="ruya-serif text-[1.05rem] uppercase tracking-[0.3em] text-foreground">
            RUYA
          </p>
          <span className="mt-4 block h-0.5 w-10 bg-accent" aria-hidden="true" />
          <p className="ruya-serif mt-5 text-heading leading-snug text-foreground">
            {content.headline}
          </p>
          <p className="mt-3 text-small leading-relaxed text-muted">{content.body}</p>
          {includeDreamText ? (
            <p className="mt-4 text-small italic text-muted">{props.dreamTitle}</p>
          ) : null}
          <p className="mt-6 text-small font-medium text-accent-strong">ruya.app</p>
        </div>

        {template?.sensitive ? (
          <div className="mt-4 space-y-2.5 rounded-ruya border border-warning/35 bg-warning-soft p-3.5">
            <p className="flex items-start gap-2 text-small text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {t('interpret.privacyNote')}
            </p>
            <label className="flex cursor-pointer items-start gap-2.5 text-small text-foreground">
              <Checkbox
                checked={includeDreamText}
                onCheckedChange={(value) => setIncludeDreamText(value === true)}
                className="mt-0.5"
              />
              {t('dreams.titleLabel')}: “{props.dreamTitle}”
            </label>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button type="button" block onClick={onDownload}>
            <ImageDown className="size-4" aria-hidden="true" />
            {t('common.download')}
          </Button>
          <Button type="button" variant="secondary" block onClick={onCopy}>
            <Copy className="size-4" aria-hidden="true" />
            {t('common.copy')}
          </Button>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[0.6875rem] text-subtle">
          <Check className="size-3 text-accent" aria-hidden="true" />
          {t('dreams.relatedHint')}
        </p>

        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      </DialogContent>
    </Dialog>
  );
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
): void {
  let cursor = x;
  for (const character of text) {
    ctx.fillText(character, cursor, y);
    cursor += ctx.measureText(character).width + tracking;
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current.length === 0 ? word : `${current} ${word}`;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current.length > 0) lines.push(current);
  return lines;
}

export { Download as ShareDownloadIcon };
