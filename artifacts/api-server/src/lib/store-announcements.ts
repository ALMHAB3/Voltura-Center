import { randomUUID } from "node:crypto";
import {
  metadataLock,
  saveSetting,
  setting,
  StoreError,
  transaction,
  type StoreClient,
} from "./store-db";

export type StoreAnnouncement = {
  id: string;
  messageArabic: string;
  messageEnglish: string;
  active: boolean;
  sortOrder: number;
};

type AnnouncementFields = Omit<StoreAnnouncement, "id">;

function isAnnouncement(value: unknown): value is StoreAnnouncement {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<StoreAnnouncement>;
  return typeof item.id === "string"
    && typeof item.messageArabic === "string"
    && item.messageArabic.trim().length > 0
    && typeof item.messageEnglish === "string"
    && item.messageEnglish.trim().length > 0
    && typeof item.active === "boolean"
    && Number.isInteger(item.sortOrder)
    && Number(item.sortOrder) >= 0;
}

export function normalizeAnnouncements(value: unknown): StoreAnnouncement[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isAnnouncement).sort((a, b) => a.sortOrder - b.sortOrder);
}

async function readAnnouncements(client?: StoreClient) {
  return normalizeAnnouncements(await setting<unknown>("announcements", [], client));
}

export async function listAnnouncements(client?: StoreClient) {
  return (await readAnnouncements(client)).filter((announcement) => announcement.active);
}

export async function listAdminAnnouncements(client?: StoreClient) {
  return readAnnouncements(client);
}

function validateFields(fields: AnnouncementFields): AnnouncementFields {
  const normalized = {
    ...fields,
    messageArabic: fields.messageArabic.trim(),
    messageEnglish: fields.messageEnglish.trim(),
  };
  if (!normalized.messageArabic || !normalized.messageEnglish
    || normalized.messageArabic.length > 240 || normalized.messageEnglish.length > 240
    || !Number.isInteger(normalized.sortOrder) || normalized.sortOrder < 0 || normalized.sortOrder > 9999
    || typeof normalized.active !== "boolean") {
    throw new StoreError("invalid", "Check the announcement fields.");
  }
  return normalized;
}

export async function mutateAnnouncement(
  operation: "create" | "update" | "delete",
  id: string | null,
  data: Partial<AnnouncementFields>,
) {
  return transaction(async (tx) => {
    await metadataLock(tx, "announcements");
    const announcements = await readAnnouncements(tx);
    const previous = announcements.find((announcement) => announcement.id === id);

    if (operation !== "create" && !previous) {
      throw new StoreError("not_found", "Announcement not found.", 404);
    }

    if (operation === "delete") {
      const remaining = announcements.filter((announcement) => announcement.id !== id);
      await saveSetting("announcements", remaining, tx);
      return null;
    }

    const next = {
      ...previous,
      ...data,
      id: id ?? randomUUID(),
    } as StoreAnnouncement;
    const validated = { ...validateFields(next), id: next.id };
    const updated = operation === "create"
      ? [...announcements, validated]
      : announcements.map((announcement) => announcement.id === id ? validated : announcement);
    await saveSetting("announcements", updated, tx);
    return validated;
  });
}
