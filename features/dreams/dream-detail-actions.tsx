'use client';

import { useRouter } from 'next/navigation';
import {
  Copy,
  Download,
  Link2,
  MoreHorizontal,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/components/ui/toast';
import { useT } from '@/features/i18n/i18n-provider';
import {
  deleteDreamAction,
  duplicateDreamAction,
  toggleFavoriteAction,
} from '@/features/dreams/actions';
import { ShareCardDialog } from '@/features/interpretation/share-card';
import { cn } from '@/lib/utils';

export interface DreamDetailActionsProps {
  dreamId: string;
  dreamTitle: string;
  isFavorite: boolean;
  shareCardsEnabled: boolean;
  shareContext: {
    topSymbol: { name: string; description: string } | null;
    topEmotion: string | null;
    summary: string | null;
  };
}

export function DreamDetailActions({
  dreamId,
  dreamTitle,
  isFavorite,
  shareCardsEnabled,
  shareContext,
}: DreamDetailActionsProps) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();

  const [favorite, setFavorite] = useState(isFavorite);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const onToggleFavorite = () => {
    const next = !favorite;
    setFavorite(next);
    startTransition(async () => {
      const result = await toggleFavoriteAction(dreamId, next);
      if (!result.ok) {
        setFavorite(!next);
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      toast({
        title: next ? t('dreams.favorite') : t('dreams.unfavorite'),
        variant: 'success',
      });
    });
  };

  const onDelete = () => {
    startTransition(async () => {
      const result = await deleteDreamAction(dreamId);
      if (!result.ok) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      setConfirmDelete(false);
      toast({ title: t('common.delete'), description: dreamTitle, variant: 'success' });
      router.push('/dreams');
    });
  };

  const onDuplicate = () => {
    startTransition(async () => {
      const result = await duplicateDreamAction(dreamId);
      if (!result.ok || !result.dreamId) {
        toast({ title: t('common.somethingWentWrong'), variant: 'error' });
        return;
      }
      toast({ title: t('dreams.duplicate'), variant: 'success' });
      router.push(`/dreams/${result.dreamId}`);
    });
  };

  const onCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/dreams/${dreamId}`);
      toast({ title: t('common.copied'), variant: 'success' });
    } catch {
      toast({ title: t('common.somethingWentWrong'), variant: 'error' });
    }
  };

  const exportDream = () => {
    const payload = {
      title: dreamTitle,
      exportedAt: new Date().toISOString(),
      url: `${window.location.origin}/dreams/${dreamId}`,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ruya-dream-${dreamId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast({ title: t('dreams.exportDream'), variant: 'success' });
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={favorite ? t('dreams.unfavorite') : t('dreams.favorite')}
          className={cn(favorite && 'text-accent-strong')}
        >
          <Star className={cn('size-4', favorite && 'fill-accent text-accent')} />
        </Button>

        {shareCardsEnabled ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setShareOpen(true)}
            aria-label={t('common.share')}
          >
            <Share2 className="size-4" />
          </Button>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('common.more')}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onCopyLink}>
              <Link2 />
              {t('common.copy')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={exportDream}>
              <Download />
              {t('dreams.exportDream')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate}>
              <Copy />
              {t('dreams.duplicate')}
            </DropdownMenuItem>
            <DropdownMenuItem variant="danger" onSelect={() => setConfirmDelete(true)}>
              <Trash2 />
              {t('dreams.deleteDream')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent placement="center">
          <DialogHeader>
            <DialogTitle>{t('dreams.deleteConfirmTitle')}</DialogTitle>
            <DialogDescription>{t('dreams.deleteConfirmBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{t('common.cancel')}</Button>
            </DialogClose>
            <Button variant="danger" onClick={onDelete} loading={pending}>
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {shareCardsEnabled ? (
        <ShareCardDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          dreamId={dreamId}
          dreamTitle={dreamTitle}
          topSymbol={shareContext.topSymbol}
          topEmotion={shareContext.topEmotion}
          summary={shareContext.summary}
        />
      ) : null}
    </>
  );
}
