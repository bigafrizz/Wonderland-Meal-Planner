import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { PantryItem, PantryCategory } from '../types';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { 
  Package, 
  Plus, 
  Search, 
  AlertTriangle, 
  Minus, 
  Trash2, 
  Calendar, 
  Edit2, 
  Filter,
  X
} from 'lucide-react';

export const PantryTracker: React.FC = () => {
  const { pantry, addPantryItem, updatePantryQuantity, editPantryItem, deletePantryItem, addLowStockToShoppingList, setActiveTab } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  // Form State
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<PantryCategory>('Pantry & Canned');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('count');
  const [minThreshold, setMinThreshold] = useState(0);
  const [expirationDate, setExpirationDate] = useState('');
  const [notes, setNotes] = useState('');

  useAndroidBackClose(showAddModal, () => setShowAddModal(false));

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

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    if (editingItem) {
      editPantryItem(editingItem.id, {
        name: itemName.trim(),
        category,
        quantity,
        unit,
        minThreshold,
        expirationDate: expirationDate || undefined,
        notes: notes.trim() || undefined
      });
      setEditingItem(null);
    } else {
      addPantryItem({
        name: itemName.trim(),
        category,
        quantity,
        unit,
        minThreshold,
        expirationDate: expirationDate || undefined,
        notes: notes.trim() || undefined
      });
    }

    resetForm();
    setShowAddModal(false);
  };

  const startEdit = (item: PantryItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setCategory(item.category);
    setQuantity(item.quantity);
    setUnit(item.unit);
    setMinThreshold(item.minThreshold);
    setExpirationDate(item.expirationDate || '');
    setNotes(item.notes || '');
    setShowAddModal(true);
  };

  const resetForm = () => {
    setItemName('');
    setCategory('Pantry & Canned');
    setQuantity(1);
    setUnit('count');
    setMinThreshold(0);
    setExpirationDate('');
    setNotes('');
    setEditingItem(null);
  };

  // Filtered Pantry
  const filteredPantry = pantry.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat =
      selectedCategory === 'All'
        ? true
        : selectedCategory === 'Low Stock'
        ? item.quantity <= item.minThreshold
        : item.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const lowStockCount = pantry.filter(i => i.quantity <= i.minThreshold).length;

  return (
    <div className="max-w-7xl mx-auto p-3 md:p-6 space-y-5">
      
      {/* Top Banner & Quick Stats */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-3xl p-5 md:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Package className="w-6 h-6 text-amber-400" />
              WONDERLAND MEAL PLANNER Inventory Tracker
            </h2>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Track items in stock at home. Quantities are automatically cross-referenced when generating your pay period shopping list!
            </p>
          </div>

          <button
            onClick={() => { resetForm(); setShowAddModal(true); }}
            className="min-h-[44px] flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-lg shadow-emerald-950/40 transition-all self-start sm:self-auto active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Pantry Item</span>
          </button>
        </div>

        {/* Low Stock Alert Banner */}
        {lowStockCount > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-amber-300">
                  {lowStockCount} {lowStockCount === 1 ? 'item is' : 'items are'} running low in your pantry!
                </p>
                <p className="text-[11px] text-slate-400">
                  Items below their minimum threshold are automatically included on your shopping list.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                addLowStockToShoppingList();
                setActiveTab('shopping');
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md transition-all flex-shrink-0 self-start sm:self-auto active:scale-95"
            >
              + Add Low Stock to Shopping List
            </button>
          </div>
        )}

        {/* Search & Category Tabs */}
        <div className="space-y-3 pt-1">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input 
              type="text"
              placeholder="Search WONDERLAND MEAL PLANNER items (e.g. eggs, flour, rice, coffee beans)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[48px] pl-12 pr-10 py-3 bg-slate-800/90 border border-slate-700 rounded-2xl text-slate-100 placeholder-slate-400 focus:outline-none focus:border-violet-500 text-sm shadow-inner"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-9 h-9 rounded-xl text-slate-400 hover:text-white absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
            <Filter className="w-4 h-4 text-slate-400 flex-shrink-0 mr-1" />
            <button
              onClick={() => setSelectedCategory('All')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === 'All'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              All Items ({pantry.length})
            </button>
            {lowStockCount > 0 && (
              <button
                onClick={() => setSelectedCategory('Low Stock')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  selectedCategory === 'Low Stock'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Low Stock ({lowStockCount})</span>
              </button>
            )}
            {categories.map((cat) => {
              const count = pantry.filter(i => i.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    selectedCategory === cat
                      ? 'bg-violet-600 text-white shadow-md'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>{cat}</span>
                  {count > 0 && <span className="opacity-70 font-mono">({count})</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inventory Grid / Alice in Wonderland Easter Egg Empty State */}
      {filteredPantry.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3 relative overflow-hidden shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto text-3xl shadow-lg">
            🐾
          </div>
          <h3 className="text-xl font-extrabold text-teal-300">Did Stitch get into the Pantry again?! It's Empty!</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            The Dormouse and March Hare must have finished all the tea, tarts, and provisions! Click <span className="text-amber-400 font-bold">"Add Pantry Item"</span> above to restock your cupboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPantry.map((item) => {
            const isLowStock = item.quantity <= item.minThreshold;

            return (
              <div 
                key={item.id}
                className={`bg-slate-900 border rounded-2xl p-4 shadow-lg space-y-3.5 flex flex-col justify-between transition-all ${
                  isLowStock ? 'border-amber-500/50 bg-gradient-to-br from-amber-950/20 to-slate-900' : 'border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-500/20">
                        {item.category}
                      </span>
                      <h4 className="text-base font-bold text-white mt-1.5">{item.name}</h4>
                    </div>

                    {isLowStock && (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20 animate-pulse flex-shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Low Stock
                      </span>
                    )}
                  </div>

                  {item.expirationDate && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-2 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Exp: {item.expirationDate}</span>
                    </div>
                  )}

                  {item.notes && (
                    <p className="text-xs text-slate-400 mt-1 italic">{item.notes}</p>
                  )}
                </div>

                {/* Tablet Quantity Controls (44px+ Touch Targets for + / -) */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-850 gap-2">
                  <div className="flex items-center space-x-1.5 bg-slate-850 p-1 rounded-2xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => updatePantryQuantity(item.id, -1)}
                      className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-200 hover:text-rose-400 flex items-center justify-center transition-all active:scale-90"
                      title="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold font-mono px-3 text-violet-300 min-w-[72px] text-center">
                      {item.quantity} {item.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => updatePantryQuantity(item.id, 1)}
                      className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-violet-500/20 text-slate-200 hover:text-amber-400 flex items-center justify-center transition-all active:scale-90"
                      title="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="w-10 h-10 text-slate-400 hover:text-teal-300 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-800 flex items-center justify-center transition-colors"
                      title="Edit item"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePantryItem(item.id)}
                      className="w-10 h-10 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-850 hover:bg-rose-500/10 border border-slate-800 flex items-center justify-center transition-colors"
                      title="Delete item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                {editingItem ? 'Edit Pantry Item' : 'Add Pantry Item'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-10 h-10 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Item Name
                </label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Eggs, Jasmine Rice, Olive Oil"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PantryCategory)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Unit
                  </label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. count, lbs, bot, box"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Current Quantity
                  </label>
                  <input 
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Min Stock Threshold
                  </label>
                  <input 
                    type="number"
                    step="0.1"
                    min="0"
                    value={minThreshold}
                    onChange={(e) => {
                      const parsed = parseFloat(e.target.value);
                      setMinThreshold(Number.isNaN(parsed) ? 0 : Math.max(0, parsed));
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Expiration Date (Optional)
                </label>
                <input 
                  type="date"
                  value={expirationDate}
                  onChange={(e) => setExpirationDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Notes
                </label>
                <input 
                  type="text"
                  placeholder="e.g. Organic, stored in top cabinet"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold shadow-md transition-colors"
                >
                  {editingItem ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
