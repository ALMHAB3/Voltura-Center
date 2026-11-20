import { Link } from 'wouter';
import { SearchX } from 'lucide-react';
import { Shell } from '@/components/shell';
import { btnPrimary, useSeo } from '@/lib/util';

export default function NotFound() {
  useSeo('الصفحة غير موجودة', 'الصفحة التي تبحث عنها غير موجودة في فولتورا سنتر.');
  return (
    <Shell>
      <section className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted"><SearchX size={28} /></div>
        <h1 className="mt-5 font-display text-3xl">الصفحة غير موجودة</h1>
        <p className="mt-2 text-muted-foreground">ربما تغيّر الرابط أو حُذفت الصفحة.</p>
        <Link href="/store" className={`${btnPrimary} mt-6`} data-testid="link-not-found-store">تصفّح المتجر</Link>
      </section>
    </Shell>
  );
}
