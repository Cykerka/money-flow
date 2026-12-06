import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

import type { Locale } from '../i18n';

export type CategoryKind = 'income' | 'expense';

export interface CategoryDef {
  id: string;
  kind: CategoryKind;
  icon: ComponentProps<typeof Ionicons>['name'];
  name: Record<Locale, string>;
}

/** Fixed v1 category list — no backend needed, labels follow the UI locale. */
export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { id: 'food', kind: 'expense', icon: 'fast-food-outline', name: { en: 'Food', ru: 'Еда', fr: 'Nourriture' } },
  { id: 'transport', kind: 'expense', icon: 'car-outline', name: { en: 'Transport', ru: 'Транспорт', fr: 'Transport' } },
  { id: 'home', kind: 'expense', icon: 'home-outline', name: { en: 'Home', ru: 'Дом', fr: 'Maison' } },
  { id: 'health', kind: 'expense', icon: 'medkit-outline', name: { en: 'Health', ru: 'Здоровье', fr: 'Santé' } },
  { id: 'fun', kind: 'expense', icon: 'game-controller-outline', name: { en: 'Entertainment', ru: 'Развлечения', fr: 'Loisirs' } },
  { id: 'shopping', kind: 'expense', icon: 'bag-handle-outline', name: { en: 'Shopping', ru: 'Покупки', fr: 'Achats' } },
  { id: 'other', kind: 'expense', icon: 'ellipsis-horizontal-circle-outline', name: { en: 'Other', ru: 'Другое', fr: 'Autre' } },
];

export const INCOME_CATEGORIES: CategoryDef[] = [
  { id: 'salary', kind: 'income', icon: 'cash-outline', name: { en: 'Salary', ru: 'Зарплата', fr: 'Salaire' } },
  { id: 'gift', kind: 'income', icon: 'gift-outline', name: { en: 'Gift', ru: 'Подарок', fr: 'Cadeau' } },
  { id: 'otherIncome', kind: 'income', icon: 'add-circle-outline', name: { en: 'Other', ru: 'Другое', fr: 'Autre' } },
];

export const ALL_CATEGORIES: CategoryDef[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export function getCategory(id: string): CategoryDef | undefined {
  return ALL_CATEGORIES.find((c) => c.id === id);
}

export function categoryName(id: string, locale: Locale): string {
  return getCategory(id)?.name[locale] ?? id;
}
