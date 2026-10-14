import { db, pool, categoriesTable, brandsTable, tagsTable, productsTable } from "@workspace/db";

const categories = [
  ["أجهزة جاهزة", "Pre-built PCs", "prebuilt-pcs"], ["كروت الشاشة", "GPUs", "gpus"], ["المعالجات", "CPUs", "cpus"],
  ["شاشات العرض", "Monitors", "monitors"], ["التخزين", "Storage", "storage"], ["اللوحات الأم", "Motherboards", "motherboards"], ["الذاكرة العشوائية", "RAM", "ram"],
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
console.info("Store categories, brands and tags are ready. Add your real products from Admin > Products.");
await pool.end();