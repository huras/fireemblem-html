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
        unit.hasActed = false;  // Reset new flag as well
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

// ============================================================================
// Pair Up System
// ============================================================================

// Check if unit is paired
function isPaired(unit) {
    return unit && unit.pairedWith !== null && unit.pairedWith !== undefined;
}

// Get the unit this one is paired with
function getPairedUnit(unit) {
    if (!unit) return null;
    return unit.pairedWith || null;
}

// Check if two units can pair up
function canPairUp(unit1, unit2) {
    if (!unit1 || !unit2) return false;
    if (unit1 === unit2) return false;
    if (unit1.currentHP <= 0 || unit2.currentHP <= 0) return false;
    
    // Check if either unit is already paired
    if (isPaired(unit1) || isPaired(unit2)) return false;
    
    // Check if units are adjacent (for initial pairing)
    if (typeof areUnitsAdjacent !== 'undefined') {
        return areUnitsAdjacent(unit1, unit2);
    }
    
    // Fallback: check distance
    const distance = typeof getDistance !== 'undefined' 
        ? getDistance(unit1.x, unit1.y, unit2.x, unit2.y)
        : Math.abs(unit1.x - unit2.x) + Math.abs(unit1.y - unit2.y);
    return distance === 1;
}

// Pair two units (unit2 moves to unit1's tile, unit2.pairedWith = unit1)
function pairUp(unit1, unit2) {
    if (!canPairUp(unit1, unit2)) return false;
    
    // Move unit2 to unit1's position
    if (typeof moveUnit !== 'undefined') {
        // Temporarily set moved to false so moveUnit doesn't mark as moved
        const wasMoved = unit2.moved;
        unit2.moved = false;
        moveUnit(unit2, unit1.x, unit1.y);
        unit2.moved = wasMoved; // Restore moved state
    } else {
        // Fallback: just update position
        unit2.x = unit1.x;
        unit2.y = unit1.y;
        if (typeof setUnitOnTile !== 'undefined') {
            setUnitOnTile(unit1.x, unit1.y, unit2);
        }
    }
    
    // Set pairing relationship
    unit2.pairedWith = unit1;
    unit1.isLeading = true;
    unit2.isLeading = false;
    
    // Log pairing
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit2.name} pairs up with ${unit1.name}`, 'player-action');
    }
    
    return true;
}

// Unpair units
function unpairUp(unit) {
    if (!unit || !isPaired(unit)) return false;
    
    const pairedUnit = unit.pairedWith;
    if (pairedUnit) {
        // Find adjacent empty tile for the paired unit
        const adjacentTiles = typeof getAdjacentTiles !== 'undefined'
            ? getAdjacentTiles(unit.x, unit.y)
            : [];
        
        const emptyTile = adjacentTiles.find(t => !t.unit || t.unit === unit || t.unit === pairedUnit);
        
        if (emptyTile) {
            // Move paired unit to adjacent tile
            if (typeof moveUnit !== 'undefined') {
                const wasMoved = pairedUnit.moved;
                pairedUnit.moved = false;
                moveUnit(pairedUnit, emptyTile.worldX, emptyTile.worldY);
                pairedUnit.moved = wasMoved;
            } else {
                pairedUnit.x = emptyTile.worldX;
                pairedUnit.y = emptyTile.worldY;
                if (typeof setUnitOnTile !== 'undefined') {
                    setUnitOnTile(emptyTile.worldX, emptyTile.worldY, pairedUnit);
                }
            }
        }
        
        // Clear pairing
        pairedUnit.pairedWith = null;
        pairedUnit.isLeading = true;
    }
    
    unit.pairedWith = null;
    unit.isLeading = true;
    
    // Log unpairing
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit.name} unpairs`, 'player-action');
    }
    
    return true;
}

// Switch which unit is leading in a pair
function switchPairedUnits(unit) {
    if (!unit || !isPaired(unit)) return false;
    
    const pairedUnit = unit.pairedWith;
    if (!pairedUnit) return false;
    
    // Swap leading status
    unit.isLeading = !unit.isLeading;
    pairedUnit.isLeading = !pairedUnit.isLeading;
    
    // Log switch
    if (typeof addLogEntry !== 'undefined') {
        const newLeader = unit.isLeading ? unit : pairedUnit;
        addLogEntry(`${newLeader.name} is now leading the pair`, 'player-action');
    }
    
    return true;
}

// Check if unit can switch (is paired)
function canSwitch(unit) {
    return isPaired(unit);
}

// ============================================================================
// Trade System
// ============================================================================

// Check if two units can trade
function canTrade(unit1, unit2) {
    if (!unit1 || !unit2) return false;
    if (unit1 === unit2) return false;
    if (unit1.currentHP <= 0 || unit2.currentHP <= 0) return false;
    
    // Units must be adjacent
    if (typeof areUnitsAdjacent !== 'undefined') {
        return areUnitsAdjacent(unit1, unit2);
    }
    
    // Fallback: check distance
    const distance = typeof getDistance !== 'undefined'
        ? getDistance(unit1.x, unit1.y, unit2.x, unit2.y)
        : Math.abs(unit1.x - unit2.x) + Math.abs(unit1.y - unit2.y);
    return distance === 1;
}

// Initiate trade between two units
function initiateTrade(unit1, unit2) {
    if (!canTrade(unit1, unit2)) return false;
    
    // Open trade modal (will be implemented in ui.js)
    if (typeof showTradeModal !== 'undefined') {
        showTradeModal(unit1, unit2);
        return true;
    }
    
    return false;
}

// ============================================================================
// Talk System
// ============================================================================

// Check if two units can talk
function canTalk(unit1, unit2) {
    if (!unit1 || !unit2) return false;
    if (unit1 === unit2) return false;
    if (unit1.currentHP <= 0 || unit2.currentHP <= 0) return false;
    
    // Units must be adjacent
    if (typeof areUnitsAdjacent !== 'undefined') {
        return areUnitsAdjacent(unit1, unit2);
    }
    
    // Fallback: check distance
    const distance = typeof getDistance !== 'undefined'
        ? getDistance(unit1.x, unit1.y, unit2.x, unit2.y)
        : Math.abs(unit1.x - unit2.x) + Math.abs(unit1.y - unit2.y);
    return distance === 1;
}

// Initiate talk/conversation between two units
function initiateTalk(unit1, unit2) {
    if (!canTalk(unit1, unit2)) return false;
    
    // Log talk (conversation system can be expanded later)
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit1.name} talks with ${unit2.name}`, 'player-action');
    }
    
    // TODO: Implement conversation system
    // For now, just log the interaction
    
    return true;
}
