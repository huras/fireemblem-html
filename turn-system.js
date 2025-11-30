// Turn and phase management system

const PHASES = {
    PLAYER: 'player',
    ENEMY: 'enemy',
    BATTLE: 'battle'
};

let gameState = {
    phase: PHASES.PLAYER,
    turnNumber: 1,
    currentPlayerUnitIndex: 0,
    battleActive: false
};

// Get current phase
function getCurrentPhase() {
    return gameState.phase;
}

// Get turn number
function getTurnNumber() {
    return gameState.turnNumber;
}

// Start player phase
function startPlayerPhase() {
    gameState.phase = PHASES.PLAYER;
    
    // Log phase start
    if (typeof addLogEntry !== 'undefined') {
        const turnNum = getTurnNumber ? getTurnNumber() : 1;
        addLogEntry(`=== Turn ${turnNum} - Player Phase ===`, 'info');
    }
    
    // Update UI turn indicator
    if (typeof updateTurnIndicator !== 'undefined') {
        updateTurnIndicator();
    }
    
    // Reset all player unit flags
    if (typeof resetPlayerUnitTurnFlags !== 'undefined') {
        resetPlayerUnitTurnFlags();
    }
    
    // Reset current player unit index
    gameState.currentPlayerUnitIndex = 0;
    
    // Clear any selection - let player manually select units
    if (typeof deselectUnit !== 'undefined') {
        deselectUnit();
    }
    if (typeof clearOverlays !== 'undefined') {
        clearOverlays();
    }
    
    // Re-render map to restore unit opacity after turn reset
    if (typeof renderMap !== 'undefined') {
        renderMap();
    }
    
    // Don't auto-select - let player choose which unit to move
    // selectNextPlayerUnit(); // Removed - no auto-selection
}

// Select next available player unit
function selectNextPlayerUnit() {
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    const aliveUnits = playerUnits.filter(u => u.currentHP > 0 && (!u.moved || !u.acted));
    
    if (aliveUnits.length === 0) {
        // All units have acted, end player phase
        endPlayerPhase();
        return null;
    }
    
    // Select first available unit
    const unit = aliveUnits[0];
    if (typeof selectUnit !== 'undefined') {
        selectUnit(unit);
    }
    
    return unit;
}

// Check if all player units have acted
function checkPlayerPhaseComplete() {
    if (typeof allPlayerUnitsActed !== 'undefined') {
        return allPlayerUnitsActed();
    }
    
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    if (playerUnits.length === 0) return true;
    
    // A unit has "acted" if it has acted OR is dead (can't act)
    // Check both hasActed (new) and acted (legacy) for compatibility
    return playerUnits.every(u => u.currentHP <= 0 || u.hasActed || u.acted);
}

// End player phase
function endPlayerPhase() {
    // Clear selection
    if (typeof deselectUnit !== 'undefined') {
        deselectUnit();
    }
    
    // Clear overlays
    if (typeof clearOverlays !== 'undefined') {
        clearOverlays();
    }
    
    // Start enemy phase
    startEnemyPhase();
}

// Start enemy phase
function startEnemyPhase() {
    gameState.phase = PHASES.ENEMY;
    
    // Log phase start
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry('=== Enemy Phase ===', 'info');
    }
    
    // Update UI turn indicator
    if (typeof updateTurnIndicator !== 'undefined') {
        updateTurnIndicator();
    }
    
    // Execute AI for all enemy units
    executeEnemyPhase();
}

// Execute enemy phase (all enemy units act)
async function executeEnemyPhase() {
    const enemyUnits = typeof getEnemyUnits !== 'undefined' ? getEnemyUnits() : [];
    const aliveEnemies = enemyUnits.filter(u => u.currentHP > 0);
    
    if (aliveEnemies.length === 0) {
        // All enemies defeated - victory!
        endBattle('victory');
        return;
    }
    
    // Process each enemy unit
    for (const enemy of aliveEnemies) {
        if (enemy.currentHP <= 0) continue;
        
        // Execute AI decision
        const aiDecision = typeof executeEnemyAI !== 'undefined' 
            ? executeEnemyAI(enemy) 
            : { action: 'wait' };
        
        // Execute action with delay for visibility
        await new Promise(resolve => setTimeout(resolve, 500));
        
        await executeEnemyAction(enemy, aiDecision);
        
        // Small delay between enemy actions
        await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    // Check for victory/defeat
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    const alivePlayers = playerUnits.filter(u => u.currentHP > 0);
    
    if (alivePlayers.length === 0) {
        endBattle('defeat');
        return;
    }
    
    // Increment turn and start next player phase
    gameState.turnNumber++;
    startPlayerPhase();
}

// Execute enemy action
async function executeEnemyAction(enemy, decision) {
    if (decision.action === 'attack' && decision.target) {
        // Log enemy attack
        if (typeof addLogEntry !== 'undefined') {
            addLogEntry(`${enemy.name} attacks ${decision.target.name}!`, 'enemy-action');
        }
        // Attack player unit
        await triggerBattle(enemy, decision.target, false);
        enemy.acted = true;
    } else if (decision.action === 'move') {
        // Move enemy unit with animation
        if (typeof findPath !== 'undefined' && typeof animateUnitMovement !== 'undefined') {
            // Calculate path to target position
            const path = findPath(enemy.x, enemy.y, decision.x, decision.y, enemy.mov, false);
            
            if (path && path.length > 1) {
                // Animate movement
                await animateUnitMovement(enemy, path);
                enemy.moved = true;
                
                // Log enemy movement
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${enemy.name} moved to (${enemy.x}, ${enemy.y})`, 'enemy-action');
                }
                
                // Re-render map after movement
                if (typeof renderMap !== 'undefined') {
                    renderMap();
                }
                
                // Small delay before checking for attack
                await new Promise(resolve => setTimeout(resolve, 200));
                
                // Check if can attack after moving
                const aiDecision = typeof executeEnemyAI !== 'undefined' 
                    ? executeEnemyAI(enemy) 
                    : { action: 'wait' };
                
                if (aiDecision.action === 'attack' && aiDecision.target) {
                    await new Promise(resolve => setTimeout(resolve, 300));
                    if (typeof addLogEntry !== 'undefined') {
                        addLogEntry(`${enemy.name} attacks ${aiDecision.target.name}!`, 'enemy-action');
                    }
                    await triggerBattle(enemy, aiDecision.target, false);
                    enemy.acted = true;
                } else {
                    enemy.acted = true;
                }
            } else {
                // Fallback: instant movement if pathfinding fails
                if (typeof moveUnit !== 'undefined') {
                    moveUnit(enemy, decision.x, decision.y);
                    enemy.moved = true;
                    
                    if (typeof addLogEntry !== 'undefined') {
                        addLogEntry(`${enemy.name} moved to (${enemy.x}, ${enemy.y})`, 'enemy-action');
                    }
                    
                    if (typeof renderMap !== 'undefined') {
                        renderMap();
                    }
                    
                    enemy.acted = true;
                }
            }
        } else {
            // Fallback: instant movement if animation functions not available
            if (typeof moveUnit !== 'undefined') {
                moveUnit(enemy, decision.x, decision.y);
                enemy.moved = true;
                
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${enemy.name} moved to (${enemy.x}, ${enemy.y})`, 'enemy-action');
                }
                
                if (typeof renderMap !== 'undefined') {
                    renderMap();
                }
                
                enemy.acted = true;
            }
        }
    } else {
        // Wait
        if (typeof addLogEntry !== 'undefined') {
            addLogEntry(`${enemy.name} waits...`, 'enemy-action');
        }
        enemy.acted = true;
    }
}

// Trigger battle between two units
async function triggerBattle(attacker, defender, isPlayerPhase = true, skipForecast = false) {
    console.log('[BATTLE] triggerBattle called:', attacker?.name, 'vs', defender?.name, 'isPlayerPhase:', isPlayerPhase, 'skipForecast:', skipForecast);
    gameState.battleActive = true;
    gameState.phase = PHASES.BATTLE;
    
    // Update UI to disable end turn button during battle
    if (typeof updateTurnIndicator !== 'undefined') {
        updateTurnIndicator();
    }
    
    // Get weapons
    const attackerWeapon = typeof getUnitWeapon !== 'undefined' 
        ? getUnitWeapon(attacker) 
        : null;
    
    if (!attackerWeapon) {
        console.warn('[BATTLE] No weapon found for attacker:', attacker?.name);
        gameState.battleActive = false;
        gameState.phase = isPlayerPhase ? PHASES.PLAYER : PHASES.ENEMY;
        return;
    }
    
    // Show battle forecast/preview (unless skipped)
    if (!skipForecast && typeof showBattleForecast !== 'undefined') {
        showBattleForecast(attacker, defender, attackerWeapon);
        // Wait a bit for preview
        await new Promise(resolve => setTimeout(resolve, 800));
    }
    
    // Execute combat
    console.log('[BATTLE] Executing combat...');
    const combatResults = typeof executeCombat !== 'undefined'
        ? executeCombat(attacker, defender, attackerWeapon)
        : null;
    
    console.log('[BATTLE] Combat results:', combatResults);
    console.log('[BATTLE] Attacker HP after combat:', attacker.currentHP, '/', attacker.maxHP);
    console.log('[BATTLE] Defender HP after combat:', defender.currentHP, '/', defender.maxHP);
    
    // Animate battle (if UI function exists)
    if (typeof animateMapBattle !== 'undefined') {
        console.log('[BATTLE] Calling animateMapBattle...');
        await animateMapBattle(attacker, defender, combatResults);
        console.log('[BATTLE] animateMapBattle complete');
    } else {
        console.warn('[BATTLE] animateMapBattle function not found!');
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    // Check if units died
    if (attacker.currentHP <= 0) {
        if (typeof removeUnit !== 'undefined') {
            removeUnit(attacker);
        }
    }
    
    if (defender.currentHP <= 0) {
        if (typeof removeUnit !== 'undefined') {
            removeUnit(defender);
        }
    }
    
    // Use weapon durability
    if (typeof useWeapon !== 'undefined' && attackerWeapon) {
        useWeapon(attacker, attackerWeapon);
    }
    
    // Return to appropriate phase
    gameState.battleActive = false;
    gameState.phase = isPlayerPhase ? PHASES.PLAYER : PHASES.ENEMY;
    
    // Update UI to re-enable end turn button if back to player phase
    if (typeof updateTurnIndicator !== 'undefined') {
        updateTurnIndicator();
    }
}

// End battle (victory or defeat)
function endBattle(result) {
    gameState.battleActive = false;
    
    if (typeof displayBattleResult !== 'undefined') {
        displayBattleResult(result);
    }
}

// Initialize turn system
function initializeTurnSystem() {
    gameState.phase = PHASES.PLAYER;
    gameState.turnNumber = 1;
    gameState.currentPlayerUnitIndex = 0;
    gameState.battleActive = false;
    
    startPlayerPhase();
}
