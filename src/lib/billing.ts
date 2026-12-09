import { Capacitor, registerPlugin } from '@capacitor/core';
import { widgetAccessChanged } from './widgetBridge';

export type Product = 'notes' | 'tasks' | 'habits' | 'lists' | 'full_version';
export type BillingInventory = { owned: Record<Product, boolean>; prices: Partial<Record<Product, string>> };
const billing = registerPlugin<{ inventory(): Promise<BillingInventory>; purchase(options: { sku: Product }): Promise<{ sku: Product }> }>('StoreBilling');
export async function inventory() {
  if (Capacitor.getPlatform() !== 'android') throw new Error('unsupported');
  const result = await billing.inventory();
  window.dispatchEvent(new Event(widgetAccessChanged));
  return result;
}
export async function purchase(sku: Product) {
  if (Capacitor.getPlatform() !== 'android') throw new Error('unsupported');
  const result = await billing.purchase({ sku });
  if (result.sku === 'full_version') window.dispatchEvent(new Event(widgetAccessChanged));
  return result;
}
