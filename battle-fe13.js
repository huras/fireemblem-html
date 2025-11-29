// Fire Emblem Awakening (FE13) Battle Formulas
// Based on: https://fireemblem.fandom.com/wiki/Battle_Formulas

// Calculate Avoid stat
function calculateAvoid(unit, terrainBonus = 0, supportBonus = 0) {
    return (unit.spd * 2) + (unit.luk / 2) + terrainBonus + supportBonus;
}

// Calculate Hit Rate
function calculateHitRate(attacker, defender, weaponHit, terrainBonus = 0, supportBonus = 0) {
    const skillBonus = attacker.skl * 2;
    const luckBonus = attacker.luk / 2;
    const defenderAvoid = calculateAvoid(defender, terrainBonus, supportBonus);
    
    let hitRate = skillBonus + luckBonus + weaponHit - defenderAvoid;
    
    // Cap between 0 and 100
    hitRate = Math.max(0, Math.min(100, Math.floor(hitRate)));
    
    return hitRate;
}

// Calculate Critical Rate
function calculateCriticalRate(attacker, defender, weaponCrit = 0, supportBonus = 0) {
    const skillBonus = attacker.skl / 2;
    let critRate = skillBonus + weaponCrit + supportBonus - defender.luk;
    
    // Cap between 0 and 100
    critRate = Math.max(0, Math.min(100, Math.floor(critRate)));
    
    return critRate;
}

// Calculate Attack Speed (AS)
function calculateAttackSpeed(unit, weaponWeight = 0) {
    let as = unit.spd;
    
    // Weight penalty if weapon is heavier than constitution
    if (weaponWeight > unit.con) {
        as -= (weaponWeight - unit.con);
    }
    
    return Math.max(0, as);
}

// Check if unit can double attack
function canDoubleAttack(attacker, defender, attackerWeaponWeight = 0, defenderWeaponWeight = 0) {
    const attackerAS = calculateAttackSpeed(attacker, attackerWeaponWeight);
    const defenderAS = calculateAttackSpeed(defender, defenderWeaponWeight);
    
    // Need 5+ more AS than opponent to double
    return attackerAS >= (defenderAS + 5);
}

// Weapon triangle modifier (FE13: +1/-1 ATK, +10/-10 Hit)
function getWeaponTriangleModifier(attackerWeapon, defenderWeapon) {
    let atkMod = 0;
    let hitMod = 0;
    
    // Sword > Axe > Lance > Sword
    if (attackerWeapon === WEAPON_TYPES.SWORD && defenderWeapon === WEAPON_TYPES.AXE) {
        atkMod = 1;  // Advantage
        hitMod = 10;
    } else if (attackerWeapon === WEAPON_TYPES.AXE && defenderWeapon === WEAPON_TYPES.LANCE) {
        atkMod = 1;
        hitMod = 10;
    } else if (attackerWeapon === WEAPON_TYPES.LANCE && defenderWeapon === WEAPON_TYPES.SWORD) {
        atkMod = 1;
        hitMod = 10;
    } else if (attackerWeapon === WEAPON_TYPES.SWORD && defenderWeapon === WEAPON_TYPES.LANCE) {
        atkMod = -1;  // Disadvantage
        hitMod = -10;
    } else if (attackerWeapon === WEAPON_TYPES.AXE && defenderWeapon === WEAPON_TYPES.SWORD) {
        atkMod = -1;
        hitMod = -10;
    } else if (attackerWeapon === WEAPON_TYPES.LANCE && defenderWeapon === WEAPON_TYPES.AXE) {
        atkMod = -1;
        hitMod = -10;
    }
    
    return { atkMod, hitMod };
}

// Calculate damage
function calculateDamage(attacker, defender, weaponMight = 0, weaponTriangleAtkMod = 0) {
    const attack = attacker.str + weaponMight + weaponTriangleAtkMod;
    const damage = attack - defender.def;
    
    // Minimum 0 damage (can't heal enemies)
    return Math.max(0, damage);
}

// Check if attack hits
function checkHit(hitRate) {
    const roll = Math.random() * 100;
    return roll < hitRate;
}

// Check if critical hit occurs
function checkCritical(criticalRate) {
    const roll = Math.random() * 100;
    return roll < criticalRate;
}

// Execute a single attack
function executeSingleAttack(attacker, defender, weapon) {
    const result = {
        hit: false,
        critical: false,
        damage: 0,
        attacker,
        defender
    };
    
    // Get terrain bonus for defender
    let terrainBonus = 0;
    if (typeof getDefensiveBonus !== 'undefined') {
        terrainBonus = getDefensiveBonus(defender.x, defender.y);
    }
    
    // Calculate weapon triangle modifier
    const triangleMod = getWeaponTriangleModifier(
        weapon.weaponType || attacker.weapon,
        defender.weapon
    );
    
    // Calculate hit rate
    const hitRate = calculateHitRate(
        attacker,
        defender,
        (weapon.hit || 0) + triangleMod.hitMod,
        terrainBonus
    );
    
    // Check if hit
    if (!checkHit(hitRate)) {
        result.hit = false;
        return result;
    }
    
    result.hit = true;
    
    // Check critical
    const critRate = calculateCriticalRate(attacker, defender, weapon.crit || 0);
    result.critical = checkCritical(critRate);
    
    // Calculate damage
    let damage = calculateDamage(attacker, defender, weapon.might || 0, triangleMod.atkMod);
    
    // Critical hits do 3x damage
    if (result.critical) {
        damage = damage * 3;
    }
    
    result.damage = damage;
    
    return result;
}

// Execute full combat (attacker and defender exchange attacks)
function executeCombat(attacker, defender, attackerWeapon, defenderWeapon = null) {
    const combatResults = {
        attackerAttack: null,
        defenderCounter: null,
        attackerSecond: null,
        defenderSecond: null,
        levelUpResults: [] // Store any level ups that occur
    };
    
    // Track total damage dealt for EXP calculation
    let attackerTotalDamage = 0;
    let defenderTotalDamage = 0;
    
    // Get defender weapon if not provided
    if (!defenderWeapon && typeof getUnitWeapon !== 'undefined') {
        defenderWeapon = getUnitWeapon(defender);
    }
    
    // Attacker's first attack
    combatResults.attackerAttack = executeSingleAttack(attacker, defender, attackerWeapon);
    if (combatResults.attackerAttack.hit) {
        defender.currentHP = Math.max(0, defender.currentHP - combatResults.attackerAttack.damage);
        attackerTotalDamage += combatResults.attackerAttack.damage;
    }
    
    // Check if defender can counter-attack (if alive and in range)
    if (defender.currentHP > 0 && defenderWeapon) {
        const attackerWeaponWeight = attackerWeapon.weight || 0;
        const defenderWeaponWeight = defenderWeapon.weight || 0;
        
        // Defender counter-attacks (if in range - melee weapons always counter melee)
        combatResults.defenderCounter = executeSingleAttack(defender, attacker, defenderWeapon);
        if (combatResults.defenderCounter.hit) {
            attacker.currentHP = Math.max(0, attacker.currentHP - combatResults.defenderCounter.damage);
            defenderTotalDamage += combatResults.defenderCounter.damage;
        }
        
        // Check for double attacks
        if (attacker.currentHP > 0 && defender.currentHP > 0) {
            // Attacker's second attack if they can double
            if (canDoubleAttack(attacker, defender, attackerWeaponWeight, defenderWeaponWeight)) {
                combatResults.attackerSecond = executeSingleAttack(attacker, defender, attackerWeapon);
                if (combatResults.attackerSecond.hit) {
                    defender.currentHP = Math.max(0, defender.currentHP - combatResults.attackerSecond.damage);
                    attackerTotalDamage += combatResults.attackerSecond.damage;
                }
            }
            
            // Defender's second attack if they can double (and still alive)
            if (defender.currentHP > 0 && canDoubleAttack(defender, attacker, defenderWeaponWeight, attackerWeaponWeight)) {
                combatResults.defenderSecond = executeSingleAttack(defender, attacker, defenderWeapon);
                if (combatResults.defenderSecond.hit) {
                    attacker.currentHP = Math.max(0, attacker.currentHP - combatResults.defenderSecond.damage);
                    defenderTotalDamage += combatResults.defenderSecond.damage;
                }
            }
        }
    }
    
    // Award experience based on damage dealt (only for player units)
    if (attackerTotalDamage > 0 && attacker.isPlayer && typeof gainExperience !== 'undefined') {
        const levelUpResult = gainExperience(attacker, attackerTotalDamage);
        if (levelUpResult) {
            combatResults.levelUpResults.push(levelUpResult);
        }
    }
    
    if (defenderTotalDamage > 0 && defender.isPlayer && typeof gainExperience !== 'undefined') {
        const levelUpResult = gainExperience(defender, defenderTotalDamage);
        if (levelUpResult) {
            combatResults.levelUpResults.push(levelUpResult);
        }
    }
    
    return combatResults;
}

// Get battle forecast (preview of combat outcome)
function getBattleForecast(attacker, defender, attackerWeapon) {
    const forecast = {
        attackerDamage: 0,
        attackerHitRate: 0,
        attackerCritRate: 0,
        defenderDamage: 0,
        defenderHitRate: 0,
        defenderCritRate: 0,
        canDouble: false,
        canBeDoubled: false
    };
    
    // Get defender weapon
    const defenderWeapon = typeof getUnitWeapon !== 'undefined' ? getUnitWeapon(defender) : null;
    
    if (!defenderWeapon) {
        return forecast;
    }
    
    // Terrain bonus
    let terrainBonus = 0;
    if (typeof getDefensiveBonus !== 'undefined') {
        terrainBonus = getDefensiveBonus(defender.x, defender.y);
    }
    
    // Weapon triangle
    const triangleMod = getWeaponTriangleModifier(
        attackerWeapon.weaponType || attacker.weapon,
        defender.weapon
    );
    
    // Attacker stats
    forecast.attackerDamage = calculateDamage(
        attacker,
        defender,
        attackerWeapon.might || 0,
        triangleMod.atkMod
    );
    forecast.attackerHitRate = calculateHitRate(
        attacker,
        defender,
        (attackerWeapon.hit || 0) + triangleMod.hitMod,
        terrainBonus
    );
    forecast.attackerCritRate = calculateCriticalRate(
        attacker,
        defender,
        attackerWeapon.crit || 0
    );
    
    // Defender stats (reversed triangle)
    const reverseTriangleMod = getWeaponTriangleModifier(
        defender.weapon,
        attackerWeapon.weaponType || attacker.weapon
    );
    
    forecast.defenderDamage = calculateDamage(
        defender,
        attacker,
        defenderWeapon.might || 0,
        reverseTriangleMod.atkMod
    );
    forecast.defenderHitRate = calculateHitRate(
        defender,
        attacker,
        (defenderWeapon.hit || 0) + reverseTriangleMod.hitMod,
        0
    );
    forecast.defenderCritRate = calculateCriticalRate(
        defender,
        attacker,
        defenderWeapon.crit || 0
    );
    
    // Double attack checks
    const attackerAS = calculateAttackSpeed(attacker, attackerWeapon.weight || 0);
    const defenderAS = calculateAttackSpeed(defender, defenderWeapon.weight || 0);
    
    forecast.canDouble = attackerAS >= (defenderAS + 5);
    forecast.canBeDoubled = defenderAS >= (attackerAS + 5);
    
    return forecast;
}
