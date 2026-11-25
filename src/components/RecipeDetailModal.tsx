import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { MealType } from '../types';
import { formatFriendlyDate } from '../utils/dateUtils';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { 
  X, 
  Clock, 
  DollarSign, 
  Flame, 
  ChefHat, 
  Check, 
  PlusCircle, 
  Utensils,
  Sun,
  Minus,
  Plus,
  CheckSquare,
  Square,
  ExternalLink,
  Calendar
} from 'lucide-react';

export const RecipeDetailModal: React.FC = () => {
  const { 
    selectedRecipeModal, 
    setSelectedRecipeModal, 
    dayPlans, 
    addMealToPlan, 
    payPeriod,
    selectedDayIndex,
    selectedMealType
  } = useApp();

  const [targetDay, setTargetDay] = useState<number>(selectedDayIndex);
  const [targetMealType, setTargetMealType] = useState<MealType>(selectedMealType || 'dinner');
  const [targetServings, setTargetServings] = useState<number>(
    selectedRecipeModal?.servings || payPeriod.householdSize || 4
  );
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [addedToast, setAddedToast] = useState(false);

  // Kitchen / Cooking Mode State
  const [cookingMode, setCookingMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<number[]>([]);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const closeRecipeModal = useCallback(() => {
    setSelectedRecipeModal(null);
  }, [setSelectedRecipeModal]);

  useAndroidBackClose(Boolean(selectedRecipeModal), closeRecipeModal);

  // Sync defaults when a new recipe is opened
  useEffect(() => {
    if (selectedRecipeModal) {
      setTargetDay(selectedDayIndex);
      setTargetMealType(selectedMealType || 'dinner');
      setTargetServings(selectedRecipeModal.servings || payPeriod.householdSize || 4);
      setCheckedIngredients([]);
      setCompletedSteps([]);
      setShowDayPicker(false);
    } else {
      setCookingMode(false);
    }
  }, [selectedRecipeModal, selectedDayIndex, selectedMealType, payPeriod.householdSize]);

  // Screen Wake Lock for Kitchen / Cooking Mode on Android tablets
  useEffect(() => {
    if (!selectedRecipeModal || !cookingMode) {
      setWakeLockActive(false);
      return;
    }

    let wakeLockSentinel: WakeLockSentinel | null = null;
    let isCancelled = false;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && navigator.wakeLock) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          if (!isCancelled) {
            setWakeLockActive(true);
          }
          wakeLockSentinel.addEventListener('release', () => {
            if (!isCancelled) setWakeLockActive(false);
          });
        }
      } catch {
        setWakeLockActive(false);
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && cookingMode) {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, [selectedRecipeModal, cookingMode]);

  if (!selectedRecipeModal) return null;

  // Defensive fallbacks to prevent any blank screen or React rendering error
  const title = String(selectedRecipeModal.title || 'Delicious Recipe');
  const category = String(selectedRecipeModal.category || 'Dinner');
  const area = selectedRecipeModal.area ? String(selectedRecipeModal.area) : '';
  const thumbnail = String(selectedRecipeModal.thumbnail || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80');
  const prepTime = typeof selectedRecipeModal.prepTimeMinutes === 'number' && !isNaN(selectedRecipeModal.prepTimeMinutes) ? selectedRecipeModal.prepTimeMinutes : 15;
  const cookTime = typeof selectedRecipeModal.cookTimeMinutes === 'number' && !isNaN(selectedRecipeModal.cookTimeMinutes) ? selectedRecipeModal.cookTimeMinutes : 20;
  const calories = typeof selectedRecipeModal.caloriesPerServing === 'number' && !isNaN(selectedRecipeModal.caloriesPerServing) ? selectedRecipeModal.caloriesPerServing : 450;
  const costNumber = typeof selectedRecipeModal.estimatedCostPerServing === 'number' && !isNaN(selectedRecipeModal.estimatedCostPerServing) ? selectedRecipeModal.estimatedCostPerServing : 3.50;
  const costFormatted = costNumber.toFixed(2);
  const baseServings = typeof selectedRecipeModal.servings === 'number' && selectedRecipeModal.servings > 0 ? selectedRecipeModal.servings : 4;
  const scaleFactor = targetServings / baseServings;

  const ingredients = Array.isArray(selectedRecipeModal.ingredients) ? selectedRecipeModal.ingredients : [];

  const rawInstructions = Array.isArray(selectedRecipeModal.instructions) && selectedRecipeModal.instructions.length > 0 
    ? selectedRecipeModal.instructions.filter(s => Boolean(s) && String(s).trim().length > 0)
    : [];

  const isGenericInstruction = rawInstructions.length === 0 || 
    (rawInstructions.length === 1 && String(rawInstructions[0]).toLowerCase().includes('follow standard recipe preparation'));

  const instructions = !isGenericInstruction 
    ? rawInstructions 
    : [
        `Prepare and measure all listed ingredients for ${title}.`,
        `In a suitable pan or mixing bowl, combine ingredients according to cooking order.`,
        `Cook over medium heat until seasoned to taste and cooked to desired doneness.`,
        `Garnish as desired and serve warm!`
      ];

  const handleAddMeal = () => {
    addMealToPlan(targetDay, targetMealType, selectedRecipeModal, targetServings);
    setAddedToast(true);
    setTimeout(() => {
      setAddedToast(false);
      setShowDayPicker(false);
    }, 2000);
  };

  const toggleIngredientCheck = (idx: number) => {
    setCheckedIngredients(prev =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const toggleStepComplete = (idx: number) => {
    setCompletedSteps(prev =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const formatScaledAmount = (rawAmount: unknown) => {
    const num = typeof rawAmount === 'number' && !isNaN(rawAmount) ? rawAmount : 1;
    const scaled = Math.round(num * scaleFactor * 100) / 100;
    return scaled;
  };

  return (
    <div 
      onClick={closeRecipeModal}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto"
    >
      {/* Modal Container */}
      <div 
        onClick={(e) => e.stopPropagation()}
        className={`bg-slate-900 border border-slate-800 rounded-3xl w-full shadow-2xl overflow-hidden my-auto space-y-0 relative flex flex-col transition-all ${
          cookingMode ? 'max-w-4xl max-h-[94vh]' : 'max-w-3xl max-h-[90vh]'
        }`}
      >
        
        {/* Top Floating Close 'X' Button */}
        <button
          type="button"
          onClick={closeRecipeModal}
          className="absolute top-3 right-3 z-30 w-11 h-11 rounded-full bg-slate-950/90 text-slate-200 hover:text-white hover:bg-rose-600 transition-all border border-slate-700 shadow-xl cursor-pointer flex items-center justify-center"
          title="Close recipe viewer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Image with Gradient Overlay */}
        <div className={`relative bg-slate-800 flex-shrink-0 transition-all ${cookingMode ? 'h-40 md:h-48' : 'h-52 md:h-64'}`}>
          <img 
            src={thumbnail} 
            alt={title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent"></div>

          <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-end justify-between gap-3 pr-12">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-300 text-xs font-bold border border-violet-500/30">
                  {category} {area ? `• ${area}` : ''}
                </span>
                {cookingMode && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/40 flex items-center gap-1">
                    <Sun className="w-3.5 h-3.5" />
                    {wakeLockActive ? 'Kitchen Mode • Screen Awake' : 'Kitchen Mode Active'}
                  </span>
                )}
              </div>
              <h2 className="text-xl md:text-2xl font-extrabold text-white mt-1.5 line-clamp-1">{title}</h2>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => setCookingMode(!cookingMode)}
                className={`px-3.5 py-2.5 min-h-[44px] rounded-2xl font-bold text-xs shadow-lg flex items-center gap-1.5 transition-all border ${
                  cookingMode
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-amber-300 border-amber-500/40'
                }`}
                title="Toggle large-text Kitchen Mode & keep tablet screen awake"
              >
                <ChefHat className="w-4 h-4" />
                <span>{cookingMode ? 'Exit Kitchen Mode' : 'Kitchen Mode'}</span>
              </button>

              <button
                type="button"
                onClick={handleAddMeal}
                className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg flex items-center gap-1.5 transition-all active:scale-95"
                title={`1-tap add to Day ${targetDay + 1} (${dayPlans[targetDay]?.dayOfWeek || ''}) ${targetMealType}`}
              >
                {addedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Day {targetDay + 1}!</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>Add to Day {targetDay + 1} ({dayPlans[targetDay]?.dayOfWeek})</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowDayPicker(!showDayPicker)}
                className={`w-11 h-11 min-h-[44px] rounded-2xl border flex items-center justify-center shadow-lg transition-all ${
                  showDayPicker
                    ? 'bg-violet-500/20 text-violet-300 border-violet-500/50'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
                title="Change target day, meal slot, or servings"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Assign Dropdown Drawer */}
        {showDayPicker && (
          <div className="bg-slate-850 p-4 border-b border-slate-800 space-y-3 animate-fadeIn flex-shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Select Pay Period Day & Meal Slot
              </span>
              {addedToast && (
                <span className="text-xs text-amber-400 font-bold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Added to Day {targetDay + 1}!
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1">Day</label>
                <select 
                  value={targetDay}
                  onChange={(e) => setTargetDay(parseInt(e.target.value))}
                  className="w-full px-3 py-2 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-semibold"
                >
                  {dayPlans.map((d, i) => (
                    <option key={d.date} value={i}>
                      Day {i + 1} - {d.dayOfWeek} ({formatFriendlyDate(d.date, { month: 'short', day: 'numeric' })})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1">Meal Slot</label>
                <select 
                  value={targetMealType}
                  onChange={(e) => setTargetMealType(e.target.value as MealType)}
                  className="w-full px-3 py-2 min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-semibold capitalize"
                >
                  <option value="dinner">Dinner (Default)</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="snack">Snack</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1">Servings</label>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setTargetServings(Math.max(1, targetServings - 1))}
                    className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="flex-1 text-center font-mono font-bold text-sm text-amber-400">
                    {targetServings} serv
                  </span>
                  <button
                    type="button"
                    onClick={() => setTargetServings(Math.min(24, targetServings + 1))}
                    className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddMeal}
              className="w-full py-2.5 min-h-[44px] bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
            >
              Confirm Add to Day {targetDay + 1} ({targetMealType})
            </button>
          </div>
        )}

        {/* Scrollable Recipe Details Content */}
        <div className="p-5 md:p-6 space-y-6 overflow-y-auto scrollbar-thin flex-1">
          
          {/* Quick Metrics + Live Servings Scaler */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-slate-850 p-3 rounded-2xl border border-slate-800 text-center items-center">
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Prep Time</p>
              <p className="text-sm font-bold text-amber-400 flex items-center justify-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5" />
                {prepTime} min
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Cook Time</p>
              <p className="text-sm font-bold text-amber-400 flex items-center justify-center gap-1 mt-0.5">
                <ChefHat className="w-3.5 h-3.5" />
                {cookTime} min
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Calories</p>
              <p className="text-sm font-bold text-rose-400 flex items-center justify-center gap-1 mt-0.5">
                <Flame className="w-3.5 h-3.5" />
                {calories} kcal
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase">Est. Cost</p>
              <p className="text-sm font-bold text-amber-400 flex items-center justify-center gap-1 mt-0.5">
                <DollarSign className="w-3.5 h-3.5" />
                {payPeriod.currencySymbol}{costFormatted}/serv
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 border-t sm:border-t-0 sm:border-l border-slate-800 pt-2 sm:pt-0 sm:pl-2">
              <p className="text-[10px] font-semibold text-slate-400 uppercase mb-1">Scale Servings</p>
              <div className="flex items-center justify-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setTargetServings(Math.max(1, targetServings - 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center"
                  title="Decrease servings"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-xs text-violet-300 min-w-[2.5rem]">
                  {targetServings}p
                </span>
                <button
                  type="button"
                  onClick={() => setTargetServings(Math.min(24, targetServings + 1))}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center"
                  title="Increase servings"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Extracted Ingredients (Tap to Check Off while prepping) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2 ${
                cookingMode ? 'text-base' : 'text-sm'
              }`}>
                <Utensils className="w-4 h-4 text-amber-400" />
                Ingredients ({ingredients.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                Tap ingredients as you prep them
              </span>
            </div>

            {ingredients.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No ingredient breakdown provided for this recipe.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {ingredients.map((ing, idx) => {
                  const isChecked = checkedIngredients.includes(idx);
                  return (
                    <button
                      type="button"
                      key={ing.id || `ing-${idx}`}
                      onClick={() => toggleIngredientCheck(idx)}
                      className={`border rounded-xl p-3 min-h-[44px] flex items-center justify-between text-left transition-all ${
                        isChecked
                          ? 'bg-slate-950/60 border-slate-800/60 opacity-60 line-through text-slate-500'
                          : 'bg-slate-850 border-slate-800 hover:border-violet-500/40 text-slate-100'
                      } ${cookingMode ? 'text-sm md:text-base' : 'text-xs'}`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        )}
                        <span className="font-semibold truncate">{String(ing.name || 'Ingredient')}</span>
                      </div>
                      <span className="font-mono text-amber-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700 flex-shrink-0">
                        {formatScaledAmount(ing.amount)} {String(ing.unit || 'item')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step-by-Step Instructions (Tap to Mark Step Complete) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-slate-200 uppercase tracking-wider ${
                cookingMode ? 'text-base' : 'text-sm'
              }`}>
                Step-by-Step Preparation
              </h3>
              <span className="text-[11px] text-slate-400">
                {completedSteps.length} / {instructions.length} steps done
              </span>
            </div>

            <ol className="space-y-3">
              {instructions.map((step, idx) => {
                const isDone = completedSteps.includes(idx);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => toggleStepComplete(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start space-x-3.5 ${
                        isDone
                          ? 'bg-slate-950/50 border-slate-800/60 opacity-60 text-slate-500 line-through'
                          : 'bg-slate-850/70 border-slate-800 hover:border-violet-500/40 text-slate-200'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-full font-bold flex items-center justify-center flex-shrink-0 border mt-0.5 ${
                        isDone
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-violet-500/20 text-amber-400 border-violet-500/30'
                      }`}>
                        {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                      </span>
                      <p className={`leading-relaxed flex-1 ${
                        cookingMode ? 'text-sm md:text-base font-medium' : 'text-xs md:text-sm'
                      }`}>
                        {String(step)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

        </div>

        {/* Modal Footer with Close Button */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCookingMode(!cookingMode)}
              className={`px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-colors border flex items-center gap-1.5 ${
                cookingMode
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
              }`}
            >
              <ChefHat className="w-4 h-4 text-amber-400" />
              <span>{cookingMode ? 'Kitchen Mode: ON' : 'Kitchen Mode: OFF'}</span>
            </button>

            {selectedRecipeModal.sourceUrl && (
              <a
                href={selectedRecipeModal.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-violet-300 border border-slate-800 text-xs font-bold transition-colors flex items-center gap-1.5"
                title="Open original recipe webpage or video"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Original Source</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={closeRecipeModal}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors border border-slate-700 flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            <span>Close Recipe</span>
          </button>
        </div>

      </div>
    </div>
  );
};

