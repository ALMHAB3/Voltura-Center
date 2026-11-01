import { randomUUID } from 'node:crypto';
import { getSupabaseAdmin } from './supabase';

export const IMAGE_UPLOAD_URL_TTL_SECONDS = 2 * 60 * 60;
export const IMAGE_STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';

export interface StoredObject {
  name: string;
  size: number;
  contentType: string;
}

export class ObjectNotFoundError extends Error {
  constructor() {
    super('Object not found');
    this.name = 'ObjectNotFoundError';
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

export class ObjectStorageService {
  getPublicObjectSearchPaths(): Array<string> {
    return [`/${IMAGE_STORAGE_BUCKET}`];
  }

  getPrivateObjectDir(): string {
    return `/${IMAGE_STORAGE_BUCKET}`;
  }

  async downloadObject(
    file: StoredObject,
    cacheTtlSec: number = 3600,
  ): Promise<Response> {
    const { data, error } = await getSupabaseAdmin().storage.from(IMAGE_STORAGE_BUCKET).download(file.name);
    if (error || !data) {
      if (error?.statusCode === '404') throw new ObjectNotFoundError();
      throw error ?? new Error('Could not download product image.');
    }
    const headers: Record<string, string> = {
      'Content-Type': file.contentType || data.type || 'application/octet-stream',
      'Cache-Control': `public, max-age=${cacheTtlSec}`,
      'X-Content-Type-Options': 'nosniff',
    };
    headers['Content-Length'] = String(data.size || file.size);
    return new Response(data.stream(), { headers });
  }

  async getObjectEntityUploadURL(): Promise<{ uploadURL: string; objectPath: string }> {
    const objectId = randomUUID();
    const storagePath = `uploads/${objectId}`;
    const { data, error } = await getSupabaseAdmin().storage.from(IMAGE_STORAGE_BUCKET)
      .createSignedUploadUrl(storagePath);
    if (error || !data) throw error ?? new Error('Could not create a signed image upload URL.');
    return { uploadURL: data.signedUrl, objectPath: `/objects/${storagePath}` };
  }

  async getObjectEntityFile(objectPath: string): Promise<StoredObject> {
    const storagePath = this.getStoragePath(objectPath);
    const { data, error } = await getSupabaseAdmin().storage.from(IMAGE_STORAGE_BUCKET).info(storagePath);
    if (error || !data) {
      if (error?.statusCode === '404') {
        throw new ObjectNotFoundError();
      }
      throw error ?? new ObjectNotFoundError();
    }
    return {
      name: storagePath,
      size: Number(data.size),
      contentType: data.contentType || 'application/octet-stream',
    };
  }

  normalizeObjectEntityPath(rawPath: string): string {
    return rawPath;
  }

  async uploadObject(objectPath: string, body: Buffer, contentType: string): Promise<void> {
    const { error } = await getSupabaseAdmin().storage.from(IMAGE_STORAGE_BUCKET)
      .upload(this.getStoragePath(objectPath), body, { contentType, upsert: true });
    if (error) throw error;
  }

  async removeObject(storageDir: string, objectPath: string): Promise<void> {
    if (storageDir !== this.getPrivateObjectDir()) throw new Error('Unexpected image storage bucket.');
    const storagePath = this.getStoragePath(objectPath);
    const client = getSupabaseAdmin().storage.from(IMAGE_STORAGE_BUCKET);
    const { error: infoError } = await client.info(storagePath);
    if (infoError?.statusCode === '404') return;
    if (infoError) throw infoError;
    const { error } = await client.remove([storagePath]);
    if (error) throw error;
  }

  private getStoragePath(objectPath: string): string {
    if (!/^\/objects\/(?:uploads|images)\/[0-9a-f-]{36}$/i.test(objectPath)) {
      throw new ObjectNotFoundError();
    }
    return objectPath.slice('/objects/'.length);
  }
}
