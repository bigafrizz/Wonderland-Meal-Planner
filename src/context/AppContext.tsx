import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  PayPeriodConfig,
  DayPlan,
  MealSlot,
  MealType,
  PantryItem,
  ShoppingListItem,
  Recipe,
  PantryCategory,
  DeviceMode
} from '../types';
import { parseLocalDate, formatLocalDate } from '../utils/dateUtils';
import { normalizeIngredientName, normalizeUnit, consolidateIngredientUnits, categorizeIngredient } from '../utils/ingredientUtils';
import { DEFAULT_STORES, getSmartDefaultStore, getCustomStoresFromStorage, saveCustomStoresToStorage } from '../utils/storeUtils';
import {
  fetchCloudState,
  saveCloudState,
  signInGoogleDrive,
  signOutGoogleDrive,
  isGoogleDriveConnected,
  exportStateToJsonFile,
  parseImportedState,
  SharedAppState
} from '../services/googleDriveSync';

// No-op shims for v1 per-row table mirrors (Google Drive AppData syncs the complete SharedAppState JSON atomically)
const saveSingleDayPlanToCloud = (_dayPlan: any) => {};
const saveMultipleDayPlansToCloud = (_dayPlans: any[]) => {};
const fetchAllDayPlansFromCloud = async (): Promise<Record<string, any>> => ({});

type MealsRecord = Record<MealType, MealSlot[]>;
type MealHistoryByDate = Record<string, MealsRecord>;

interface ManualMergeEntry {
  mergedId?: string;
  mergedName: string;
  category: PantryCategory;
  amount: number;
  unit: string;
}

interface AppContextType {
  activeTab: 'planner' | 'recipes' | 'pantry' | 'shopping';
  setActiveTab: (tab: 'planner' | 'recipes' | 'pantry' | 'shopping') => void;
  
  // Google Drive AppData Sync Status
  syncStatus: 'synced' | 'syncing' | 'offline';
  googleConnected: boolean;
  syncMessage: string | null;
  manualCloudSync: (interactive?: boolean) => Promise<void>;
  connectGoogleDrive: () => Promise<{ success: boolean; error?: string }>;
  disconnectGoogleDrive: () => Promise<void>;
  exportBackupJson: () => void;
  importBackupJson: (rawJson: string) => boolean;

  // Dual-Device Role (Tablet Planner vs Phone Shopper)
  deviceMode: DeviceMode;
  setDeviceMode: (mode: DeviceMode) => void;
  isPhoneShopperMode: boolean;
  
  // Pay Period & Meal Planning
  payPeriod: PayPeriodConfig;
  updatePayPeriod: (config: Partial<PayPeriodConfig>) => Promise<void> | void;
  dayPlans: DayPlan[];
  addMealToPlan: (dayIndex: number, mealType: MealType, recipe: Recipe, servings?: number) => void;
  addCustomMealToPlan: (dayIndex: number, mealType: MealType, customName: string, servings?: number, notes?: string) => void;
  removeMealFromPlan: (dayIndex: number, mealType: MealType, slotId: string) => void;
  updateMealServings: (dayIndex: number, mealType: MealType, slotId: string, newServings: number) => void;
  moveOrCopyMealInPlan: (fromDayIndex: number, fromMealType: MealType, slotId: string, toDayIndex: number, toMealType: MealType, mode: 'move' | 'copy') => void;
  clearMealPlan: () => void;

  // Custom Recipes Management
  customRecipes: Recipe[];
  addCustomRecipe: (recipe: Omit<Recipe, 'id'>) => void;
  deleteCustomRecipe: (id: string) => void;
  editCustomRecipe: (id: string, updated: Partial<Recipe>) => void;
  
  // Pantry Inventory
  pantry: PantryItem[];
  addPantryItem: (item: Omit<PantryItem, 'id' | 'lastUpdated'>) => void;
  updatePantryQuantity: (id: string, delta: number) => void;
  editPantryItem: (id: string, updated: Partial<PantryItem>) => void;
  deletePantryItem: (id: string) => void;
  addLowStockToShoppingList: () => void;
  
  // Shopping List
  shoppingList: ShoppingListItem[];
  toggleShoppingItem: (id: string) => void;
  addCustomShoppingItem: (name: string, category: PantryCategory, amount: number, unit: string, store?: string) => void;
  editShoppingListItem: (id: string, updated: Partial<ShoppingListItem>) => void;
  removeShoppingItem: (id: string) => void;
  clearCheckedShoppingItems: () => void;
  regenerateShoppingList: () => void;
  mergeShoppingItems: (itemIds: string[], mergedName: string, category: PantryCategory, amount: number, unit: string) => void;
  moveShoppingItemToPantry: (item: ShoppingListItem) => void;
  moveMultipleToPantry: (itemIds: string[]) => void;
  
  // Stores Management
  customStores: string[];
  addCustomStore: (storeName: string) => void;
  removeCustomStore: (storeName: string) => void;
  updateItemStore: (itemId: string, newStore: string) => void;
  updateMultipleItemStores: (itemIds: string[], newStore: string) => void;
  
  // Recipe Modal
  selectedRecipeModal: Recipe | null;
  setSelectedRecipeModal: (recipe: Recipe | null) => void;
  
  // UI & Theme
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  selectedDayIndex: number;
  setSelectedDayIndex: (index: number) => void;
  selectedMealType: MealType;
  setSelectedMealType: (mealType: MealType) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const DEFAULT_PANTRY: PantryItem[] = [
  { id: 'p1', name: 'Eggs', category: 'Dairy & Eggs', quantity: 12, unit: 'count', minThreshold: 6, expirationDate: '2026-08-10', lastUpdated: new Date().toISOString() },
  { id: 'p2', name: 'Bagels & Cereal', category: 'Bakery & Bread', quantity: 2, unit: 'boxes', minThreshold: 1, lastUpdated: new Date().toISOString() },
  { id: 'p3', name: 'Pop Tarts', category: 'Beverages & Snacks', quantity: 1, unit: 'box', minThreshold: 1, lastUpdated: new Date().toISOString() },
  { id: 'p4', name: 'Jasmine Rice', category: 'Pantry & Canned', quantity: 5, unit: 'lbs', minThreshold: 2, lastUpdated: new Date().toISOString() },
  { id: 'p5', name: 'Fettuccine Pasta', category: 'Pantry & Canned', quantity: 2, unit: 'lbs', minThreshold: 1, lastUpdated: new Date().toISOString() },
  { id: 'p6', name: 'Olive Oil', category: 'Spices & Baking', quantity: 1, unit: 'bot', minThreshold: 0.5, lastUpdated: new Date().toISOString() },
  { id: 'p7', name: 'Garlic', category: 'Produce', quantity: 6, unit: 'cloves', minThreshold: 3, lastUpdated: new Date().toISOString() },
  { id: 'p8', name: 'Chicken Breast', category: 'Meat & Seafood', quantity: 2, unit: 'lbs', minThreshold: 1, lastUpdated: new Date().toISOString() },
  { id: 'p9', name: 'Soy Sauce', category: 'Spices & Baking', quantity: 4, unit: 'bot', minThreshold: 1, lastUpdated: new Date().toISOString() },
  { id: 'p10', name: 'Flour Tortillas', category: 'Bakery & Bread', quantity: 8, unit: 'whole', minThreshold: 4, lastUpdated: new Date().toISOString() }
];

const createEmptyMeals = (): MealsRecord => ({
  breakfast: [],
  lunch: [],
  dinner: [],
  snack: []
});

const normalizeMealsRecord = (meals?: Partial<MealsRecord> | null): MealsRecord => ({
  breakfast: Array.isArray(meals?.breakfast) ? meals!.breakfast : [],
  lunch: Array.isArray(meals?.lunch) ? meals!.lunch : [],
  dinner: Array.isArray(meals?.dinner) ? meals!.dinner : [],
  snack: Array.isArray(meals?.snack) ? meals!.snack : []
});

const hasAnyMeals = (meals?: Partial<MealsRecord> | null): boolean => {
  if (!meals) return false;
  return (
    (Array.isArray(meals.breakfast) && meals.breakfast.length > 0) ||
    (Array.isArray(meals.lunch) && meals.lunch.length > 0) ||
    (Array.isArray(meals.dinner) && meals.dinner.length > 0) ||
    (Array.isArray(meals.snack) && meals.snack.length > 0)
  );
};

const getOrCreateDeviceId = (): string => {
  const existing = localStorage.getItem('wl_device_id');
  if (existing) return existing;
  const created = `dev-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
  localStorage.setItem('wl_device_id', created);
  return created;
};

const buildDayPlansForWindow = (
  startDateStr: string,
  periodDays: number,
  historyByDate: MealHistoryByDate = {},
  existingPlans: DayPlan[] = []
): DayPlan[] => {
  const plans: DayPlan[] = [];
  const start = parseLocalDate(startDateStr);
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 0; i < periodDays; i++) {
    const current = new Date(start);
    current.setDate(start.getDate() + i);
    const dateFormatted = formatLocalDate(current);

    const existingDay = existingPlans.find(p => p.date === dateFormatted);
    const fromHistory = historyByDate[dateFormatted];

    // Prefer whichever record has planned meals; otherwise fall back to existing or empty
    let resolvedMeals: MealsRecord;
    if (existingDay && hasAnyMeals(existingDay.meals)) {
      resolvedMeals = normalizeMealsRecord(existingDay.meals);
    } else if (fromHistory && hasAnyMeals(fromHistory)) {
      resolvedMeals = normalizeMealsRecord(fromHistory);
    } else if (existingDay) {
      resolvedMeals = normalizeMealsRecord(existingDay.meals);
    } else if (fromHistory) {
      resolvedMeals = normalizeMealsRecord(fromHistory);
    } else {
      resolvedMeals = createEmptyMeals();
    }

    plans.push({
      date: dateFormatted,
      dayIndex: i,
      dayOfWeek: daysOfWeek[current.getDay()],
      isPayday: i === 0 || i === periodDays - 1,
      meals: resolvedMeals
    });
  }
  return plans;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Per-device role (stored locally only â€” NOT synced across tablet & phone)
  const [deviceMode, setDeviceModeState] = useState<DeviceMode>(() => {
    const saved = localStorage.getItem('wl_device_mode');
    return saved === 'tablet' || saved === 'phone' || saved === 'auto' ? saved : 'auto';
  });

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isPhoneShopperMode =
    deviceMode === 'phone' || (deviceMode === 'auto' && viewportWidth < 768);

  const setDeviceMode = (mode: DeviceMode) => {
    setDeviceModeState(mode);
    localStorage.setItem('wl_device_mode', mode);
    if (mode === 'phone') {
      setActiveTab('shopping');
    } else if (mode === 'tablet') {
      setActiveTab('planner');
    }
  };

  // Default to Shopping List on phones for grocery trips, Pay Period Planner on tablets
  const [activeTab, setActiveTab] = useState<'planner' | 'recipes' | 'pantry' | 'shopping'>(() => {
    const savedMode = localStorage.getItem('wl_device_mode');
    if (savedMode === 'phone') return 'shopping';
    if (savedMode === 'tablet') return 'planner';
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 'shopping' : 'planner';
  });

  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [selectedMealType, setSelectedMealType] = useState<MealType>('dinner');
  const [selectedRecipeModal, setSelectedRecipeModal] = useState<Recipe | null>(null);

  // Google Drive Cloud Sync & Multi-Device Coordination Refs
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>('offline');
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => isGoogleDriveConnected());
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const isApplyingRemoteRef = useRef(false);
  const lastUpdatedTimeRef = useRef<number>(0);
  const isInitialCloudLoadCompleteRef = useRef(false);
  const lastRemoteUpdatedAtRef = useRef<string>('');
  const hasPendingLocalChangesRef = useRef(false);
  const isSavingToCloudRef = useRef(false);

  const markLocalChange = useCallback(() => {
    hasPendingLocalChangesRef.current = true;
  }, []);

  // Persistent Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('wl_theme');
    return (saved === 'light' || saved === 'dark') ? saved : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('wl_theme', theme);
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  // Stores State
  const [customStores, setCustomStores] = useState<string[]>(getCustomStoresFromStorage);
  const [itemStoreMap, setItemStoreMap] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('wl_item_store_map');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return {};
  });

  // Custom User-Created Recipes State
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>(() => {
    const saved = localStorage.getItem('wl_custom_recipes');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [];
  });

  // Pay Period Config
  const [payPeriod, setPayPeriod] = useState<PayPeriodConfig>(() => {
    const saved = localStorage.getItem('wl_pay_period');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    const today = formatLocalDate(new Date());
    return {
      id: 'pp-1',
      startDate: today,
      periodDays: 14,
      paydayNotes: 'Bi-Weekly Payday Schedule (Dinner Focus)',
      targetBudget: 280,
      currencySymbol: '$',
      householdSize: 4
    };
  });

  // Persistent Historical Meals Archive (Indexed by YYYY-MM-DD so date refiltering never loses meals)
  const [mealHistoryByDate, setMealHistoryByDate] = useState<MealHistoryByDate>(() => {
    const map: MealHistoryByDate = {};
    const savedHistory = localStorage.getItem('wl_meal_history_by_date');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        if (parsed && typeof parsed === 'object') {
          Object.entries(parsed).forEach(([date, meals]) => {
            map[date] = normalizeMealsRecord(meals as Partial<MealsRecord>);
          });
        }
      } catch (e) {
        console.error(e);
      }
    }
    // Also seed from wl_day_plans so existing local plans are preserved in history
    const savedPlans = localStorage.getItem('wl_day_plans');
    if (savedPlans) {
      try {
        const parsedPlans = JSON.parse(savedPlans);
        if (Array.isArray(parsedPlans)) {
          parsedPlans.forEach((p: DayPlan) => {
            if (p && p.date && p.meals && (hasAnyMeals(p.meals) || !map[p.date])) {
              map[p.date] = normalizeMealsRecord(p.meals);
            }
          });
        }
      } catch (e) {
        console.error(e);
      }
    }
    return map;
  });

  // Day Plans
  const [dayPlans, setDayPlans] = useState<DayPlan[]>(() => {
    const saved = localStorage.getItem('wl_day_plans');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error(e);
      }
    }
    const today = formatLocalDate(new Date());
    return buildDayPlansForWindow(today, 14, mealHistoryByDate, []);
  });

  // Pantry
  const [pantry, setPantry] = useState<PantryItem[]>(() => {
    const saved = localStorage.getItem('wl_pantry');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return DEFAULT_PANTRY;
  });

  // Persistent Manual Merges State
  const [manualMerges, setManualMerges] = useState<Record<string, ManualMergeEntry>>(() => {
    const saved = localStorage.getItem('wl_manual_merges');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return {};
  });

  // Shopping List
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(() => {
    const saved = localStorage.getItem('wl_shopping_list');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [];
  });

  // Live State Refs to prevent stale closures during rapid tablet taps or async operations
  const payPeriodRef = useRef(payPeriod);
  payPeriodRef.current = payPeriod;
  const dayPlansRef = useRef(dayPlans);
  dayPlansRef.current = dayPlans;
  const mealHistoryRef = useRef(mealHistoryByDate);
  mealHistoryRef.current = mealHistoryByDate;
  const pantryRef = useRef(pantry);
  pantryRef.current = pantry;
  const shoppingListRef = useRef(shoppingList);
  shoppingListRef.current = shoppingList;
  const manualMergesRef = useRef(manualMerges);
  manualMergesRef.current = manualMerges;
  const itemStoreMapRef = useRef(itemStoreMap);
  itemStoreMapRef.current = itemStoreMap;

  // Local Storage Mirroring
  useEffect(() => { localStorage.setItem('wl_pay_period', JSON.stringify(payPeriod)); }, [payPeriod]);
  useEffect(() => { localStorage.setItem('wl_day_plans', JSON.stringify(dayPlans)); }, [dayPlans]);
  useEffect(() => { localStorage.setItem('wl_meal_history_by_date', JSON.stringify(mealHistoryByDate)); }, [mealHistoryByDate]);
  useEffect(() => { localStorage.setItem('wl_pantry', JSON.stringify(pantry)); }, [pantry]);
  useEffect(() => { localStorage.setItem('wl_shopping_list', JSON.stringify(shoppingList)); }, [shoppingList]);
  useEffect(() => { localStorage.setItem('wl_manual_merges', JSON.stringify(manualMerges)); }, [manualMerges]);
  useEffect(() => { localStorage.setItem('wl_item_store_map', JSON.stringify(itemStoreMap)); }, [itemStoreMap]);
  useEffect(() => { localStorage.setItem('wl_custom_recipes', JSON.stringify(customRecipes)); }, [customRecipes]);
  useEffect(() => { saveCustomStoresToStorage(customStores); }, [customStores]);

  const generateShoppingListFromPlans = useCallback((
    currentPlans: DayPlan[], 
    currentPantry: PantryItem[],
    baseShoppingList?: ShoppingListItem[],
    currentMerges?: Record<string, ManualMergeEntry>,
    currentStoreMap?: Record<string, string>,
    householdSizeOverride?: number
  ): ShoppingListItem[] => {
    const existingShoppingList = baseShoppingList !== undefined ? baseShoppingList : shoppingListRef.current;
    const activeMerges = currentMerges !== undefined ? currentMerges : manualMergesRef.current;
    const activeStoreMap = currentStoreMap !== undefined ? currentStoreMap : itemStoreMapRef.current;
    const activeHouseholdSize = householdSizeOverride || payPeriodRef.current.householdSize || 4;

    const ingredientMap: Record<string, { name: string; entries: { amount: number; unit: string }[]; category: PantryCategory }> = {};

    currentPlans.forEach(day => {
      if (!day || !day.meals) return;
      Object.values(day.meals).forEach(slotList => {
        if (!Array.isArray(slotList)) return;
        slotList.forEach(slot => {
          if (slot.recipe && Array.isArray(slot.recipe.ingredients)) {
            const scale = (slot.servings || activeHouseholdSize) / (slot.recipe.servings || 4);
            slot.recipe.ingredients.forEach(ing => {
              const normalizedName = normalizeIngredientName(ing.name) || ing.name;
              const rawScaledAmount = ing.amount * scale;
              const key = normalizedName.toLowerCase().trim();
              const cat = categorizeIngredient(normalizedName);

              if (ingredientMap[key]) {
                ingredientMap[key].entries.push({ amount: rawScaledAmount, unit: ing.unit || 'unit' });
              } else {
                ingredientMap[key] = {
                  name: normalizedName,
                  entries: [{ amount: rawScaledAmount, unit: ing.unit || 'unit' }],
                  category: cat
                };
              }
            });
          }
        });
      });
    });

    // Automatically include low stock pantry items in replenishment calculation
    currentPantry.forEach(p => {
      if (p.quantity <= p.minThreshold) {
        const normName = normalizeIngredientName(p.name) || p.name;
        const key = normName.toLowerCase().trim();
        const neededToRestock = Math.max(1, Math.ceil((p.minThreshold * 2 - p.quantity) * 10) / 10);

        if (!ingredientMap[key]) {
          ingredientMap[key] = {
            name: normName,
            entries: [{ amount: neededToRestock, unit: p.unit || 'unit' }],
            category: p.category
          };
        }
      }
    });

    const newList: ShoppingListItem[] = [];

    Object.keys(ingredientMap).forEach((key) => {
      const rawData = ingredientMap[key];
      const consolidated = consolidateIngredientUnits(rawData.name, rawData.entries);
      const stableId = `shop-item-${key.replace(/[^a-z0-9]/gi, '_')}`;

      // If this item was manually merged into a custom merged item that still exists on the list, skip regenerating the unmerged duplicate
      const mergeInfo = activeMerges[stableId];
      if (mergeInfo) {
        const mergedStillExists = existingShoppingList.some(
          s => s.isCustom && (
            (mergeInfo.mergedId && s.id === mergeInfo.mergedId) ||
            s.name.toLowerCase().trim() === mergeInfo.mergedName.toLowerCase().trim()
          )
        );
        if (mergedStillExists) {
          return;
        }
      }

      const matchPantry = currentPantry.find(p => 
        normalizeIngredientName(p.name).toLowerCase().trim() === rawData.name.toLowerCase().trim()
      );
      
      const pantryQuantity = matchPantry ? matchPantry.quantity : 0;
      const pantryUnit = matchPantry ? matchPantry.unit : '';
      
      // Calculate effective stock in recipe unit
      let effectiveStockInRecipeUnit = 0;
      if (matchPantry && pantryQuantity > 0) {
        const pu = (matchPantry.unit || 'unit').toLowerCase().trim();
        const ru = (consolidated.unit || 'unit').toLowerCase().trim();

        if (['bot', 'bottle', 'jar', 'box', 'can', 'pack', 'package', 'container'].includes(pu)) {
          effectiveStockInRecipeUnit = 999;
        } else if (pu.includes('clove') && ru === 'tsp') {
          effectiveStockInRecipeUnit = pantryQuantity * 0.5;
        } else if (pu.includes('clove') && ru === 'tbsp') {
          effectiveStockInRecipeUnit = pantryQuantity * 0.17;
        } else if (pu.includes('lb') && ru === 'cup') {
          effectiveStockInRecipeUnit = pantryQuantity * 2.25;
        } else if (pu.includes('lb') && ru === 'oz') {
          effectiveStockInRecipeUnit = pantryQuantity * 16;
        } else {
          effectiveStockInRecipeUnit = pantryQuantity;
        }
      }

      const toBuyAmount = Math.max(0, Math.ceil((consolidated.amount - effectiveStockInRecipeUnit) * 10) / 10);
      const existing = existingShoppingList.find(s => s.id === stableId);
      const assignedStore = activeStoreMap[stableId] || existing?.store || getSmartDefaultStore(rawData.name, rawData.category, consolidated.amount, consolidated.unit);

      newList.push({
        id: stableId,
        name: rawData.name,
        category: rawData.category,
        requiredAmount: Math.round(consolidated.amount * 10) / 10,
        unit: consolidated.unit,
        pantryAmount: Math.round(pantryQuantity * 10) / 10,
        pantryUnit: pantryUnit,
        toBuyAmount: toBuyAmount,
        isChecked: existing ? existing.isChecked : (toBuyAmount === 0),
        isCustom: false,
        store: assignedStore,
        notes: existing?.notes
      });
    });

    const customItems = existingShoppingList.filter(s => s.isCustom).map(c => ({
      ...c,
      store: activeStoreMap[c.id] || c.store || getSmartDefaultStore(c.name, c.category, c.toBuyAmount, c.unit)
    }));

    return [...newList, ...customItems];
  }, []);

  const applyRemoteState = useCallback((remoteState: SharedAppState, extraDayPlansMap?: Record<string, MealsRecord>) => {
    isApplyingRemoteRef.current = true;

    const nextPayPeriod = remoteState.payPeriod || payPeriodRef.current;
    if (remoteState.payPeriod) {
      setPayPeriod(remoteState.payPeriod);
      payPeriodRef.current = remoteState.payPeriod;
    }

    // Build unified mealHistoryByDate combining local history, cloud day_plans table, and remote app_state
    const mergedHistory: MealHistoryByDate = { ...mealHistoryRef.current };

    if (extraDayPlansMap) {
      Object.entries(extraDayPlansMap).forEach(([date, meals]) => {
        if (date && meals && (hasAnyMeals(meals) || !mergedHistory[date])) {
          mergedHistory[date] = normalizeMealsRecord(meals);
        }
      });
    }

    if (remoteState.mealHistoryByDate && typeof remoteState.mealHistoryByDate === 'object') {
      Object.entries(remoteState.mealHistoryByDate).forEach(([date, meals]) => {
        if (date && meals) {
          const norm = normalizeMealsRecord(meals as Partial<MealsRecord>);
          if (hasAnyMeals(norm) || !hasAnyMeals(mergedHistory[date])) {
            mergedHistory[date] = norm;
          }
        }
      });
    }

    if (Array.isArray(remoteState.dayPlans)) {
      remoteState.dayPlans.forEach((dp: DayPlan) => {
        if (dp && dp.date && dp.meals) {
          const norm = normalizeMealsRecord(dp.meals);
          // If remote active dayPlan has meals, or if we don't have history for that date yet, update history
          if (hasAnyMeals(norm) || !hasAnyMeals(mergedHistory[dp.date])) {
            mergedHistory[dp.date] = norm;
          }
        }
      });
    }

    setMealHistoryByDate(mergedHistory);
    mealHistoryRef.current = mergedHistory;

    const remotePlans = Array.isArray(remoteState.dayPlans) ? remoteState.dayPlans : dayPlansRef.current;
    const reconciledPlans = buildDayPlansForWindow(
      nextPayPeriod.startDate,
      nextPayPeriod.periodDays,
      mergedHistory,
      remotePlans
    );
    setDayPlans(reconciledPlans);
    dayPlansRef.current = reconciledPlans;

    setSelectedDayIndex(prev => Math.min(prev, Math.max(0, (nextPayPeriod.periodDays || 14) - 1)));

    if (remoteState.pantry) {
      setPantry(remoteState.pantry);
      pantryRef.current = remoteState.pantry;
    }
    if (remoteState.customStores) setCustomStores(remoteState.customStores);
    if (remoteState.manualMerges) {
      setManualMerges(remoteState.manualMerges);
      manualMergesRef.current = remoteState.manualMerges;
    }
    if (remoteState.itemStoreMap) {
      setItemStoreMap(remoteState.itemStoreMap);
      itemStoreMapRef.current = remoteState.itemStoreMap;
    }
    if (remoteState.customRecipes) setCustomRecipes(remoteState.customRecipes);

    if (remoteState.shoppingList) {
      setShoppingList(remoteState.shoppingList);
      shoppingListRef.current = remoteState.shoppingList;
    }

    if (remoteState.updatedAt) {
      lastUpdatedTimeRef.current = new Date(remoteState.updatedAt).getTime();
      lastRemoteUpdatedAtRef.current = remoteState.updatedAt;
    }

    setSyncStatus('synced');
    setTimeout(() => {
      isApplyingRemoteRef.current = false;
    }, 600);
  }, []);

  const buildCurrentStateSnapshot = useCallback((): SharedAppState => ({
    payPeriod: payPeriodRef.current,
    dayPlans: dayPlansRef.current,
    mealHistoryByDate: mealHistoryRef.current,
    pantry: pantryRef.current,
    shoppingList: shoppingListRef.current,
    customStores,
    manualMerges: manualMergesRef.current,
    itemStoreMap: itemStoreMapRef.current,
    customRecipes,
    deviceId: deviceIdRef.current,
    updatedAt: new Date().toISOString()
  }), [customStores, customRecipes]);

  const manualCloudSync = useCallback(async (interactive: boolean = true) => {
    setSyncStatus('syncing');
    setSyncMessage(null);

    if (interactive && !isGoogleDriveConnected()) {
      const signInRes = await signInGoogleDrive();
      if (!signInRes.success) {
        setSyncStatus('offline');
        setSyncMessage(signInRes.error || 'Not signed in to Google Drive.');
        return;
      }
      setGoogleConnected(true);
    }

    const result = await fetchCloudState(interactive);
    if (!result.authorized) {
      setGoogleConnected(false);
      setSyncStatus('offline');
      if (result.error) setSyncMessage(result.error);
      return;
    }

    setGoogleConnected(true);
    if (result.state) {
      applyRemoteState(result.state);
      isInitialCloudLoadCompleteRef.current = true;
      setSyncStatus('synced');
    } else if (!result.error) {
      // First-time Google Drive sync: no file exists in AppData yet, so upload current local state
      isInitialCloudLoadCompleteRef.current = true;
      const pushRes = await saveCloudState(buildCurrentStateSnapshot());
      if (pushRes.success) {
        const committedIso = pushRes.updatedAt || new Date().toISOString();
        lastRemoteUpdatedAtRef.current = committedIso;
        lastUpdatedTimeRef.current = new Date(committedIso).getTime();
        hasPendingLocalChangesRef.current = false;
        setSyncStatus('synced');
      } else {
        setSyncStatus('offline');
      }
    } else {
      setSyncStatus('offline');
      setSyncMessage(result.error);
    }
  }, [applyRemoteState, buildCurrentStateSnapshot]);

  const connectGoogleDrive = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    const res = await signInGoogleDrive();
    if (!res.success) {
      setSyncMessage(res.error || 'Could not connect Google Drive.');
      return res;
    }
    setGoogleConnected(true);
    await manualCloudSync(false);
    return { success: true };
  }, [manualCloudSync]);

  const disconnectGoogleDrive = useCallback(async () => {
    await signOutGoogleDrive();
    setGoogleConnected(false);
    setSyncStatus('offline');
    isInitialCloudLoadCompleteRef.current = false;
    setSyncMessage('Disconnected from Google Drive. Data remains saved locally.');
  }, []);

  const exportBackupJson = useCallback(() => {
    exportStateToJsonFile(buildCurrentStateSnapshot());
  }, [buildCurrentStateSnapshot]);

  const importBackupJson = useCallback((rawJson: string): boolean => {
    const parsed = parseImportedState(rawJson);
    if (!parsed) return false;
    applyRemoteState(parsed);
    markLocalChange();
    return true;
  }, [applyRemoteState, markLocalChange]);

  // Initial Google Drive AppData Fetch, Wake/Visibility Sync & 30s Heartbeat Polling
  useEffect(() => {
    const checkCloudForUpdates = async () => {
      if (!isGoogleDriveConnected()) return;
      if (isApplyingRemoteRef.current || isSavingToCloudRef.current || hasPendingLocalChangesRef.current) return;

      const result = await fetchCloudState(false);
      if (!result.authorized) {
        setSyncStatus('offline');
        return;
      }

      setGoogleConnected(true);
      if (result.state && result.state.updatedAt) {
        const remoteTime = new Date(result.state.updatedAt).getTime();
        if (!isInitialCloudLoadCompleteRef.current || remoteTime > lastUpdatedTimeRef.current + 250) {
          applyRemoteState(result.state);
          isInitialCloudLoadCompleteRef.current = true;
        } else {
          setSyncStatus('synced');
        }
      } else if (!result.error && !result.state) {
        // Authorized with empty Drive AppData â€” ready to push local edits
        isInitialCloudLoadCompleteRef.current = true;
        setSyncStatus('synced');
      }
    };

    if (isGoogleDriveConnected()) {
      setSyncStatus('syncing');
      checkCloudForUpdates();
    }

    const interval = setInterval(checkCloudForUpdates, 30000);

    // Immediately sync when switching back to phone at the store or waking the tablet
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkCloudForUpdates();
      }
    };
    const handleWindowFocus = () => {
      checkCloudForUpdates();
    };
    const handleOnline = () => {
      checkCloudForUpdates();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [applyRemoteState]);

  // Debounced Auto-Push to Google Drive AppData when local state changes
  useEffect(() => {
    if (!googleConnected || !isInitialCloudLoadCompleteRef.current || isApplyingRemoteRef.current || !hasPendingLocalChangesRef.current) return;

    const handler = setTimeout(async () => {
      if (isApplyingRemoteRef.current || !hasPendingLocalChangesRef.current) return;

      isSavingToCloudRef.current = true;
      setSyncStatus('syncing');
      const nowIso = new Date().toISOString();
      const baseKnownUpdatedAt = lastRemoteUpdatedAtRef.current;

      const payload: SharedAppState = {
        payPeriod,
        dayPlans,
        mealHistoryByDate,
        pantry,
        shoppingList,
        customStores,
        manualMerges,
        itemStoreMap,
        customRecipes,
        deviceId: deviceIdRef.current,
        updatedAt: nowIso
      };

      const result = await saveCloudState(payload, baseKnownUpdatedAt);
      isSavingToCloudRef.current = false;

      if (result.conflict) {
        hasPendingLocalChangesRef.current = false;
        const fresh = await fetchCloudState(false);
        if (fresh.state) {
          applyRemoteState(fresh.state);
        }
      } else if (result.success) {
        const committedIso = result.updatedAt || nowIso;
        lastRemoteUpdatedAtRef.current = committedIso;
        lastUpdatedTimeRef.current = new Date(committedIso).getTime();
        hasPendingLocalChangesRef.current = false;
        setSyncStatus('synced');
      } else {
        setSyncStatus('offline');
      }
    }, 1200);

    return () => clearTimeout(handler);
  }, [googleConnected, payPeriod, dayPlans, mealHistoryByDate, pantry, shoppingList, customStores, manualMerges, itemStoreMap, customRecipes, applyRemoteState]);

  const regenerateShoppingList = () => {
    markLocalChange();
    const list = generateShoppingListFromPlans(dayPlansRef.current, pantryRef.current, shoppingListRef.current);
    setShoppingList(list);
    shoppingListRef.current = list;
  };

  const addLowStockToShoppingList = () => {
    const lowStockItems = pantryRef.current.filter(i => i.quantity <= i.minThreshold);
    if (lowStockItems.length === 0) return;

    markLocalChange();
    setShoppingList(prev => {
      const next = prev.map(item => ({ ...item }));
      lowStockItems.forEach(item => {
        const normName = normalizeIngredientName(item.name) || item.name;
        const key = normName.toLowerCase().trim();
        const stableId = `shop-item-${key.replace(/[^a-z0-9]/gi, '_')}`;
        const existing = next.find(s => s.id === stableId);

        const neededToRestock = Math.max(1, Math.ceil((item.minThreshold * 2 - item.quantity) * 10) / 10);

        if (existing) {
          existing.toBuyAmount = Math.max(existing.toBuyAmount, neededToRestock);
          existing.isChecked = false;
        } else {
          next.push({
            id: stableId,
            name: normName,
            category: item.category,
            requiredAmount: neededToRestock,
            unit: item.unit,
            pantryAmount: item.quantity,
            pantryUnit: item.unit,
            toBuyAmount: neededToRestock,
            isChecked: false,
            isCustom: true,
            store: itemStoreMapRef.current[stableId] || getSmartDefaultStore(normName, item.category, neededToRestock, item.unit)
          });
        }
      });
      shoppingListRef.current = next;
      return next;
    });
  };

  const addCustomRecipe = (recipeData: Omit<Recipe, 'id'>) => {
    markLocalChange();
    const newRecipe: Recipe = {
      ...recipeData,
      id: `custom-rec-${Date.now()}`,
      isCustomRecipe: true
    };
    setCustomRecipes(prev => [...prev, newRecipe]);
  };

  const deleteCustomRecipe = (id: string) => {
    markLocalChange();
    setCustomRecipes(prev => prev.filter(r => r.id !== id));
  };

  const editCustomRecipe = (id: string, updated: Partial<Recipe>) => {
    markLocalChange();
    setCustomRecipes(prev => prev.map(r => r.id === id ? { ...r, ...updated } : r));
  };

  const moveItemsToPantryByIds = (itemsToMove: ShoppingListItem[]) => {
    if (itemsToMove.length === 0) return;
    markLocalChange();

    const nowIso = new Date().toISOString();
    const nextPantry = pantryRef.current.map(p => ({ ...p }));
    const movedIds = new Set(itemsToMove.map(i => i.id));

    itemsToMove.forEach((item, idx) => {
      const targetName = normalizeIngredientName(item.name).toLowerCase().trim();
      const existing = nextPantry.find(p => normalizeIngredientName(p.name).toLowerCase().trim() === targetName);
      const amountToAdd = item.toBuyAmount || item.requiredAmount || 1;

      if (existing) {
        existing.quantity = Math.round((existing.quantity + amountToAdd) * 10) / 10;
        existing.lastUpdated = nowIso;
      } else {
        nextPantry.push({
          id: `pantry-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          name: item.name,
          category: item.category,
          quantity: amountToAdd,
          unit: item.unit,
          minThreshold: 1,
          lastUpdated: nowIso
        });
      }
    });

    // Remove moved custom/merged items from the base list so they don't linger after being moved to pantry
    const remainingShoppingList = shoppingListRef.current.filter(
      s => !(s.isCustom && movedIds.has(s.id))
    );

    setPantry(nextPantry);
    pantryRef.current = nextPantry;

    const updatedList = generateShoppingListFromPlans(dayPlansRef.current, nextPantry, remainingShoppingList);
    setShoppingList(updatedList);
    shoppingListRef.current = updatedList;
  };

  const moveShoppingItemToPantry = (item: ShoppingListItem) => {
    moveItemsToPantryByIds([item]);
  };

  const moveMultipleToPantry = (itemIds: string[]) => {
    const targetItems = shoppingListRef.current.filter(i => itemIds.includes(i.id));
    moveItemsToPantryByIds(targetItems);
  };

  const mergeShoppingItems = (itemIdsToMerge: string[], mergedName: string, category: PantryCategory, amount: number, unit: string) => {
    markLocalChange();
    const cleanKey = mergedName.toLowerCase().trim().replace(/[^a-z0-9]/gi, '_');
    const stableMergedId = `shop-merged-${cleanKey}-${Date.now()}`;
    const defaultStore = getSmartDefaultStore(mergedName, category, amount, unit);
    const newItem: ShoppingListItem = {
      id: stableMergedId,
      name: mergedName,
      category,
      requiredAmount: amount,
      unit,
      pantryAmount: 0,
      toBuyAmount: amount,
      isChecked: false,
      isCustom: true,
      store: itemStoreMapRef.current[stableMergedId] || defaultStore
    };

    const nextMerges = { ...manualMergesRef.current };
    itemIdsToMerge.forEach(id => {
      nextMerges[id] = { mergedId: stableMergedId, mergedName, category, amount, unit };
    });
    setManualMerges(nextMerges);
    manualMergesRef.current = nextMerges;

    setShoppingList(prev => {
      const remaining = prev.filter(item => !itemIdsToMerge.includes(item.id));
      const next = [...remaining, newItem];
      shoppingListRef.current = next;
      return next;
    });
  };

  const addCustomStore = (storeName: string) => {
    const trimmed = storeName.trim();
    if (!trimmed || customStores.includes(trimmed)) return;
    markLocalChange();
    setCustomStores(prev => [...prev, trimmed]);
  };

  const removeCustomStore = (storeName: string) => {
    if (DEFAULT_STORES.includes(storeName)) return;
    markLocalChange();
    setCustomStores(prev => prev.filter(s => s !== storeName));
  };

  const updateItemStore = (itemId: string, newStore: string) => {
    markLocalChange();
    const nextMap = { ...itemStoreMapRef.current, [itemId]: newStore };
    setItemStoreMap(nextMap);
    itemStoreMapRef.current = nextMap;

    setShoppingList(prev => {
      const next = prev.map(item => item.id === itemId ? { ...item, store: newStore } : item);
      shoppingListRef.current = next;
      return next;
    });
  };

  const updateMultipleItemStores = (itemIds: string[], newStore: string) => {
    markLocalChange();
    const nextMap = { ...itemStoreMapRef.current };
    itemIds.forEach(id => { nextMap[id] = newStore; });
    setItemStoreMap(nextMap);
    itemStoreMapRef.current = nextMap;

    setShoppingList(prev => {
      const next = prev.map(item => itemIds.includes(item.id) ? { ...item, store: newStore } : item);
      shoppingListRef.current = next;
      return next;
    });
  };

  const updatePayPeriod = async (config: Partial<PayPeriodConfig>) => {
    markLocalChange();
    const currentPayPeriod = payPeriodRef.current;
    const updated: PayPeriodConfig = { ...currentPayPeriod, ...config };
    setPayPeriod(updated);
    payPeriodRef.current = updated;

    // Step 1: Commit all current dayPlans into mealHistoryByDate before shifting the date window
    const updatedHistory: MealHistoryByDate = { ...mealHistoryRef.current };
    dayPlansRef.current.forEach(plan => {
      if (plan && plan.date) {
        updatedHistory[plan.date] = normalizeMealsRecord(plan.meals);
      }
    });

    // Step 2: Build the new window's dayPlans using our complete date history
    const nextPlans = buildDayPlansForWindow(
      updated.startDate,
      updated.periodDays,
      updatedHistory,
      dayPlansRef.current
    );

    nextPlans.forEach(plan => {
      updatedHistory[plan.date] = normalizeMealsRecord(plan.meals);
    });

    setMealHistoryByDate(updatedHistory);
    mealHistoryRef.current = updatedHistory;
    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    // Ensure selectedDayIndex stays within bounds if periodDays was shortened
    setSelectedDayIndex(prev => Math.min(prev, Math.max(0, updated.periodDays - 1)));

    const nextShopList = generateShoppingListFromPlans(
      nextPlans,
      pantryRef.current,
      shoppingListRef.current,
      manualMergesRef.current,
      itemStoreMapRef.current,
      updated.householdSize
    );
    setShoppingList(nextShopList);
    shoppingListRef.current = nextShopList;

    // Step 3: Check cloud day_plans table in case any historical dates exist in Supabase that weren't in local memory
    const cloudDaysMap = await fetchAllDayPlansFromCloud();
    let recoveredAnyFromCloudTable = false;
    const enrichedHistory: MealHistoryByDate = { ...mealHistoryRef.current };

    Object.entries(cloudDaysMap).forEach(([date, meals]) => {
      if (date && hasAnyMeals(meals) && !hasAnyMeals(enrichedHistory[date])) {
        enrichedHistory[date] = normalizeMealsRecord(meals);
        recoveredAnyFromCloudTable = true;
      }
    });

    if (recoveredAnyFromCloudTable) {
      markLocalChange();
      setMealHistoryByDate(enrichedHistory);
      mealHistoryRef.current = enrichedHistory;

      const recoveredPlans = buildDayPlansForWindow(
        payPeriodRef.current.startDate,
        payPeriodRef.current.periodDays,
        enrichedHistory,
        dayPlansRef.current
      );
      setDayPlans(recoveredPlans);
      dayPlansRef.current = recoveredPlans;

      const recoveredShopList = generateShoppingListFromPlans(
        recoveredPlans,
        pantryRef.current,
        shoppingListRef.current,
        manualMergesRef.current,
        itemStoreMapRef.current,
        payPeriodRef.current.householdSize
      );
      setShoppingList(recoveredShopList);
      shoppingListRef.current = recoveredShopList;
    }
  };

  const addMealToPlan = (dayIndex: number, mealType: MealType = 'dinner', recipe: Recipe, servings = payPeriodRef.current.householdSize || 4) => {
    const currentPlans = dayPlansRef.current;
    if (!currentPlans[dayIndex]) return;
    markLocalChange();

    const slot: MealSlot = {
      id: `meal-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mealType,
      recipe,
      servings: servings || payPeriodRef.current.householdSize || 4
    };

    let updatedDay: DayPlan | null = null;
    const nextPlans = currentPlans.map((plan, idx) => {
      if (idx !== dayIndex) return plan;
      const updated: DayPlan = {
        ...plan,
        meals: {
          ...plan.meals,
          [mealType]: [...(plan.meals[mealType] || []), slot]
        }
      };
      updatedDay = updated;
      return updated;
    });

    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    if (updatedDay) {
      const dayToSave = updatedDay as DayPlan;
      const nextHistory = { ...mealHistoryRef.current, [dayToSave.date]: normalizeMealsRecord(dayToSave.meals) };
      setMealHistoryByDate(nextHistory);
      mealHistoryRef.current = nextHistory;
      saveSingleDayPlanToCloud(dayToSave);
    }

    const updatedList = generateShoppingListFromPlans(nextPlans, pantryRef.current, shoppingListRef.current);
    setShoppingList(updatedList);
    shoppingListRef.current = updatedList;
  };

  const addCustomMealToPlan = (dayIndex: number, mealType: MealType = 'dinner', customName: string, servings = payPeriodRef.current.householdSize || 4, notes = '') => {
    const currentPlans = dayPlansRef.current;
    if (!currentPlans[dayIndex]) return;
    markLocalChange();

    const slot: MealSlot = {
      id: `custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mealType,
      customMealName: customName,
      servings: servings || payPeriodRef.current.householdSize || 4,
      notes
    };

    let updatedDay: DayPlan | null = null;
    const nextPlans = currentPlans.map((plan, idx) => {
      if (idx !== dayIndex) return plan;
      const updated: DayPlan = {
        ...plan,
        meals: {
          ...plan.meals,
          [mealType]: [...(plan.meals[mealType] || []), slot]
        }
      };
      updatedDay = updated;
      return updated;
    });

    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    if (updatedDay) {
      const dayToSave = updatedDay as DayPlan;
      const nextHistory = { ...mealHistoryRef.current, [dayToSave.date]: normalizeMealsRecord(dayToSave.meals) };
      setMealHistoryByDate(nextHistory);
      mealHistoryRef.current = nextHistory;
      saveSingleDayPlanToCloud(dayToSave);
    }
  };

  const removeMealFromPlan = (dayIndex: number, mealType: MealType, slotId: string) => {
    const currentPlans = dayPlansRef.current;
    if (!currentPlans[dayIndex]) return;
    markLocalChange();

    let updatedDay: DayPlan | null = null;
    const nextPlans = currentPlans.map((plan, idx) => {
      if (idx !== dayIndex) return plan;
      const updated: DayPlan = {
        ...plan,
        meals: {
          ...plan.meals,
          [mealType]: (plan.meals[mealType] || []).filter(s => s.id !== slotId)
        }
      };
      updatedDay = updated;
      return updated;
    });

    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    if (updatedDay) {
      const dayToSave = updatedDay as DayPlan;
      const nextHistory = { ...mealHistoryRef.current, [dayToSave.date]: normalizeMealsRecord(dayToSave.meals) };
      setMealHistoryByDate(nextHistory);
      mealHistoryRef.current = nextHistory;
      saveSingleDayPlanToCloud(dayToSave);
    }

    const updatedList = generateShoppingListFromPlans(nextPlans, pantryRef.current, shoppingListRef.current);
    setShoppingList(updatedList);
    shoppingListRef.current = updatedList;
  };

  const updateMealServings = (dayIndex: number, mealType: MealType, slotId: string, newServings: number) => {
    const currentPlans = dayPlansRef.current;
    if (!currentPlans[dayIndex]) return;
    const clampedServings = Math.max(1, Math.min(30, Math.round(newServings)));
    markLocalChange();

    let updatedDay: DayPlan | null = null;
    const nextPlans = currentPlans.map((plan, idx) => {
      if (idx !== dayIndex) return plan;
      const updated: DayPlan = {
        ...plan,
        meals: {
          ...plan.meals,
          [mealType]: (plan.meals[mealType] || []).map(s =>
            s.id === slotId ? { ...s, servings: clampedServings } : s
          )
        }
      };
      updatedDay = updated;
      return updated;
    });

    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    if (updatedDay) {
      const dayToSave = updatedDay as DayPlan;
      const nextHistory = { ...mealHistoryRef.current, [dayToSave.date]: normalizeMealsRecord(dayToSave.meals) };
      setMealHistoryByDate(nextHistory);
      mealHistoryRef.current = nextHistory;
      saveSingleDayPlanToCloud(dayToSave);
    }

    const updatedList = generateShoppingListFromPlans(nextPlans, pantryRef.current, shoppingListRef.current);
    setShoppingList(updatedList);
    shoppingListRef.current = updatedList;
  };

  const moveOrCopyMealInPlan = (
    fromDayIndex: number,
    fromMealType: MealType,
    slotId: string,
    toDayIndex: number,
    toMealType: MealType,
    mode: 'move' | 'copy'
  ) => {
    const currentPlans = dayPlansRef.current;
    if (!currentPlans[fromDayIndex] || !currentPlans[toDayIndex]) return;
    if (mode === 'move' && fromDayIndex === toDayIndex && fromMealType === toMealType) return;

    const sourceList = currentPlans[fromDayIndex].meals[fromMealType] || [];
    const targetSlot = sourceList.find(s => s.id === slotId);
    if (!targetSlot) return;

    markLocalChange();

    const clonedSlot: MealSlot = {
      ...targetSlot,
      id: `${targetSlot.recipe ? 'meal' : 'custom'}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mealType: toMealType
    };

    const affectedDays: DayPlan[] = [];
    const nextPlans = currentPlans.map((plan, idx) => {
      let nextMeals = { ...plan.meals };
      let changed = false;

      if (mode === 'move' && idx === fromDayIndex) {
        nextMeals = {
          ...nextMeals,
          [fromMealType]: (nextMeals[fromMealType] || []).filter(s => s.id !== slotId)
        };
        changed = true;
      }

      if (idx === toDayIndex) {
        nextMeals = {
          ...nextMeals,
          [toMealType]: [...(nextMeals[toMealType] || []), clonedSlot]
        };
        changed = true;
      }

      if (!changed) return plan;
      const updatedPlan: DayPlan = { ...plan, meals: nextMeals };
      affectedDays.push(updatedPlan);
      return updatedPlan;
    });

    setDayPlans(nextPlans);
    dayPlansRef.current = nextPlans;

    if (affectedDays.length > 0) {
      const nextHistory = { ...mealHistoryRef.current };
      affectedDays.forEach(d => {
        nextHistory[d.date] = normalizeMealsRecord(d.meals);
      });
      setMealHistoryByDate(nextHistory);
      mealHistoryRef.current = nextHistory;
      saveMultipleDayPlansToCloud(affectedDays);
    }

    const updatedList = generateShoppingListFromPlans(nextPlans, pantryRef.current, shoppingListRef.current);
    setShoppingList(updatedList);
    shoppingListRef.current = updatedList;
  };

  const clearMealPlan = () => {
    markLocalChange();
    const cleared = dayPlansRef.current.map(day => ({
      ...day,
      meals: createEmptyMeals()
    }));

    const nextHistory = { ...mealHistoryRef.current };
    cleared.forEach(day => {
      nextHistory[day.date] = createEmptyMeals();
    });

    setMealHistoryByDate(nextHistory);
    mealHistoryRef.current = nextHistory;
    setDayPlans(cleared);
    dayPlansRef.current = cleared;
    setShoppingList([]);
    shoppingListRef.current = [];
    setManualMerges({});
    manualMergesRef.current = {};

    saveMultipleDayPlansToCloud(cleared);
  };

  const addPantryItem = (item: Omit<PantryItem, 'id' | 'lastUpdated'>) => {
    markLocalChange();
    const newItem: PantryItem = {
      ...item,
      id: `pantry-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      lastUpdated: new Date().toISOString()
    };
    const nextPantry = [...pantryRef.current, newItem];
    setPantry(nextPantry);
    pantryRef.current = nextPantry;

    const nextShop = generateShoppingListFromPlans(dayPlansRef.current, nextPantry, shoppingListRef.current);
    setShoppingList(nextShop);
    shoppingListRef.current = nextShop;
  };

  const updatePantryQuantity = (id: string, delta: number) => {
    markLocalChange();
    const nextPantry = pantryRef.current.map(item => {
      if (item.id === id) {
        const updatedQty = Math.max(0, Math.round((item.quantity + delta) * 10) / 10);
        return { ...item, quantity: updatedQty, lastUpdated: new Date().toISOString() };
      }
      return item;
    });
    setPantry(nextPantry);
    pantryRef.current = nextPantry;

    const nextShop = generateShoppingListFromPlans(dayPlansRef.current, nextPantry, shoppingListRef.current);
    setShoppingList(nextShop);
    shoppingListRef.current = nextShop;
  };

  const editPantryItem = (id: string, updated: Partial<PantryItem>) => {
    markLocalChange();
    const nextPantry = pantryRef.current.map(item =>
      item.id === id ? { ...item, ...updated, lastUpdated: new Date().toISOString() } : item
    );
    setPantry(nextPantry);
    pantryRef.current = nextPantry;

    const nextShop = generateShoppingListFromPlans(dayPlansRef.current, nextPantry, shoppingListRef.current);
    setShoppingList(nextShop);
    shoppingListRef.current = nextShop;
  };

  const deletePantryItem = (id: string) => {
    markLocalChange();
    const nextPantry = pantryRef.current.filter(item => item.id !== id);
    setPantry(nextPantry);
    pantryRef.current = nextPantry;

    const nextShop = generateShoppingListFromPlans(dayPlansRef.current, nextPantry, shoppingListRef.current);
    setShoppingList(nextShop);
    shoppingListRef.current = nextShop;
  };

  const toggleShoppingItem = (id: string) => {
    markLocalChange();
    setShoppingList(prev => {
      const next = prev.map(item => item.id === id ? { ...item, isChecked: !item.isChecked } : item);
      shoppingListRef.current = next;
      return next;
    });
  };

  const addCustomShoppingItem = (name: string, category: PantryCategory, amount: number, unit: string, store?: string) => {
    markLocalChange();
    const cleanKey = name.toLowerCase().trim().replace(/[^a-z0-9]/gi, '_');
    const assignedStore = store || getSmartDefaultStore(name, category, amount, unit);
    const newItem: ShoppingListItem = {
      id: `custom-shop-${cleanKey}-${Date.now()}`,
      name: normalizeIngredientName(name) || name,
      category,
      requiredAmount: amount,
      unit: normalizeUnit(unit),
      pantryAmount: 0,
      toBuyAmount: amount,
      isChecked: false,
      isCustom: true,
      store: assignedStore
    };
    setShoppingList(prev => {
      const next = [...prev, newItem];
      shoppingListRef.current = next;
      return next;
    });
  };

  const editShoppingListItem = (id: string, updated: Partial<ShoppingListItem>) => {
    markLocalChange();
    if (updated.store) {
      const nextMap = { ...itemStoreMapRef.current, [id]: updated.store };
      setItemStoreMap(nextMap);
      itemStoreMapRef.current = nextMap;
    }
    setShoppingList(prev => {
      const next = prev.map(item => {
        if (item.id === id) {
          const nextItem = { ...item, ...updated };
          if (updated.toBuyAmount !== undefined) {
            nextItem.requiredAmount = updated.toBuyAmount;
          }
          return nextItem;
        }
        return item;
      });
      shoppingListRef.current = next;
      return next;
    });
  };

  const removeShoppingItem = (id: string) => {
    markLocalChange();
    setShoppingList(prev => {
      const next = prev.filter(item => item.id !== id);
      shoppingListRef.current = next;
      return next;
    });
  };

  const clearCheckedShoppingItems = () => {
    markLocalChange();
    setShoppingList(prev => {
      const next = prev.filter(item => !item.isChecked);
      shoppingListRef.current = next;
      return next;
    });
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  return (
    <AppContext.Provider value={{
      activeTab,
      setActiveTab,
      syncStatus,
      googleConnected,
      syncMessage,
      manualCloudSync,
      connectGoogleDrive,
      disconnectGoogleDrive,
      exportBackupJson,
      importBackupJson,
      deviceMode,
      setDeviceMode,
      isPhoneShopperMode,
      payPeriod,
      updatePayPeriod,
      dayPlans,
      addMealToPlan,
      addCustomMealToPlan,
      removeMealFromPlan,
      updateMealServings,
      moveOrCopyMealInPlan,
      clearMealPlan,
      customRecipes,
      addCustomRecipe,
      deleteCustomRecipe,
      editCustomRecipe,
      pantry,
      addPantryItem,
      updatePantryQuantity,
      editPantryItem,
      deletePantryItem,
      addLowStockToShoppingList,
      shoppingList,
      toggleShoppingItem,
      addCustomShoppingItem,
      editShoppingListItem,
      removeShoppingItem,
      clearCheckedShoppingItems,
      regenerateShoppingList,
      mergeShoppingItems,
      moveShoppingItemToPantry,
      moveMultipleToPantry,
      customStores,
      addCustomStore,
      removeCustomStore,
      updateItemStore,
      updateMultipleItemStores,
      selectedRecipeModal,
      setSelectedRecipeModal,
      theme,
      toggleTheme,
      selectedDayIndex,
      setSelectedDayIndex,
      selectedMealType,
      setSelectedMealType
    }}>
      <div className={theme}>
        {children}
      </div>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
