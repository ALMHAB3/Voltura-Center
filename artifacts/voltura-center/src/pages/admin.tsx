import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, X, RefreshCw, ChevronDown, Inbox, Radio } from 'lucide-react';
import {
  useGetAdminSummary, getGetAdminSummaryQueryKey,
  useListAdminProducts, useCreateProduct, useUpdateProduct, useDeleteProduct,
  useListAdminCategories, useCreateCategory, useUpdateCategory, useDeleteCategory,
  useListAdminBrands, useCreateBrand, useUpdateBrand, useDeleteBrand,
  useListAdminTags, useCreateTag, useUpdateTag, useDeleteTag,
  useListAdminOrders, useUpdateOrderStatus, getListAdminOrdersQueryKey,
  type Product, type AdminOrder,
} from '@workspace/api-client-react';
import { Gate } from '@/components/admin/admin-gate';
import { ImageUploadField } from '@/components/admin/image-upload-field';
import { OrderCustomer } from '@/components/admin/order-customer';
import { useLang, money, STATUS, FLOW, img } from '@/lib/i18n';
import { btnDark, btnGhost, btnPrimary, inputCls, invalidateAll, useDebounced } from '@/lib/util';


/* ---------- shared ---------- */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-background p-5 sm:rounded-[2rem]" data-testid="modal-admin">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="close" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-muted" data-testid="button-modal-close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ConfirmDelete({ label, onCancel, onConfirm, pending }: { label: string; onCancel: () => void; onConfirm: () => void; pending: boolean }) {
  const { t } = useLang();
  return (
    <Modal title={t('تأكيد الحذف', 'Confirm delete')} onClose={onCancel}>
      <p className="mb-5">{t('هل تريد حذف', 'Delete')} <b>{label}</b>{t('؟', '?')}</p>
      <div className="flex gap-2">
        <button onClick={onConfirm} disabled={pending} className={`${btnDark} bg-destructive text-white`} data-testid="button-confirm-delete">{pending ? '...' : t('حذف', 'Delete')}</button>
        <button onClick={onCancel} className={btnGhost} data-testid="button-cancel-delete">{t('إلغاء', 'Cancel')}</button>
      </div>
    </Modal>
  );
}

function ListState({ q, empty, children }: { q: { isLoading: boolean; isError: boolean; refetch: () => unknown }; empty: boolean; children: ReactNode }) {
  const { t } = useLang();
  if (q.isLoading) return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-16" />)}</div>;
  if (q.isError)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-12" data-testid="state-error">
        <p>{t('تعذر التحميل', 'Failed to load')}</p>
        <button onClick={() => q.refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
      </div>
    );
  if (empty)
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-border py-14 text-muted-foreground" data-testid="state-empty">
        <Inbox size={34} /> <p>{t('لا توجد عناصر بعد', 'Nothing here yet')}</p>
      </div>
    );
  return <>{children}</>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{label}</span>{children}</label>;
}

function errMsg(e: unknown, fb: string) {
  return (e as { data?: { error?: string } })?.data?.error ?? fb;
}

/* ---------- summary ---------- */
export function AdminSummaryPage() {
  const { t, lang } = useLang();
  const q = useGetAdminSummary({ query: { queryKey: getGetAdminSummaryQueryKey(), refetchInterval: 15000 } });
  const s = q.data;
  return (
    <Gate title={t('ملخص المتجر', 'Store summary')}>
      <ListState q={q} empty={false}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            [t('المنتجات', 'Products'), s?.productCount ?? 0, 'products'],
            [t('الطلبات', 'Orders'), s?.orderCount ?? 0, 'orders'],
            [t('قيد الانتظار', 'Pending'), s?.pendingOrderCount ?? 0, 'pending'],
            [t('الإيرادات', 'Revenue'), money(s?.revenue ?? 0, lang), 'revenue'],
          ].map(([l, v, id], i) => (
            <div key={String(id)} className={`rounded-3xl p-5 ${i === 2 ? 'bg-primary text-primary-foreground' : 'border border-card-border bg-card'}`} data-testid={`stat-${id}`}>
              <div className="text-xs font-bold opacity-60">{l}</div>
              <div className="mt-2 font-display text-2xl font-bold md:text-3xl">{typeof v === 'number' ? v.toLocaleString('en-US') : v}</div>
            </div>
          ))}
        </div>
        <h2 className="mb-3 mt-8 font-display text-xl font-bold">{t('أحدث الطلبات', 'Recent orders')}</h2>
        {s && s.recentOrders.length === 0 ? <p className="text-muted-foreground">{t('لا طلبات بعد', 'No orders yet')}</p> : (
          <ul className="space-y-2">
            {s?.recentOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 rounded-2xl border border-card-border bg-card p-4" data-testid={`row-recent-${o.id}`}>
                <div><div className="font-mono font-bold">{o.orderNumber}</div><div className="text-sm text-muted-foreground">{o.customerName} - {o.city}</div></div>
                <div className="text-end"><div className="font-bold">{money(o.totalPrice, lang)}</div><div className="text-xs font-bold text-accent">{t(...STATUS[o.status])}</div></div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </Gate>
  );
}

/* ---------- simple crud ---------- */
interface FieldDef { key: string; ar: string; en: string; dir?: 'ltr'; number?: boolean }
type Row = { id: string } & Record<string, string | number>;
type Cb = { onSuccess: () => void; onError: (e: unknown) => void };

function SimpleCrud({ title, q, rows, fields, primary, onCreate, onUpdate, onDelete, pending }: {
  title: string; q: { isLoading: boolean; isError: boolean; refetch: () => unknown }; rows: Row[]; fields: FieldDef[]; primary: string;
  onCreate: (v: Record<string, string | number>, cb: Cb) => void;
  onUpdate: (id: string, v: Record<string, string | number>, cb: Cb) => void;
  onDelete: (id: string, cb: Cb) => void; pending: boolean;
}) {
  const { t } = useLang();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [del, setDel] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const open = (r: Row | 'new') => {
    setErr('');
    setForm(r === 'new' ? {} : Object.fromEntries(fields.map((f) => [f.key, String(r[f.key] ?? '')])));
    setEditing(r);
  };
  const cb: Cb = { onSuccess: () => { setEditing(null); setDel(null); }, onError: (e) => setErr(errMsg(e, t('فشلت العملية', 'Operation failed'))) };
  const save = () => {
    const v: Record<string, string | number> = {};
    for (const f of fields) v[f.key] = f.number ? Number(form[f.key] || 0) : (form[f.key] ?? '').trim();
    if (fields.some((f) => !f.number && !v[f.key])) return setErr(t('أكمل جميع الحقول', 'Fill in all fields'));
    if (editing === 'new') onCreate(v, cb);
    else if (editing) onUpdate(editing.id, v, cb);
  };
  return (
    <Gate title={title}>
      <button onClick={() => open('new')} className={`${btnPrimary} mb-5`} data-testid="button-add-new"><Plus size={16} /> {t('إضافة', 'Add')}</button>
      <ListState q={q} empty={rows.length === 0}>
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-card-border bg-card p-4" data-testid={`row-item-${r.id}`}>
              <div className="min-w-0">
                <div className="font-semibold">{String(r[primary])}</div>
                <div className="truncate font-mono text-xs text-muted-foreground" dir="ltr">{fields.filter((f) => f.key !== primary).map((f) => r[f.key]).join(' / ')}</div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button onClick={() => open(r)} aria-label="edit" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-muted" data-testid={`button-edit-${r.id}`}><Pencil size={16} /></button>
                <button onClick={() => setDel(r)} aria-label="delete" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-destructive/10" data-testid={`button-delete-${r.id}`}><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      </ListState>
      {editing && (
        <Modal title={editing === 'new' ? t('إضافة', 'Add') : t('تعديل', 'Edit')} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            {fields.map((f) => (
              <Field key={f.key} label={t(f.ar, f.en)}>
                <input className={inputCls} dir={f.dir} type={f.number ? 'number' : 'text'} min={f.number ? 0 : undefined} value={form[f.key] ?? ''} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} data-testid={`input-${f.key}`} />
              </Field>
            ))}
            {err && <p className="text-sm text-destructive" role="alert" data-testid="text-form-error">{err}</p>}
            <button onClick={save} disabled={pending} className={`${btnPrimary} w-full`} data-testid="button-save">{pending ? '...' : t('حفظ', 'Save')}</button>
          </div>
        </Modal>
      )}
      {del && <ConfirmDelete label={String(del[primary])} pending={pending} onCancel={() => setDel(null)} onConfirm={() => onDelete(del.id, cb)} />}
    </Gate>
  );
}

export function AdminCategoriesPage() {
  const { t } = useLang();
  const qc = useQueryClient();
  const q = useListAdminCategories();
  const done = (cb: Cb) => ({ onSuccess: () => { invalidateAll(qc); cb.onSuccess(); }, onError: cb.onError });
  const c = useCreateCategory(); const u = useUpdateCategory(); const d = useDeleteCategory();
  const fields: FieldDef[] = [
    { key: 'nameArabic', ar: 'الاسم بالعربية', en: 'Arabic name' }, { key: 'nameEnglish', ar: 'الاسم بالإنجليزية', en: 'English name' },
    { key: 'slug', ar: 'الرابط (slug)', en: 'Slug', dir: 'ltr' }, { key: 'sortOrder', ar: 'الترتيب', en: 'Sort order', number: true },
  ];
  return (
    <SimpleCrud title={t('الفئات', 'Categories')} q={q} rows={(q.data ?? []) as unknown as Row[]} fields={fields} primary="nameArabic"
      pending={c.isPending || u.isPending || d.isPending}
      onCreate={(v, cb) => c.mutate({ data: v as never }, done(cb))}
      onUpdate={(id, v, cb) => u.mutate({ id, data: v as never }, done(cb))}
      onDelete={(id, cb) => d.mutate({ id }, done(cb))} />
  );
}

export function AdminBrandsPage() {
  const { t } = useLang();
  const qc = useQueryClient();
  const q = useListAdminBrands();
  const done = (cb: Cb) => ({ onSuccess: () => { invalidateAll(qc); cb.onSuccess(); }, onError: cb.onError });
  const c = useCreateBrand(); const u = useUpdateBrand(); const d = useDeleteBrand();
  const fields: FieldDef[] = [{ key: 'name', ar: 'الاسم', en: 'Name' }, { key: 'slug', ar: 'الرابط (slug)', en: 'Slug', dir: 'ltr' }];
  return (
    <SimpleCrud title={t('العلامات التجارية', 'Brands')} q={q} rows={(q.data ?? []) as unknown as Row[]} fields={fields} primary="name"
      pending={c.isPending || u.isPending || d.isPending}
      onCreate={(v, cb) => c.mutate({ data: v as never }, done(cb))}
      onUpdate={(id, v, cb) => u.mutate({ id, data: v as never }, done(cb))}
      onDelete={(id, cb) => d.mutate({ id }, done(cb))} />
  );
}

export function AdminTagsPage() {
  const { t } = useLang();
  const qc = useQueryClient();
  const q = useListAdminTags();
  const done = (cb: Cb) => ({ onSuccess: () => { invalidateAll(qc); cb.onSuccess(); }, onError: cb.onError });
  const c = useCreateTag(); const u = useUpdateTag(); const d = useDeleteTag();
  const fields: FieldDef[] = [
    { key: 'nameArabic', ar: 'الاسم بالعربية', en: 'Arabic name' }, { key: 'nameEnglish', ar: 'الاسم بالإنجليزية', en: 'English name' },
    { key: 'slug', ar: 'الرابط (slug)', en: 'Slug', dir: 'ltr' }, { key: 'tagGroup', ar: 'المجموعة', en: 'Group', dir: 'ltr' },
  ];
  return (
    <SimpleCrud title={t('الوسوم والمواصفات', 'Tags & specs')} q={q} rows={(q.data ?? []) as unknown as Row[]} fields={fields} primary="nameArabic"
      pending={c.isPending || u.isPending || d.isPending}
      onCreate={(v, cb) => c.mutate({ data: v as never }, done(cb))}
      onUpdate={(id, v, cb) => u.mutate({ id, data: v as never }, done(cb))}
      onDelete={(id, cb) => d.mutate({ id }, done(cb))} />
  );
}

/* ---------- products ---------- */
interface PForm {
  nameArabic: string; nameEnglish: string; descriptionArabic: string; descriptionEnglish: string; slug: string; sku: string;
  categoryId: string; brandId: string; price: string; stock: string; imageUrl: string; trending: boolean; featured: boolean; tags: string[];
}
const blank: PForm = { nameArabic: '', nameEnglish: '', descriptionArabic: '', descriptionEnglish: '', slug: '', sku: '', categoryId: '', brandId: '', price: '0', stock: '0', imageUrl: '', trending: false, featured: false, tags: [] };

export function AdminProductsPage() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const dq = useDebounced(search.trim());
  const q = useListAdminProducts({ q: dq || undefined, limit: 100 });
  const cats = useListAdminCategories(); const brands = useListAdminBrands(); const tags = useListAdminTags();
  const create = useCreateProduct(); const update = useUpdateProduct(); const del = useDeleteProduct();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [f, setF] = useState<PForm>(blank);
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(false);

  const open = (p: Product | 'new') => {
    setErr('');
    setUploading(false);
    setF(p === 'new' ? blank : { nameArabic: p.nameArabic, nameEnglish: p.nameEnglish, descriptionArabic: p.descriptionArabic, descriptionEnglish: p.descriptionEnglish, slug: p.slug, sku: p.sku, categoryId: p.categoryId ?? '', brandId: p.brandId ?? '', price: String(p.price), stock: String(p.stock), imageUrl: p.imageUrl ?? '', trending: p.trending, featured: p.featured, tags: p.tags });
    setEditing(p);
  };
  const cbs = {
    onSuccess: () => { invalidateAll(qc); setEditing(null); setToDelete(null); },
    onError: (e: unknown) => setErr(errMsg(e, t('فشلت العملية', 'Operation failed'))),
  };
  const save = () => {
    if (!f.nameArabic.trim() || !f.nameEnglish.trim() || !f.slug.trim() || !f.sku.trim()) return setErr(t('الاسمان والرابط ورمز SKU مطلوبة', 'Both names, slug and SKU are required'));
    if (uploading) return setErr(t('انتظر اكتمال رفع الصورة', 'Wait for the image upload to finish'));
    const url = f.imageUrl.trim();
    const data = {
      nameArabic: f.nameArabic.trim(), nameEnglish: f.nameEnglish.trim(), descriptionArabic: f.descriptionArabic, descriptionEnglish: f.descriptionEnglish,
      slug: f.slug.trim(), sku: f.sku.trim(), categoryId: f.categoryId || null, brandId: f.brandId || null,
      price: Math.max(0, Math.round(Number(f.price) || 0)), stock: Math.max(0, Math.round(Number(f.stock) || 0)),
      imageUrl: url || null, trending: f.trending, featured: f.featured, tags: f.tags,
    };
    if (editing === 'new') create.mutate({ data }, cbs);
    else if (editing) update.mutate({ id: editing.id, data }, cbs);
  };
  const s = (k: keyof PForm) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const items = q.data?.items ?? [];

  return (
    <Gate title={t('المنتجات', 'Products')}>
      <div className="mb-5 flex gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث بالاسم أو SKU', 'Search name or SKU')} className={inputCls} data-testid="input-admin-search" />
        <button onClick={() => open('new')} className={`${btnPrimary} shrink-0`} data-testid="button-add-product"><Plus size={16} /> {t('منتج', 'Product')}</button>
      </div>
      <ListState q={q} empty={items.length === 0}>
        <ul className="space-y-2">
          {items.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-card-border bg-card p-3" data-testid={`row-product-${p.id}`}>
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-foreground">{p.imageUrl && <img src={img(p.imageUrl) ?? ''} alt="" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{lang === 'ar' ? p.nameArabic : p.nameEnglish}</div>
                <div className="font-mono text-xs text-muted-foreground">{p.sku} - {money(p.price, lang)} - {t('مخزون', 'stock')} {p.stock}</div>
              </div>
              <button onClick={() => open(p)} aria-label="edit" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-muted" data-testid={`button-edit-product-${p.id}`}><Pencil size={16} /></button>
              <button onClick={() => setToDelete(p)} aria-label="delete" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-destructive/10" data-testid={`button-delete-product-${p.id}`}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      </ListState>
      {editing && (
        <Modal title={editing === 'new' ? t('منتج جديد', 'New product') : t('تعديل المنتج', 'Edit product')} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <Field label={t('الاسم بالعربية', 'Arabic name')}><input className={inputCls} value={f.nameArabic} onChange={s('nameArabic')} data-testid="input-nameArabic" /></Field>
            <Field label={t('الاسم بالإنجليزية', 'English name')}><input className={inputCls} dir="ltr" value={f.nameEnglish} onChange={s('nameEnglish')} data-testid="input-nameEnglish" /></Field>
            <Field label={t('الوصف بالعربية', 'Arabic description')}><textarea className={`${inputCls} h-20 py-2`} value={f.descriptionArabic} onChange={s('descriptionArabic')} data-testid="input-descriptionArabic" /></Field>
            <Field label={t('الوصف بالإنجليزية', 'English description')}><textarea className={`${inputCls} h-20 py-2`} dir="ltr" value={f.descriptionEnglish} onChange={s('descriptionEnglish')} data-testid="input-descriptionEnglish" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Slug"><input className={inputCls} dir="ltr" value={f.slug} onChange={s('slug')} data-testid="input-slug" /></Field>
              <Field label="SKU"><input className={inputCls} dir="ltr" value={f.sku} onChange={s('sku')} data-testid="input-sku" /></Field>
              <Field label={t('السعر (د.ل)', 'Price (LYD)')}><input type="number" min={0} className={inputCls} value={f.price} onChange={s('price')} data-testid="input-price" /></Field>
              <Field label={t('المخزون', 'Stock')}><input type="number" min={0} className={inputCls} value={f.stock} onChange={s('stock')} data-testid="input-stock" /></Field>
              <Field label={t('الفئة', 'Category')}>
                <select className={inputCls} value={f.categoryId} onChange={s('categoryId')} data-testid="select-category">
                  <option value="">{t('بدون', 'None')}</option>
                  {cats.data?.map((c) => <option key={c.id} value={c.id}>{lang === 'ar' ? c.nameArabic : c.nameEnglish}</option>)}
                </select>
              </Field>
              <Field label={t('العلامة', 'Brand')}>
                <select className={inputCls} value={f.brandId} onChange={s('brandId')} data-testid="select-brand">
                  <option value="">{t('بدون', 'None')}</option>
                  {brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
            </div>
            <ImageUploadField value={f.imageUrl} onChange={(u) => setF((x) => ({ ...x, imageUrl: u }))} onBusy={setUploading} />
            <div className="flex gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.trending} onChange={(e) => setF((x) => ({ ...x, trending: e.target.checked }))} data-testid="checkbox-trending" /> {t('رائج', 'Trending')}</label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.featured} onChange={(e) => setF((x) => ({ ...x, featured: e.target.checked }))} data-testid="checkbox-featured" /> {t('مميز', 'Featured')}</label>
            </div>
            {tags.data && tags.data.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-bold text-muted-foreground">{t('الوسوم', 'Tags')}</div>
                <div className="flex flex-wrap gap-1.5">
                  {tags.data.map((g) => {
                    const on = f.tags.includes(g.slug);
                    return (
                      <button type="button" key={g.id} onClick={() => setF((x) => ({ ...x, tags: on ? x.tags.filter((y) => y !== g.slug) : [...x.tags, g.slug] }))} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card'}`} data-testid={`chip-admin-tag-${g.slug}`}>
                        {lang === 'ar' ? g.nameArabic : g.nameEnglish}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {err && <p className="text-sm text-destructive" role="alert" data-testid="text-form-error">{err}</p>}
            <button onClick={save} disabled={create.isPending || update.isPending || uploading} className={`${btnPrimary} w-full`} data-testid="button-save-product">{create.isPending || update.isPending ? '...' : t('حفظ', 'Save')}</button>
          </div>
        </Modal>
      )}
      {toDelete && <ConfirmDelete label={lang === 'ar' ? toDelete.nameArabic : toDelete.nameEnglish} pending={del.isPending} onCancel={() => setToDelete(null)} onConfirm={() => del.mutate({ id: toDelete.id }, cbs)} />}
    </Gate>
  );
}

/* ---------- orders ---------- */
function OrderRow({ o }: { o: AdminOrder }) {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const m = useUpdateOrderStatus();
  const set = (status: string) =>
    m.mutate({ id: o.id, data: { status: status as never } }, { onSuccess: () => invalidateAll(qc) });
  return (
    <li className="rounded-2xl border border-card-border bg-card" data-testid={`row-order-${o.id}`}>
      <button onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-start" data-testid={`button-toggle-order-${o.id}`}>
        <div className="min-w-0">
          <div className="font-mono font-bold">{o.orderNumber}</div>
          <div className="truncate text-sm text-muted-foreground">{o.customerName} - {o.city}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-end"><div className="font-bold">{money(o.totalPrice, lang)}</div><div className="text-xs font-bold text-accent" data-testid={`status-admin-order-${o.id}`}>{t(...STATUS[o.status])}</div></div>
          <ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>
      {open && (
        <div className="space-y-4 border-t border-border p-4 text-sm">
          <OrderCustomer o={o} />
          <ul className="space-y-1">
            {o.items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.quantity} x {i.productName}</span><span className="font-mono">{(i.quantity * i.unitPrice).toLocaleString('en-US')}</span></li>)}
          </ul>
          <div className="flex flex-wrap gap-1.5">
            {['pending', 'confirmed', 'processing', 'shipped', 'cancelled'].map((s) => (
              <button key={s} disabled={m.isPending || o.status === s} onClick={() => set(s)} data-testid={`button-status-${o.id}-${s}`} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${o.status === s ? 'border-primary bg-primary text-primary-foreground' : s === 'cancelled' ? 'border-destructive/40 text-destructive' : 'border-border hover:border-foreground'}`}>
                {s === 'shipped' ? t('تم إرسال الطلب', 'Mark as sent') : t(...STATUS[s])}
              </button>
            ))}
          </div>
          {o.status === 'completed' && o.receivedAt && <p className="text-xs font-bold" data-testid={`text-admin-received-${o.id}`}>{t('أكّد العميل الاستلام', 'Customer confirmed receipt')}: {new Date(o.receivedAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}</p>}
          {m.isError && <p className="text-destructive" role="alert">{t('فشل التحديث', 'Update failed')}</p>}
        </div>
      )}
    </li>
  );
}

export function AdminOrdersPage() {
  const { t } = useLang();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const dq = useDebounced(search.trim());
  const params = { status: (status || undefined) as never, q: dq || undefined, limit: 100 };
  const q = useListAdminOrders(params, { query: { queryKey: getListAdminOrdersQueryKey(params), refetchInterval: 15000 } });
  const items = q.data?.items ?? [];
  return (
    <Gate title={t('الطلبات', 'Orders')}>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث برقم الطلب أو الهاتف أو الاسم', 'Search order no., phone or name')} className={`${inputCls} mb-3`} data-testid="input-order-search" />
      <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto">
        {['', ...FLOW, 'cancelled'].map((s) => (
          <button key={s || 'all'} onClick={() => setStatus(s)} data-testid={`filter-status-${s || 'all'}`} className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold ${status === s ? 'border-foreground bg-foreground text-background' : 'border-border bg-card'}`}>
            {s ? t(...STATUS[s]) : t('الكل', 'All')}
          </button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground" data-testid="status-orders-live">
        <Radio size={14} className={q.isFetching ? 'animate-pulse text-primary-foreground' : ''} />
        {t('تتحدث الطلبات تلقائياً كل 15 ثانية. الطلبات الجديدة من العملاء تظهر هنا.', 'Orders refresh every 15 seconds. New customer orders appear here.')}
        {q.dataUpdatedAt > 0 && <span className="font-mono">{new Date(q.dataUpdatedAt).toLocaleTimeString('en-GB')}</span>}
      </div>
      <ListState q={q} empty={items.length === 0}>
        <ul className="space-y-2">{items.map((o) => <OrderRow key={o.id} o={o} />)}</ul>
      </ListState>
    </Gate>
  );
}
