import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2, XCircle } from 'lucide-react';
import {
  MEAL_SHARE_DEFAULT_DAYS,
  type MealShareLinkResponse,
} from '@workspace/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { usePreferences } from '@/contexts/PreferencesContext';
import {
  mealShareErrorText,
  useCreateMealShare,
  useMealShareStatus,
  useRevokeMealShare,
} from '@/hooks/Foods/useMealShares';
import { sharedMealLink } from './mealShareLinks';

interface ShareMealCopyDialogProps {
  meal: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Makes a link that gives someone else their own copy of a meal. The server
 * keeps only a hash of the code, so the link is shown once, right after it is
 * made; making a new one replaces it.
 */
const ShareMealCopyDialog = ({
  meal,
  onOpenChange,
}: ShareMealCopyDialogProps) => {
  const { t } = useTranslation();
  const { formatDate } = usePreferences();
  const status = useMealShareStatus(meal?.id ?? null);
  const create = useCreateMealShare();
  const revoke = useRevokeMealShare();
  const [made, setMade] = useState<MealShareLinkResponse | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const busy = create.isPending || revoke.isPending;
  const link = made ? sharedMealLink(window.location.origin, made.code) : null;
  const active = status.data?.active ?? false;

  const close = (open: boolean) => {
    if (!open) {
      setMade(null);
      setFailure(null);
    }
    onOpenChange(open);
  };

  const makeLink = () => {
    if (!meal) return;
    setFailure(null);
    create.mutate(meal.id, {
      onSuccess: (result) => setMade(result),
      onError: (error) => setFailure(mealShareErrorText(t, error)),
    });
  };

  const stopLink = () => {
    if (!meal) return;
    setFailure(null);
    revoke.mutate(meal.id, {
      onSuccess: () => setMade(null),
      onError: (error) => setFailure(mealShareErrorText(t, error)),
    });
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: t('mealShare.copied', 'Link copied') });
    } catch {
      toast({
        title: t('mealShare.copyFailed', 'Could not copy'),
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={!!meal} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('mealShare.title', 'Share a copy of {{name}}', {
              name: meal?.name ?? '',
            })}
          </DialogTitle>
          <DialogDescription>
            {t(
              'mealShare.description',
              'Anyone you send the link to can add their own copy of this meal, with copies of the foods you made. They can change their copy freely; yours stays as it is. Later changes to your meal are not included.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3" data-testid="meal-share-panel">
          <p className="text-sm text-muted-foreground">
            {active && status.data?.expires_at
              ? t('mealShare.active', 'A link works until {{when}}.', {
                  when: formatDate(status.data.expires_at),
                })
              : t('mealShare.none', 'No link is active.')}
          </p>
          {link && (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm">
                {t(
                  'mealShare.shownOnce',
                  'Send this link now; it is shown only once.'
                )}
              </p>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={link}
                  aria-label={t('mealShare.link', 'Share link')}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => void copy()}
                  aria-label={t('mealShare.copyLink', 'Copy link')}
                >
                  <Link2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          {failure && (
            <p className="text-sm text-destructive" role="alert">
              {failure}
            </p>
          )}
        </div>
        <DialogFooter className="flex-wrap gap-2">
          {active && (
            <Button variant="outline" onClick={stopLink} disabled={busy}>
              <XCircle className="mr-2 h-4 w-4" />
              {t('mealShare.stop', 'Stop the link')}
            </Button>
          )}
          <Button onClick={makeLink} disabled={busy || !meal}>
            {active
              ? t('mealShare.newLink', 'Make a new link')
              : t('mealShare.create', 'Make a link ({{days}} days)', {
                  days: MEAL_SHARE_DEFAULT_DAYS,
                })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShareMealCopyDialog;
