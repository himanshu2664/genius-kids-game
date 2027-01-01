import catalog from '../../../content/shop.json';
import type { ItemKind, ShopItem } from './types';

export const SHOP: ShopItem[] = catalog as ShopItem[];
export const itemById = (id: string): ShopItem | undefined => SHOP.find((i) => i.id === id);
export const KIND_ORDER: ItemKind[] = ['hat', 'backpack', 'shirt', 'pet', 'decor', 'emote'];
