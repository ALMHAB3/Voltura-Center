import { db, pool, categoriesTable, brandsTable, tagsTable, productsTable } from "@workspace/db";

const categories = [
  ["سماعات", "Headsets", "headsets"], ["ماوس", "Mice", "mice"], ["لوحات مفاتيح", "Keyboards", "keyboards"],
  ["ماوس باد", "Mousepads", "mousepads"], ["إضاءة", "Lighting", "lighting"], ["إكسسوارات", "Accessories", "accessories"],
  ["شاشات", "Screens", "screens"], ["ديكور جداري", "Wall Decor", "wall-decor"], ["مراوح", "Fans", "fans"], ["مكاتب", "Desks", "desks"],
];
await db.insert(categoriesTable).values(categories.map(([nameArabic, nameEnglish, slug], sortOrder) => ({ nameArabic: nameArabic!, nameEnglish: nameEnglish!, slug: slug!, sortOrder }))).onConflictDoNothing();
await db.insert(brandsTable).values(["Gravastar", "YUNZII", "Lian Li", "ATK GEAR", "FIFINE", "ASUS", "HyperX", "Logitech"].map((name) => ({ name, slug: name.toLowerCase().replace(/\s+/g, "-") }))).onConflictDoNothing();
await db.insert(tagsTable).values([
  { nameArabic: "40×45", nameEnglish: "40×45", slug: "40x45", tagGroup: "size" },
  { nameArabic: "40×90", nameEnglish: "40×90", slug: "40x90", tagGroup: "size" },
  { nameArabic: "8K Hz", nameEnglish: "8K Hz", slug: "8k-hz", tagGroup: "specs" },
  { nameArabic: "IEM", nameEnglish: "IEM", slug: "iem", tagGroup: "specs" },
  { nameArabic: "أغطية مفاتيح", nameEnglish: "Keycaps", slug: "keycaps", tagGroup: "specs" },
]).onConflictDoNothing();
const allCategories = await db.select().from(categoriesTable);
const allBrands = await db.select().from(brandsTable);
const category = (slug: string) => allCategories.find((item) => item.slug === slug)!.id;
const brand = (name: string) => allBrands.find((item) => item.name === name)!.id;
await db.insert(productsTable).values([
  { nameArabic: "سماعة HyperX Cloud III", nameEnglish: "HyperX Cloud III Headset", descriptionArabic: "سماعة ألعاب بصوت واضح وراحة تدوم. منتج تجريبي لعرض المتجر؛ راجع السعر والمخزون قبل النشر.", descriptionEnglish: "Clear gaming audio and lasting comfort. Starter catalog item; verify price and inventory before publishing.", slug: "hyperx-cloud-iii", sku: "DEMO-HX-001", categoryId: category("headsets"), brandId: brand("HyperX"), price: 450, stock: 8, trending: true, featured: true, imageUrl: "/images/headset.webp", tags: [] },
  { nameArabic: "لوحة مفاتيح YUNZII AL75", nameEnglish: "YUNZII AL75 Keyboard", descriptionArabic: "لوحة مفاتيح ميكانيكية بتصميم مدمج. منتج تجريبي؛ الصور توضيحية والسعر والمخزون قابلان للتعديل.", descriptionEnglish: "A compact mechanical keyboard. Starter catalog item with illustrative imagery and editable price and stock.", slug: "yunzii-al75", sku: "DEMO-YZ-001", categoryId: category("keyboards"), brandId: brand("YUNZII"), price: 620, stock: 5, trending: true, featured: true, imageUrl: "/images/keyboard.webp", tags: ["keycaps"] },
  { nameArabic: "ماوس Logitech G502 X", nameEnglish: "Logitech G502 X Mouse", descriptionArabic: "ماوس ألعاب للتحكم الدقيق. منتج تجريبي؛ تأكد من تفاصيل المنتج والسعر قبل البيع.", descriptionEnglish: "A gaming mouse for precise control. Starter catalog item; confirm product details and price before sale.", slug: "logitech-g502-x", sku: "DEMO-LG-001", categoryId: category("mice"), brandId: brand("Logitech"), price: 390, stock: 10, trending: false, featured: true, imageUrl: "/images/mouse.webp", tags: [] },
]).onConflictDoNothing();
console.info("Starter catalog seeded. No customer orders or administrator permissions were created.");
await pool.end();