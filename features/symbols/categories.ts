import { humanizeCategory } from '@/services/insights/service';
import type { SymbolCategory } from '@prisma/client';

const CATEGORY_LABELS: Record<SymbolCategory, string> = {
  ANIMALS: 'Animals',
  PEOPLE: 'People',
  PLACES: 'Places',
  NATURE: 'Nature',
  OBJECTS: 'Objects',
  ACTIONS: 'Actions',
  COLORS: 'Colours',
  NUMBERS: 'Numbers',
  BODY: 'Body',
  DEATH: 'Death',
  BIRTH: 'Birth',
  TRAVEL: 'Travel',
  RELATIONSHIPS: 'Relationships',
  RELIGION: 'Religion',
  WORK: 'Work',
  FEAR: 'Fear',
  WATER: 'Water',
  WEATHER: 'Weather',
  BUILDINGS: 'Buildings',
  TRANSPORTATION: 'Transportation',
  FOOD: 'Food',
  CELESTIAL: 'Celestial',
  OTHER: 'Other',
};

export function categoryDisplayName(category: SymbolCategory, locale = 'en'): string {
  if (locale === 'en') return CATEGORY_LABELS[category] ?? humanizeCategory(category);
  return CATEGORY_LABELS[category] ?? humanizeCategory(category);
}

export const SYMBOL_CATEGORIES = Object.keys(CATEGORY_LABELS) as SymbolCategory[];
