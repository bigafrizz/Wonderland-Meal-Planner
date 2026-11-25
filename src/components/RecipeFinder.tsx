import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Recipe, MealType, PantryCategory, Ingredient } from '../types';
import { searchRecipesOnline, fetchRecipesByCategory, importRecipeFromUrl, FALLBACK_RECIPES } from '../services/recipeApi';
import { categorizeIngredient, normalizeIngredientName } from '../utils/ingredientUtils';
import { formatFriendlyDate } from '../utils/dateUtils';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { 
  Search, 
  Sparkles, 
  Clock, 
  ChefHat, 
  PlusCircle, 
  Check, 
  Loader2,
  Plus,
  Trash2,
  Bookmark,
  X,
  Globe,
  Package,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowLeft
} from 'lucide-react';

export const RecipeFinder: React.FC = () => {
  const { 
    setSelectedRecipeModal, 
    addMealToPlan, 
    payPeriod, 
    dayPlans, 
    selectedDayIndex,
    setSelectedDayIndex,
    selectedMealType,
    setSelectedMealType,
    setActiveTab,
    customRecipes,
    addCustomRecipe,
    deleteCustomRecipe,
    pantry
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [recipes, setRecipes] = useState<Recipe[]>(FALLBACK_RECIPES);
  const [isLoading, setIsLoading] = useState(false);

  // Meal assign dialog target
  const [assigningRecipe, setAssigningRecipe] = useState<Recipe | null>(null);
  const [targetDay, setTargetDay] = useState<number>(selectedDayIndex);
  const [targetMealType, setTargetMealType] = useState<MealType>('dinner');
  const [targetServings, setTargetServings] = useState<number | ''>(payPeriod.householdSize || 4);
  const [justAddedToast, setJustAddedToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create Custom Recipe Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Dinner');
  const [newServings, setNewServings] = useState<number | ''>(payPeriod.householdSize || 4);
  const [newPrepTime, setNewPrepTime] = useState<number | ''>(15);
  const [newCookTime, setNewCookTime] = useState<number | ''>(20);
  const [newInstructions, setNewInstructions] = useState('');
  const [newThumbnail, setNewThumbnail] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newIngredients, setNewIngredients] = useState<{ name: string; amount: number | ''; unit: string; category: PantryCategory }[]>([
    { name: '', amount: 1, unit: 'unit', category: 'Pantry & Canned' }
  ]);

  // Web URL Recipe Importer Modal state
  const [showUrlImportModal, setShowUrlImportModal] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [importUrlError, setImportUrlError] = useState<string | null>(null);

  const closeAssignModal = useCallback(() => setAssigningRecipe(null), []);
  const closeCreateModal = useCallback(() => setShowCreateModal(false), []);
  const closeUrlImportModal = useCallback(() => {
    setShowUrlImportModal(false);
    setImportUrlError(null);
  }, []);

  useAndroidBackClose(Boolean(assigningRecipe), closeAssignModal);
  useAndroidBackClose(showCreateModal, closeCreateModal);
  useAndroidBackClose(showUrlImportModal, closeUrlImportModal);

  // Build normalized set of in-stock pantry item names for Pantry Match badges
  const stockedPantryNames = useMemo(() => {
    return pantry
      .filter(p => p.quantity > 0 && p.name.trim().length > 0)
      .map(p => (normalizeIngredientName(p.name) || p.name).toLowerCase().trim());
  }, [pantry]);

  const getPantryMatch = useCallback((recipe: Recipe) => {
    const totalCount = recipe.ingredients?.length || 0;
    if (totalCount === 0 || stockedPantryNames.length === 0) {
      return { matchedCount: 0, totalCount, ratio: 0 };
    }
    let matchedCount = 0;
    for (const ing of recipe.ingredients) {
      const normIng = (normalizeIngredientName(ing.name) || ing.name).toLowerCase().trim();
      if (!normIng) continue;
      const isInPantry = stockedPantryNames.some(pName =>
        pName === normIng ||
        (pName.length >= 3 && normIng.includes(pName)) ||
        (normIng.length >= 3 && pName.includes(normIng))
      );
      if (isInPantry) matchedCount++;
    }
    return {
      matchedCount,
      totalCount,
      ratio: matchedCount / totalCount
    };
  }, [stockedPantryNames]);

  const categories = [
    'All',
    'My Saved Recipes',
    'Cook With What I Have',
    'Mexican',
    'Italian',
    'Asian',
    'Under 30 Mins',
    'Seafood',
    'Chicken',
    'Beef',
    'Pasta',
    'Breakfast'
  ];

  useEffect(() => {
    const loadRecipes = async () => {
      setIsLoading(true);
      try {
        if (selectedCategory === 'My Saved Recipes') {
          setRecipes(customRecipes);
        } else if (selectedCategory === 'Cook With What I Have') {
          const onlineResults = await searchRecipesOnline(searchQuery.trim() || 'dinner');
          const combined = [...customRecipes, ...onlineResults];
          const seen = new Set<string>();
          const unique = combined.filter(r => {
            const key = r.title.toLowerCase().trim();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          unique.sort((a, b) => {
            const matchA = getPantryMatch(a);
            const matchB = getPantryMatch(b);
            if (matchB.ratio !== matchA.ratio) return matchB.ratio - matchA.ratio;
            return matchB.matchedCount - matchA.matchedCount;
          });
          setRecipes(unique);
        } else if (selectedCategory !== 'All') {
          const results = await fetchRecipesByCategory(selectedCategory);
          setRecipes(results);
        } else if (searchQuery.trim() !== '') {
          const results = await searchRecipesOnline(searchQuery);
          setRecipes(results);
        } else {
          const results = await searchRecipesOnline('dinner');
          setRecipes(results);
        }
      } catch (err) {
        console.error('Error fetching recipes:', err);
        setRecipes(FALLBACK_RECIPES);
      } finally {
        setIsLoading(false);
      }
    };

    const timer = setTimeout(() => {
      loadRecipes();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategory, customRecipes, getPantryMatch]);

  const activeDay = dayPlans[selectedDayIndex] || dayPlans[0];
  const nextOpenDinnerDay = useMemo(() => {
    return (
      dayPlans.find((d, idx) => idx > selectedDayIndex && d.meals.dinner.length === 0) ||
      dayPlans.find((d, idx) => idx !== selectedDayIndex && d.meals.dinner.length === 0) ||
      null
    );
  }, [dayPlans, selectedDayIndex]);

  const handleQuickAddMeal = (recipe: Recipe) => {
    const defaultServings = payPeriod.householdSize || 4;
    addMealToPlan(selectedDayIndex, selectedMealType, recipe, defaultServings);
    const dayLabel = activeDay ? `Day ${selectedDayIndex + 1} (${activeDay.dayOfWeek})` : `Day ${selectedDayIndex + 1}`;
    setJustAddedToast(`Added "${recipe.title}" to ${dayLabel} ${selectedMealType}!`);
    setTimeout(() => setJustAddedToast(null), 4500);
  };

  const handleConfirmAddMeal = () => {
    if (!assigningRecipe) return;
    const finalServings = typeof targetServings === 'number' && targetServings > 0 ? targetServings : (payPeriod.householdSize || 4);
    addMealToPlan(targetDay, targetMealType, assigningRecipe, finalServings);
    setSelectedDayIndex(targetDay);
    setSelectedMealType(targetMealType);
    
    setJustAddedToast(`Added "${assigningRecipe.title}" to Day ${targetDay + 1} (${targetMealType})`);
    setTimeout(() => setJustAddedToast(null), 4500);
    
    setAssigningRecipe(null);
  };

  const handleAddIngredientRow = () => {
    setNewIngredients(prev => [...prev, { name: '', amount: 1, unit: 'unit', category: 'Pantry & Canned' }]);
  };

  const handleRemoveIngredientRow = (index: number) => {
    setNewIngredients(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleIngredientChange = (index: number, field: string, value: string | number) => {
    setNewIngredients(prev => prev.map((item, idx) => {
      if (idx !== index) return item;
      const updated = { ...item, [field]: value };
      if (field === 'name' && typeof value === 'string') {
        const norm = normalizeIngredientName(value);
        updated.category = categorizeIngredient(norm || value);
      }
      return updated;
    }));
  };

  const resetCreateForm = () => {
    setNewTitle('');
    setNewCategory('Dinner');
    setNewServings(payPeriod.householdSize || 4);
    setNewPrepTime(15);
    setNewCookTime(20);
    setNewInstructions('');
    setNewThumbnail('');
    setNewSourceUrl('');
    setNewIngredients([{ name: '', amount: 1, unit: 'unit', category: 'Pantry & Canned' }]);
  };

  const handleImportUrlSubmit = async (mode: 'review' | 'save') => {
    if (!importUrl.trim()) return;
    setIsImportingUrl(true);
    setImportUrlError(null);

    try {
      const extracted = await importRecipeFromUrl(importUrl.trim());

      if (mode === 'save') {
        addCustomRecipe({
          title: extracted.title,
          category: extracted.category || 'Dinner',
          area: extracted.area,
          thumbnail: extracted.thumbnail,
          prepTimeMinutes: extracted.prepTimeMinutes || 15,
          cookTimeMinutes: extracted.cookTimeMinutes || 20,
          servings: extracted.servings || payPeriod.householdSize || 4,
          caloriesPerServing: extracted.caloriesPerServing,
          estimatedCostPerServing: extracted.estimatedCostPerServing || 3.50,
          instructions: extracted.instructions,
          ingredients: extracted.ingredients,
          tags: ['Web Import', extracted.category || 'Dinner'],
          sourceUrl: extracted.sourceUrl
        });
        setImportUrl('');
        setShowUrlImportModal(false);
        setSelectedCategory('My Saved Recipes');
        setJustAddedToast(`Imported & saved "${extracted.title}"!`);
        setTimeout(() => setJustAddedToast(null), 4000);
      } else {
        // Populate the Custom Recipe Editor so user can inspect/tweak before saving
        setNewTitle(extracted.title);
        setNewCategory(extracted.category || 'Dinner');
        setNewServings(extracted.servings || payPeriod.householdSize || 4);
        setNewPrepTime(extracted.prepTimeMinutes || 15);
        setNewCookTime(extracted.cookTimeMinutes || 20);
        setNewInstructions((extracted.instructions || []).join('\n'));
        setNewThumbnail(extracted.thumbnail || '');
        setNewSourceUrl(extracted.sourceUrl || importUrl.trim());
        setNewIngredients(
          extracted.ingredients && extracted.ingredients.length > 0
            ? extracted.ingredients.map(i => ({
                name: i.name,
                amount: i.amount,
                unit: i.unit || 'unit',
                category: i.category || categorizeIngredient(i.name)
              }))
            : [{ name: '', amount: 1, unit: 'unit', category: 'Pantry & Canned' }]
        );
        setImportUrl('');
        setShowUrlImportModal(false);
        setShowCreateModal(true);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to extract recipe from that URL.';
      setImportUrlError(message);
    } finally {
      setIsImportingUrl(false);
    }
  };

  const handleSaveCustomRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const parsedIngredients: Ingredient[] = newIngredients
      .filter(i => i.name.trim().length > 0)
      .map((i, idx) => ({
        id: `ing-${Date.now()}-${idx}`,
        name: normalizeIngredientName(i.name.trim()) || i.name.trim(),
        amount: typeof i.amount === 'number' && i.amount > 0 ? i.amount : 1,
        unit: i.unit || 'unit',
        category: i.category || categorizeIngredient(i.name)
      }));

    const parsedInstructions = newInstructions
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    const savedTitle = newTitle.trim();
    addCustomRecipe({
      title: savedTitle,
      category: newCategory,
      thumbnail: newThumbnail.trim() || 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
      prepTimeMinutes: typeof newPrepTime === 'number' ? newPrepTime : 15,
      cookTimeMinutes: typeof newCookTime === 'number' ? newCookTime : 20,
      servings: typeof newServings === 'number' && newServings > 0 ? newServings : (payPeriod.householdSize || 4),
      estimatedCostPerServing: 3.50,
      instructions: parsedInstructions.length > 0 ? parsedInstructions : ['Combine all ingredients and cook to desired doneness.'],
      ingredients: parsedIngredients,
      tags: [newSourceUrl ? 'Web Import' : 'Custom Recipe', newCategory],
      sourceUrl: newSourceUrl || undefined
    });

    resetCreateForm();
    setShowCreateModal(false);
    setSelectedCategory('My Saved Recipes');
    setJustAddedToast(`Saved custom recipe "${savedTitle}"!`);
    setTimeout(() => setJustAddedToast(null), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      
      {/* Toast Notification with Quick Navigation Actions */}
      {justAddedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 backdrop-blur-md text-white font-semibold px-4 py-3 rounded-2xl shadow-2xl flex flex-wrap items-center gap-3 border-2 border-violet-500/60 animate-fadeIn">
          <div className="flex items-center space-x-2">
            <Check className="w-5 h-5 bg-emerald-500 text-slate-950 rounded-full p-0.5 flex-shrink-0" />
            <span className="text-xs md:text-sm">{justAddedToast}</span>
          </div>
          <div className="flex items-center gap-2">
            {nextOpenDinnerDay && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDayIndex(nextOpenDinnerDay.dayIndex);
                  setSelectedMealType('dinner');
                  setJustAddedToast(null);
                }}
                className="px-3 py-1.5 min-h-[36px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                Next Open: Day {nextOpenDinnerDay.dayIndex + 1} ({nextOpenDinnerDay.dayOfWeek}) →
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setJustAddedToast(null);
                setActiveTab('planner');
              }}
              className="px-3 py-1.5 min-h-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 text-xs font-bold transition-colors whitespace-nowrap"
            >
              View Plan
            </button>
          </div>
        </div>
      )}

      {/* Header Banner & Multi-Source Online Search Engine */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-amber-400" />
              Recipe Discovery & Web Importer
            </h2>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              1-tap add any recipe directly to your active day below, or import from any recipe website.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('planner')}
              className="px-3.5 py-2.5 min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 font-bold text-xs transition-all flex items-center gap-1.5"
              title="Return to Pay Period Meal Planner"
            >
              <ArrowLeft className="w-4 h-4 text-teal-400" />
              <span>Back to Planner</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setImportUrlError(null);
                setShowUrlImportModal(true);
              }}
              className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-750 text-violet-300 border border-violet-500/40 font-extrabold text-xs shadow-lg transition-all flex items-center gap-2"
              title="Paste any recipe webpage URL to extract ingredients & instructions automatically"
            >
              <Globe className="w-4 h-4 text-amber-400" />
              <span>Import URL</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetCreateForm();
                setShowCreateModal(true);
              }}
              className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Recipe</span>
            </button>
          </div>
        </div>

        {/* 1-Tap Active Planning Target Bar */}
        <div className="bg-slate-950/90 border border-violet-500/30 rounded-2xl p-2.5 md:px-4 md:py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5 px-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Planning For:</span>
            </span>

            {/* Day Stepper & Quick Day Select */}
            <div className="flex items-center bg-slate-900 rounded-xl border border-slate-800 p-0.5">
              <button
                type="button"
                disabled={selectedDayIndex <= 0}
                onClick={() => setSelectedDayIndex(Math.max(0, selectedDayIndex - 1))}
                className="w-8 h-8 rounded-lg hover:bg-slate-800 disabled:opacity-35 text-slate-300 flex items-center justify-center transition-colors"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={selectedDayIndex}
                onChange={(e) => setSelectedDayIndex(parseInt(e.target.value, 10))}
                className="bg-transparent text-xs font-bold text-slate-100 px-2 py-1.5 focus:outline-none cursor-pointer"
              >
                {dayPlans.map((plan, idx) => (
                  <option key={plan.date} value={idx} className="bg-slate-900 text-slate-100">
                    Day {idx + 1}: {plan.dayOfWeek}, {formatFriendlyDate(plan.date, { month: 'short', day: 'numeric' })}{' '}
                    {plan.meals.dinner.length > 0 ? '✓' : '(Open)'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={selectedDayIndex >= dayPlans.length - 1}
                onClick={() => setSelectedDayIndex(Math.min(dayPlans.length - 1, selectedDayIndex + 1))}
                className="w-8 h-8 rounded-lg hover:bg-slate-800 disabled:opacity-35 text-slate-300 flex items-center justify-center transition-colors"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Meal Type Pill Selector */}
            <div className="flex items-center bg-slate-900 rounded-xl border border-slate-800 p-0.5">
              {(['dinner', 'lunch', 'breakfast', 'snack'] as MealType[]).map((mType) => (
                <button
                  key={mType}
                  type="button"
                  onClick={() => setSelectedMealType(mType)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition-colors ${
                    selectedMealType === mType
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mType}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeDay && activeDay.meals[selectedMealType].length > 0 && (
              <span className="text-[11px] text-teal-300 font-medium truncate max-w-[220px]">
                Planned: {activeDay.meals[selectedMealType].map(s => s.recipe ? s.recipe.title : s.customMealName).join(', ')}
              </span>
            )}
            {nextOpenDinnerDay && activeDay && activeDay.meals.dinner.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDayIndex(nextOpenDinnerDay.dayIndex);
                  setSelectedMealType('dinner');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 text-xs font-bold transition-colors whitespace-nowrap"
              >
                Jump to Open Day {nextOpenDinnerDay.dayIndex + 1} →
              </button>
            )}
          </div>
        </div>

        {/* Search Bar Input */}
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search 350+ recipes by dish name, cuisine, or ingredient (e.g. Chicken, Enchiladas, Salmon, Pasta)..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (
                selectedCategory !== 'All' &&
                selectedCategory !== 'My Saved Recipes' &&
                selectedCategory !== 'Cook With What I Have'
              ) {
                setSelectedCategory('All');
              }
            }}
            className="w-full pl-12 pr-10 py-3.5 min-h-[48px] bg-slate-950/80 border border-slate-850 focus:border-violet-500 rounded-2xl text-slate-100 text-sm placeholder-slate-500 focus:outline-none transition-all shadow-inner"
          />
          {isLoading && (
            <Loader2 className="w-5 h-5 text-amber-400 absolute right-4 top-1/2 -translate-y-1/2 animate-spin" />
          )}
        </div>

        {/* Category Filter Badges */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            const isMyRecipes = cat === 'My Saved Recipes';
            const isPantryMatchCat = cat === 'Cook With What I Have';
            return (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isSelected 
                    ? isMyRecipes 
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : isPantryMatchCat
                        ? 'bg-teal-400 text-slate-950 shadow-md shadow-teal-400/20'
                        : 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                    : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-750'
                }`}
              >
                {isMyRecipes && <Bookmark className="w-3.5 h-3.5" />}
                {isPantryMatchCat && <Package className="w-3.5 h-3.5" />}
                {cat}
                {isMyRecipes && customRecipes.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-950/40 text-[10px] text-amber-200">
                    {customRecipes.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Recipes Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className="bg-slate-900 border border-slate-800 rounded-3xl h-80 animate-pulse p-4 space-y-4">
              <div className="bg-slate-800 rounded-2xl h-44 w-full"></div>
              <div className="bg-slate-800 rounded-xl h-5 w-3/4"></div>
              <div className="bg-slate-800 rounded-xl h-4 w-1/2"></div>
            </div>
          ))}
        </div>
      ) : recipes.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <ChefHat className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-200">No recipes found for &ldquo;{searchQuery || selectedCategory}&rdquo;</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Try broadening your search term, importing from a recipe URL, or clicking &ldquo;Create Custom Recipe&rdquo; to add your family&apos;s favorite dish!
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowUrlImportModal(true)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-750 text-violet-300 border border-violet-500/40 font-bold text-xs transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-4 h-4" />
              <span>Import from Web URL</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetCreateForm();
                setShowCreateModal(true);
              }}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-colors"
            >
              + Create Custom Recipe
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipes.map((recipe) => {
            const pantryMatch = getPantryMatch(recipe);
            const sourceBadge = recipe.tags?.[0] && ['TheMealDB', 'Global Kitchen', 'Tasty', 'Chef Catalog', 'Web Import'].includes(recipe.tags[0])
              ? recipe.tags[0]
              : null;
            const isAlreadyInSlot = Boolean(
              activeDay?.meals[selectedMealType]?.some(s => s.recipe?.id === recipe.id)
            );

            return (
              <div 
                key={recipe.id}
                className="bg-slate-900 border border-slate-800 hover:border-violet-500/50 rounded-3xl overflow-hidden shadow-xl transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="relative h-48 overflow-hidden">
                    <img 
                      src={recipe.thumbnail} 
                      alt={recipe.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />

                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pr-12">
                      <span className="px-2.5 py-1 rounded-xl bg-slate-950/80 backdrop-blur-sm border border-slate-700/60 text-[10px] font-bold text-violet-300 uppercase tracking-wider">
                        {recipe.category}
                      </span>
                      {recipe.isCustomRecipe && (
                        <span className="px-2.5 py-1 rounded-xl bg-amber-500/90 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow">
                          {recipe.sourceUrl ? 'Web Import' : 'Custom'}
                        </span>
                      )}
                      {!recipe.isCustomRecipe && sourceBadge && (
                        <span className="px-2 py-1 rounded-xl bg-slate-950/75 backdrop-blur-sm border border-slate-700/50 text-[10px] font-semibold text-slate-300">
                          {sourceBadge}
                        </span>
                      )}
                    </div>

                    {recipe.isCustomRecipe && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirmDeleteId === recipe.id) {
                            deleteCustomRecipe(recipe.id);
                            setConfirmDeleteId(null);
                          } else {
                            setConfirmDeleteId(recipe.id);
                          }
                        }}
                        className={`absolute top-3 right-3 px-2.5 py-2 min-h-[40px] min-w-[40px] rounded-xl transition-colors flex items-center justify-center gap-1 text-xs font-bold ${
                          confirmDeleteId === recipe.id
                            ? 'bg-rose-600 text-white shadow-lg'
                            : 'bg-slate-950/85 hover:bg-rose-600 text-slate-300 hover:text-white'
                        }`}
                        title="Delete custom recipe"
                      >
                        <Trash2 className="w-4 h-4" />
                        {confirmDeleteId === recipe.id && <span>Confirm</span>}
                      </button>
                    )}

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200 font-semibold">
                      <span className="flex items-center gap-1 bg-slate-900/80 px-2 py-0.5 rounded-lg backdrop-blur-sm">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        {(recipe.prepTimeMinutes || 15) + (recipe.cookTimeMinutes || 20)} mins
                      </span>
                      <div className="flex items-center gap-1.5">
                        {pantryMatch.matchedCount > 0 && (
                          <span
                            className="flex items-center gap-1 bg-teal-950/90 border border-teal-500/40 text-teal-300 px-2 py-0.5 rounded-lg backdrop-blur-sm text-[11px] font-bold"
                            title="Ingredients currently in your WONDERLAND MEAL PLANNER"
                          >
                            <Package className="w-3 h-3 text-teal-400" />
                            Have {pantryMatch.matchedCount}/{pantryMatch.totalCount}
                          </span>
                        )}
                        <span className="flex items-center gap-1 bg-slate-900/80 px-2 py-0.5 rounded-lg backdrop-blur-sm font-mono text-amber-400 font-bold">
                          ${((recipe.estimatedCostPerServing || 3.50) * (recipe.servings || payPeriod.householdSize || 4)).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <h3 
                      onClick={() => setSelectedRecipeModal(recipe)}
                      className="text-base font-bold text-white group-hover:text-violet-300 cursor-pointer transition-colors line-clamp-1"
                    >
                      {recipe.title}
                    </h3>

                    <p className="text-xs text-slate-400 line-clamp-2">
                      {recipe.ingredients.map(i => i.name).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0 flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRecipeModal(recipe)}
                    className="py-2.5 px-3.5 min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-bold border border-slate-700 transition-colors"
                  >
                    View
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickAddMeal(recipe)}
                    className={`flex-1 py-2.5 px-3 min-h-[44px] rounded-2xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95 ${
                      isAlreadyInSlot
                        ? 'bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/40'
                        : 'bg-violet-600 hover:bg-violet-500 text-white'
                    }`}
                    title={`1-tap add to Day ${selectedDayIndex + 1} (${activeDay?.dayOfWeek || ''}) ${selectedMealType}`}
                  >
                    {isAlreadyInSlot ? (
                      <>
                        <Check className="w-4 h-4 text-amber-400 flex-shrink-0" />
                        <span className="truncate">In Day {selectedDayIndex + 1} ({activeDay?.dayOfWeek})</span>
                      </>
                    ) : (
                      <>
                        <PlusCircle className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">
                          Add to Day {selectedDayIndex + 1} ({activeDay?.dayOfWeek})
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAssigningRecipe(recipe);
                      setTargetDay(selectedDayIndex);
                      setTargetMealType(selectedMealType);
                      setTargetServings(payPeriod.householdSize || 4);
                    }}
                    className="w-11 h-11 min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-violet-300 border border-slate-700 transition-colors flex items-center justify-center flex-shrink-0"
                    title="Pick a different day, meal slot, or custom servings"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Add Recipe to Day Plan */}
      {assigningRecipe && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                  Assign Recipe to Pay Period Plan
                </span>
                <h3 className="text-xl font-extrabold text-white mt-1">{assigningRecipe.title}</h3>
              </div>
              <button
                type="button"
                onClick={closeAssignModal}
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Target Day in Pay Period Cycle
                </label>
                <select
                  value={targetDay}
                  onChange={(e) => setTargetDay(parseInt(e.target.value))}
                  className="w-full px-3 py-2.5 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-semibold focus:outline-none focus:border-violet-500 text-sm"
                >
                  {dayPlans.map((plan, idx) => (
                    <option key={plan.date} value={idx}>
                      Day {idx + 1}: {plan.dayOfWeek} ({plan.date}) {plan.meals.dinner.length > 0 ? '✓ Meal Planned' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Meal Slot
                </label>
                <select
                  value={targetMealType}
                  onChange={(e) => setTargetMealType(e.target.value as MealType)}
                  className="w-full px-3 py-2.5 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-semibold focus:outline-none focus:border-violet-500 text-sm"
                >
                  <option value="dinner">Dinner (Main Meal Focus)</option>
                  <option value="lunch">Lunch</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="snack">Snack</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Servings (# of People)</span>
                  <span className="text-[11px] text-slate-400 font-normal">Household: {payPeriod.householdSize || 4}</span>
                </label>
                <input 
                  type="number"
                  min="1"
                  max="20"
                  value={targetServings}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTargetServings(val === '' ? '' : parseInt(val, 10));
                  }}
                  placeholder={String(payPeriod.householdSize || 4)}
                  className="w-full px-3 py-2.5 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-slate-100 font-semibold focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={closeAssignModal}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddMeal}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Confirm & Add Meal</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import Recipe from Web URL */}
      {showUrlImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                  Schema.org Recipe Extractor
                </span>
                <h3 className="text-lg font-extrabold text-white flex items-center gap-2 mt-0.5">
                  <Globe className="w-5 h-5 text-amber-400" />
                  Import Recipe from Any Website
                </h3>
              </div>
              <button
                type="button"
                onClick={closeUrlImportModal}
                className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                Paste a recipe link from AllRecipes, Food Network, BudgetBytes, Serious Eats, NYT Cooking, or any food blog. We&apos;ll automatically extract the title, photo, ingredients, and step-by-step instructions.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Recipe Webpage URL
                </label>
                <input
                  type="url"
                  placeholder="https://www.budgetbytes.com/..."
                  value={importUrl}
                  onChange={(e) => {
                    setImportUrl(e.target.value);
                    if (importUrlError) setImportUrlError(null);
                  }}
                  disabled={isImportingUrl}
                  className="w-full px-3.5 py-3 min-h-[46px] bg-slate-950 border border-slate-700 focus:border-violet-500 rounded-xl text-slate-100 text-sm placeholder-slate-500 focus:outline-none"
                />
              </div>

              {importUrlError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                  {importUrlError}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={closeUrlImportModal}
                disabled={isImportingUrl}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isImportingUrl || !importUrl.trim()}
                onClick={() => handleImportUrlSubmit('review')}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-750 text-violet-300 border border-violet-500/40 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {isImportingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChefHat className="w-4 h-4" />}
                <span>Extract &amp; Review</span>
              </button>
              <button
                type="button"
                disabled={isImportingUrl || !importUrl.trim()}
                onClick={() => handleImportUrlSubmit('save')}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md flex items-center gap-1.5 disabled:opacity-50"
              >
                {isImportingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>Quick Import &amp; Save</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Custom Recipe */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-amber-400" />
                {newSourceUrl ? 'Review Imported Web Recipe' : 'Create Custom Family Recipe'}
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            {newSourceUrl && (
              <div className="p-3 rounded-xl bg-emerald-950/50 border border-violet-500/30 flex items-center justify-between gap-2 text-xs text-emerald-200">
                <span className="truncate">
                  Extracted from: <strong className="text-violet-300">{newSourceUrl}</strong>
                </span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 flex-shrink-0">
                  Ready to Save
                </span>
              </div>
            )}

            <form onSubmit={handleSaveCustomRecipe} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Recipe Title *
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. Grandma's Beef Stew"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  >
                    <option value="Dinner">Dinner</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Breakfast">Breakfast</option>
                    <option value="Mexican">Mexican</option>
                    <option value="Italian">Italian</option>
                    <option value="Asian">Asian</option>
                    <option value="Chicken">Chicken</option>
                    <option value="Beef">Beef</option>
                    <option value="Seafood">Seafood</option>
                    <option value="Pasta">Pasta</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Servings (# of People)
                  </label>
                  <input 
                    type="number"
                    min="1"
                    value={newServings}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewServings(val === '' ? '' : parseInt(val, 10));
                    }}
                    placeholder={String(payPeriod.householdSize || 4)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Prep Time (min)
                  </label>
                  <input 
                    type="number"
                    min="0"
                    value={newPrepTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPrepTime(val === '' ? '' : parseInt(val, 10));
                    }}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Cook Time (min)
                  </label>
                  <input 
                    type="number"
                    min="0"
                    value={newCookTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewCookTime(val === '' ? '' : parseInt(val, 10));
                    }}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>
              </div>

              {/* Dynamic Ingredients Section */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    Ingredients List
                  </label>
                  <button
                    type="button"
                    onClick={handleAddIngredientRow}
                    className="text-xs text-slate-300 hover:text-amber-400 font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Add Ingredient
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {newIngredients.map((ing, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input 
                        type="text"
                        placeholder="Ingredient Name (e.g. Ground Beef, Flour Tortillas)"
                        value={ing.name}
                        onChange={(e) => handleIngredientChange(idx, 'name', e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                      />
                      <input 
                        type="number"
                        step="0.1"
                        placeholder="Qty"
                        value={ing.amount}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleIngredientChange(idx, 'amount', val === '' ? '' : parseFloat(val));
                        }}
                        className="w-16 px-2 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                      />
                      <select
                        value={ing.unit}
                        onChange={(e) => handleIngredientChange(idx, 'unit', e.target.value)}
                        className="w-20 px-2 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                      >
                        <option value="unit">unit</option>
                        <option value="lbs">lbs</option>
                        <option value="oz">oz</option>
                        <option value="cups">cups</option>
                        <option value="tbsp">tbsp</option>
                        <option value="tsp">tsp</option>
                        <option value="cloves">cloves</option>
                        <option value="bot">bot</option>
                        <option value="box">box</option>
                      </select>
                      {newIngredients.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredientRow(idx)}
                          className="p-1.5 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Instructions / Prep Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter cooking instructions (one step per line)..."
                  value={newInstructions}
                  onChange={(e) => setNewInstructions(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md"
                >
                  Save Custom Recipe
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
