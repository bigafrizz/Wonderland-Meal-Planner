import { PantryCategory } from '../types';
import Fuse from 'fuse.js';

const MASTER_INGREDIENT_DATABASE = [
  'Yellow Onion', 'Red Onion', 'White Onion', 'Green Onion',
  'Bell Peppers', 'Green Bell Pepper', 'Red Bell Pepper', 'Yellow Bell Pepper',
  'Garlic', 'Garlic Powder', 'Onion Powder', 'Black Pepper', 'Cayenne Pepper',
  'Chili Powder', 'Paprika', 'Cumin', 'Salt', 'Kosher Salt', 'Sea Salt', 'Olive Oil', 'Cooking Oil',
  'Mozzarella Cheese', 'Parmesan Cheese', 'Cheddar Cheese', 'Ricotta Cheese',
  'Sliced Cheese', 'American Cheese', 'Swiss Cheese', 'Provolone Cheese', 'Pepper Jack Cheese', 'Colby Jack Cheese',
  'Sour Cream', 'Heavy Cream', 'Butter', 'Egg', 'Milk',
  'Chicken Breast', 'Ground Beef', 'Salmon Fillets', 'Shrimp', 'Chuck Roast', 'Ribeye Roast',
  'Baby Spinach', 'Fresh Parsley', 'Fresh Cilantro', 'Avocado', 'Lime', 'Lemon',
  'Tomato', 'Butternut Squash', 'Jasmine Rice', 'Fettuccine Pasta',
  'All Purpose Flour', 'Sugar', 'Brown Sugar', 'Active Dry Yeast', 'Corn Tortillas', 'Flour Tortillas',
  'Turmeric', 'Garam Masala', 'Rosemary', 'Sesame Seeds'
].map(name => ({ name }));

const fuseInstance = new Fuse(MASTER_INGREDIENT_DATABASE, {
  keys: ['name'],
  threshold: 0.4,
  ignoreLocation: true
});

export const normalizeUnit = (u: string): string => {
  if (!u) return 'unit';
  let unit = u.toLowerCase().trim().replace(/s$/, ''); // trim and remove trailing s
  if (['tbsp', 'tablespoon', 'tbs', 'tablespoons'].includes(unit)) return 'tbsp';
  if (['tsp', 'teaspoon', 'teaspoons'].includes(unit)) return 'tsp';
  if (['cup', 'cups'].includes(unit)) return 'cup';
  if (['lb', 'pound', 'lbs', 'pounds'].includes(unit)) return 'lb';
  if (['oz', 'ounce', 'ounces', 'fl oz', 'fluid ounce'].includes(unit)) return 'oz';
  if (['g', 'gram', 'grams'].includes(unit)) return 'g';
  if (['kg', 'kilogram', 'kilograms'].includes(unit)) return 'kg';
  if (['ml', 'milliliter', 'milliliters'].includes(unit)) return 'ml';
  if (['l', 'liter', 'liters'].includes(unit)) return 'l';
  if (['clove', 'cloves'].includes(unit)) return 'clove';
  if (['head', 'heads'].includes(unit)) return 'head';
  if (['can', 'cans', 'large can', 'small can'].includes(unit)) return 'can';
  if (['whole', 'count', 'item', 'unit', 'piece', 'pieces'].includes(unit)) return 'unit';
  return unit;
};

export const normalizeIngredientName = (rawName: string): string => {
  if (!rawName) return '';
  let rawStr = rawName.toLowerCase().trim();

  // Strip leading quantities/fractions if embedded in name string
  rawStr = rawStr.replace(/^[\d./\s\-\u00BD\u00BC\u00BE]+/, '').trim();

  // 1. Direct Preservations (Check distinct cheeses BEFORE adjective stripping so 'sliced' isn't removed)
  if (/^sliced cheese$/i.test(rawStr)) return 'Sliced Cheese';
  if (/^american cheese$/i.test(rawStr)) return 'American Cheese';
  if (/^swiss cheese$/i.test(rawStr)) return 'Swiss Cheese';
  if (/^provolone cheese$/i.test(rawStr)) return 'Provolone Cheese';
  if (/^pepper jack( cheese)?$/i.test(rawStr)) return 'Pepper Jack Cheese';
  if (/^colby jack( cheese)?$/i.test(rawStr)) return 'Colby Jack Cheese';

  // Tortillas check: Default generic 'tortilla' / 'tortillas' / 'flour tortilla' to 'Flour Tortillas'
  if (/^corn tortilla(s)?$/i.test(rawStr)) return 'Corn Tortillas';
  if (/^(flour )?tortilla(s)?$/i.test(rawStr)) return 'Flour Tortillas';

  // Common adjective prefixes and preparation descriptions
  let str = rawStr;
  const adjectives = [
    'freshly ground', 'ground', 'finely chopped', 'coarsely chopped', 'chopped',
    'minced', 'sliced', 'diced', 'peeled', 'seeded', 'garnish', 'optional',
    'shredded', 'grated', 'crushed', 'divided', 'medium', 'large', 'small',
    'whole', 'cloves of', 'clove of', 'cups of', 'cup of', 'cubed', 'fresh',
    'leaves', 'bunch of', 'lukewarm', 'warm', 'cold', 'for bowl', 'for water',
    'topping', 'to taste', 'low-moisture', 'low moisture', 'milk', 'dried',
    'unsalted', 'salted'
  ];

  adjectives.forEach(adj => {
    const regExp = new RegExp('\\b' + adj + '\\b', 'gi');
    str = str.replace(regExp, '').trim();
  });

  str = str.replace(/\s+/g, ' ').trim();

  // 2. Direct Regex Mappings
  if (/^mozzarella( cheese)?$/i.test(str)) return 'Mozzarella Cheese';
  if (/^ricotta( cheese)?$/i.test(str)) return 'Ricotta Cheese';
  if (/^parmesan( cheese)?$/i.test(str)) return 'Parmesan Cheese';
  if (/^cheddar( cheese)?$/i.test(str)) return 'Cheddar Cheese';
  if (/^sour cream$/i.test(str)) return 'Sour Cream';
  if (/^heavy (whipping )?cream$/i.test(str)) return 'Heavy Cream';
  if (/^butter$/i.test(str)) return 'Butter';
  if (/^egg(s)?$/i.test(str)) return 'Egg';
  if (/^egg noodle(s)?$/i.test(str)) return 'Egg Noodles';
  if (/^black pepper$/i.test(str) || /^pepper$/i.test(str)) return 'Black Pepper';
  if (/^garlic powder$/i.test(str)) return 'Garlic Powder';
  if (/^onion powder$/i.test(str)) return 'Onion Powder';
  if (/^chili powder$/i.test(str)) return 'Chili Powder';
  if (/^cayenne( pepper)?$/i.test(str)) return 'Cayenne Pepper';
  if (/^garlic$/i.test(str)) return 'Garlic';
  if (/^(yellow )?onion$/i.test(str)) return 'Yellow Onion';
  if (/^white onion$/i.test(str)) return 'White Onion';
  if (/^red onion$/i.test(str)) return 'Red Onion';
  if (/^bell pepper(s)?$/i.test(str)) return 'Bell Peppers';
  if (/^green bell pepper(s)?$/i.test(str)) return 'Green Bell Pepper';
  if (/^red bell pepper(s)?$/i.test(str)) return 'Red Bell Pepper';
  if (/^yellow bell pepper(s)?$/i.test(str)) return 'Yellow Bell Pepper';
  if (/^parsley$/i.test(str)) return 'Fresh Parsley';
  if (/^cilantro$/i.test(str)) return 'Fresh Cilantro';
  if (/^spinach|baby spinach$/i.test(str)) return 'Baby Spinach';
  if (/^lime(s)?$/i.test(str)) return 'Lime';
  if (/^lemon(s)?$/i.test(str)) return 'Lemon';
  if (/^avocado(s)?$/i.test(str)) return 'Avocado';
  if (/^tomato(es)?$/i.test(str)) return 'Tomato';
  if (/^butternut squash$/i.test(str)) return 'Butternut Squash';
  if (/^all purpose flour|flour$/i.test(str)) return 'All Purpose Flour';
  if (/^sugar$/i.test(str)) return 'Sugar';
  if (/^brown sugar$/i.test(str)) return 'Brown Sugar';
  if (/^yeast|dry yeast|dry active yeast|dried yeast$/i.test(str)) return 'Active Dry Yeast';
  if (/^olive oil$/i.test(str)) return 'Olive Oil';
  if (/^vegetable oil|canola oil|oil$/i.test(str)) return 'Cooking Oil';
  if (/^salt|coarse sea salt|sea salt$/i.test(str)) return 'Salt';
  if (/^kosher salt$/i.test(str)) return 'Kosher Salt';

  // 3. Fuse.js Fuzzy Master Resolution
  const fuzzyResult = fuseInstance.search(str);
  if (fuzzyResult.length > 0) {
    return fuzzyResult[0].item.name;
  }

  return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

export const consolidateIngredientUnits = (
  name: string, 
  entries: { amount: number; unit: string }[]
): { amount: number; unit: string } => {
  let totalVolumeInTbsp = 0;
  let totalWeightInOz = 0;
  let totalCount = 0;
  let primaryCountUnit = '';
  let hasVolume = false;
  let hasWeight = false;
  let hasCount = false;

  entries.forEach(({ amount, unit }) => {
    if (!amount || amount <= 0) return;
    const u = normalizeUnit(unit);

    // Volume Conversions to tbsp (Includes Metric ml & l -> Imperial)
    if (['tsp'].includes(u)) { totalVolumeInTbsp += amount / 3; hasVolume = true; }
    else if (['tbsp'].includes(u)) { totalVolumeInTbsp += amount; hasVolume = true; }
    else if (['cup'].includes(u)) { totalVolumeInTbsp += amount * 16; hasVolume = true; }
    else if (['fl oz'].includes(u)) { totalVolumeInTbsp += amount * 2; hasVolume = true; }
    else if (['ml'].includes(u)) { totalVolumeInTbsp += amount / 14.787; hasVolume = true; }
    else if (['l'].includes(u)) { totalVolumeInTbsp += amount * 67.628; hasVolume = true; }

    // Weight Conversions to oz (Includes Metric g & kg -> Imperial)
    else if (['oz'].includes(u)) { totalWeightInOz += amount; hasWeight = true; }
    else if (['lb'].includes(u)) { totalWeightInOz += amount * 16; hasWeight = true; }
    else if (['g'].includes(u)) { totalWeightInOz += amount / 28.3495; hasWeight = true; }
    else if (['kg'].includes(u)) { totalWeightInOz += amount * 35.274; hasWeight = true; }

    // Count / Unit / Packaged Conversions (fillets, slices, bunches, cans, packs, bottles, etc.)
    else {
      totalCount += amount;
      hasCount = true;
      if (!primaryCountUnit) primaryCountUnit = u;
    }
  });

  // 1. If item has volume measurements (common for spices, sauces, dairy, baking)
  if (hasVolume) {
    if (totalVolumeInTbsp >= 16) {
      const cups = Math.round((totalVolumeInTbsp / 16) * 10) / 10;
      return { amount: cups, unit: 'cup' };
    } else if (totalVolumeInTbsp >= 1) {
      const tbsp = Math.round(totalVolumeInTbsp * 10) / 10;
      return { amount: tbsp, unit: 'tbsp' };
    } else {
      const tsp = Math.round((totalVolumeInTbsp * 3) * 10) / 10;
      return { amount: tsp || 0.1, unit: 'tsp' };
    }
  }

  // 2. If item has weight measurements
  if (hasWeight) {
    if (totalWeightInOz >= 16) {
      const lbs = Math.round((totalWeightInOz / 16) * 10) / 10;
      return { amount: lbs, unit: 'lb' };
    } else {
      const oz = Math.round(totalWeightInOz * 10) / 10;
      return { amount: oz, unit: 'oz' };
    }
  }

  // 3. If item has count or packaged measurements
  if (hasCount) {
    const finalUnit = primaryCountUnit || 'unit';
    return { amount: Math.round(totalCount * 10) / 10, unit: finalUnit };
  }

  return { amount: 1, unit: 'unit' };
};

export const normalizeUnitAndAmount = (name: string, amount: number, rawUnit: string): { amount: number; unit: string } => {
  return consolidateIngredientUnits(name, [{ amount, unit: rawUnit }]);
};

export const categorizeIngredient = (rawName: string): PantryCategory => {
  const lower = String(rawName || '').toLowerCase().trim();

  // 1. Spices & Baking FIRST (catch seasonings, powders, spices, seeds, extracts, herbs, yeast)
  if (/\b(pepper|peppercorn|garlic powder|onion powder|chili powder|cayenne|paprika|cumin|salt|seasoning|vanilla|flour|sugar|baking|cornstarch|oil|olive oil|sesame oil|vinegar|soy sauce|achiote|oregano|thyme|coriander|flakes|yeast|turmeric|garam masala|masala|rosemary|sesame seed|sesame seeds|cinnamon|cardamom|clove|cloves|nutmeg|allspice|curry|sage|chive|chives|bay leaf|dill|tarragon|marjoram)\b/i.test(lower) && !/\b(bell pepper|sweet pepper|jalapeno)\b/i.test(lower)) {
    return 'Spices & Baking';
  }

  // 2. Bakery & Bread
  if (/\b(bread|tortilla|tortillas|bun|buns|pita|bagel|bagels|roll|rolls|croissant|crust|taco shell|biscuit|biscuits)\b/i.test(lower)) {
    return 'Bakery & Bread';
  }

  // 3. Dairy & Eggs (use strict word boundaries for butter, egg, etc!)
  if (/\b(milk|cheese|butter|cream|yogurt|egg|eggs|cheddar|mozzarella|parmesan|ricotta|sour cream|ghee|queso|american cheese|swiss cheese|provolone cheese|pepper jack|sliced cheese)\b/i.test(lower)) {
    return 'Dairy & Eggs';
  }

  // 4. Meat & Seafood (includes roast, ribeye, chuck, brisket, tenderloin, sirloin, pork chops, poultry, etc.)
  if (/\b(chicken|beef|pork|steak|bacon|turkey|salmon|shrimp|fish|tuna|sausage|ground beef|lamb|cod|al pastor|roast|ribeye|chuck|brisket|tenderloin|sirloin|ham|prosciutto|salami|pepperoni|ribs|rib|meatball|meatballs|tilapia|scallop|scallops|crab|lobster|clams|mussels|halibut|mahi|pork chop|pork chops|poultry|thigh|thighs|drumstick|drumsticks|wing|wings|carnitas|chorizo|pastrami)\b/i.test(lower)) {
    return 'Meat & Seafood';
  }

  // 5. Frozen
  if (/\bfrozen\b/i.test(lower)) {
    return 'Frozen';
  }

  // 6. Beverages & Snacks
  if (/\b(juice|soda|coffee|tea|water|snack|chips|nuts|almonds|peanuts|chocolate|salsa)\b/i.test(lower)) {
    return 'Beverages & Snacks';
  }

  // 7. Produce
  if (/\b(apple|apples|banana|bananas|tomato|tomatoes|onion|onions|garlic|lemon|lemons|lime|limes|spinach|lettuce|potato|potatoes|carrot|carrots|avocado|avocados|bell pepper|bell peppers|pepper|peppers|cilantro|parsley|ginger|mushroom|mushrooms|broccoli|berry|berries|strawberry|blueberry|orange|oranges|jalapeno|corn|squash|butternut squash|chile)\b/i.test(lower)) {
    return 'Produce';
  }

  return 'Pantry & Canned';
};

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': ' 1/2',
  '⅓': ' 1/3',
  '⅔': ' 2/3',
  '¼': ' 1/4',
  '¾': ' 3/4',
  '⅕': ' 1/5',
  '⅖': ' 2/5',
  '⅗': ' 3/5',
  '⅘': ' 4/5',
  '⅙': ' 1/6',
  '⅚': ' 5/6',
  '⅛': ' 1/8',
  '⅜': ' 3/8',
  '⅝': ' 5/8',
  '⅞': ' 7/8'
};

const replaceUnicodeFractions = (input: string): string => {
  let out = input;
  for (const [char, replacement] of Object.entries(UNICODE_FRACTIONS)) {
    out = out.split(char).join(replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
};

const parseNumericToken = (token: string): number | null => {
  const clean = token.trim();
  if (!clean) return null;

  // Mixed number e.g. "1 1/2"
  const mixedMatch = clean.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseFloat(mixedMatch[1]);
    const num = parseFloat(mixedMatch[2]);
    const den = parseFloat(mixedMatch[3]);
    if (den !== 0) return whole + num / den;
  }

  // Simple fraction e.g. "3/4"
  const fracMatch = clean.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = parseFloat(fracMatch[1]);
    const den = parseFloat(fracMatch[2]);
    if (den !== 0) return num / den;
  }

  // Range e.g. "2-3"
  const rangeMatch = clean.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    return (parseFloat(rangeMatch[1]) + parseFloat(rangeMatch[2])) / 2;
  }

  const num = parseFloat(clean);
  return !isNaN(num) && num > 0 ? num : null;
};

/**
 * Parses a measurement string like "3/4 cup", "500g", "2 tbsp", "1 1/2 lbs", "to taste"
 * into a structured { amount, unit }.
 */
export const parseMeasureString = (rawMeasure: string): { amount: number; unit: string } => {
  if (!rawMeasure || !rawMeasure.trim()) {
    return { amount: 1, unit: 'unit' };
  }

  const text = replaceUnicodeFractions(rawMeasure.toLowerCase());

  if (/^(to taste|pinch|dash|garnish|handful|optional|as needed)/.test(text)) {
    return { amount: 1, unit: 'tsp' };
  }

  // Match attached metric/imperial e.g. "500g", "250ml", "16oz", "2tbsp", "1.5kg"
  const attachedMatch = text.match(/^(\d+(?:\.\d+)?)\s*(g|gram|grams|kg|ml|l|oz|lb|lbs|tbsp|tbs|tsp|cup|cups)\b/i);
  if (attachedMatch) {
    const amt = parseFloat(attachedMatch[1]) || 1;
    const rawU = normalizeUnit(attachedMatch[2]);
    return { amount: Math.round(amt * 100) / 100, unit: rawU };
  }

  // Match leading fraction/number + remaining unit e.g. "1 1/2 cups", "3/4 tsp", "2 cloves"
  const leadingMatch = text.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?)\s*(.*)$/);
  if (leadingMatch) {
    const parsedAmt = parseNumericToken(leadingMatch[1]) ?? 1;
    const restUnit = leadingMatch[2].trim();
    if (!restUnit) {
      return { amount: Math.round(parsedAmt * 100) / 100, unit: 'unit' };
    }
    const firstWord = restUnit.split(/\s+/)[0].replace(/[.,()]/g, '');
    return {
      amount: Math.round(parsedAmt * 100) / 100,
      unit: normalizeUnit(firstWord || 'unit')
    };
  }

  return { amount: 1, unit: 'unit' };
};

/**
 * Parses either a combined ingredient string (e.g. "1 1/2 lbs boneless chicken breast, diced")
 * or a separated ingredient + measure pair (e.g. "Chicken Breast", "500g") into a normalized
 * Ingredient-ready object.
 */
export const parseRawIngredientLine = (
  rawLineOrName: string,
  optionalMeasure?: string
): { name: string; amount: number; unit: string; category: PantryCategory } => {
  const cleanedLine = replaceUnicodeFractions(String(rawLineOrName || '').trim())
    .replace(/\([^)]*\)/g, '') // remove parenthetical notes e.g. "(about 2 cups)"
    .replace(/\s+/g, ' ')
    .trim();

  if (optionalMeasure !== undefined && optionalMeasure.trim().length > 0) {
    const { amount, unit } = parseMeasureString(optionalMeasure);
    const normName = normalizeIngredientName(cleanedLine) || cleanedLine || 'Ingredient';
    const converted = normalizeUnitAndAmount(normName, amount, unit);
    return {
      name: normName,
      amount: converted.amount,
      unit: converted.unit,
      category: categorizeIngredient(normName)
    };
  }

  // Combined string e.g. "1 1/2 cups shredded cheddar cheese" or "500g ground beef"
  const combinedAttached = cleanedLine.match(
    /^(\d+(?:\.\d+)?)\s*(g|gram|grams|kg|ml|l|oz|lb|lbs|tbsp|tbs|tsp|cup|cups)\b\s+(?:of\s+)?(.+)$/i
  );
  if (combinedAttached) {
    const rawAmt = parseFloat(combinedAttached[1]) || 1;
    const rawUnit = normalizeUnit(combinedAttached[2]);
    const rawNamePart = combinedAttached[3].split(',')[0].trim();
    const normName = normalizeIngredientName(rawNamePart) || rawNamePart;
    const converted = normalizeUnitAndAmount(normName, rawAmt, rawUnit);
    return {
      name: normName,
      amount: converted.amount,
      unit: converted.unit,
      category: categorizeIngredient(normName)
    };
  }

  const combinedLeading = cleanedLine.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?)\s+([a-zA-Z]+)?\s*(.*)$/
  );
  if (combinedLeading) {
    const parsedAmt = parseNumericToken(combinedLeading[1]) ?? 1;
    const possibleUnit = (combinedLeading[2] || '').toLowerCase().replace(/[.,]/g, '');
    const restText = (combinedLeading[3] || '').trim();

    const knownUnits = [
      'cup', 'cups', 'tbsp', 'tbs', 'tablespoon', 'tablespoons',
      'tsp', 'teaspoon', 'teaspoons', 'lb', 'lbs', 'pound', 'pounds',
      'oz', 'ounce', 'ounces', 'g', 'gram', 'grams', 'kg', 'ml', 'l',
      'clove', 'cloves', 'can', 'cans', 'head', 'heads', 'bunch', 'bunches',
      'slice', 'slices', 'fillet', 'fillets', 'piece', 'pieces', 'pack', 'package', 'pkg', 'box', 'bot', 'bottle'
    ];

    if (knownUnits.includes(possibleUnit) && restText.length > 0) {
      const cleanedNamePart = restText.replace(/^of\s+/i, '').split(',')[0].trim();
      const normName = normalizeIngredientName(cleanedNamePart) || cleanedNamePart;
      const converted = normalizeUnitAndAmount(normName, parsedAmt, normalizeUnit(possibleUnit));
      return {
        name: normName,
        amount: converted.amount,
        unit: converted.unit,
        category: categorizeIngredient(normName)
      };
    } else {
      const fullNamePart = `${combinedLeading[2] || ''} ${restText}`.trim().split(',')[0].trim();
      const normName = normalizeIngredientName(fullNamePart) || fullNamePart || 'Ingredient';
      return {
        name: normName,
        amount: Math.round(parsedAmt * 100) / 100,
        unit: 'unit',
        category: categorizeIngredient(normName)
      };
    }
  }

  const basePart = cleanedLine.split(',')[0].trim();
  const normName = normalizeIngredientName(basePart) || basePart || 'Ingredient';
  return {
    name: normName,
    amount: 1,
    unit: 'unit',
    category: categorizeIngredient(normName)
  };
};

