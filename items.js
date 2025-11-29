// Item system for Fire Emblem

const ITEM_TYPES = {
    WEAPON: 'weapon',
    CONSUMABLE: 'consumable',
    STAT_BOOSTER: 'stat_booster'
};

// Weapon definitions
const WEAPONS = {
    IRON_SWORD: {
        name: 'Iron Sword',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.SWORD,
        might: 5,
        hit: 90,
        crit: 0,
        weight: 5,
        uses: 45,
        maxUses: 45
    },
    STEEL_SWORD: {
        name: 'Steel Sword',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.SWORD,
        might: 8,
        hit: 75,
        crit: 0,
        weight: 10,
        uses: 30,
        maxUses: 30
    },
    IRON_AXE: {
        name: 'Iron Axe',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.AXE,
        might: 7,
        hit: 80,
        crit: 0,
        weight: 8,
        uses: 45,
        maxUses: 45
    },
    STEEL_AXE: {
        name: 'Steel Axe',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.AXE,
        might: 11,
        hit: 65,
        crit: 0,
        weight: 13,
        uses: 30,
        maxUses: 30
    },
    IRON_LANCE: {
        name: 'Iron Lance',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.LANCE,
        might: 6,
        hit: 85,
        crit: 0,
        weight: 7,
        uses: 45,
        maxUses: 45
    },
    STEEL_LANCE: {
        name: 'Steel Lance',
        type: ITEM_TYPES.WEAPON,
        weaponType: WEAPON_TYPES.LANCE,
        might: 10,
        hit: 70,
        crit: 0,
        weight: 12,
        uses: 30,
        maxUses: 30
    }
};

// Consumable items
const CONSUMABLES = {
    VULNERARY: {
        name: 'Vulnerary',
        type: ITEM_TYPES.CONSUMABLE,
        effect: 'heal',
        healAmount: 10,
        uses: 3,
        maxUses: 3
    },
    ELIXIR: {
        name: 'Elixir',
        type: ITEM_TYPES.CONSUMABLE,
        effect: 'heal',
        healAmount: 999, // Full heal
        uses: 1,
        maxUses: 1
    }
};

// Create a copy of an item
function createItem(itemTemplate) {
    return JSON.parse(JSON.stringify(itemTemplate));
}

// Get equipped weapon from unit
function getEquippedWeapon(unit) {
    if (!unit.inventory || unit.inventory.length === 0) return null;
    
    // Find first weapon in inventory
    for (const item of unit.inventory) {
        if (item.type === ITEM_TYPES.WEAPON) {
            return item;
        }
    }
    
    return null;
}

// Add item to unit inventory
function addItemToInventory(unit, item) {
    if (!unit.inventory) {
        unit.inventory = [];
    }
    
    if (unit.inventory.length >= 5) {
        return false; // Inventory full
    }
    
    unit.inventory.push(createItem(item));
    return true;
}

// Use consumable item
function useConsumable(unit, itemIndex) {
    if (!unit.inventory || itemIndex >= unit.inventory.length) {
        return false;
    }
    
    const item = unit.inventory[itemIndex];
    
    if (item.type !== ITEM_TYPES.CONSUMABLE) {
        return false;
    }
    
    if (item.uses <= 0) {
        return false;
    }
    
    // Apply effect
    if (item.effect === 'heal') {
        unit.currentHP = Math.min(unit.maxHP, unit.currentHP + item.healAmount);
    }
    
    // Decrease uses
    item.uses--;
    
    // Remove if used up
    if (item.uses <= 0) {
        unit.inventory.splice(itemIndex, 1);
    }
    
    return true;
}

// Use weapon (decrease durability)
function useWeapon(unit, weapon) {
    if (!weapon || weapon.type !== ITEM_TYPES.WEAPON) {
        return false;
    }
    
    weapon.uses--;
    
    if (weapon.uses <= 0) {
        // Remove broken weapon from inventory
        const index = unit.inventory.indexOf(weapon);
        if (index > -1) {
            unit.inventory.splice(index, 1);
        }
        return false; // Weapon broken
    }
    
    return true;
}

// Initialize default inventory for character
function initializeCharacterInventory(unit) {
    unit.inventory = [];
    
    // Add default weapon based on class
    let defaultWeapon = null;
    if (unit.weapon === WEAPON_TYPES.SWORD) {
        defaultWeapon = createItem(WEAPONS.IRON_SWORD);
    } else if (unit.weapon === WEAPON_TYPES.AXE) {
        defaultWeapon = createItem(WEAPONS.IRON_AXE);
    } else if (unit.weapon === WEAPON_TYPES.LANCE) {
        defaultWeapon = createItem(WEAPONS.IRON_LANCE);
    }
    
    if (defaultWeapon) {
        addItemToInventory(unit, defaultWeapon);
    }
    
    // Add a vulnerary
    addItemToInventory(unit, createItem(CONSUMABLES.VULNERARY));
}


