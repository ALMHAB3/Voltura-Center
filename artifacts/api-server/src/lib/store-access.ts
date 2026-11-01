import { setting, saveSetting, metadataLock, transaction, StoreError } from "./store-db";

export type AdminGrant = { email:string; createdAt:string };
export const adminGrants = () => setting<AdminGrant[]>("admins",[]);
export async function grantAccess(email:string) {
  return transaction(async tx=>{
    await metadataLock(tx,"admins");
    const grants=await setting<AdminGrant[]>("admins",[],tx);
    const previous=grants.find(g=>g.email===email);
    if(previous) return previous;
    const grant={email,createdAt:new Date().toISOString()};
    await saveSetting("admins",[...grants,grant],tx);
    return grant;
  });
}
export async function revokeAccess(email:string,owner:string) {
  if(email===owner) throw new StoreError("owner","The owner's access cannot be revoked.",409);
  return transaction(async tx=>{
    await metadataLock(tx,"admins");
    const grants=await setting<AdminGrant[]>("admins",[],tx);
    await saveSetting("admins",grants.filter(g=>g.email!==email),tx);
  });
}
