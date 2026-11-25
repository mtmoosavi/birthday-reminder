import { Capacitor, registerPlugin } from '@capacitor/core';

export type Product = 'notes' | 'tasks' | 'habits' | 'lists' | 'full_version';
export type BillingInventory = { owned: Record<Product, boolean>; prices: Partial<Record<Product, string>> };
const billing = registerPlugin<{ inventory(): Promise<BillingInventory>; purchase(options: { sku: Product }): Promise<{ sku: Product }> }>('StoreBilling');
export async function inventory() { if (Capacitor.getPlatform() !== 'android') throw new Error('unsupported'); return billing.inventory(); }
export async function purchase(sku: Product) { if (Capacitor.getPlatform() !== 'android') throw new Error('unsupported'); return billing.purchase({ sku }); }
