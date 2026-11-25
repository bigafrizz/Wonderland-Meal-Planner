import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { MealType, MealSlot, Recipe } from '../types';
import { parseLocalDate, formatLocalDate, formatFriendlyDate } from '../utils/dateUtils';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { triggerPrint } from '../utils/printUtils';
import { 
  Calendar, 
  Plus, 
  Minus,
  Trash2, 
  Clock, 
  DollarSign, 
  CheckCircle2, 
  UtensilsCrossed,
  Coffee,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  ArrowRightLeft,
  Copy,
  Check,
  X,
  Printer,
  CheckSquare,
  Square
} from 'lucide-react';

interface PayPeriodPlannerProps {
  onOpenRecipeDiscovery: (mealType?: MealType) => void;
}

export const PayPeriodPlanner: React.FC<PayPeriodPlannerProps> = ({ onOpenRecipeDiscovery }) => {
  const { 
    payPeriod, 
    updatePayPeriod,
    dayPlans, 
    selectedDayIndex, 
    setSelectedDayIndex, 
    removeMealFromPlan,
    addCustomMealToPlan,
    updateMealServings,
    moveOrCopyMealInPlan,
    setSelectedRecipeModal
  } = useApp();

  const detailPanelRef = useRef<HTMLDivElement>(null);

  const [showAddCustomModal, setShowAddCustomModal] = useState<MealType | null>(null);
  const [customMealName, setCustomMealName] = useState('');
  const [customServings, setCustomServings] = useState<number | ''>(payPeriod.householdSize || 4);
  const [customNotes, setCustomNotes] = useState('');
  const [showOptionalMeals, setShowOptionalMeals] = useState(false);

  // Move / Copy Meal Modal State
  const [transferTarget, setTransferTarget] = useState<{
    fromDayIndex: number;
    fromMealType: MealType;
    slot: MealSlot;
  } | null>(null);
  const [transferToDayIndex, setTransferToDayIndex] = useState<number>(0);
  const [transferToMealType, setTransferToMealType] = useState<MealType>('dinner');
  const [transferMode, setTransferMode] = useState<'move' | 'copy'>('move');
  const [plannerToast, setPlannerToast] = useState<string | null>(null);

  // Print & Export Meal Plan State
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [includeOptionalInPrint, setIncludeOptionalInPrint] = useState(true);
  const [includeRecipesInPrint, setIncludeRecipesInPrint] = useState(false);
  const [copiedSchedule, setCopiedSchedule] = useState(false);

  useAndroidBackClose(Boolean(showAddCustomModal), () => setShowAddCustomModal(null));
  useAndroidBackClose(Boolean(transferTarget), () => setTransferTarget(null));
  useAndroidBackClose(showPrintModal, () => setShowPrintModal(false));

  const currentDay = dayPlans[selectedDayIndex] || dayPlans[0];
  const todayStr = formatLocalDate(new Date());

  const showToast = (msg: string) => {
    setPlannerToast(msg);
    setTimeout(() => setPlannerToast(null), 3000);
  };

  const handleSelectDay = (idx: number) => {
    setSelectedDayIndex(idx);
    if (window.innerWidth < 768 && detailPanelRef.current) {
      detailPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleShiftPeriod = (direction: -1 | 1) => {
    const start = parseLocalDate(payPeriod.startDate);
    start.setDate(start.getDate() + direction * payPeriod.periodDays);
    const nextStartStr = formatLocalDate(start);
    updatePayPeriod({ startDate: nextStartStr });
    showToast(
      direction < 0
        ? `Viewing previous ${payPeriod.periodDays}-day cycle (${formatFriendlyDate(nextStartStr)})`
        : `Viewing next ${payPeriod.periodDays}-day cycle (${formatFriendlyDate(nextStartStr)})`
    );
  };

  const handleJumpToToday = () => {
    const todayIdx = dayPlans.findIndex(d => d.date === todayStr);
    if (todayIdx !== -1) {
      setSelectedDayIndex(todayIdx);
      showToast('Jumped to Today!');
    } else {
      updatePayPeriod({ startDate: todayStr });
      setSelectedDayIndex(0);
      showToast('Updated cycle to start Today!');
    }
  };

  const openTransferModal = (fromDayIndex: number, fromMealType: MealType, slot: MealSlot, defaultMode: 'move' | 'copy' = 'move') => {
    const nextDayIdx = Math.min(dayPlans.length - 1, fromDayIndex + 1);
    setTransferTarget({ fromDayIndex, fromMealType, slot });
    setTransferToDayIndex(nextDayIdx);
    setTransferToMealType(fromMealType);
    setTransferMode(defaultMode);
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    const mealTitle = transferTarget.slot.recipe ? transferTarget.slot.recipe.title : transferTarget.slot.customMealName;
    moveOrCopyMealInPlan(
      transferTarget.fromDayIndex,
      transferTarget.fromMealType,
      transferTarget.slot.id,
      transferToDayIndex,
      transferToMealType,
      transferMode
    );
    setTransferTarget(null);
    showToast(
      `${transferMode === 'move' ? 'Moved' : 'Copied'} "${mealTitle}" to Day ${transferToDayIndex + 1} (${transferToMealType})!`
    );
  };

  const periodTotals = dayPlans.reduce((acc, day) => {
    let dayCost = 0;
    let dayPrep = 0;

    Object.values(day.meals).forEach(slotList => {
      slotList.forEach(slot => {
        const servingsCount = slot.servings || payPeriod.householdSize || 4;
        if (slot.recipe) {
          const cost = (slot.recipe.estimatedCostPerServing || 3.00) * servingsCount;
          dayCost += cost;
          dayPrep += (slot.recipe.prepTimeMinutes || 15) + (slot.recipe.cookTimeMinutes || 20);
        } else {
          dayCost += 2.50 * servingsCount;
        }
      });
    });

    acc.totalCost += dayCost;
    acc.totalDinners += day.meals.dinner.length > 0 ? 1 : 0;
    acc.totalPrepMinutes += dayPrep;
    return acc;
  }, { totalCost: 0, totalDinners: 0, totalPrepMinutes: 0 });

  const targetBudget = payPeriod.targetBudget || 280;
  const budgetPercentage = Math.min(100, Math.round((periodTotals.totalCost / targetBudget) * 100));

  // Alice in Wonderland Easter Egg: White Rabbit Alert — Don't Be Late! for unplanned dinner nights
  const nextUnplannedDay = dayPlans.find((day, idx) => idx >= selectedDayIndex && day.meals.dinner.length === 0);

  const optionalMealsCount = currentDay
    ? currentDay.meals.breakfast.length + currentDay.meals.lunch.length + currentDay.meals.snack.length
    : 0;

  const handleCreateCustomMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAddCustomModal || !customMealName.trim()) return;

    const finalServings = typeof customServings === 'number' && customServings > 0 ? customServings : (payPeriod.householdSize || 4);
    addCustomMealToPlan(selectedDayIndex, showAddCustomModal, customMealName.trim(), finalServings, customNotes);
    setCustomMealName('');
    setCustomNotes('');
    setCustomServings(payPeriod.householdSize || 4);
    setShowAddCustomModal(null);
  };

  const cycleStartDateStr = dayPlans[0]?.date || payPeriod.startDate;
  const cycleEndDateStr = dayPlans[dayPlans.length - 1]?.date || payPeriod.startDate;
  const cycleStartFormatted = formatFriendlyDate(cycleStartDateStr, { month: 'short', day: 'numeric', year: 'numeric' });
  const cycleEndFormatted = formatFriendlyDate(cycleEndDateStr, { month: 'short', day: 'numeric', year: 'numeric' });

  // Collect unique planned recipes across the pay period for optional Recipe Cards printing
  const plannedRecipeEntries: {
    recipe: Recipe;
    scheduledFor: { dayNumber: number; dayOfWeek: string; date: string; mealType: MealType; servings: number }[];
  }[] = [];

  dayPlans.forEach((day, idx) => {
    const mealTypesToScan: MealType[] = includeOptionalInPrint
      ? ['dinner', 'breakfast', 'lunch', 'snack']
      : ['dinner'];

    mealTypesToScan.forEach(mType => {
      day.meals[mType].forEach(slot => {
        if (!slot.recipe) return;
        const existing = plannedRecipeEntries.find(e => e.recipe.id === slot.recipe!.id);
        const serv = slot.servings || payPeriod.householdSize || 4;
        if (existing) {
          existing.scheduledFor.push({
            dayNumber: idx + 1,
            dayOfWeek: day.dayOfWeek,
            date: day.date,
            mealType: mType,
            servings: serv
          });
        } else {
          plannedRecipeEntries.push({
            recipe: slot.recipe,
            scheduledFor: [
              {
                dayNumber: idx + 1,
                dayOfWeek: day.dayOfWeek,
                date: day.date,
                mealType: mType,
                servings: serv
              }
            ]
          });
        }
      });
    });
  });

  const handleCopyScheduleToClipboard = () => {
    const header = `📅 WONDERLAND MEAL PLANNER — ${payPeriod.periodDays}-DAY MEAL PLAN\nCycle: ${cycleStartFormatted} – ${cycleEndFormatted}\nHousehold: ${payPeriod.householdSize} People | Planned Dinners: ${periodTotals.totalDinners}/${payPeriod.periodDays} | Est. Cost: ${payPeriod.currencySymbol}${periodTotals.totalCost.toFixed(2)}\n\n`;

    const body = dayPlans.map((day, idx) => {
      const dateLabel = formatFriendlyDate(day.date, { month: 'short', day: 'numeric' });
      const paydayTag = day.isPayday ? ' [💰 PAYDAY]' : '';
      const dinners = day.meals.dinner.length > 0
        ? day.meals.dinner.map(s => {
            const title = s.recipe ? s.recipe.title : s.customMealName;
            const serv = s.servings || payPeriod.householdSize || 4;
            const note = s.notes ? ` (${s.notes})` : '';
            return `${title} [${serv}p]${note}`;
          }).join(' + ')
        : '— Open / Unplanned —';

      const optLines: string[] = [];
      if (includeOptionalInPrint) {
        (['breakfast', 'lunch', 'snack'] as MealType[]).forEach(mType => {
          if (day.meals[mType].length > 0) {
            const names = day.meals[mType].map(s => s.recipe ? s.recipe.title : s.customMealName).join(', ');
            optLines.push(`   • ${mType.toUpperCase()}: ${names}`);
          }
        });
      }

      return `Day ${idx + 1} (${day.dayOfWeek}, ${dateLabel})${paydayTag}\n   🍽️ DINNER: ${dinners}${optLines.length > 0 ? '\n' + optLines.join('\n') : ''}`;
    }).join('\n\n');

    navigator.clipboard.writeText(header + body);
    setCopiedSchedule(true);
    setTimeout(() => setCopiedSchedule(false), 3000);
    showToast('Copied Meal Plan Schedule to clipboard!');
  };

  const handlePrintMealPlan = () => {
    triggerPrint(`WONDERLAND MEAL PLANNER Meal Plan (${cycleStartDateStr})`);
  };

  const renderPrintableScheduleContent = () => (
    <div className="bg-white text-slate-900 p-4 md:p-6 rounded-2xl border border-slate-300 space-y-5">
      {/* Header Banner */}
      <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded bg-slate-900 text-white">
              WONDERLAND MEAL PLANNER
            </span>
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              {payPeriod.periodDays}-Day Household Meal Schedule
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-slate-950 mt-1">
            {cycleStartFormatted} – {cycleEndFormatted}
          </h1>
          {payPeriod.paydayNotes && (
            <p className="text-xs text-slate-600 font-medium mt-0.5">
              Cycle Note: {payPeriod.paydayNotes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2">
          <div>
            <span className="text-slate-500 font-semibold block uppercase text-[10px]">Household</span>
            <span className="font-extrabold text-slate-900">{payPeriod.householdSize} People</span>
          </div>
          <div className="border-l border-slate-300 pl-3">
            <span className="text-slate-500 font-semibold block uppercase text-[10px]">Dinners Planned</span>
            <span className="font-extrabold text-slate-900">{periodTotals.totalDinners} / {payPeriod.periodDays} Nights</span>
          </div>
          <div className="border-l border-slate-300 pl-3">
            <span className="text-slate-500 font-semibold block uppercase text-[10px]">Est. Total Cost</span>
            <span className="font-extrabold text-slate-900">
              {payPeriod.currencySymbol}{periodTotals.totalCost.toFixed(2)} / {payPeriod.currencySymbol}{targetBudget}
            </span>
          </div>
        </div>
      </div>

      {/* Full Cycle Schedule Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-slate-800 bg-slate-100 text-slate-900 uppercase tracking-wider text-[11px] font-extrabold">
              <th className="py-2.5 px-3 w-36 border border-slate-300">Day & Date</th>
              <th className="py-2.5 px-3 border border-slate-300">Main Evening Meal (Dinner)</th>
              {includeOptionalInPrint && (
                <th className="py-2.5 px-3 w-56 border border-slate-300">Breakfast / Lunch / Snacks</th>
              )}
              <th className="py-2.5 px-3 w-28 text-right border border-slate-300">Servings / Est.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300">
            {dayPlans.map((day, idx) => {
              const hasDinner = day.meals.dinner.length > 0;
              const hasOptional =
                day.meals.breakfast.length > 0 ||
                day.meals.lunch.length > 0 ||
                day.meals.snack.length > 0;

              let dayTotalCost = 0;
              let primaryServings = payPeriod.householdSize || 4;

              day.meals.dinner.forEach((s, sIdx) => {
                const serv = s.servings || payPeriod.householdSize || 4;
                if (sIdx === 0) primaryServings = serv;
                dayTotalCost += s.recipe
                  ? (s.recipe.estimatedCostPerServing || 3.0) * serv
                  : 2.5 * serv;
              });

              if (includeOptionalInPrint) {
                (['breakfast', 'lunch', 'snack'] as MealType[]).forEach(mType => {
                  day.meals[mType].forEach(s => {
                    const serv = s.servings || payPeriod.householdSize || 4;
                    dayTotalCost += s.recipe
                      ? (s.recipe.estimatedCostPerServing || 3.0) * serv
                      : 2.5 * serv;
                  });
                });
              }

              return (
                <tr
                  key={day.date}
                  className={`print-avoid-break ${idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}`}
                >
                  {/* Day & Date Column */}
                  <td className="py-2.5 px-3 align-top border border-slate-300">
                    <div className="font-extrabold text-slate-900">
                      Day {idx + 1} • {day.dayOfWeek}
                    </div>
                    <div className="text-[11px] text-slate-600 font-medium">
                      {formatFriendlyDate(day.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                    {day.isPayday && (
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-400 text-amber-900 font-bold text-[10px] uppercase">
                        💰 Payday
                      </span>
                    )}
                  </td>

                  {/* Main Dinner Column */}
                  <td className="py-2.5 px-3 align-top border border-slate-300">
                    {!hasDinner ? (
                      <span className="text-slate-400 italic">— Open / Unplanned Dinner —</span>
                    ) : (
                      <div className="space-y-1.5">
                        {day.meals.dinner.map(slot => {
                          const serv = slot.servings || payPeriod.householdSize || 4;
                          const prepTime = slot.recipe
                            ? (slot.recipe.prepTimeMinutes || 15) + (slot.recipe.cookTimeMinutes || 20)
                            : null;
                          return (
                            <div key={slot.id}>
                              <div className="font-bold text-slate-950 text-xs md:text-sm">
                                {slot.recipe ? slot.recipe.title : slot.customMealName}
                              </div>
                              <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
                                <span>{slot.recipe ? slot.recipe.category : 'Custom Meal'}</span>
                                <span>•</span>
                                <span>{serv} servings</span>
                                {prepTime && (
                                  <>
                                    <span>•</span>
                                    <span>{prepTime} mins total</span>
                                  </>
                                )}
                              </div>
                              {slot.notes && (
                                <div className="text-[11px] text-slate-700 italic mt-0.5">
                                  Note: {slot.notes}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </td>

                  {/* Optional Breakfast / Lunch / Snacks Column */}
                  {includeOptionalInPrint && (
                    <td className="py-2.5 px-3 align-top border border-slate-300">
                      {!hasOptional ? (
                        <span className="text-slate-400 text-[11px]">—</span>
                      ) : (
                        <div className="space-y-1 text-[11px]">
                          {(['breakfast', 'lunch', 'snack'] as MealType[]).map(mType => {
                            const slots = day.meals[mType];
                            if (!slots || slots.length === 0) return null;
                            return (
                              <div key={mType}>
                                <span className="font-bold uppercase text-slate-700">{mType}: </span>
                                <span className="text-slate-900 font-medium">
                                  {slots
                                    .map(s => {
                                      const title = s.recipe ? s.recipe.title : s.customMealName;
                                      return `${title} (${s.servings || payPeriod.householdSize || 4}p)`;
                                    })
                                    .join(', ')}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  )}

                  {/* Servings / Est Cost Column */}
                  <td className="py-2.5 px-3 align-top text-right border border-slate-300 font-mono">
                    {hasDinner || (includeOptionalInPrint && hasOptional) ? (
                      <>
                        <div className="font-bold text-slate-900">
                          {payPeriod.currencySymbol}{dayTotalCost.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-600">{primaryServings} serv</div>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Optional Attached Recipe Cards Section */}
      {includeRecipesInPrint && plannedRecipeEntries.length > 0 && (
        <div className="pt-4 border-t-2 border-slate-900 space-y-4 print-page-break">
          <div>
            <h2 className="text-lg font-black text-slate-950 uppercase tracking-wide">
              Planned Recipe Cards ({plannedRecipeEntries.length})
            </h2>
            <p className="text-xs text-slate-600">
              Ingredients and preparation steps for recipes scheduled during this {payPeriod.periodDays}-day cycle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plannedRecipeEntries.map(({ recipe, scheduledFor }) => {
              const targetServ = scheduledFor[0]?.servings || recipe.servings || payPeriod.householdSize || 4;
              const baseServ = recipe.servings && recipe.servings > 0 ? recipe.servings : 4;
              const scale = targetServ / baseServ;

              return (
                <div
                  key={recipe.id}
                  className="border border-slate-400 rounded-xl p-4 bg-white space-y-2.5 print-avoid-break"
                >
                  <div className="border-b border-slate-300 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-950">{recipe.title}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800 whitespace-nowrap">
                        {(recipe.prepTimeMinutes || 15) + (recipe.cookTimeMinutes || 20)} mins • {targetServ}p
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                      Scheduled:{' '}
                      {scheduledFor
                        .map(
                          s =>
                            `Day ${s.dayNumber} (${s.dayOfWeek} ${formatFriendlyDate(s.date, {
                              month: 'short',
                              day: 'numeric'
                            })} - ${s.mealType})`
                        )
                        .join(', ')}
                    </p>
                  </div>

                  {recipe.ingredients && recipe.ingredients.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                        Ingredients (Scaled for {targetServ} servings)
                      </h4>
                      <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-900">
                        {recipe.ingredients.map((ing, iIdx) => {
                          const rawAmt = typeof ing.amount === 'number' && !isNaN(ing.amount) ? ing.amount : 1;
                          const scaledAmt = Math.round(rawAmt * scale * 100) / 100;
                          return (
                            <li key={ing.id || iIdx} className="truncate">
                              • <span className="font-semibold">{ing.name}</span>: {scaledAmt} {ing.unit}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {recipe.instructions && recipe.instructions.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                        Preparation Steps
                      </h4>
                      <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-800">
                        {recipe.instructions.map((step, sIdx) => (
                          <li key={sIdx} className="leading-snug">
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const renderOptionalSlotGroup = (mealType: MealType, label: string) => {
    const slots = currentDay.meals[mealType] || [];
    return (
      <div className="bg-slate-850/70 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-300">
          <span className="uppercase tracking-wider text-slate-300">{label}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRecipeDiscovery(mealType)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-750 text-teal-300 border border-slate-700 text-xs font-semibold transition-colors"
            >
              Browse Recipes
            </button>
            <button 
              type="button"
              onClick={() => setShowAddCustomModal(mealType)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/20 text-violet-300 border border-violet-500/30 text-xs font-semibold transition-colors"
            >
              + Custom
            </button>
          </div>
        </div>
        {slots.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No {label.toLowerCase()} planned (Optional)</p>
        ) : (
          <div className="space-y-2">
            {slots.map(slot => {
              const servingsCount = slot.servings || payPeriod.householdSize || 4;
              return (
                <div key={slot.id} className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    {slot.recipe ? (
                      <button
                        type="button"
                        onClick={() => setSelectedRecipeModal(slot.recipe!)}
                        className="font-bold text-slate-100 hover:text-violet-300 text-left truncate block"
                      >
                        {slot.recipe.title}
                      </button>
                    ) : (
                      <span className="font-bold text-slate-100 block">{slot.customMealName}</span>
                    )}
                    {slot.notes && <span className="text-[11px] text-slate-400 italic block">{slot.notes}</span>}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center bg-slate-850 rounded-lg border border-slate-750 p-0.5">
                      <button
                        type="button"
                        onClick={() => updateMealServings(selectedDayIndex, mealType, slot.id, servingsCount - 1)}
                        className="w-8 h-8 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                        title="Decrease servings"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 font-mono font-bold text-violet-300 text-xs">{servingsCount}p</span>
                      <button
                        type="button"
                        onClick={() => updateMealServings(selectedDayIndex, mealType, slot.id, servingsCount + 1)}
                        className="w-8 h-8 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                        title="Increase servings"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => openTransferModal(selectedDayIndex, mealType, slot, 'move')}
                      className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-teal-500/20 text-slate-300 hover:text-teal-300 border border-slate-700 flex items-center justify-center"
                      title="Move or Copy Meal"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeMealFromPlan(selectedDayIndex, mealType, slot.id)}
                      className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-slate-700 flex items-center justify-center"
                      title="Remove meal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-3 md:p-6 space-y-5">
      
      {/* Planner Toast */}
      {plannerToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-violet-600 text-white font-semibold px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 border border-emerald-400/40 animate-fadeIn print:hidden">
          <Check className="w-5 h-5 bg-white text-emerald-600 rounded-full p-0.5" />
          <span>{plannerToast}</span>
        </div>
      )}

      {/* Alice in Wonderland Easter Egg: White Rabbit Alert — Don't Be Late! */}
      {nextUnplannedDay && (
        <div className="bg-gradient-to-r from-teal-950/80 via-slate-900 to-teal-950/80 border border-teal-500/40 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl animate-fadeIn print:hidden">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-xl flex-shrink-0 shadow-md">
              🌺
            </div>
            <div>
              <span className="font-extrabold text-teal-300 text-sm">White Rabbit Alert — Don't Be Late!! </span>
              <span className="text-xs md:text-sm text-slate-200">
                No dinner planned for <strong className="text-amber-300">{nextUnplannedDay.dayOfWeek}, {formatFriendlyDate(nextUnplannedDay.date, { month: 'short', day: 'numeric' })}</strong>! 
                Ohana means family, and family means nobody gets left hungry! 🐾 🥥
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedDayIndex(nextUnplannedDay.dayIndex);
              onOpenRecipeDiscovery('dinner');
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs shadow-md transition-all flex-shrink-0 self-start sm:self-auto"
          >
            Plan Dinner Now
          </button>
        </div>
      )}

      {/* Pay Period Metrics Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 print:hidden">
        
        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-md">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Period Budget</p>
            <div className="flex items-baseline space-x-1.5 mt-1">
              <span className="text-xl md:text-2xl font-bold text-amber-400">{payPeriod.currencySymbol}{periodTotals.totalCost.toFixed(2)}</span>
              <span className="text-xs text-slate-400">/ {payPeriod.currencySymbol}{targetBudget}</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2.5 overflow-hidden">
              <div 
                className={`h-full rounded-full ${budgetPercentage > 90 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${budgetPercentage}%` }}
              ></div>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/20 flex items-center justify-center text-amber-400 flex-shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-md">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Dinners Planned</p>
            <p className="text-xl md:text-2xl font-bold text-slate-100 mt-1">{periodTotals.totalDinners} / {payPeriod.periodDays} <span className="text-xs font-normal text-slate-400">nights</span></p>
            <p className="text-xs text-amber-400 mt-1 font-medium">{Math.max(0, payPeriod.periodDays - periodTotals.totalDinners)} Days open</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 flex-shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-md">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Dinner Prep Time</p>
            <p className="text-xl md:text-2xl font-bold text-slate-100 mt-1">{Math.round(periodTotals.totalPrepMinutes / 60)} <span className="text-xs font-normal text-slate-400">hrs total</span></p>
            <p className="text-xs text-slate-400 mt-1">~{Math.round(periodTotals.totalPrepMinutes / Math.max(1, periodTotals.totalDinners))} min / dinner</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-md">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Active Cycle</p>
            <p className="text-sm font-bold text-slate-100 mt-1 truncate">{payPeriod.periodDays}-Day Schedule</p>
            <p className="text-xs text-slate-400 mt-0.5 truncate">{payPeriod.paydayNotes}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 flex-shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Main Interactive Pay Period Calendar View (Side-by-Side on Tablet md+) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start print:hidden">
        
        {/* Left Side: Pay Period Selector Grid (Sticky on Tablet) */}
        <div className="md:col-span-5 lg:col-span-4 md:sticky md:top-20 bg-slate-900 border border-slate-800 rounded-3xl p-4 md:p-5 shadow-xl space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 gap-2">
            <h3 className="text-sm md:text-base font-bold text-slate-100 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <span>{payPeriod.periodDays}-Day Cycle</span>
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyScheduleToClipboard}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-750 text-xs font-semibold flex items-center gap-1 transition-colors"
                title="Copy full meal schedule to clipboard"
              >
                <Copy className="w-3.5 h-3.5 text-teal-400" />
                <span>{copiedSchedule ? 'Copied!' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="Print or Save Meal Plan as PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Quick Date Range Navigation Bar (Prev Cycle / Today / Next Cycle) */}
          <div className="flex items-center justify-between gap-1.5 bg-slate-950/70 p-1.5 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => handleShiftPeriod(-1)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors border border-slate-800"
              title="View previous pay period cycle"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={handleJumpToToday}
              className="min-h-[40px] flex-1 px-2.5 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/20 text-violet-300 border border-violet-500/30 text-xs font-bold transition-colors text-center"
              title="Jump to Today"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => handleShiftPeriod(1)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors border border-slate-800"
              title="View next pay period cycle"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
            {dayPlans.map((plan, idx) => {
              const isSelected = idx === selectedDayIndex;
              const isToday = plan.date === todayStr;
              const hasDinner = plan.meals.dinner.length > 0;
              const firstDinner = plan.meals.dinner[0];
              const dinnerServings = firstDinner?.servings || payPeriod.householdSize || 4;
              const dinnerEstCost = firstDinner
                ? (firstDinner.recipe ? (firstDinner.recipe.estimatedCostPerServing || 3.00) : 2.50) * dinnerServings
                : 0;

              return (
                <button
                  key={plan.date}
                  onClick={() => handleSelectDay(idx)}
                  className={`min-h-[88px] p-3 rounded-2xl border text-left transition-all relative group flex flex-col justify-between active:scale-[0.98] ${
                    isSelected 
                      ? 'bg-gradient-to-br from-emerald-950/90 to-teal-950/90 border-violet-500 shadow-lg shadow-emerald-950/50 ring-1 ring-emerald-500' 
                      : hasDinner
                      ? 'bg-slate-850 border-slate-750 hover:border-slate-600 text-slate-200'
                      : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={isSelected ? 'text-violet-300' : isToday ? 'text-amber-300' : 'text-slate-400'}>
                        {plan.dayOfWeek} {isToday ? '• Today' : ''}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {formatFriendlyDate(plan.date, { month: 'numeric', day: 'numeric' })}
                      </span>
                    </div>

                    <div className="mt-2 text-xs font-semibold line-clamp-1">
                      {hasDinner ? (
                        <span className="text-slate-100 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                          <span className="truncate">
                            {firstDinner.recipe ? firstDinner.recipe.title : firstDinner.customMealName}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-500 italic">No dinner</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[10px]">
                    {plan.isPayday ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold uppercase tracking-wider">
                        Payday
                      </span>
                    ) : (
                      <span className="text-slate-400">Day {idx + 1}</span>
                    )}

                    {hasDinner && (
                      <span className="text-amber-400 font-bold font-mono">
                        ~${dinnerEstCost.toFixed(0)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Selected Day Meal Planning Detail */}
        <div ref={detailPanelRef} className="md:col-span-7 lg:col-span-8 space-y-5">
          
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 md:p-6 shadow-xl space-y-6">
            
            {/* Selected Day Header with Prev / Next Day Steppers */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800 pb-4 gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/20 uppercase tracking-wider">
                    Day {currentDay.dayIndex + 1} of {payPeriod.periodDays}
                  </span>
                  {currentDay.date === todayStr && (
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 uppercase tracking-wider">
                      Today
                    </span>
                  )}
                  {currentDay.isPayday && (
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                      💰 Payday!
                    </span>
                  )}
                </div>
                <h2 className="text-xl md:text-2xl font-extrabold text-white mt-1.5">
                  {currentDay.dayOfWeek}, {formatFriendlyDate(currentDay.date, { month: 'long', day: 'numeric', year: 'numeric' })}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center bg-slate-850 rounded-2xl border border-slate-800 p-1">
                  <button
                    type="button"
                    disabled={selectedDayIndex <= 0}
                    onClick={() => setSelectedDayIndex(Math.max(0, selectedDayIndex - 1))}
                    className="w-10 h-10 rounded-xl hover:bg-slate-800 disabled:opacity-40 text-slate-300 flex items-center justify-center transition-colors"
                    title="Previous Day"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedDayIndex >= dayPlans.length - 1}
                    onClick={() => setSelectedDayIndex(Math.min(dayPlans.length - 1, selectedDayIndex + 1))}
                    className="w-10 h-10 rounded-xl hover:bg-slate-800 disabled:opacity-40 text-slate-300 flex items-center justify-center transition-colors"
                    title="Next Day"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className="min-h-[44px] flex items-center space-x-2 px-3.5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-violet-300 font-bold text-xs border border-slate-700 shadow-md transition-all"
                  title="Print or save the full pay period meal schedule as PDF"
                >
                  <Printer className="w-4 h-4 text-amber-400" />
                  <span>Print Plan</span>
                </button>

                <button
                  onClick={() => onOpenRecipeDiscovery('dinner')}
                  className="min-h-[44px] flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition-all"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Browse Recipes</span>
                </button>
              </div>
            </div>

            {/* DINNER FOCUS SECTION */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-amber-400" />
                  Main Evening Meal (Dinner Focus)
                </h3>
                
                <button
                  onClick={() => setShowAddCustomModal('dinner')}
                  className="min-h-[40px] text-xs text-slate-200 hover:text-violet-300 bg-slate-800 hover:bg-slate-750 px-3.5 py-2 rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 font-semibold"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  Custom / Leftovers
                </button>
              </div>

              {currentDay.meals.dinner.length === 0 ? (
                <div className="border border-dashed border-slate-800 rounded-2xl p-8 text-center space-y-3 bg-slate-950/40">
                  <UtensilsCrossed className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">No dinner planned for this night</p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Pick a recipe from our collection or add a quick custom meal (e.g. Leftovers, Takeout, Pizza Night).
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      onClick={() => onOpenRecipeDiscovery('dinner')}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md transition-colors"
                    >
                      Browse Tasty Recipes
                    </button>
                    <button
                      onClick={() => setShowAddCustomModal('dinner')}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-colors"
                    >
                      + Custom Meal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentDay.meals.dinner.map((slot) => {
                    const servingsCount = slot.servings || payPeriod.householdSize || 4;
                    return (
                      <div 
                        key={slot.id}
                        className="bg-slate-850 border border-slate-750 rounded-2xl p-4 shadow-lg space-y-3 hover:border-violet-500/40 transition-all"
                      >
                        {slot.recipe ? (
                          <div className="flex flex-col gap-3.5">
                            <div className="flex items-start space-x-3.5">
                              <img 
                                src={slot.recipe.thumbnail} 
                                alt={slot.recipe.title} 
                                onClick={() => setSelectedRecipeModal(slot.recipe!)}
                                className="w-16 h-16 md:w-20 md:h-20 rounded-xl object-cover border border-slate-700 flex-shrink-0 shadow-md cursor-pointer"
                              />
                              <div className="min-w-0 flex-1">
                                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                                  {slot.recipe.category}
                                </span>
                                <h4 
                                  onClick={() => setSelectedRecipeModal(slot.recipe!)}
                                  className="text-base md:text-lg font-bold text-white hover:text-violet-300 cursor-pointer transition-colors"
                                >
                                  {slot.recipe.title}
                                </h4>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                                    {(slot.recipe.prepTimeMinutes || 15) + (slot.recipe.cookTimeMinutes || 20)} mins
                                  </span>
                                  <span>•</span>
                                  <span className="text-amber-400 font-mono font-bold">
                                    ~${((slot.recipe.estimatedCostPerServing || 3.00) * servingsCount).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Tablet Touch Controls Bar: Inline Servings Stepper + View + Move/Copy + Delete */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-800">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-400 font-medium">Servings:</span>
                                <div className="flex items-center bg-slate-900 rounded-xl border border-slate-750 p-1">
                                  <button
                                    type="button"
                                    onClick={() => updateMealServings(selectedDayIndex, 'dinner', slot.id, servingsCount - 1)}
                                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors active:scale-95"
                                    title="Decrease servings"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <span className="px-3 text-xs font-bold font-mono text-violet-300">
                                    {servingsCount}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateMealServings(selectedDayIndex, 'dinner', slot.id, servingsCount + 1)}
                                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors active:scale-95"
                                    title="Increase servings"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedRecipeModal(slot.recipe!)}
                                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                                >
                                  View / Cook
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openTransferModal(selectedDayIndex, 'dinner', slot, 'move')}
                                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-teal-500/20 text-slate-300 hover:text-teal-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5"
                                  title="Move or Copy to another day"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  <span>Move / Copy</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => removeMealFromPlan(selectedDayIndex, 'dinner', slot.id)}
                                  className="w-10 h-10 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-800/80 hover:bg-rose-500/10 border border-slate-700 flex items-center justify-center transition-colors"
                                  title="Remove meal"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* Custom / Leftover Meal Slot */
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start justify-between">
                              <div>
                                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                                  Custom Meal / Leftovers
                                </span>
                                <h4 className="text-base font-bold text-white mt-0.5">{slot.customMealName}</h4>
                                {slot.notes && (
                                  <p className="text-xs text-slate-400 mt-1 italic">{slot.notes}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-400 font-medium">Servings:</span>
                                <div className="flex items-center bg-slate-900 rounded-xl border border-slate-750 p-1">
                                  <button
                                    type="button"
                                    onClick={() => updateMealServings(selectedDayIndex, 'dinner', slot.id, servingsCount - 1)}
                                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <span className="px-3 text-xs font-bold font-mono text-violet-300">
                                    {servingsCount}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateMealServings(selectedDayIndex, 'dinner', slot.id, servingsCount + 1)}
                                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openTransferModal(selectedDayIndex, 'dinner', slot, 'move')}
                                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-teal-500/20 text-slate-300 hover:text-teal-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  <span>Move / Copy</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => removeMealFromPlan(selectedDayIndex, 'dinner', slot.id)}
                                  className="w-10 h-10 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-800/80 hover:bg-rose-500/10 border border-slate-700 flex items-center justify-center transition-colors"
                                  title="Remove meal"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* OPTIONAL BREAKFAST / LUNCH / SNACK ACCORDION */}
            <div className="border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setShowOptionalMeals(!showOptionalMeals)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-850/50 hover:bg-slate-850 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-between w-full transition-colors border border-slate-800/80"
              >
                <span className="flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-teal-400" />
                  <span>Optional Breakfast, Lunch & Snacks</span>
                  {optionalMealsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 font-mono text-[11px]">
                      {optionalMealsCount} Planned
                    </span>
                  )}
                </span>
                {showOptionalMeals ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>

              {(showOptionalMeals || optionalMealsCount > 0) && (
                <div className="mt-4 space-y-3 pt-1 animate-fadeIn">
                  {renderOptionalSlotGroup('breakfast', 'Breakfast')}
                  {renderOptionalSlotGroup('lunch', 'Lunch')}
                  {renderOptionalSlotGroup('snack', 'Snacks')}
                </div>
              )}
            </div>

          </div>
        </div>

      </div>

      {/* Modal: Move or Copy Meal to Another Day */}
      {transferTarget && (
        <div
          onClick={() => setTransferTarget(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-teal-400" />
                Move or Copy Meal
              </h3>
              <button
                type="button"
                onClick={() => setTransferTarget(null)}
                className="w-10 h-10 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-850 border border-slate-800 text-xs">
              <span className="text-slate-400 block">Selected Meal:</span>
              <span className="text-sm font-bold text-violet-300 mt-0.5 block">
                {transferTarget.slot.recipe ? transferTarget.slot.recipe.title : transferTarget.slot.customMealName}
              </span>
            </div>

            <form onSubmit={handleConfirmTransfer} className="space-y-4">
              {/* Action Mode Toggle: Move vs Copy */}
              <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setTransferMode('move')}
                  className={`min-h-[42px] py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    transferMode === 'move'
                      ? 'bg-violet-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Move Meal
                </button>
                <button
                  type="button"
                  onClick={() => setTransferMode('copy')}
                  className={`min-h-[42px] py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    transferMode === 'copy'
                      ? 'bg-teal-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy (Duplicate)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Destination Day
                </label>
                <select
                  value={transferToDayIndex}
                  onChange={(e) => setTransferToDayIndex(parseInt(e.target.value, 10))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                >
                  {dayPlans.map((d, idx) => (
                    <option key={d.date} value={idx}>
                      Day {idx + 1}: {d.dayOfWeek}, {formatFriendlyDate(d.date)} {d.meals.dinner.length > 0 ? '(Has Dinner)' : '(Open)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Destination Meal Slot
                </label>
                <select
                  value={transferToMealType}
                  onChange={(e) => setTransferToMealType(e.target.value as MealType)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                >
                  <option value="dinner">Dinner</option>
                  <option value="lunch">Lunch</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="snack">Snack</option>
                </select>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setTransferTarget(null)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md"
                >
                  {transferMode === 'move' ? 'Confirm Move' : 'Confirm Copy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Custom Meal Entry */}
      {showAddCustomModal && (
        <div
          onClick={() => setShowAddCustomModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2 capitalize">
                <Plus className="w-5 h-5 text-amber-400" />
                Add Custom Meal ({showAddCustomModal})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCustomModal(null)}
                className="w-10 h-10 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomMeal} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Meal Name
                </label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Leftover Chicken & Rice, Pizza Night, Dine Out"
                  value={customMealName}
                  onChange={(e) => setCustomMealName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Servings (# of People)
                </label>
                <input 
                  type="number"
                  min="1"
                  max="20"
                  value={customServings}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomServings(val === '' ? '' : parseInt(val, 10));
                  }}
                  placeholder={String(payPeriod.householdSize || 4)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Notes (Optional)
                </label>
                <input 
                  type="text"
                  placeholder="e.g. Use leftover chicken from Day 1"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddCustomModal(null)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold shadow-md transition-colors"
                >
                  Add Meal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Print & Export Full Pay Period Meal Plan */}
      {showPrintModal && (
        <div
          onClick={() => setShowPrintModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 md:p-6 overflow-y-auto print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 rounded-3xl max-w-5xl w-full shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
          >
            {/* Modal Header & Print Controls */}
            <div className="p-4 md:p-5 bg-slate-950 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 flex-shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Printer className="w-5 h-5 text-amber-400" />
                  Print / Save Meal Plan Schedule
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Fridge-ready {payPeriod.periodDays}-day schedule ({cycleStartFormatted} – {cycleEndFormatted}). Works with printers or &ldquo;Save as PDF&rdquo;.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyScheduleToClipboard}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-4 h-4 text-teal-400" />
                  <span>{copiedSchedule ? 'Copied Text!' : 'Copy Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintMealPlan}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold shadow-lg flex items-center gap-2 transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Now / Save PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700"
                  title="Close Print Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Print Customization Toggles Bar */}
            <div className="px-4 md:px-5 py-3 bg-slate-850 border-b border-slate-800 flex flex-wrap items-center gap-3 flex-shrink-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Print Options:</span>

              <button
                type="button"
                onClick={() => setIncludeOptionalInPrint(!includeOptionalInPrint)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-2 transition-all ${
                  includeOptionalInPrint
                    ? 'bg-emerald-500/15 text-violet-300 border-violet-500/40'
                    : 'bg-slate-900 text-slate-400 border-slate-750'
                }`}
              >
                {includeOptionalInPrint ? (
                  <CheckSquare className="w-4 h-4 text-amber-400" />
                ) : (
                  <Square className="w-4 h-4 text-slate-500" />
                )}
                <span>Include Breakfast, Lunch & Snacks Column</span>
              </button>

              <button
                type="button"
                onClick={() => setIncludeRecipesInPrint(!includeRecipesInPrint)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-2 transition-all ${
                  includeRecipesInPrint
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-slate-900 text-slate-400 border-slate-750'
                }`}
              >
                {includeRecipesInPrint ? (
                  <CheckSquare className="w-4 h-4 text-amber-400" />
                ) : (
                  <Square className="w-4 h-4 text-slate-500" />
                )}
                <span>Attach Recipe Cards ({plannedRecipeEntries.length} Planned Recipes)</span>
              </button>
            </div>

            {/* Live Printable Sheet Preview */}
            <div className="p-4 md:p-6 overflow-y-auto flex-1 bg-slate-950/60">
              {renderPrintableScheduleContent()}
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Print-Only Output (Automatically rendered when printing or saving as PDF) */}
      <div className="hidden print:block">
        {renderPrintableScheduleContent()}
      </div>

    </div>
  );
};
