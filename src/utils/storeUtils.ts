import { PantryCategory } from '../types';

export const DEFAULT_STORES = ['Aldi', 'Costco', 'Meijer', 'Walmart', 'Other'];

export const getSmartDefaultStore = (
  name: string, 
  category: PantryCategory, 
  amount: number, 
  unit: string
): string => {
  const lowerName = String(name || '').toLowerCase().trim();
  const lowerUnit = String(unit || '').toLowerCase().trim();

  // 1. Costco: Bulk items, large meats, large rice/flour/oil, bulk cheeses
  if (
    category === 'Meat & Seafood' && (amount >= 2 || lowerUnit.includes('lb')) ||
    /rice|flour|olive oil|cooking oil|almond|nut|coffee|mozzarella|cheddar|shredded cheese|paper towel/i.test(lowerName) && (amount >= 2 || lowerUnit.includes('lb') || lowerUnit.includes('kg') || lowerUnit.includes('box'))
  ) {
    return 'Costco';
  }

  // 2. Aldi: Everyday produce, fresh dairy, eggs, bakery, snacks
  if (
    category === 'Produce' ||
    category === 'Dairy & Eggs' ||
    category === 'Bakery & Bread' ||
    category === 'Frozen' ||
    /egg|milk|butter|sour cream|yogurt|tortilla|bagel|bread|banana|avocado|tomato|onion|garlic|bell pepper/i.test(lowerName)
  ) {
    return 'Aldi';
  }

  // 3. Meijer: Spices, baking, herbs, specialty pantry items
  if (
    category === 'Spices & Baking' ||
    /salt|pepper|paprika|cumin|thyme|achiote|parsley|cilantro|powder|yeast|vanilla|cinnamon|oregano|seasoning|sauce|pasta|fettuccine/i.test(lowerName)
  ) {
    return 'Meijer';
  }

  // 4. Walmart: Snacks, beverages, general household extras
  if (category === 'Beverages & Snacks' || category === 'Other') {
    return 'Walmart';
  }

  return 'Aldi';
};

export const getCustomStoresFromStorage = (): string[] => {
  const saved = localStorage.getItem('wl_custom_stores');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {
      console.error('Failed to parse custom stores:', e);
    }
  }
  return DEFAULT_STORES;
};

export const saveCustomStoresToStorage = (stores: string[]): void => {
  localStorage.setItem('wl_custom_stores', JSON.stringify(stores));
};
