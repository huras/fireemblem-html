// Battle system state
let battleState = {
    isPlayerTurn: true,
    battleActive: false,
    turnNumber: 1
};

// Calculate weapon triangle modifier
function weaponTriangleModifier(attackerWeapon, defenderWeapon) {
    // Sword > Axe > Lance > Sword
    if (attackerWeapon === WEAPON_TYPES.SWORD && defenderWeapon === WEAPON_TYPES.AXE) {
        return 0.2; // +20% advantage
    }
    if (attackerWeapon === WEAPON_TYPES.AXE && defenderWeapon === WEAPON_TYPES.LANCE) {
        return 0.2; // +20% advantage
    }
    if (attackerWeapon === WEAPON_TYPES.LANCE && defenderWeapon === WEAPON_TYPES.SWORD) {
        return 0.2; // +20% advantage
    }
    
    // Disadvantage cases
    if (attackerWeapon === WEAPON_TYPES.SWORD && defenderWeapon === WEAPON_TYPES.LANCE) {
        return -0.2; // -20% disadvantage
    }
    if (attackerWeapon === WEAPON_TYPES.AXE && defenderWeapon === WEAPON_TYPES.SWORD) {
        return -0.2; // -20% disadvantage
    }
    if (attackerWeapon === WEAPON_TYPES.LANCE && defenderWeapon === WEAPON_TYPES.AXE) {
        return -0.2; // -20% disadvantage
    }
    
    return 0; // Neutral
}

// Calculate damage
function calculateDamage(attacker, defender, isCritical = false) {
    // Base damage = ATK - DEF (minimum 1)
    let baseDamage = Math.max(1, attacker.atk - defender.def);
    
    // Apply weapon triangle modifier
    const triangleMod = weaponTriangleModifier(attacker.weapon, defender.weapon);
    let finalDamage = Math.floor(baseDamage * (1 + triangleMod));
    
    // Ensure minimum 1 damage
    finalDamage = Math.max(1, finalDamage);
    
    // Critical hit multiplies damage by 3
    if (isCritical) {
        finalDamage = finalDamage * 3;
    }
    
    return finalDamage;
}

// Check if critical hit occurs
function checkCritical(attacker) {
    // Critical chance = LUK%
    const criticalChance = attacker.luk;
    const roll = Math.random() * 100;
    return roll < criticalChance;
}

// Check speed advantage for double attack
function checkSpeedAdvantage(attacker, defender) {
    // If attacker's SPD >= defender's SPD + 5, double attack
    return attacker.spd >= (defender.spd + 5);
}

// Execute an attack
function executeAttack(attacker, defender) {
    const attacks = [];
    const isCritical = checkCritical(attacker);
    const canDouble = checkSpeedAdvantage(attacker, defender);
    
    // First attack
    const damage1 = calculateDamage(attacker, defender, isCritical);
    defender.currentHP = Math.max(0, defender.currentHP - damage1);
    
    attacks.push({
        attacker: attacker,
        defender: defender,
        damage: damage1,
        isCritical: isCritical,
        hit: true
    });
    
    // Double attack if speed advantage
    if (canDouble && defender.currentHP > 0) {
        const isCritical2 = checkCritical(attacker);
        const damage2 = calculateDamage(attacker, defender, isCritical2);
        defender.currentHP = Math.max(0, defender.currentHP - damage2);
        
        attacks.push({
            attacker: attacker,
            defender: defender,
            damage: damage2,
            isCritical: isCritical2,
            hit: true,
            isDouble: true
        });
    }
    
    return attacks;
}

// Check if battle has ended
function checkBattleEnd() {
    if (playerCharacter.currentHP <= 0) {
        return 'defeat';
    }
    if (enemyCharacter.currentHP <= 0) {
        return 'victory';
    }
    return null;
}

// Start the battle
function startBattle() {
    initializeBattle();
    battleState.isPlayerTurn = true;
    battleState.battleActive = true;
    battleState.turnNumber = 1;
    
    updateUI();
    addLogEntry('Battle begins!', 'info');
    addLogEntry(`${playerCharacter.name} (${playerCharacter.class}) vs ${enemyCharacter.name} (${enemyCharacter.class})`, 'info');
}

// Handle player attack
function playerAttack() {
    if (!battleState.battleActive || !battleState.isPlayerTurn) {
        return;
    }
    
    // Disable buttons during attack
    setButtonsEnabled(false);
    
    // Execute player attack
    const attacks = executeAttack(playerCharacter, enemyCharacter);
    
    // Animate and show damage
    animateAttack('player', attacks);
    
    // Check if battle ended
    const result = checkBattleEnd();
    if (result) {
        setTimeout(() => {
            endBattle(result);
        }, 2000);
        return;
    }
    
    // Enemy turn after delay
    setTimeout(() => {
        enemyTurn();
    }, 1500);
}

// Handle enemy turn
function enemyTurn() {
    if (!battleState.battleActive || battleState.isPlayerTurn) {
        return;
    }
    
    battleState.isPlayerTurn = false;
    updateTurnIndicator();
    
    // Execute enemy attack
    const attacks = executeAttack(enemyCharacter, playerCharacter);
    
    // Animate and show damage
    animateAttack('enemy', attacks);
    
    // Check if battle ended
    const result = checkBattleEnd();
    if (result) {
        setTimeout(() => {
            endBattle(result);
        }, 2000);
        return;
    }
    
    // Switch back to player turn
    setTimeout(() => {
        battleState.isPlayerTurn = true;
        battleState.turnNumber++;
        updateTurnIndicator();
        setButtonsEnabled(true);
    }, 1500);
}

// Handle wait action
function playerWait() {
    if (!battleState.battleActive || !battleState.isPlayerTurn) {
        return;
    }
    
    addLogEntry(`${playerCharacter.name} waits...`, 'player-action');
    battleState.isPlayerTurn = false;
    
    setTimeout(() => {
        enemyTurn();
    }, 500);
}

// End battle
function endBattle(result) {
    battleState.battleActive = false;
    setButtonsEnabled(false);
    displayBattleResult(result);
}

// Restart battle
function restartBattle() {
    startBattle();
    hideBattleResult();
}


