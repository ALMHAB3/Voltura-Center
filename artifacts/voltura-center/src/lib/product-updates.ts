import type { Product, ProductInput, ProductUpdate } from '@workspace/api-client-react';

/** Omit unchanged form snapshots so unrelated edits cannot reset live price or stock. */
export function getProductUpdates(original: Product, next: ProductInput): ProductUpdate {
  return Object.fromEntries(Object.entries(next).filter(([key,value])=>
    JSON.stringify(value)!==JSON.stringify(original[key as keyof Product]),
  )) as ProductUpdate;
}
