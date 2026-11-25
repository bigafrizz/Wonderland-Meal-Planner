export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type DeviceMode = 'auto' | 'tablet' | 'phone';

export interface Ingredient {
  id: string;
  name: string;
  amount: number;
  unit: string;
  category: PantryCategory;
}

export interface Recipe {
  id: string;
  title: string;
  category: string;
  area?: string;
  thumbnail: string;
  instructions: string[];
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  caloriesPerServing?: number;
  estimatedCostPerServing?: number;
  ingredients: Ingredient[];
  tags?: string[];
  sourceUrl?: string;
  isCustomRecipe?: boolean;
}

export type PantryCategory =
  | 'Produce'
  | 'Dairy & Eggs'
  | 'Meat & Seafood'
  | 'Pantry & Canned'
  | 'Spices & Baking'
  | 'Bakery & Bread'
  | 'Frozen'
  | 'Beverages & Snacks'
  | 'Other';

export interface PantryItem {
  id: string;
  name: string;
  category: PantryCategory;
  quantity: number;
  unit: string;
  minThreshold: number;
  expirationDate?: string; // YYYY-MM-DD
  notes?: string;
  lastUpdated: string;
}

export interface MealSlot {
  id: string;
  mealType: MealType;
  recipe?: Recipe;
  customMealName?: string;
  servings: number;
  notes?: string;
}

export interface DayPlan {
  date: string; // YYYY-MM-DD
  dayIndex: number; // 0..13 for 14-day pay period
  dayOfWeek: string; // e.g. "Mon", "Tue"
  isPayday?: boolean;
  meals: Record<MealType, MealSlot[]>;
}

export interface PayPeriodConfig {
  id: string;
  startDate: string; // YYYY-MM-DD
  periodDays: number; // e.g., 14 for bi-weekly, 15, or 28
  paydayNotes?: string;
  targetBudget?: number;
  currencySymbol: string;
  householdSize?: number; // Default # of people being fed (default: 4)
}

export interface ShoppingListItem {
  id: string;
  name: string;
  category: PantryCategory;
  requiredAmount: number;
  unit: string;
  pantryAmount: number;
  pantryUnit?: string;
  toBuyAmount: number;
  isChecked: boolean;
  isCustom: boolean;
  store?: string;
  notes?: string;
}

export interface GitHubReleaseInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  publishedAt?: string;
  apkUrl?: string;
  apkFileName?: string;
  htmlUrl: string;
}
