import { CreditCard, MessageCircle, PackageSearch, Truck } from 'lucide-react';

const ITEMS = [
  { icon: Truck, title: 'توصيل إلى باب بيتك', text: 'اطلب من مكانك وسنوصل طلبك إلى منطقتك داخل ليبيا.' },
  { icon: PackageSearch, title: 'تتبّع طلبك بسهولة', text: 'من دون حساب؛ استخدم رقم هاتفك أو رقم الطلب لمعرفة حالة طلبك.' },
  { icon: CreditCard, title: 'الدفع كما تفضّل', text: 'ادفع نقداً عند الاستلام أو بالتحويل المصرفي.' },
  { icon: MessageCircle, title: 'مساعدة قبل الشراء', text: 'راسلنا على واتساب ونساعدك تختار الأنسب لميزانيتك.' },
];

export function TrustGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="rounded-xl border border-card-border bg-card p-5 shadow-[var(--shadow-card)]">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/25 text-foreground dark:text-primary">
            <Icon size={22} />
          </span>
          <h3 className="mt-4 text-base font-black">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
        </div>
      ))}
    </div>
  );
}
