import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, RefreshCw, Loader2 } from 'lucide-react';
import { useRequestUploadUrl, useCompleteImageUpload } from '@workspace/api-client-react';
import { getSupabaseBrowserClient } from '@/lib/supabase-auth';
import { useLang, img } from '@/lib/i18n';
import { btnGhost } from '@/lib/util';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type Ct = (typeof TYPES)[number];
const MAX = 5 * 1024 * 1024;

export function ImageUploadField({ value, onChange, onBusy }: { value: string; onChange: (url: string) => void; onBusy?: (b: boolean) => void }) {
  const { t } = useLang();
  const input = useRef<HTMLInputElement>(null);
  const reqUrl = useRequestUploadUrl();
  const complete = useCompleteImageUpload();
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<'' | 'prepare' | 'send' | 'finish'>('');
  const [err, setErr] = useState('');
  const [local, setLocal] = useState<string | null>(null);

  useEffect(() => () => { if (local) URL.revokeObjectURL(local); }, [local]);
  const setBusyBoth = (b: boolean) => { setBusy(b); onBusy?.(b); };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setErr('');
    if (!(TYPES as readonly string[]).includes(file.type)) return setErr(t('الصيغ المسموحة: JPEG وPNG وWEBP', 'Allowed formats: JPEG, PNG, WEBP'));
    if (file.size > MAX) return setErr(t('الحجم الأقصى 5 ميغابايت', 'Maximum size is 5 MB'));
    if (file.size < 1) return setErr(t('الملف فارغ', 'The file is empty'));
    setLocal(URL.createObjectURL(file));
    setBusyBoth(true);
    try {
      setStage('prepare');
      const slot = await reqUrl.mutateAsync({ data: { name: file.name.slice(0, 200), size: file.size, contentType: file.type as Ct } });
      setStage('send');
      const signedUrl = new URL(slot.uploadURL);
      const uploadToken = signedUrl.searchParams.get('token');
      if (!uploadToken) throw new Error('upload-token');
      const bucket = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'product-images';
      const { error } = await getSupabaseBrowserClient().storage.from(bucket).uploadToSignedUrl(
        slot.objectPath.replace(/^\/objects\//, ''),
        uploadToken,
        file,
        { contentType: file.type },
      );
      if (error) throw error;
      setStage('finish');
      const done = await complete.mutateAsync({ data: { objectPath: slot.objectPath } });
      onChange(done.imageUrl);
      setLocal(null);
    } catch (e) {
      setLocal(null);
      setErr((e as { data?: { error?: string } })?.data?.error ?? t('فشل رفع الصورة. الصورة السابقة لم تتغير، حاول مرة أخرى.', 'Image upload failed. The previous image is unchanged, please retry.'));
    } finally {
      setBusyBoth(false);
      setStage('');
      if (input.current) input.current.value = '';
    }
  };

  const shown = local ?? img(value);
  const label = stage === 'prepare' ? t('تجهيز الرفع...', 'Preparing...') : stage === 'send' ? t('جارٍ رفع الصورة...', 'Uploading image...') : t('إنهاء...', 'Finishing...');
  return (
    <div className="space-y-2" data-testid="field-image-upload">
      <div className="text-xs font-bold text-muted-foreground">{t('صورة المنتج', 'Product image')}</div>
      <div className="flex items-center gap-3">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-foreground/90">
          {shown ? <img src={shown} alt="" className="h-full w-full object-cover" data-testid="img-upload-preview" /> : <div className="flex h-full w-full items-center justify-center text-background/50"><ImagePlus size={26} /></div>}
          {busy && <div className="absolute inset-0 flex items-center justify-center bg-foreground/50 text-background"><Loader2 size={22} className="animate-spin" /></div>}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid="input-image-file" />
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={btnGhost} data-testid="button-image-choose">
            {value ? <RefreshCw size={15} /> : <ImagePlus size={15} />} {value ? t('استبدال', 'Replace') : t('اختر صورة من جهازك', 'Choose from device')}
          </button>
          {value && <button type="button" disabled={busy} onClick={() => { setErr(''); onChange(''); }} className={`${btnGhost} text-destructive`} data-testid="button-image-clear"><Trash2 size={15} /> {t('إزالة', 'Remove')}</button>}
        </div>
      </div>
      {busy && (
        <div className="space-y-1" role="status" data-testid="status-image-upload">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="skel h-full w-full" /></div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      )}
      {err && <p className="text-sm text-destructive" role="alert" data-testid="text-image-error">{err}</p>}
      <p className="text-[11px] text-muted-foreground">{t('JPEG أو PNG أو WEBP، حتى 5 ميغابايت.', 'JPEG, PNG or WEBP, up to 5 MB.')}</p>
    </div>
  );
}
