import { Recipe, Ingredient } from '../types';
import {
  categorizeIngredient,
  normalizeIngredientName,
  parseRawIngredientLine
} from '../utils/ingredientUtils';

export { categorizeIngredient, normalizeIngredientName };

const RAPID_API_HOST = 'tasty.p.rapidapi.com';
const RAPID_API_KEY = 'd4551cda64msh94f8d0edc66675ap1447f6jsnd95cedea0e90';

const QUERY_CACHE_KEY = 'wl_recipe_query_cache_v2';
const MEALDB_LOOKUP_CACHE_KEY = 'wl_mealdb_lookup_cache_v1';
const DUMMYJSON_CACHE_KEY = 'wl_dummyjson_recipes_v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

interface CacheEntry<T> {
  timestamp: number;
  data: T;
}

const getCachedQuery = (key: string): Recipe[] | null => {
  try {
    const raw = localStorage.getItem(QUERY_CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<string, CacheEntry<Recipe[]>>;
    const entry = store[key];
    if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS && Array.isArray(entry.data) && entry.data.length > 0) {
      return entry.data;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
};

const setCachedQuery = (key: string, data: Recipe[]): void => {
  try {
    const raw = localStorage.getItem(QUERY_CACHE_KEY);
    const store: Record<string, CacheEntry<Recipe[]>> = raw ? JSON.parse(raw) : {};
    // Keep cache compact (max 35 keys)
    const keys = Object.keys(store);
    if (keys.length > 35) {
      delete store[keys[0]];
    }
    store[key] = { timestamp: Date.now(), data };
    localStorage.setItem(QUERY_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
};

export const FALLBACK_RECIPES: Recipe[] = [
  {
    id: 'f1',
    title: 'Honey Garlic Salmon Bowl',
    category: 'Seafood',
    area: 'Asian',
    thumbnail: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 15,
    cookTimeMinutes: 15,
    servings: 4,
    caloriesPerServing: 520,
    estimatedCostPerServing: 4.80,
    instructions: [
      'Pat salmon fillets dry with paper towels and season with salt and pepper.',
      'Heat 1 tbsp olive oil in a skillet over medium-high heat. Sear salmon skin-side up for 4 minutes.',
      'Flip salmon and add minced garlic, soy sauce, honey, and a splash of lemon juice to the pan.',
      'Simmer glaze for 3 minutes until thick and glossy, coating the salmon continuously.',
      'Serve over warm jasmine rice with steamed broccoli and sliced avocados.'
    ],
    ingredients: [
      { id: 'i1', name: 'Salmon Fillets', amount: 4, unit: 'fillets', category: 'Meat & Seafood' },
      { id: 'i2', name: 'Garlic', amount: 4, unit: 'clove', category: 'Produce' },
      { id: 'i3', name: 'Honey', amount: 3, unit: 'tbsp', category: 'Pantry & Canned' },
      { id: 'i4', name: 'Soy Sauce', amount: 3, unit: 'tbsp', category: 'Spices & Baking' },
      { id: 'i5', name: 'Jasmine Rice', amount: 2, unit: 'cup', category: 'Pantry & Canned' },
      { id: 'i6', name: 'Broccoli', amount: 1, unit: 'head', category: 'Produce' },
      { id: 'i7', name: 'Avocado', amount: 2, unit: 'unit', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Healthy', 'Quick', 'Seafood']
  },
  {
    id: 'f2',
    title: 'Classic Loaded Chicken Fajitas',
    category: 'Chicken',
    area: 'Mexican',
    thumbnail: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 15,
    cookTimeMinutes: 15,
    servings: 4,
    caloriesPerServing: 480,
    estimatedCostPerServing: 3.50,
    instructions: [
      'Slice chicken breasts, bell peppers, and red onions into thin strips.',
      'Toss chicken with olive oil, cumin, chili powder, garlic powder, salt, and lime juice.',
      'Heat cast iron skillet to high heat. Sear chicken strips until charred and fully cooked (6-8 mins).',
      'Remove chicken, then sauté peppers and onions in the same skillet until tender-crisp.',
      'Warm flour tortillas and assemble with chicken, veggies, sour cream, and shredded cheese.'
    ],
    ingredients: [
      { id: 'i8', name: 'Chicken Breast', amount: 1.5, unit: 'lb', category: 'Meat & Seafood' },
      { id: 'i9', name: 'Bell Peppers', amount: 3, unit: 'unit', category: 'Produce' },
      { id: 'i10', name: 'Red Onion', amount: 1, unit: 'unit', category: 'Produce' },
      { id: 'i11', name: 'Flour Tortillas', amount: 8, unit: 'unit', category: 'Bakery & Bread' },
      { id: 'i12', name: 'Sour Cream', amount: 0.5, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i13', name: 'Cheddar Cheese', amount: 1, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i14', name: 'Lime', amount: 2, unit: 'unit', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Mexican', 'Dinner', 'Under 30 Mins']
  },
  {
    id: 'f3',
    title: 'Creamy Tuscan Garlic Pasta',
    category: 'Pasta',
    area: 'Italian',
    thumbnail: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281270?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 10,
    cookTimeMinutes: 18,
    servings: 4,
    caloriesPerServing: 590,
    estimatedCostPerServing: 2.90,
    instructions: [
      'Boil fettuccine pasta in salted water according to package instructions until al dente.',
      'In a saucepan, melt butter and sauté garlic and sun-dried tomatoes for 2 minutes.',
      'Add heavy cream, chicken broth, and grated parmesan cheese. Bring to a gentle simmer.',
      'Stir in fresh baby spinach until wilted, then toss in the drained fettuccine pasta.',
      'Season with red pepper flakes and extra parmesan before serving.'
    ],
    ingredients: [
      { id: 'i15', name: 'Fettuccine Pasta', amount: 1, unit: 'lb', category: 'Pantry & Canned' },
      { id: 'i16', name: 'Heavy Cream', amount: 1, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i17', name: 'Parmesan Cheese', amount: 1, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i18', name: 'Sun-dried Tomatoes', amount: 0.5, unit: 'cup', category: 'Pantry & Canned' },
      { id: 'i19', name: 'Baby Spinach', amount: 3, unit: 'cup', category: 'Produce' },
      { id: 'i20', name: 'Garlic', amount: 4, unit: 'clove', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Italian', 'Pasta', 'Under 30 Mins']
  },
  {
    id: 'f4',
    title: 'Authentic Beef Enchiladas',
    category: 'Beef',
    area: 'Mexican',
    thumbnail: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 15,
    cookTimeMinutes: 25,
    servings: 4,
    caloriesPerServing: 510,
    estimatedCostPerServing: 3.40,
    instructions: [
      'Brown ground beef in a skillet with diced onions, garlic, cumin, and chili powder.',
      'Warm corn tortillas slightly to soften, then fill each with beef mixture and roll tightly.',
      'Place in a baking dish, cover generously with red enchilada sauce and shredded cheese.',
      'Bake at 375°F (190°C) for 20 minutes until cheese is bubbly and melted.'
    ],
    ingredients: [
      { id: 'i21', name: 'Ground Beef', amount: 1, unit: 'lb', category: 'Meat & Seafood' },
      { id: 'i22', name: 'Corn Tortillas', amount: 8, unit: 'unit', category: 'Bakery & Bread' },
      { id: 'i23', name: 'Enchilada Sauce', amount: 1, unit: 'can', category: 'Pantry & Canned' },
      { id: 'i24', name: 'Cheddar Cheese', amount: 1.5, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i25', name: 'Yellow Onion', amount: 1, unit: 'unit', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Mexican', 'Beef']
  },
  {
    id: 'f5',
    title: 'Crispy Teriyaki Chicken Stir-Fry',
    category: 'Chicken',
    area: 'Asian',
    thumbnail: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 10,
    cookTimeMinutes: 15,
    servings: 4,
    caloriesPerServing: 460,
    estimatedCostPerServing: 3.20,
    instructions: [
      'Cut chicken breast into bite-sized cubes and season lightly with salt, pepper, and cornstarch.',
      'Sear chicken in a hot wok or skillet with cooking oil for 5-6 minutes until golden.',
      'Add broccoli florets, sliced carrots, and bell peppers; stir-fry for 4 minutes.',
      'Whisk soy sauce, honey, minced garlic, and ginger, then pour into the wok and toss until glossy.',
      'Serve hot over steamed jasmine rice topped with sesame seeds.'
    ],
    ingredients: [
      { id: 'i26', name: 'Chicken Breast', amount: 1.5, unit: 'lb', category: 'Meat & Seafood' },
      { id: 'i27', name: 'Broccoli', amount: 1, unit: 'head', category: 'Produce' },
      { id: 'i28', name: 'Carrots', amount: 2, unit: 'unit', category: 'Produce' },
      { id: 'i29', name: 'Soy Sauce', amount: 0.25, unit: 'cup', category: 'Spices & Baking' },
      { id: 'i30', name: 'Honey', amount: 2, unit: 'tbsp', category: 'Pantry & Canned' },
      { id: 'i31', name: 'Jasmine Rice', amount: 2, unit: 'cup', category: 'Pantry & Canned' }
    ],
    tags: ['Chef Catalog', 'Asian', 'Chicken', 'Under 30 Mins']
  },
  {
    id: 'f6',
    title: 'Garlic Butter Shrimp Scampi Linguine',
    category: 'Seafood',
    area: 'Italian',
    thumbnail: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 10,
    cookTimeMinutes: 12,
    servings: 4,
    caloriesPerServing: 490,
    estimatedCostPerServing: 4.25,
    instructions: [
      'Cook linguine or fettuccine pasta in salted boiling water until al dente; reserve 1/2 cup pasta water.',
      'Melt butter with olive oil in a large skillet over medium heat. Sauté minced garlic for 1 minute.',
      'Add peeled shrimp, salt, and black pepper; cook 2 minutes per side until pink.',
      'Squeeze in fresh lemon juice, toss with pasta and splash of pasta water, and garnish with fresh parsley.'
    ],
    ingredients: [
      { id: 'i32', name: 'Shrimp', amount: 1, unit: 'lb', category: 'Meat & Seafood' },
      { id: 'i33', name: 'Fettuccine Pasta', amount: 1, unit: 'lb', category: 'Pantry & Canned' },
      { id: 'i34', name: 'Butter', amount: 4, unit: 'tbsp', category: 'Dairy & Eggs' },
      { id: 'i35', name: 'Garlic', amount: 5, unit: 'clove', category: 'Produce' },
      { id: 'i36', name: 'Lemon', amount: 1, unit: 'unit', category: 'Produce' },
      { id: 'i37', name: 'Fresh Parsley', amount: 0.25, unit: 'cup', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Seafood', 'Italian', 'Pasta', 'Under 30 Mins']
  },
  {
    id: 'f7',
    title: 'Savory Korean Ground Beef & Rice Bowls',
    category: 'Beef',
    area: 'Asian',
    thumbnail: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 10,
    cookTimeMinutes: 12,
    servings: 4,
    caloriesPerServing: 530,
    estimatedCostPerServing: 3.10,
    instructions: [
      'Brown ground beef in a large skillet over medium-high heat with minced garlic; drain excess fat.',
      'Whisk brown sugar, soy sauce, sesame oil, and red pepper flakes in a small bowl.',
      'Pour sauce over the cooked beef and simmer for 2-3 minutes until caramelized.',
      'Spoon over steamed jasmine rice and top with sliced green onions.'
    ],
    ingredients: [
      { id: 'i38', name: 'Ground Beef', amount: 1, unit: 'lb', category: 'Meat & Seafood' },
      { id: 'i39', name: 'Jasmine Rice', amount: 2, unit: 'cup', category: 'Pantry & Canned' },
      { id: 'i40', name: 'Brown Sugar', amount: 0.25, unit: 'cup', category: 'Spices & Baking' },
      { id: 'i41', name: 'Soy Sauce', amount: 0.25, unit: 'cup', category: 'Spices & Baking' },
      { id: 'i42', name: 'Garlic', amount: 3, unit: 'clove', category: 'Produce' },
      { id: 'i43', name: 'Green Onion', amount: 4, unit: 'unit', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Asian', 'Beef', 'Under 30 Mins']
  },
  {
    id: 'f8',
    title: 'Country Breakfast Burrito Skillet',
    category: 'Breakfast',
    area: 'Mexican',
    thumbnail: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80',
    prepTimeMinutes: 10,
    cookTimeMinutes: 15,
    servings: 4,
    caloriesPerServing: 470,
    estimatedCostPerServing: 2.60,
    instructions: [
      'Dice potatoes or hash browns and pan-fry in oil with diced bell peppers and onions until crispy.',
      'Whisk eggs with a splash of milk, salt, and black pepper, then scramble in the skillet.',
      'Top with shredded cheddar cheese and wrap in warm flour tortillas with salsa.'
    ],
    ingredients: [
      { id: 'i44', name: 'Egg', amount: 8, unit: 'unit', category: 'Dairy & Eggs' },
      { id: 'i45', name: 'Flour Tortillas', amount: 6, unit: 'unit', category: 'Bakery & Bread' },
      { id: 'i46', name: 'Cheddar Cheese', amount: 1, unit: 'cup', category: 'Dairy & Eggs' },
      { id: 'i47', name: 'Bell Peppers', amount: 1, unit: 'unit', category: 'Produce' },
      { id: 'i48', name: 'Yellow Onion', amount: 1, unit: 'unit', category: 'Produce' }
    ],
    tags: ['Chef Catalog', 'Breakfast', 'Mexican', 'Under 30 Mins']
  }
];

// ============================================================================
// 1. THE MEAL DB ADAPTER (100% Free, Keyless Community Database)
// ============================================================================

const splitMealDBInstructions = (rawText: string, fallbackTitle: string): string[] => {
  if (!rawText || !rawText.trim()) {
    return [
      `Prepare and measure all listed ingredients for ${fallbackTitle}.`,
      `Combine and cook over medium heat until tender and seasoned to taste.`,
      `Serve warm and enjoy!`
    ];
  }

  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map(line => line.replace(/^(step\s*\d+[:.)\s-]*|\d+[.)]\s*)/i, '').trim())
    .filter(line => line.length > 3 && !/^step\s*\d+$/i.test(line));

  if (lines.length === 1 && lines[0].length > 180) {
    // Split long single-paragraph instructions on sentence boundaries
    return lines[0]
      .split(/(?<=[.!?])\s+(?=[A-Z])/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  return lines.length > 0 ? lines : [rawText.trim()];
};

const parseMealDBRecipe = (meal: any): Recipe => {
  const ingredients: Ingredient[] = [];

  for (let i = 1; i <= 20; i++) {
    const rawIng = meal[`strIngredient${i}`];
    const rawMeas = meal[`strMeasure${i}`];
    if (rawIng && typeof rawIng === 'string' && rawIng.trim().length > 0) {
      const parsed = parseRawIngredientLine(rawIng.trim(), typeof rawMeas === 'string' ? rawMeas.trim() : '');
      ingredients.push({
        id: `mealdb-ing-${meal.idMeal}-${i}`,
        name: parsed.name,
        amount: parsed.amount,
        unit: parsed.unit,
        category: parsed.category
      });
    }
  }

  const title = String(meal.strMeal || 'Delicious Meal');
  const category = String(meal.strCategory || 'Dinner');
  const area = String(meal.strArea || 'International');
  const instructions = splitMealDBInstructions(String(meal.strInstructions || ''), title);

  const rawTags = typeof meal.strTags === 'string' && meal.strTags.trim()
    ? meal.strTags.split(',').map((t: string) => t.trim()).filter(Boolean)
    : [];

  const isQuick = ingredients.length <= 7 && instructions.length <= 5;
  const prepTimeMinutes = isQuick ? 12 : 15;
  const cookTimeMinutes = isQuick ? 15 : 25;

  const isSeafoodOrBeef = /seafood|beef|lamb/i.test(category);
  const estimatedCostPerServing = isSeafoodOrBeef ? 4.25 : 3.25;

  return {
    id: `mealdb-${meal.idMeal}`,
    title,
    category,
    area,
    thumbnail: String(
      meal.strMealThumb ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
    ),
    prepTimeMinutes,
    cookTimeMinutes,
    servings: 4,
    caloriesPerServing: 480,
    estimatedCostPerServing,
    ingredients,
    instructions,
    tags: ['TheMealDB', category, area, ...rawTags.slice(0, 2)].filter(Boolean),
    sourceUrl: meal.strSource || meal.strYoutube || undefined
  };
};

const getMealDBLookupCache = (): Record<string, Recipe> => {
  try {
    const raw = localStorage.getItem(MEALDB_LOOKUP_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveMealDBLookupCache = (cache: Record<string, Recipe>) => {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 150) {
      keys.slice(0, keys.length - 150).forEach(k => delete cache[k]);
    }
    localStorage.setItem(MEALDB_LOOKUP_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
};

const lookupMealDBById = async (idMeal: string, lookupCache: Record<string, Recipe>): Promise<Recipe | null> => {
  if (lookupCache[idMeal]) return lookupCache[idMeal];
  try {
    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(idMeal)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && Array.isArray(data.meals) && data.meals[0]) {
      const parsed = parseMealDBRecipe(data.meals[0]);
      lookupCache[idMeal] = parsed;
      return parsed;
    }
  } catch {
    // Ignore individual lookup errors
  }
  return null;
};

const searchTheMealDB = async (query: string): Promise<Recipe[]> => {
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || !Array.isArray(data.meals)) return [];

    const lookupCache = getMealDBLookupCache();
    const parsed = data.meals.slice(0, 20).map((m: any) => {
      const r = parseMealDBRecipe(m);
      if (m.idMeal) lookupCache[String(m.idMeal)] = r;
      return r;
    });
    saveMealDBLookupCache(lookupCache);
    return parsed;
  } catch {
    return [];
  }
};

const fetchTheMealDBByFilter = async (filterType: 'c' | 'a', value: string): Promise<Recipe[]> => {
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/filter.php?${filterType}=${encodeURIComponent(value)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || !Array.isArray(data.meals)) return [];

    const lookupCache = getMealDBLookupCache();
    const topSummaries = data.meals.slice(0, 12);
    const hydrated = await Promise.all(
      topSummaries.map((summary: any) => lookupMealDBById(String(summary.idMeal), lookupCache))
    );
    saveMealDBLookupCache(lookupCache);
    return hydrated.filter((r): r is Recipe => r !== null);
  } catch {
    return [];
  }
};

// ============================================================================
// 2. DUMMYJSON RECIPES ADAPTER (100% Free, Keyless Global CDN Catalog)
// ============================================================================

let memoryDummyJsonCatalog: Recipe[] | null = null;

const parseDummyJsonRecipe = (item: any): Recipe => {
  const rawIngredients: string[] = Array.isArray(item.ingredients) ? item.ingredients : [];
  const ingredients: Ingredient[] = rawIngredients.map((line, idx) => {
    const parsed = parseRawIngredientLine(String(line));
    return {
      id: `djson-ing-${item.id}-${idx}`,
      name: parsed.name,
      amount: parsed.amount,
      unit: parsed.unit,
      category: parsed.category
    };
  });

  const instructions: string[] = Array.isArray(item.instructions)
    ? item.instructions.map((s: any) => String(s).trim()).filter(Boolean)
    : [];

  const mealTypes: string[] = Array.isArray(item.mealType) ? item.mealType : [];
  const primaryCategory = mealTypes[0] || item.cuisine || 'Dinner';
  const area = String(item.cuisine || 'International');
  const rawTags: string[] = Array.isArray(item.tags) ? item.tags.map((t: any) => String(t)) : [];

  return {
    id: `djson-${item.id}`,
    title: String(item.name || 'Delicious Recipe'),
    category: String(primaryCategory),
    area,
    thumbnail: String(
      item.image ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
    ),
    prepTimeMinutes: typeof item.prepTimeMinutes === 'number' ? item.prepTimeMinutes : 15,
    cookTimeMinutes: typeof item.cookTimeMinutes === 'number' ? item.cookTimeMinutes : 20,
    servings: typeof item.servings === 'number' && item.servings > 0 ? item.servings : 4,
    caloriesPerServing: typeof item.caloriesPerServing === 'number' ? item.caloriesPerServing : 450,
    estimatedCostPerServing: 3.40,
    ingredients,
    instructions,
    tags: ['Global Kitchen', area, ...rawTags.slice(0, 3)].filter(Boolean)
  };
};

const getDummyJsonCatalog = async (): Promise<Recipe[]> => {
  if (memoryDummyJsonCatalog && memoryDummyJsonCatalog.length > 0) {
    return memoryDummyJsonCatalog;
  }

  try {
    const cachedRaw = localStorage.getItem(DUMMYJSON_CACHE_KEY);
    if (cachedRaw) {
      const parsedCache = JSON.parse(cachedRaw) as CacheEntry<Recipe[]>;
      if (
        parsedCache &&
        Date.now() - parsedCache.timestamp < CACHE_TTL_MS &&
        Array.isArray(parsedCache.data) &&
        parsedCache.data.length > 0
      ) {
        memoryDummyJsonCatalog = parsedCache.data;
        return parsedCache.data;
      }
    }
  } catch {
    // Ignore cache read error
  }

  try {
    const res = await fetch('https://dummyjson.com/recipes?limit=50');
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || !Array.isArray(data.recipes)) return [];

    const parsed = data.recipes.map(parseDummyJsonRecipe);
    memoryDummyJsonCatalog = parsed;
    try {
      localStorage.setItem(
        DUMMYJSON_CACHE_KEY,
        JSON.stringify({ timestamp: Date.now(), data: parsed })
      );
    } catch {
      // Ignore storage quota error
    }
    return parsed;
  } catch {
    return [];
  }
};

// ============================================================================
// 3. TASTY RAPIDAPI ADAPTER (Existing Source, Protected by 24h Cache)
// ============================================================================

const parseTastyRecipe = (item: any): Recipe => {
  const ingredients: Ingredient[] = [];

  if (item.sections && Array.isArray(item.sections)) {
    item.sections.forEach((section: any) => {
      if (section.components && Array.isArray(section.components)) {
        section.components.forEach((comp: any, idx: number) => {
          let ingName = 'Ingredient';
          if (typeof comp.ingredient === 'object' && comp.ingredient !== null && comp.ingredient.name) {
            ingName = String(comp.ingredient.name);
          } else if (comp.raw_text) {
            ingName = String(comp.raw_text);
          }

          let amount = 1;
          let unit = 'item';

          if (comp.measurements && Array.isArray(comp.measurements) && comp.measurements.length > 0) {
            const m = comp.measurements[0];
            if (m && m.quantity !== undefined && m.quantity !== null) {
              if (typeof m.quantity === 'number') {
                amount = m.quantity;
              } else if (typeof m.quantity === 'string') {
                if (m.quantity.includes('/')) {
                  const parts = m.quantity.split('/');
                  const num = parseFloat(parts[0]);
                  const den = parseFloat(parts[1]);
                  if (!isNaN(num) && !isNaN(den) && den !== 0) {
                    amount = num / den;
                  }
                } else {
                  const parsed = parseFloat(m.quantity);
                  if (!isNaN(parsed)) amount = parsed;
                }
              }
            }

            if (m && m.unit) {
              if (typeof m.unit === 'string') {
                unit = m.unit;
              } else if (typeof m.unit === 'object' && m.unit !== null) {
                unit = m.unit.name || m.unit.display_singular || m.unit.abbreviation || 'unit';
              }
            }
          }

          const normalized = normalizeIngredientName(ingName);

          ingredients.push({
            id: `tasty-ing-${item.id || Date.now()}-${idx}`,
            name: normalized || String(ingName),
            amount: isNaN(amount) ? 1 : Math.round(amount * 100) / 100,
            unit: String(unit || 'item'),
            category: categorizeIngredient(normalized || ingName)
          });
        });
      }
    });
  }

  let rawInstructionsList: any[] = [];
  if (item.instructions && Array.isArray(item.instructions) && item.instructions.length > 0) {
    rawInstructionsList = item.instructions;
  } else if (item.recipes && Array.isArray(item.recipes) && item.recipes[0] && item.recipes[0].instructions) {
    rawInstructionsList = item.recipes[0].instructions;
  }

  let instructions: string[] = rawInstructionsList
    .map((inst: any) => {
      if (typeof inst === 'string') return inst.trim();
      if (typeof inst === 'object' && inst !== null) {
        return String(inst.display_text || inst.text || inst.description || inst.step || '').trim();
      }
      return '';
    })
    .filter((step): step is string => Boolean(step) && String(step).length > 0);

  if (instructions.length === 0) {
    const titleName = String(item.name || 'Recipe');
    instructions = [
      `Prepare and measure all listed ingredients for ${titleName}.`,
      `In a large pan or mixing bowl, combine ingredients according to cooking sequence.`,
      `Cook over medium heat until fully cooked and seasoned to taste.`,
      `Serve hot and enjoy!`
    ];
  }

  let category = 'Dinner';
  let area = 'International';

  if (item.tags && Array.isArray(item.tags)) {
    const cuisineTag = item.tags.find((t: any) => t && t.type === 'cuisine');
    if (cuisineTag && cuisineTag.display_name) area = String(cuisineTag.display_name);

    const categoryTag = item.tags.find((t: any) => t && (t.type === 'meal' || t.type === 'dish_type'));
    if (categoryTag && categoryTag.display_name) category = String(categoryTag.display_name);
  }

  const prepTime = typeof item.prep_time_minutes === 'number' && !isNaN(item.prep_time_minutes) ? item.prep_time_minutes : 15;
  const cookTime = typeof item.cook_time_minutes === 'number' && !isNaN(item.cook_time_minutes) ? item.cook_time_minutes : 20;
  const servings = typeof item.num_servings === 'number' && !isNaN(item.num_servings) && item.num_servings > 0 ? item.num_servings : 4;

  let estimatedCost = 3.50;
  if (item.price && typeof item.price.total === 'number' && item.price.total > 0) {
    estimatedCost = parseFloat((item.price.total / 100 / servings).toFixed(2));
  }
  if (isNaN(estimatedCost) || estimatedCost <= 0) estimatedCost = 3.50;

  const extraTags =
    item.tags && Array.isArray(item.tags)
      ? item.tags.slice(0, 3).map((t: any) => String(t.display_name || t))
      : [];

  return {
    id: `tasty-${item.id || Date.now()}`,
    title: String(item.name || 'Delicious Recipe'),
    category: String(category),
    area: String(area),
    thumbnail: String(
      item.thumbnail_url ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
    ),
    prepTimeMinutes: prepTime,
    cookTimeMinutes: cookTime,
    servings,
    caloriesPerServing:
      item.nutrition && typeof item.nutrition.calories === 'number' && !isNaN(item.nutrition.calories)
        ? item.nutrition.calories
        : 450,
    estimatedCostPerServing: estimatedCost,
    ingredients,
    instructions,
    tags: ['Tasty', ...extraTags],
    sourceUrl: item.canonical_id && item.slug ? `https://tasty.co/recipe/${item.slug}` : undefined
  };
};

const fetchTastySearch = async (searchTerm: string): Promise<Recipe[]> => {
  try {
    const url = `https://tasty.p.rapidapi.com/recipes/list?from=0&size=25&q=${encodeURIComponent(searchTerm)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'x-rapidapi-host': RAPID_API_HOST,
        'x-rapidapi-key': RAPID_API_KEY
      }
    });
    if (!response.ok) return [];
    const data = await response.json();
    if (!data.results || !Array.isArray(data.results)) return [];
    return data.results.filter((item: any) => item && item.name).map(parseTastyRecipe);
  } catch {
    return [];
  }
};

// ============================================================================
// 4. DEDUPLICATION & MULTI-SOURCE AGGREGATOR
// ============================================================================

const deduplicateRecipes = (lists: Recipe[][]): Recipe[] => {
  const seenTitles = new Set<string>();
  const combined: Recipe[] = [];

  for (const list of lists) {
    for (const recipe of list) {
      const key = recipe.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!key || seenTitles.has(key)) continue;
      seenTitles.add(key);
      combined.push(recipe);
    }
  }
  return combined;
};

const filterCatalogByQuery = (catalog: Recipe[], query: string): Recipe[] => {
  const q = query.toLowerCase().trim();
  if (!q || q === 'dinner' || q === 'all') return catalog;

  return catalog.filter(r => {
    if (r.title.toLowerCase().includes(q)) return true;
    if (r.category.toLowerCase().includes(q)) return true;
    if (r.area && r.area.toLowerCase().includes(q)) return true;
    if (r.tags && r.tags.some(t => t.toLowerCase().includes(q))) return true;
    if (r.ingredients.some(i => i.name.toLowerCase().includes(q))) return true;
    return false;
  });
};

export const searchRecipesOnline = async (query: string): Promise<Recipe[]> => {
  const searchTerm = (query || 'dinner').trim();
  const cacheKey = `search:${searchTerm.toLowerCase()}`;

  const cached = getCachedQuery(cacheKey);
  if (cached) return cached;

  const isDefaultBrowse = searchTerm.toLowerCase() === 'dinner';

  const [mealDbRes, dummyRes, tastyRes] = await Promise.allSettled([
    isDefaultBrowse ? searchTheMealDB('chicken') : searchTheMealDB(searchTerm),
    getDummyJsonCatalog(),
    fetchTastySearch(searchTerm)
  ]);

  const mealDbList = mealDbRes.status === 'fulfilled' ? mealDbRes.value : [];
  const dummyCatalog = dummyRes.status === 'fulfilled' ? dummyRes.value : [];
  const dummyFiltered = filterCatalogByQuery(dummyCatalog, searchTerm);
  const tastyList = tastyRes.status === 'fulfilled' ? tastyRes.value : [];
  const fallbackFiltered = filterCatalogByQuery(FALLBACK_RECIPES, searchTerm);

  const merged = deduplicateRecipes([
    mealDbList,
    dummyFiltered,
    tastyList,
    fallbackFiltered
  ]);

  const finalResults = merged.length > 0 ? merged : FALLBACK_RECIPES;
  if (merged.length > 0) {
    setCachedQuery(cacheKey, finalResults);
  }
  return finalResults;
};

export const fetchRecipesByCategory = async (categoryOrArea: string): Promise<Recipe[]> => {
  if (categoryOrArea === 'All') return searchRecipesOnline('dinner');

  const cacheKey = `cat:${categoryOrArea.toLowerCase()}`;
  const cached = getCachedQuery(cacheKey);
  if (cached) return cached;

  const mealDbAreaMap: Record<string, string> = {
    Mexican: 'Mexican',
    Italian: 'Italian',
    Asian: 'Chinese'
  };

  const mealDbCategoryMap: Record<string, string> = {
    Seafood: 'Seafood',
    Chicken: 'Chicken',
    Beef: 'Beef',
    Pasta: 'Pasta',
    Breakfast: 'Breakfast'
  };

  const mealDbPromise = (async (): Promise<Recipe[]> => {
    if (mealDbAreaMap[categoryOrArea]) {
      const primary = await fetchTheMealDBByFilter('a', mealDbAreaMap[categoryOrArea]);
      if (categoryOrArea === 'Asian') {
        const japanese = await fetchTheMealDBByFilter('a', 'Japanese');
        return [...primary, ...japanese];
      }
      return primary;
    }
    if (mealDbCategoryMap[categoryOrArea]) {
      return fetchTheMealDBByFilter('c', mealDbCategoryMap[categoryOrArea]);
    }
    if (categoryOrArea === 'Under 30 Mins') {
      const quickSearch = await searchTheMealDB('pasta');
      return quickSearch.filter(r => r.prepTimeMinutes + r.cookTimeMinutes <= 35);
    }
    return searchTheMealDB(categoryOrArea);
  })();

  const [mealDbRes, dummyRes] = await Promise.allSettled([
    mealDbPromise,
    getDummyJsonCatalog()
  ]);

  const mealDbList = mealDbRes.status === 'fulfilled' ? mealDbRes.value : [];
  const dummyCatalog = dummyRes.status === 'fulfilled' ? dummyRes.value : [];

  const filterByCategoryRule = (list: Recipe[]) =>
    list.filter(r => {
      if (categoryOrArea === 'Under 30 Mins') {
        return (r.prepTimeMinutes || 15) + (r.cookTimeMinutes || 20) <= 30;
      }
      if (categoryOrArea === 'Asian') {
        return /asian|chinese|japanese|thai|korean|indian|vietnamese/i.test(
          `${r.area || ''} ${r.category} ${(r.tags || []).join(' ')}`
        );
      }
      return (
        r.category.toLowerCase() === categoryOrArea.toLowerCase() ||
        r.area?.toLowerCase() === categoryOrArea.toLowerCase() ||
        r.tags?.some(t => t.toLowerCase() === categoryOrArea.toLowerCase()) ||
        r.title.toLowerCase().includes(categoryOrArea.toLowerCase())
      );
    });

  const dummyFiltered = filterByCategoryRule(dummyCatalog);
  const fallbackFiltered = filterByCategoryRule(FALLBACK_RECIPES);

  const merged = deduplicateRecipes([mealDbList, dummyFiltered, fallbackFiltered]);
  if (merged.length > 0) {
    setCachedQuery(cacheKey, merged);
    return merged;
  }

  return searchRecipesOnline(categoryOrArea);
};

// ============================================================================
// 5. UNIVERSAL WEB URL RECIPE IMPORTER (Schema.org JSON-LD + Fallback Parser)
// ============================================================================

const parseIsoDurationMinutes = (iso: unknown, fallback: number): number => {
  if (typeof iso === 'number' && !isNaN(iso)) return iso;
  if (typeof iso !== 'string' || !iso.trim()) return fallback;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) {
    const numMatch = iso.match(/(\d+)/);
    return numMatch ? parseInt(numMatch[1], 10) : fallback;
  }
  const hours = match[1] ? parseInt(match[1], 10) : 0;
  const mins = match[2] ? parseInt(match[2], 10) : 0;
  const total = hours * 60 + mins;
  return total > 0 ? total : fallback;
};

const findRecipeNodeInJsonLd = (node: any): any | null => {
  if (!node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNodeInJsonLd(item);
      if (found) return found;
    }
    return null;
  }

  const typeVal = node['@type'];
  if (
    typeVal === 'Recipe' ||
    (Array.isArray(typeVal) && typeVal.some((t: any) => String(t).toLowerCase() === 'recipe'))
  ) {
    return node;
  }

  if (Array.isArray(node['@graph'])) {
    return findRecipeNodeInJsonLd(node['@graph']);
  }

  return null;
};

const fetchHtmlWithCorsFallback = async (targetUrl: string): Promise<string> => {
  const attempts = [
    targetUrl,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`
  ];

  for (const attemptUrl of attempts) {
    try {
      const res = await fetch(attemptUrl);
      if (res.ok) {
        const text = await res.text();
        if (text && text.includes('<')) return text;
      }
    } catch {
      // Try next proxy
    }
  }

  throw new Error('Could not fetch the recipe webpage. Please check the URL or your internet connection.');
};

export const importRecipeFromUrl = async (rawUrl: string): Promise<Recipe> => {
  const url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('Please enter a valid web address starting with http:// or https://');
  }

  const html = await fetchHtmlWithCorsFallback(url);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // 1. Search all <script type="application/ld+json"> blocks for a Schema.org Recipe object
  const scriptNodes = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  let recipeJsonLd: any | null = null;

  for (const script of scriptNodes) {
    try {
      const rawJson = script.textContent?.trim();
      if (!rawJson) continue;
      const parsed = JSON.parse(rawJson);
      const candidate = findRecipeNodeInJsonLd(parsed);
      if (candidate) {
        recipeJsonLd = candidate;
        break;
      }
    } catch {
      // Continue scanning other JSON-LD blocks
    }
  }

  if (recipeJsonLd) {
    const title = String(recipeJsonLd.name || doc.title || 'Imported Web Recipe').trim();

    let thumbnail =
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';
    if (typeof recipeJsonLd.image === 'string') {
      thumbnail = recipeJsonLd.image;
    } else if (Array.isArray(recipeJsonLd.image) && recipeJsonLd.image.length > 0) {
      const firstImg = recipeJsonLd.image[0];
      thumbnail = typeof firstImg === 'string' ? firstImg : String(firstImg?.url || thumbnail);
    } else if (recipeJsonLd.image && typeof recipeJsonLd.image.url === 'string') {
      thumbnail = recipeJsonLd.image.url;
    }

    const prepTimeMinutes = parseIsoDurationMinutes(recipeJsonLd.prepTime, 15);
    const cookTimeMinutes = parseIsoDurationMinutes(recipeJsonLd.cookTime || recipeJsonLd.totalTime, 20);

    let servings = 4;
    if (recipeJsonLd.recipeYield) {
      const yieldStr = Array.isArray(recipeJsonLd.recipeYield)
        ? String(recipeJsonLd.recipeYield[0])
        : String(recipeJsonLd.recipeYield);
      const yieldMatch = yieldStr.match(/(\d+)/);
      if (yieldMatch) servings = Math.max(1, parseInt(yieldMatch[1], 10));
    }

    const rawIngredients: string[] = Array.isArray(recipeJsonLd.recipeIngredient)
      ? recipeJsonLd.recipeIngredient.map((i: any) => String(i))
      : [];

    const ingredients: Ingredient[] = rawIngredients
      .filter(line => line.trim().length > 0)
      .map((line, idx) => {
        const parsed = parseRawIngredientLine(line);
        return {
          id: `url-ing-${Date.now()}-${idx}`,
          name: parsed.name,
          amount: parsed.amount,
          unit: parsed.unit,
          category: parsed.category
        };
      });

    let instructions: string[] = [];
    const rawInst = recipeJsonLd.recipeInstructions;
    if (typeof rawInst === 'string') {
      instructions = splitMealDBInstructions(rawInst, title);
    } else if (Array.isArray(rawInst)) {
      rawInst.forEach((stepObj: any) => {
        if (typeof stepObj === 'string') {
          instructions.push(stepObj.trim());
        } else if (stepObj && typeof stepObj === 'object') {
          if (stepObj.text) {
            instructions.push(String(stepObj.text).trim());
          } else if (Array.isArray(stepObj.itemListElement)) {
            stepObj.itemListElement.forEach((sub: any) => {
              if (sub && sub.text) instructions.push(String(sub.text).trim());
            });
          }
        }
      });
    }

    instructions = instructions
      .map(s => s.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean);

    const category = Array.isArray(recipeJsonLd.recipeCategory)
      ? String(recipeJsonLd.recipeCategory[0] || 'Dinner')
      : String(recipeJsonLd.recipeCategory || 'Dinner');

    const area = Array.isArray(recipeJsonLd.recipeCuisine)
      ? String(recipeJsonLd.recipeCuisine[0] || '')
      : String(recipeJsonLd.recipeCuisine || '');

    return {
      id: `imported-${Date.now()}`,
      title,
      category,
      area: area || undefined,
      thumbnail,
      prepTimeMinutes,
      cookTimeMinutes,
      servings,
      estimatedCostPerServing: 3.50,
      ingredients,
      instructions:
        instructions.length > 0
          ? instructions
          : [`Follow preparation steps at ${url}`],
      tags: ['Web Import', category, area].filter(Boolean),
      sourceUrl: url,
      isCustomRecipe: true
    };
  }

  // Fallback: Extract OpenGraph title & image so user can still import and edit
  const ogTitle =
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    doc.title ||
    'Imported Web Recipe';
  const ogImage =
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';

  return {
    id: `imported-${Date.now()}`,
    title: ogTitle.trim(),
    category: 'Dinner',
    thumbnail: ogImage,
    prepTimeMinutes: 15,
    cookTimeMinutes: 20,
    servings: 4,
    estimatedCostPerServing: 3.50,
    ingredients: [],
    instructions: [`Imported from ${url}. Add or customize ingredients and steps as needed.`],
    tags: ['Web Import'],
    sourceUrl: url,
    isCustomRecipe: true
  };
};
