import React, { useState, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { ShoppingListItem, PantryCategory } from '../types';
import { normalizeIngredientName } from '../utils/ingredientUtils';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { triggerPrint } from '../utils/printUtils';
import confetti from 'canvas-confetti';
import { 
  ShoppingCart, 
  CheckSquare, 
  Square, 
  Plus, 
  RefreshCw, 
  Printer, 
  Copy, 
  Check, 
  Trash2, 
  Layers,
  PackagePlus,
  Box,
  Store as StoreIcon,
  Settings,
  X,
  Pencil
} from 'lucide-react';

export const ShoppingList: React.FC = () => {
  const { 
    shoppingList, 
    pantry,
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
    payPeriod,
    isPhoneShopperMode
  } = useApp();

  const [viewMode, setViewMode] = useState<'category' | 'store'>(() => (isPhoneShopperMode ? 'store' : 'category'));
  const [showAddCustomModal, setShowAddCustomModal] = useState(false);
  
  // Edit Shopping Item Modal State
  const [editingShoppingItem, setEditingShoppingItem] = useState<ShoppingListItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<PantryCategory>('Pantry & Canned');
  const [editAmount, setEditAmount] = useState<number | ''>(1);
  const [editUnit, setEditUnit] = useState('unit');
  const [editStore, setEditStore] = useState('Aldi');
  const [editNotes, setEditNotes] = useState('');

  // Add Custom Item Form State
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<PantryCategory>('Pantry & Canned');
  const [customAmount, setCustomAmount] = useState<number | ''>(1);
  const [customUnit, setCustomUnit] = useState('unit');
  const [customStore, setCustomStore] = useState('Aldi');

  // Bulk Selection & Item Merging State
  const [selectedMergeIds, setSelectedMergeIds] = useState<string[]>([]);
  const [mergeMode, setMergeMode] = useState(false);
  
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergedName, setMergedName] = useState('');
  const [mergedCategory, setMergedCategory] = useState<PantryCategory>('Pantry & Canned');
  const [mergedAmount, setMergedAmount] = useState<number>(1);
  const [mergedUnit, setMergedUnit] = useState('unit');

  // Store Management Settings Modal
  const [showStoreSettingsModal, setShowStoreSettingsModal] = useState(false);
  const [newStoreInput, setNewStoreInput] = useState('');
  const [bulkStoreTarget, setBulkStoreTarget] = useState<string>('Aldi');

  // Notification Toast State
  const [copiedToast, setCopiedToast] = useState(false);
  const [pantryToast, setPantryToast] = useState<string | null>(null);

  const closeEditModal = useCallback(() => setEditingShoppingItem(null), []);
  const closeAddCustomModal = useCallback(() => setShowAddCustomModal(false), []);
  const closeMergeModal = useCallback(() => setShowMergeModal(false), []);
  const closeStoreSettingsModal = useCallback(() => setShowStoreSettingsModal(false), []);

  useAndroidBackClose(Boolean(editingShoppingItem), closeEditModal);
  useAndroidBackClose(showAddCustomModal, closeAddCustomModal);
  useAndroidBackClose(showMergeModal, closeMergeModal);
  useAndroidBackClose(showStoreSettingsModal, closeStoreSettingsModal);

  const categories: PantryCategory[] = [
    'Produce',
    'Dairy & Eggs',
    'Meat & Seafood',
    'Pantry & Canned',
    'Spices & Baking',
    'Bakery & Bread',
    'Frozen',
    'Beverages & Snacks',
    'Other'
  ];

  const itemsToBuy = shoppingList.filter(item => item.toBuyAmount > 0 || item.isCustom);
  const checkedItems = itemsToBuy.filter(i => i.isChecked);
  const checkedToBuyCount = checkedItems.length;

  const showPantryNotification = (msg: string) => {
    setPantryToast(msg);
    setTimeout(() => setPantryToast(null), 3500);
  };

  const handleToggle = (id: string) => {
    if (mergeMode) {
      setSelectedMergeIds(prev => 
        prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
      );
      return;
    }

    const targetItem = itemsToBuy.find(i => i.id === id);
    const willBeChecked = targetItem ? !targetItem.isChecked : false;
    toggleShoppingItem(id);
    
    const updatedCount = willBeChecked ? checkedToBuyCount + 1 : checkedToBuyCount - 1;
    if (willBeChecked && updatedCount === itemsToBuy.length && itemsToBuy.length > 0) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    }
  };

  const handleMoveSingleToPantry = (item: ShoppingListItem) => {
    moveShoppingItemToPantry(item);
    showPantryNotification(`Added "${item.name}" to your Pantry Inventory!`);
  };

  const handleMoveCheckedToPantry = () => {
    if (checkedItems.length === 0) return;
    moveMultipleToPantry(checkedItems.map(i => i.id));
    showPantryNotification(`Moved ${checkedItems.length} checked item${checkedItems.length > 1 ? 's' : ''} to Pantry!`);
  };

  const handleMoveBulkToPantry = () => {
    if (selectedMergeIds.length === 0) return;
    moveMultipleToPantry(selectedMergeIds);
    showPantryNotification(`Added ${selectedMergeIds.length} items to your Pantry Inventory!`);
    setSelectedMergeIds([]);
    setMergeMode(false);
  };

  const handleBulkAssignStore = () => {
    if (selectedMergeIds.length === 0) return;
    updateMultipleItemStores(selectedMergeIds, bulkStoreTarget);
    showPantryNotification(`Assigned ${selectedMergeIds.length} items to ${bulkStoreTarget}!`);
    setSelectedMergeIds([]);
    setMergeMode(false);
  };

  const startEditShoppingItem = (item: ShoppingListItem) => {
    setEditingShoppingItem(item);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditAmount(item.toBuyAmount);
    setEditUnit(item.unit);
    setEditStore(item.store || 'Aldi');
    setEditNotes(item.notes || '');
  };

  const handleSaveEditShoppingItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShoppingItem || !editName.trim()) return;

    const finalAmount = typeof editAmount === 'number' && editAmount >= 0 ? editAmount : 1;
    editShoppingListItem(editingShoppingItem.id, {
      name: editName.trim(),
      category: editCategory,
      toBuyAmount: finalAmount,
      requiredAmount: finalAmount,
      unit: editUnit.trim() || 'unit',
      store: editStore,
      notes: editNotes.trim() || undefined
    });

    setEditingShoppingItem(null);
    showPantryNotification(`Updated "${editName.trim()}"!`);
  };

  const handleOpenMergeModalForIds = (ids: string[]) => {
    const items = shoppingList.filter(i => ids.includes(i.id));
    if (items.length < 2) return;

    setSelectedMergeIds(ids);

    const firstName = items[0].name;
    const firstCat = items[0].category;
    const sameUnit = items.every(i => i.unit.toLowerCase() === items[0].unit.toLowerCase());

    setMergedName(firstName);
    setMergedCategory(firstCat);

    const total = items.reduce((sum, item) => sum + item.toBuyAmount, 0);
    setMergedAmount(Math.round(total * 10) / 10);

    if (sameUnit) {
      setMergedUnit(items[0].unit);
    } else {
      setMergedUnit(items[0].unit || 'box');
    }

    setShowMergeModal(true);
  };

  const handleConfirmMerge = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMergeIds.length < 2 || !mergedName.trim()) return;

    mergeShoppingItems(selectedMergeIds, mergedName.trim(), mergedCategory, mergedAmount, mergedUnit.trim());
    
    setSelectedMergeIds([]);
    setShowMergeModal(false);
    setMergeMode(false);
    showPantryNotification(`Merged items into "${mergedName.trim()}"!`);
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const finalAmount = typeof customAmount === 'number' && customAmount > 0 ? customAmount : 1;
    addCustomShoppingItem(customName.trim(), customCategory, finalAmount, customUnit.trim() || 'unit', customStore);
    setCustomName('');
    setCustomAmount(1);
    setCustomUnit('unit');
    setShowAddCustomModal(false);
  };

  const handleAddStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreInput.trim()) return;
    addCustomStore(newStoreInput.trim());
    setNewStoreInput('');
  };

  const handleCopyToClipboard = () => {
    const header = `🛒 SHOPPING LIST (${payPeriod.periodDays}-Day Pay Period)\nGenerated on ${new Date().toLocaleDateString()}\n\n`;
    let formattedText = '';

    if (viewMode === 'store') {
      formattedText = header + customStores.map(store => {
        const storeItems = itemsToBuy.filter(i => (i.store || 'Aldi') === store);
        if (storeItems.length === 0) return null;
        return `🏪 ${store.toUpperCase()} (${storeItems.length})\n` +
          storeItems.map(item => `  [${item.isChecked ? 'X' : ' '}] ${item.name}: ${item.toBuyAmount} ${item.unit}`).join('\n');
      }).filter(Boolean).join('\n\n');
    } else {
      formattedText = header + itemsToBuy.map(item => `[${item.isChecked ? 'X' : ' '}] ${item.name}: ${item.toBuyAmount} ${item.unit} (${item.category} • ${item.store || 'Aldi'})`).join('\n');
    }

    navigator.clipboard.writeText(formattedText);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 3000);
  };

  const handlePrint = () => {
    triggerPrint('WONDERLAND MEAL PLANNER Shopping List');
  };

  const renderCardItem = (item: ShoppingListItem) => {
    const isSelectedForMerge = selectedMergeIds.includes(item.id);

    // Look up live pantry item for subtitle stock display
    const matchPantry = pantry.find(p => 
      normalizeIngredientName(p.name).toLowerCase().trim() === normalizeIngredientName(item.name).toLowerCase().trim()
    );
    const subtitlePantryUnit = matchPantry ? matchPantry.unit : (item.pantryUnit || item.unit);
    const subtitlePantryQty = matchPantry ? matchPantry.quantity : item.pantryAmount;

    return (
      <div
        key={item.id}
        className={`p-3.5 rounded-2xl border transition-all space-y-2.5 group ${
          isSelectedForMerge
            ? 'bg-amber-500/20 border-amber-400 shadow-lg ring-1 ring-amber-400'
            : item.isChecked
            ? 'bg-slate-950/60 border-slate-800/60 opacity-65 text-slate-500'
            : 'bg-slate-850 border-slate-750 text-slate-100 hover:border-violet-500/50 shadow-md'
        }`}
      >
        {/* Top Row: Isolated Tap-to-Check Zone & Action Buttons */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => handleToggle(item.id)}
            className="flex items-start space-x-3 min-w-0 flex-1 text-left py-1 pr-2 rounded-xl focus:outline-none min-h-[44px]"
          >
            {mergeMode ? (
              <div className={`w-6 h-6 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                isSelectedForMerge ? 'bg-amber-400 border-amber-400 text-slate-950 font-bold' : 'border-slate-500 bg-slate-800'
              }`}>
                {isSelectedForMerge && <Check className="w-4 h-4 stroke-[3]" />}
              </div>
            ) : item.isChecked ? (
              <CheckSquare className="w-6 h-6 text-emerald-500 flex-shrink-0 mt-0.5" />
            ) : (
              <Square className="w-6 h-6 text-slate-400 flex-shrink-0 mt-0.5" />
            )}
            
            <div className="min-w-0 flex-1">
              <span className={`font-bold text-sm md:text-base leading-snug break-words block ${
                item.isChecked && !mergeMode ? 'line-through text-slate-500' : 'text-slate-100'
              }`}>
                {item.name}
              </span>
              {subtitlePantryQty > 0 && (
                <span className="text-[11px] font-medium text-amber-400 mt-0.5 block">
                  Need {item.requiredAmount} {item.unit} • Have {subtitlePantryQty} {subtitlePantryUnit} in pantry
                </span>
              )}
              {item.notes && (
                <span className="text-[11px] text-teal-300/90 italic mt-0.5 block">
                  Note: {item.notes}
                </span>
              )}
            </div>
          </button>

          {/* Quick Item Action Buttons - Isolated from Check Toggle */}
          <div className="flex items-center space-x-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => startEditShoppingItem(item)}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-teal-600/30 text-slate-300 hover:text-teal-300 border border-slate-700 transition-colors flex items-center justify-center"
              title="Edit item name, quantity, unit, or store"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleMoveSingleToPantry(item)}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-violet-600/30 text-slate-300 hover:text-violet-300 border border-slate-700 transition-colors flex items-center justify-center"
              title="I already have this in my Pantry Inventory"
            >
              <PackagePlus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => removeShoppingItem(item.id)}
              className="w-10 h-10 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-800/60 hover:bg-rose-500/15 border border-slate-700/60 transition-colors flex items-center justify-center"
              title="Remove item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Row: Store Selector & Amount Badge */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 gap-2">
          <span className="text-[11px] text-slate-400 font-medium truncate">
            {viewMode === 'store' ? item.category : `Target Store:`}
          </span>

          <div className="flex items-center space-x-2 flex-shrink-0">
            <select
              value={item.store || 'Aldi'}
              onChange={(e) => updateItemStore(item.id, e.target.value)}
              className="text-xs font-bold px-3 py-1.5 min-h-[36px] rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/30 focus:outline-none cursor-pointer"
            >
              {customStores.map(s => <option key={s} value={s} className="bg-slate-900 text-slate-100">{s}</option>)}
            </select>

            <span className="text-xs font-bold font-mono px-3 py-1.5 min-h-[36px] flex items-center rounded-xl bg-slate-800 text-violet-300 border border-slate-700">
              {item.toBuyAmount} {item.unit}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 pb-24">

      {/* Pantry Transfer Toast Notification */}
      {pantryToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-violet-600 text-white font-semibold px-4 py-3 rounded-2xl shadow-2xl flex items-center space-x-2 border border-emerald-400/40 animate-bounce">
          <Box className="w-5 h-5 text-amber-300" />
          <span>{pantryToast}</span>
        </div>
      )}

      {/* Sticky Bottom Bulk Action Bar for Touch Selection / Merging */}
      {mergeMode && (
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-4xl mx-auto bg-slate-900/95 backdrop-blur-md border-2 border-amber-500/60 rounded-2xl p-3 md:p-4 shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-extrabold">
              {selectedMergeIds.length} Selected
            </span>
            <span className="text-xs text-slate-300 hidden sm:inline">
              Tap items on the list to select them for bulk actions
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedMergeIds.length < 2}
              onClick={() => handleOpenMergeModalForIds(selectedMergeIds)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold shadow-md flex items-center gap-1.5 transition-all"
            >
              <Layers className="w-4 h-4" />
              <span>Merge ({selectedMergeIds.length})</span>
            </button>

            <button
              type="button"
              disabled={selectedMergeIds.length === 0}
              onClick={handleMoveBulkToPantry}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-bold shadow-md flex items-center gap-1.5 transition-all"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Have in Pantry</span>
            </button>

            <div className="flex items-center space-x-1.5 bg-slate-800 px-2.5 py-1 min-h-[44px] rounded-xl border border-slate-700">
              <select
                value={bulkStoreTarget}
                onChange={(e) => setBulkStoreTarget(e.target.value)}
                className="bg-transparent text-xs text-slate-200 font-semibold focus:outline-none py-1"
              >
                {customStores.map(s => <option key={s} value={s} className="bg-slate-900 text-slate-100">{s}</option>)}
              </select>
              <button
                type="button"
                disabled={selectedMergeIds.length === 0}
                onClick={handleBulkAssignStore}
                className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-bold transition-colors"
              >
                Set Store
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMergeMode(false);
                setSelectedMergeIds([]);
              }}
              className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Header Banner & Controls */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
                <ShoppingCart className="w-6 h-6 text-amber-400" />
                626 Grocery & Shopping List
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/20 text-xs font-mono font-bold">
                {itemsToBuy.length} Items
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Organized for your {payPeriod.periodDays}-day pay period cycle. Tap &ldquo;Select / Merge Items&rdquo; to combine duplicates or bulk-assign stores!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle: Category vs Store */}
            <div className="bg-slate-950 p-1 rounded-2xl border border-slate-800 flex items-center">
              <button
                type="button"
                onClick={() => setViewMode('category')}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all ${
                  viewMode === 'category' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Category View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('store')}
                className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'store' ? 'bg-teal-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <StoreIcon className="w-4 h-4" />
                Store View
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowStoreSettingsModal(true)}
              className="p-2.5 min-h-[44px] min-w-[44px] rounded-2xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 transition-colors flex items-center justify-center"
              title="Manage Stores List"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowAddCustomModal(true)}
              className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Item</span>
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMergeMode(!mergeMode);
                if (mergeMode) setSelectedMergeIds([]);
              }}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                mergeMode ? 'bg-amber-500 text-slate-950 shadow-md' : 'bg-slate-800 text-slate-300 hover:bg-slate-750 border border-slate-700'
              }`}
            >
              <Layers className="w-4 h-4" />
              {mergeMode ? 'Exit Selection Mode' : 'Select / Merge Items'}
            </button>

            {checkedToBuyCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleMoveCheckedToPantry}
                  className="px-3.5 py-2 min-h-[44px] rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-bold transition-colors flex items-center gap-1.5"
                  title="Add all checked items directly to Pantry Inventory"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Move Checked to Pantry ({checkedToBuyCount})</span>
                </button>

                <button
                  type="button"
                  onClick={clearCheckedShoppingItems}
                  className="px-3.5 py-2 min-h-[44px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors flex items-center gap-1.5"
                  title="Uncheck or remove checked items"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear Checked ({checkedToBuyCount})</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleCopyToClipboard}
              className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              <span>{copiedToast ? 'Copied!' : 'Copy List'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={regenerateShoppingList}
              className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 border border-slate-700 transition-colors flex items-center justify-center"
              title="Reset & recalculate list from meal plans"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main List Render: Category View OR Store View */}
      {itemsToBuy.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <ShoppingCart className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold text-slate-200">Your Shopping List is Empty</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Plan your dinners in the Pay Period Planner or click "+ Add Item" to manually add custom grocery items.
          </p>
        </div>
      ) : viewMode === 'store' ? (
        /* STORE VIEW */
        <div className="space-y-6">
          {customStores.map((storeName) => {
            const storeItems = itemsToBuy.filter(i => (i.store || 'Aldi') === storeName);
            if (storeItems.length === 0) return null;

            const storeChecked = storeItems.filter(i => i.isChecked).length;

            return (
              <div key={storeName} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-300 font-bold text-xs">
                      🏪
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">{storeName}</h3>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {storeChecked} of {storeItems.length} checked off
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {storeItems.map(renderCardItem)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* CATEGORY VIEW */
        <div className="space-y-6">
          {categories.map((cat) => {
            const categoryItems = itemsToBuy.filter(i => i.category === cat);
            if (categoryItems.length === 0) return null;

            const catChecked = categoryItems.filter(i => i.isChecked).length;

            return (
              <div key={cat} className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider">{cat}</h3>
                    <span className="text-xs text-slate-500 font-mono">({categoryItems.length})</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {catChecked} / {categoryItems.length} bought
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {categoryItems.map(renderCardItem)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Edit Shopping List Item */}
      {editingShoppingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Pencil className="w-5 h-5 text-teal-400" />
                Edit Grocery Item
              </h3>
              <button onClick={() => setEditingShoppingItem(null)} className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditShoppingItem} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Item Name
                </label>
                <input 
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Quantity to Buy
                  </label>
                  <input 
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={editAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditAmount(val === '' ? '' : parseFloat(val));
                    }}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Unit Label
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. box, lbs, oz, unit, bot, count"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as PantryCategory)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Target Store
                  </label>
                  <select
                    value={editStore}
                    onChange={(e) => setEditStore(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                  >
                    {customStores.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Notes (Optional)
                </label>
                <input 
                  type="text"
                  placeholder="e.g. Get 12-pack boxes"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingShoppingItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Custom Shopping Item */}
      {showAddCustomModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-amber-400" />
              Add Custom Grocery Item
            </h3>

            <form onSubmit={handleAddCustomItem} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Item Name
                </label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Paper Towels, Coffee Beans, Ice Cream"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Amount
                  </label>
                  <input 
                    type="number"
                    min="1"
                    required
                    value={customAmount}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomAmount(val === '' ? '' : parseFloat(val));
                    }}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Unit
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. pack, box, lbs, oz"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as PantryCategory)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Store
                  </label>
                  <select
                    value={customStore}
                    onChange={(e) => setCustomStore(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-violet-500"
                  >
                    {customStores.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddCustomModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-md"
                >
                  Add to List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Merge Items */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-400" />
              Merge Selected Grocery Items
            </h3>

            <form onSubmit={handleConfirmMerge} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Merged Item Name
                </label>
                <input 
                  type="text"
                  required
                  value={mergedName}
                  onChange={(e) => setMergedName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Combined Amount
                  </label>
                  <input 
                    type="number"
                    step="0.1"
                    min="1"
                    required
                    value={mergedAmount}
                    onChange={(e) => setMergedAmount(parseFloat(e.target.value) || 1)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Unit
                  </label>
                  <input 
                    type="text"
                    required
                    value={mergedUnit}
                    onChange={(e) => setMergedUnit(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={mergedCategory}
                  onChange={(e) => setMergedCategory(e.target.value as PantryCategory)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-amber-500"
                >
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowMergeModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-md"
                >
                  Confirm Merge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Store Settings */}
      {showStoreSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <StoreIcon className="w-5 h-5 text-teal-400" />
                Manage Target Stores
              </h3>
              <button onClick={() => setShowStoreSettingsModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStore} className="flex gap-2">
              <input 
                type="text"
                required
                placeholder="Add custom store name (e.g. Target, Sam's Club)"
                value={newStoreInput}
                onChange={(e) => setNewStoreInput(e.target.value)}
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-none focus:border-teal-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md"
              >
                + Add Store
              </button>
            </form>

            <div className="space-y-2 max-h-48 overflow-y-auto pt-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Active Stores List</span>
              {customStores.map(store => (
                <div key={store} className="flex items-center justify-between p-2 rounded-xl bg-slate-850 border border-slate-800 text-xs">
                  <span className="text-slate-200 font-bold">{store}</span>
                  {['Aldi', 'Costco', 'Meijer', 'Walmart'].includes(store) ? (
                    <span className="text-[10px] text-slate-500 italic">Default</span>
                  ) : (
                    <button
                      onClick={() => removeCustomStore(store)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800 text-right">
              <button
                onClick={() => setShowStoreSettingsModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
