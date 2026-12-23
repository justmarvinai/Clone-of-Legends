import { createContext, useContext } from 'react';
import type { ItemDef } from '../../../sim/core/items.ts';
import type { Bag } from '../../game/shop.ts';

/** What every part of the shop needs to know. */
export interface Market {
  bag: Bag;
  gold: number;
  /** Buying is possible right now. */
  open: boolean;
  picked: ItemDef | null;
  pick: (item: ItemDef) => void;
  buy: (item: ItemDef) => void;
}

export const MarketContext = createContext<Market | null>(null);

export function useMarket(): Market {
  const market = useContext(MarketContext);
  if (!market) throw new Error('Parts of the shop only work inside of it');
  return market;
}
