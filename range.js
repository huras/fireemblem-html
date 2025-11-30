// Range visualization system

// Get attack range for a unit from its current position (legacy function)
// For full attack range from all reachable tiles, use getAttackRangeFromReachableTiles
function getAttackRange(unit, range = 1) {
    return getAttackRangeFromPosition(unit.x, unit.y, range);
}

// Get units in attack range
function getUnitsInRange(unit, range = 1, targetPlayerUnits = false) {
    const rangeTiles = getAttackRange(unit, range);
    const unitsInRange = [];
    
    rangeTiles.forEach(tile => {
        if (typeof getUnitAt !== 'undefined') {
            const targetUnit = getUnitAt(tile.x, tile.y);
            if (targetUnit && targetUnit.isPlayer === targetPlayerUnits) {
                unitsInRange.push(targetUnit);
            }
        }
    });
    
    return unitsInRange;
}

// Get attack range from all reachable tiles
function getAttackRangeFromReachableTiles(unit, range = 1) {
    const allAttackableTiles = new Set();
    
    // Get all reachable tiles
    const reachableTiles = typeof getMovementRangeTiles !== 'undefined' 
        ? getMovementRangeTiles(unit) 
        : [];
    
    // Include the unit's current position
    reachableTiles.push({ x: unit.x, y: unit.y });
    
    // For each reachable tile, calculate attack range from that position
    reachableTiles.forEach(reachableTile => {
        const attackTiles = getAttackRangeFromPosition(reachableTile.x, reachableTile.y, range);
        attackTiles.forEach(tile => {
            allAttackableTiles.add(`${tile.x},${tile.y}`);
        });
    });
    
    // Convert back to array of {x, y} objects
    return Array.from(allAttackableTiles).map(key => {
        const [x, y] = key.split(',').map(Number);
        return { x, y };
    });
}

// Get post-move attack tiles (attack range from all reachable positions)
// This is a convenience function that takes moveRangeTiles as a Set of keys
function getPostMoveAttackTiles(unit, moveRangeTiles, range = 1) {
    const allAttackableTiles = new Set();
    
    // Convert moveRangeTiles Set to array of {x, y} objects
    const reachableTiles = Array.from(moveRangeTiles).map(key => {
        const [x, y] = key.split(',').map(Number);
        return { x, y };
    });
    
    // Include the unit's current position
    reachableTiles.push({ x: unit.x, y: unit.y });
    
    // For each reachable tile, calculate attack range from that position
    reachableTiles.forEach(reachableTile => {
        const attackTiles = getAttackRangeFromPosition(reachableTile.x, reachableTile.y, range);
        attackTiles.forEach(tile => {
            allAttackableTiles.add(`${tile.x},${tile.y}`);
        });
    });
    
    // Return as Set of keys for consistency with state machine
    return allAttackableTiles;
}

// Get attack range from a specific position
function getAttackRangeFromPosition(x, y, range = 1) {
    const rangeTiles = [];
    
    // Get all tiles within range (simple square pattern for melee)
    for (let dy = -range; dy <= range; dy++) {
        for (let dx = -range; dx <= range; dx++) {
            // Manhattan distance for melee weapons
            const distance = Math.abs(dx) + Math.abs(dy);
            if (distance <= range && distance > 0) {
                const tileX = x + dx;
                const tileY = y + dy;
                
                if (typeof isValidTile !== 'undefined' && isValidTile(tileX, tileY)) {
                    rangeTiles.push({ x: tileX, y: tileY });
                }
            }
        }
    }
    
    return rangeTiles;
}

// Show attack range overlay (calculated from all reachable tiles)
function showAttackRange(unit, range = 1) {
    console.log('[SHOW_RANGE] showAttackRange() called for unit:', unit?.name, 'acted:', unit?.acted);
    if (typeof clearRangeOverlay === 'undefined') return;
    
    clearRangeOverlay();
    
    // Get movement range tiles
    const movementTiles = typeof getMovementRangeTiles !== 'undefined' 
        ? getMovementRangeTiles(unit) 
        : [];
    const movementTileSet = new Set(movementTiles.map(t => `${t.x},${t.y}`));
    movementTileSet.add(`${unit.x},${unit.y}`); // Include current position
    
    // Get all attackable tiles (from all reachable positions)
    const allAttackableTiles = getAttackRangeFromReachableTiles(unit, range);
    
    // Mark tiles: blue if both reachable and attackable, red if only attackable
    allAttackableTiles.forEach(tile => {
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(tile.x, tile.y);
            if (mapTile) {
                const isReachable = movementTileSet.has(`${tile.x},${tile.y}`);
                if (isReachable) {
                    // Both reachable and attackable - will be blue (movement overlay)
                    mapTile.movementOverlay = true;
                } else {
                    // Only attackable - red (range overlay)
                    mapTile.rangeOverlay = true;
                }
            }
        }
    });
    
    return allAttackableTiles;
}

// Show attack range overlay ONLY from unit's current position (for attack mode)
function showAttackRangeFromCurrentPosition(unit, range = 1) {
    console.log('[SHOW_RANGE] showAttackRangeFromCurrentPosition() called for unit:', unit?.name, 'at position:', unit.x, unit.y);
    if (typeof clearRangeOverlay === 'undefined') return;
    
    clearRangeOverlay();
    
    // Get weapon range if available
    if (typeof getWeaponRange !== 'undefined') {
        range = getWeaponRange(unit);
    }
    
    // Get attack range ONLY from current position
    const attackTiles = getAttackRangeFromPosition(unit.x, unit.y, range);
    
    // Mark all attackable tiles as range overlay (red)
    attackTiles.forEach(tile => {
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(tile.x, tile.y);
            if (mapTile) {
                mapTile.rangeOverlay = true;
            }
        }
    });
    
    return attackTiles;
}

// Clear attack range overlay
function clearAttackRange() {
    console.log('[CLEAR] clearAttackRange() called');
    if (typeof clearRangeOverlay !== 'undefined') {
        clearRangeOverlay();
    }
}

// Show enemy ranges (movement and attack) with purple overlay
function showEnemyRanges(enemy) {
    console.log('[SHOW_RANGE] showEnemyRanges() called for enemy:', enemy?.name);
    
    // Clear any existing enemy range overlay
    if (typeof clearEnemyRangeOverlay !== 'undefined') {
        clearEnemyRangeOverlay();
    }
    
    // Get movement range tiles
    const movementTiles = typeof getMovementRangeTiles !== 'undefined' 
        ? getMovementRangeTiles(enemy) 
        : [];
    const movementTileSet = new Set(movementTiles.map(t => `${t.x},${t.y}`));
    movementTileSet.add(`${enemy.x},${enemy.y}`); // Include current position
    
    // Get weapon range if available
    let weaponRange = 1;
    if (typeof getWeaponRange !== 'undefined') {
        weaponRange = getWeaponRange(enemy);
    }
    
    // Get all attackable tiles (from all reachable positions)
    const allAttackableTiles = getAttackRangeFromReachableTiles(enemy, weaponRange);
    
    // Mark all tiles with enemy range overlay (purple)
    allAttackableTiles.forEach(tile => {
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(tile.x, tile.y);
            if (mapTile) {
                mapTile.enemyRangeOverlay = true;
            }
        }
    });
    
    // Also mark movement tiles (even if not attackable)
    movementTiles.forEach(tile => {
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(tile.x, tile.y);
            if (mapTile) {
                mapTile.enemyRangeOverlay = true;
            }
        }
    });
    
    return allAttackableTiles;
}

// Show global enemy ranges (all enemies combined) with pink overlay
function showGlobalEnemyRanges() {
    console.log('[SHOW_RANGE] showGlobalEnemyRanges() called');
    
    // Clear any existing global enemy range overlay
    if (typeof clearGlobalEnemyRangeOverlay !== 'undefined') {
        clearGlobalEnemyRangeOverlay();
    }
    
    // Get all enemy units
    const enemyUnits = typeof getEnemyUnits !== 'undefined' ? getEnemyUnits() : [];
    const aliveEnemies = enemyUnits.filter(enemy => enemy.currentHP > 0);
    
    if (aliveEnemies.length === 0) {
        return;
    }
    
    // Combine all attackable tiles from all enemies
    const allThreatTiles = new Set();
    
    aliveEnemies.forEach(enemy => {
        // Get movement range tiles for this enemy
        const movementTiles = typeof getMovementRangeTiles !== 'undefined' 
            ? getMovementRangeTiles(enemy) 
            : [];
        const movementTileSet = new Set(movementTiles.map(t => `${t.x},${t.y}`));
        movementTileSet.add(`${enemy.x},${enemy.y}`); // Include current position
        
        // Get weapon range if available
        let weaponRange = 1;
        if (typeof getWeaponRange !== 'undefined') {
            weaponRange = getWeaponRange(enemy);
        }
        
        // Get all attackable tiles from all reachable positions for this enemy
        const enemyAttackableTiles = getAttackRangeFromReachableTiles(enemy, weaponRange);
        
        // Add all attackable tiles to the global threat set
        enemyAttackableTiles.forEach(tile => {
            allThreatTiles.add(`${tile.x},${tile.y}`);
        });
    });
    
    // Mark all threat tiles with global enemy range overlay (pink)
    // But skip tiles that already have purple overlay (purple takes priority)
    allThreatTiles.forEach(tileKey => {
        const [x, y] = tileKey.split(',').map(Number);
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(x, y);
            if (mapTile) {
                // Only set pink overlay if purple overlay is not already present
                if (!mapTile.enemyRangeOverlay) {
                    mapTile.globalEnemyRangeOverlay = true;
                }
            }
        }
    });
    
    console.log('[SHOW_RANGE] Global enemy ranges shown for', aliveEnemies.length, 'enemies,', allThreatTiles.size, 'threat tiles');
}

// Check if target is in attack range
function isInAttackRange(attacker, target, range = 1) {
    const distance = typeof getDistance !== 'undefined'
        ? getDistance(attacker.x, attacker.y, target.x, target.y)
        : Math.abs(attacker.x - target.x) + Math.abs(attacker.y - target.y);
    
    return distance <= range;
}

// Get attack range based on weapon
function getWeaponRange(unit) {
    const weapon = typeof getUnitWeapon !== 'undefined' ? getUnitWeapon(unit) : null;
    
    // For now, all weapons are melee (range 1)
    // Future: Bows and magic have range 2+
    return 1;
}
