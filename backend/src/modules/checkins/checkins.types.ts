import type { TriggerCatalogItem, TriggerCategory } from '../../config/triggers.js';
import type { CheckinContext } from '../../engines/checkinStats.js';

export type { TriggerCatalogItem, TriggerCategory };

export interface CheckinRow {
  id: string;
  clientId: string;
  mood: number;
  energy: number;
  stress: number;
  createdAt: Date;
  updatedAt: Date;
  localDate: Date;
  seq: number;
  triggers: TriggerCategory[];
  otherContextEnc: string | null;
}

export interface CheckinItem {
  id: string;
  clientId: string;
  mood: number;
  energy: number;
  stress: number;
  localDate: string;
  seq: number;
  createdAt: string;
  updatedAt: string;
  context: CheckinContext;
  triggers: TriggerCategory[];
  otherContext: string | null;
}
