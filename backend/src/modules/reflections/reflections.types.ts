export interface ReflectionRow {
  id: string;
  localDate: Date;
  hardEnc: string | null;
  goodEnc: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReflectionItem {
  id: string;
  localDate: string;
  hard: string | null;
  good: string | null;
  createdAt: string;
  updatedAt: string;
}
