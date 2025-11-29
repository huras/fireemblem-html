// Unit management on the map

let allUnits = []; // Array of all units (player and enemy)
let selectedUnit = null;

// Initialize units array
function initializeUnits() {
    allUnits = [];
}

// Add unit to the map
function addUnit(unit) {
    if (!allUnits) {
        allUnits = [];
    }
    
    // Remove unit from old tile if it exists
    if (typeof getTile !== 'undefined') {
        const oldTile = getTile(unit.x, unit.y);
        if (oldTile && oldTile.unit === unit) {
            removeUnitFromTile(unit.x, unit.y);
        }
    }
    
    // Add to units array
    allUnits.push(unit);
    
    // Place on map
    if (typeof setUnitOnTile !== 'undefined') {
        setUnitOnTile(unit.x, unit.y, unit);
    }
}

// Remove unit from map
function removeUnit(unit) {
    const index = allUnits.indexOf(unit);
    if (index > -1) {
        allUnits.splice(index, 1);
    }
    
    // Remove from tile
    if (typeof removeUnitFromTile !== 'undefined') {
        removeUnitFromTile(unit.x, unit.y);
    }
}

// Get all player units
function getPlayerUnits() {
    return allUnits.filter(unit => unit.isPlayer);
}

// Get all enemy units
function getEnemyUnits() {
    return allUnits.filter(unit => !unit.isPlayer);
}

// Get unit at position
function getUnitAt(x, y) {
    if (typeof getTile !== 'undefined') {
        const tile = getTile(x, y);
        return tile ? tile.unit : null;
    }
    
    // Fallback: search all units
    return allUnits.find(unit => unit.x === x && unit.y === y) || null;
}

// Check if position has a unit
function hasUnitAt(x, y) {
    return getUnitAt(x, y) !== null;
}

// Select a unit
function selectUnit(unit) {
    console.log('[SELECT] selectUnit called with:', unit?.name, 'acted:', unit?.acted);
    selectedUnit = unit;
    
    // Log unit selection
    if (unit && unit.isPlayer && typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit.name} selected`, 'player-action');
    }
    console.log('[SELECT] Selected unit is now:', selectedUnit?.name);
}

// Deselect current unit
function deselectUnit() {
    console.log('[DESELECT] deselectUnit called. Previous selected unit:', selectedUnit?.name);
    selectedUnit = null;
    
    // Also clear state machine selection - CRITICAL: hover handlers check state machine first!
    if (typeof gameStateMachine !== 'undefined') {
        if (gameStateMachine.clearSelection) {
            console.log('[DESELECT] Clearing state machine selection via clearSelection()');
            gameStateMachine.clearSelection();
        } else {
            console.log('[DESELECT] Manually clearing state machine selectedUnit');
            gameStateMachine.selectedUnit = null;
        }
    }
    
    console.log('[DESELECT] units.js selectedUnit is now:', selectedUnit);
    if (typeof gameStateMachine !== 'undefined' && gameStateMachine.getSelectedUnit) {
        const smUnit = gameStateMachine.getSelectedUnit();
        console.log('[DESELECT] State machine selectedUnit after clear:', smUnit?.name || 'null');
        // Force clear if still set
        if (smUnit) {
            console.log('[DESELECT] WARNING: State machine still has unit! Force clearing.');
            gameStateMachine.selectedUnit = null;
        }
    }
}

// Get selected unit
function getSelectedUnit() {
    return selectedUnit;
}

// Check if unit can move
function canUnitMove(unit) {
    return unit && !unit.moved && !unit.acted;
}

// Check if unit can act
function canUnitAct(unit) {
    return unit && !unit.acted;
}

// Reset all units' turn flags
function resetUnitTurnFlags() {
    allUnits.forEach(unit => {
        unit.moved = false;
        unit.acted = false;
    });
}

// Reset player units' turn flags
function resetPlayerUnitTurnFlags() {
    getPlayerUnits().forEach(unit => {
        unit.moved = false;
        unit.acted = false;
        // Clear original position storage
        unit.originalX = undefined;
        unit.originalY = undefined;
    });
}

// Check if all player units have acted
function allPlayerUnitsActed() {
    const playerUnits = getPlayerUnits();
    if (playerUnits.length === 0) return true;
    
    // A unit has "acted" if it has acted OR is dead (can't act)
    return playerUnits.every(unit => unit.currentHP <= 0 || unit.acted);
}

// Get unit's current weapon
function getUnitWeapon(unit) {
    if (typeof getEquippedWeapon !== 'undefined') {
        return getEquippedWeapon(unit);
    }
    
    // Fallback: return weapon type from unit
    return {
        weaponType: unit.weapon,
        might: 0,
        hit: 0,
        crit: 0,
        weight: 0
    };
}

// Move unit to new position
function moveUnit(unit, newX, newY) {
    if (!unit) return false;
    
    const oldX = unit.x;
    const oldY = unit.y;
    
    // Remove from old tile
    if (typeof removeUnitFromTile !== 'undefined') {
        removeUnitFromTile(oldX, oldY);
    }
    
    // Update unit position
    unit.x = newX;
    unit.y = newY;
    unit.moved = true;
    
    // Place on new tile
    if (typeof setUnitOnTile !== 'undefined') {
        setUnitOnTile(newX, newY, unit);
    }
    
    return true;
}
