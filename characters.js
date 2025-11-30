// Character classes and weapon types
const WEAPON_TYPES = {
    SWORD: 'Sword',
    AXE: 'Axe',
    LANCE: 'Lance'
};

const CHARACTER_CLASSES = {
    MYRMIDON: {
        name: 'Myrmidon',
        weapon: WEAPON_TYPES.SWORD,
        baseStats: {
            hp: 20,
            str: 8,
            def: 3,
            spd: 10,
            skl: 12,
            luk: 5,
            con: 8,
            mov: 5
        },
        growthRates: {
            hp: 60,    // 60% chance to gain +1 HP
            str: 40,   // 40% chance to gain +1 STR
            def: 20,   // 20% chance to gain +1 DEF
            spd: 50,   // 50% chance to gain +1 SPD
            skl: 55,   // 55% chance to gain +1 SKL
            luk: 35    // 35% chance to gain +1 LUK
        }
    },
    FIGHTER: {
        name: 'Fighter',
        weapon: WEAPON_TYPES.AXE,
        baseStats: {
            hp: 25,
            str: 10,
            def: 4,
            spd: 6,
            skl: 7,
            luk: 3,
            con: 11,
            mov: 5
        },
        growthRates: {
            hp: 70,    // 70% chance to gain +1 HP
            str: 50,   // 50% chance to gain +1 STR
            def: 30,   // 30% chance to gain +1 DEF
            spd: 30,   // 30% chance to gain +1 SPD
            skl: 35,   // 35% chance to gain +1 SKL
            luk: 25    // 25% chance to gain +1 LUK
        }
    },
    SOLDIER: {
        name: 'Soldier',
        weapon: WEAPON_TYPES.LANCE,
        baseStats: {
            hp: 22,
            str: 9,
            def: 5,
            spd: 7,
            skl: 8,
            luk: 4,
            con: 9,
            mov: 5
        },
        growthRates: {
            hp: 65,    // 65% chance to gain +1 HP
            str: 45,   // 45% chance to gain +1 STR
            def: 35,   // 35% chance to gain +1 DEF
            spd: 40,   // 40% chance to gain +1 SPD
            skl: 45,   // 45% chance to gain +1 SKL
            luk: 30    // 30% chance to gain +1 LUK
        }
    },
    CAVALIER: {
        name: 'Cavalier',
        weapon: WEAPON_TYPES.SWORD,
        baseStats: {
            hp: 24,
            str: 9,
            def: 6,
            spd: 8,
            skl: 9,
            luk: 5,
            con: 10,
            mov: 7  // Mounted units have more movement
        },
        growthRates: {
            hp: 65,    // 65% chance to gain +1 HP
            str: 40,   // 40% chance to gain +1 STR
            def: 30,   // 30% chance to gain +1 DEF
            spd: 45,   // 45% chance to gain +1 SPD
            skl: 40,   // 40% chance to gain +1 SKL
            luk: 35    // 35% chance to gain +1 LUK
        }
    }
};

// Create a character instance with map position
function createCharacter(name, characterClass, isPlayer = true, x = 0, y = 0) {
    return {
        name: name,
        class: characterClass.name,
        weapon: characterClass.weapon,
        maxHP: characterClass.baseStats.hp,
        currentHP: characterClass.baseStats.hp,
        str: characterClass.baseStats.str,  // Strength (renamed from atk for FE13)
        def: characterClass.baseStats.def,
        spd: characterClass.baseStats.spd,
        skl: characterClass.baseStats.skl,  // Skill
        luk: characterClass.baseStats.luk,
        con: characterClass.baseStats.con,  // Constitution
        mov: characterClass.baseStats.mov,  // Movement
        // Level and experience
        level: 1,
        experience: 0,
        maxLevel: 20,
        // Map position
        x: x,
        y: y,
        // Inventory (max 5 items)
        inventory: [],
        // Turn state
        moved: false,
        acted: false,
        hasActed: false,  // New flag for turn-based action tracking
        // Player/Enemy flag
        isPlayer: isPlayer,
        // AI preset for enemies
        aiPreset: isPlayer ? null : 'advance',
        // Pair Up system
        pairedWith: null,  // Reference to paired unit or null
        isLeading: true,   // If paired, which unit is "leading"
        // Currency for trading
        gold: 0           // Currency (if trading with allies)
    };
}

// Initialize default battle characters (legacy - for old battle system)
let playerCharacter = null;
let enemyCharacter = null;

// Initialize battle with default characters (legacy)
function initializeBattle() {
    playerCharacter = createCharacter('Ike', CHARACTER_CLASSES.MYRMIDON, true);
    enemyCharacter = createCharacter('Hector', CHARACTER_CLASSES.FIGHTER, false);
}

// Get weapon emoji
function getWeaponEmoji(weaponType) {
    switch(weaponType) {
        case WEAPON_TYPES.SWORD:
            return '⚔️';
        case WEAPON_TYPES.AXE:
            return '🪓';
        case WEAPON_TYPES.LANCE:
            return '🔱';
        default:
            return '⚔️';
    }
}

// Roll stat growth based on growth rate percentage
function rollStatGrowth(growthRate) {
    const roll = Math.random() * 100;
    return roll < growthRate;
}

// Gain experience based on damage dealt
function gainExperience(unit, damage) {
    if (!unit || unit.currentHP <= 0 || unit.level >= unit.maxLevel) {
        return false; // Dead units or max level units don't gain EXP
    }
    
    // EXP formula: 1 EXP per point of damage dealt (capped at reasonable amount)
    const expGain = Math.min(damage, 20); // Cap at 20 EXP per combat
    unit.experience += expGain;
    
    // Log EXP gain (only for player units)
    if (unit.isPlayer && typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit.name} gained ${expGain} EXP! (${unit.experience}/100)`, 'player-action');
    }
    
    // Check for level up
    return checkLevelUp(unit);
}

// Check if unit should level up
function checkLevelUp(unit) {
    if (!unit || unit.currentHP <= 0 || unit.level >= unit.maxLevel) {
        return false;
    }
    
    if (unit.experience >= 100) {
        return levelUp(unit);
    }
    
    return false;
}

// Execute level up with random stat growths
function levelUp(unit) {
    if (!unit || unit.currentHP <= 0 || unit.level >= unit.maxLevel) {
        return null;
    }
    
    // Find the class data to get growth rates
    let classData = null;
    for (const key in CHARACTER_CLASSES) {
        if (CHARACTER_CLASSES[key].name === unit.class) {
            classData = CHARACTER_CLASSES[key];
            break;
        }
    }
    
    if (!classData || !classData.growthRates) {
        console.warn(`No growth rates found for class: ${unit.class}`);
        return null;
    }
    
    const oldLevel = unit.level;
    const statIncreases = {
        hp: 0,
        str: 0,
        def: 0,
        spd: 0,
        skl: 0,
        luk: 0
    };
    
    // Increase level
    unit.level += 1;
    
    // Handle experience overflow (if EXP > 100, carry over)
    if (unit.experience > 100) {
        unit.experience = unit.experience - 100;
    } else {
        unit.experience = 0;
    }
    
    // Roll stat growths
    const growthRates = classData.growthRates;
    
    if (rollStatGrowth(growthRates.hp)) {
        unit.maxHP += 1;
        unit.currentHP += 1; // Also heal by 1 HP
        statIncreases.hp = 1;
    }
    
    if (rollStatGrowth(growthRates.str)) {
        unit.str += 1;
        statIncreases.str = 1;
    }
    
    if (rollStatGrowth(growthRates.def)) {
        unit.def += 1;
        statIncreases.def = 1;
    }
    
    if (rollStatGrowth(growthRates.spd)) {
        unit.spd += 1;
        statIncreases.spd = 1;
    }
    
    if (rollStatGrowth(growthRates.skl)) {
        unit.skl += 1;
        statIncreases.skl = 1;
    }
    
    if (rollStatGrowth(growthRates.luk)) {
        unit.luk += 1;
        statIncreases.luk = 1;
    }
    
    // Ensure HP doesn't exceed max
    unit.currentHP = Math.min(unit.currentHP, unit.maxHP);
    
    return {
        unit: unit,
        oldLevel: oldLevel,
        newLevel: unit.level,
        statIncreases: statIncreases
    };
}
