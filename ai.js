// Enemy AI system with preset behaviors

const AI_PRESETS = {
    WAIT: 'wait',           // Stay in place, only attack if in range
    ADVANCE: 'advance',     // Move toward nearest player unit
    AGGRESSIVE: 'aggressive', // Prioritize getting into attack range
    DEFENSIVE: 'defensive', // Stay near starting position
    GUARD: 'guard'          // Hold position, block advance
};

// Store starting positions for defensive AI
const enemyStartPositions = new Map();

// Set starting position for enemy
function setEnemyStartPosition(unit) {
    enemyStartPositions.set(unit, { x: unit.x, y: unit.y });
}

// Get nearest player unit to target
function getNearestPlayerUnit(enemyUnit) {
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    if (playerUnits.length === 0) return null;
    
    let nearest = null;
    let minDistance = Infinity;
    
    playerUnits.forEach(playerUnit => {
        if (playerUnit.currentHP <= 0) return; // Skip dead units
        
        const distance = typeof getDistance !== 'undefined'
            ? getDistance(enemyUnit.x, enemyUnit.y, playerUnit.x, playerUnit.y)
            : Math.abs(enemyUnit.x - playerUnit.x) + Math.abs(enemyUnit.y - playerUnit.y);
        
        if (distance < minDistance) {
            minDistance = distance;
            nearest = playerUnit;
        }
    });
    
    return nearest;
}

// Check if enemy can attack any player unit
function canAttackPlayerUnit(enemyUnit) {
    const unitsInRange = typeof getUnitsInRange !== 'undefined'
        ? getUnitsInRange(enemyUnit, 1, true) // Range 1, target player units
        : [];
    
    return unitsInRange.length > 0;
}

// Wait AI: Stay in place, attack if in range
function executeWaitAI(enemyUnit) {
    // Check if can attack
    if (canAttackPlayerUnit(enemyUnit)) {
        const targets = typeof getUnitsInRange !== 'undefined'
            ? getUnitsInRange(enemyUnit, 1, true)
            : [];
        
        if (targets.length > 0) {
            return {
                action: 'attack',
                target: targets[0] // Attack first target in range
            };
        }
    }
    
    // Otherwise wait
    return {
        action: 'wait'
    };
}

// Advance AI: Move toward nearest player unit
function executeAdvanceAI(enemyUnit) {
    // First check if can attack
    if (canAttackPlayerUnit(enemyUnit)) {
        const targets = typeof getUnitsInRange !== 'undefined'
            ? getUnitsInRange(enemyUnit, 1, true)
            : [];
        
        if (targets.length > 0) {
            return {
                action: 'attack',
                target: targets[0]
            };
        }
    }
    
    // Find nearest player unit
    const target = getNearestPlayerUnit(enemyUnit);
    if (!target) {
        return { action: 'wait' };
    }
    
    // Try to move toward target
    const reachableTiles = typeof findReachableTiles !== 'undefined'
        ? findReachableTiles(enemyUnit.x, enemyUnit.y, enemyUnit.mov, false)
        : [];
    
    if (reachableTiles.length === 0) {
        return { action: 'wait' };
    }
    
    // Find tile closest to target
    let bestTile = null;
    let minDistance = Infinity;
    
    reachableTiles.forEach(tile => {
        const distance = typeof getDistance !== 'undefined'
            ? getDistance(tile.x, tile.y, target.x, target.y)
            : Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
        
        if (distance < minDistance) {
            minDistance = distance;
            bestTile = tile;
        }
    });
    
    if (bestTile) {
        return {
            action: 'move',
            x: bestTile.x,
            y: bestTile.y
        };
    }
    
    return { action: 'wait' };
}

// Aggressive AI: Prioritize getting into attack range
function executeAggressiveAI(enemyUnit) {
    // Check if can attack
    if (canAttackPlayerUnit(enemyUnit)) {
        const targets = typeof getUnitsInRange !== 'undefined'
            ? getUnitsInRange(enemyUnit, 1, true)
            : [];
        
        if (targets.length > 0) {
            return {
                action: 'attack',
                target: targets[0]
            };
        }
    }
    
    // Find nearest player unit
    const target = getNearestPlayerUnit(enemyUnit);
    if (!target) {
        return { action: 'wait' };
    }
    
    // Find position adjacent to target that we can reach
    const adjacentTiles = typeof getAdjacentTiles !== 'undefined'
        ? getAdjacentTiles(target.x, target.y)
        : [];
    
    const reachableTiles = typeof findReachableTiles !== 'undefined'
        ? findReachableTiles(enemyUnit.x, enemyUnit.y, enemyUnit.mov, false)
        : [];
    
    // Find reachable tile adjacent to target
    for (const adjTile of adjacentTiles) {
        const reachable = reachableTiles.find(t => t.x === adjTile.x && t.y === adjTile.y);
        if (reachable) {
            return {
                action: 'move',
                x: reachable.x,
                y: reachable.y
            };
        }
    }
    
    // Fall back to advance behavior
    return executeAdvanceAI(enemyUnit);
}

// Defensive AI: Stay near starting position
function executeDefensiveAI(enemyUnit) {
    // Get start position
    const startPos = enemyStartPositions.get(enemyUnit);
    if (!startPos) {
        setEnemyStartPosition(enemyUnit);
        return executeAdvanceAI(enemyUnit); // Fallback
    }
    
    // Check if can attack
    if (canAttackPlayerUnit(enemyUnit)) {
        const targets = typeof getUnitsInRange !== 'undefined'
            ? getUnitsInRange(enemyUnit, 1, true)
            : [];
        
        if (targets.length > 0) {
            return {
                action: 'attack',
                target: targets[0]
            };
        }
    }
    
    // Check if player unit is near (within 3 tiles)
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    const nearbyPlayer = playerUnits.find(p => {
        const distance = typeof getDistance !== 'undefined'
            ? getDistance(enemyUnit.x, enemyUnit.y, p.x, p.y)
            : Math.abs(enemyUnit.x - p.x) + Math.abs(enemyUnit.y - p.y);
        return distance <= 3;
    });
    
    // If no nearby player, move back toward start if needed
    if (!nearbyPlayer) {
        const distanceFromStart = typeof getDistance !== 'undefined'
            ? getDistance(enemyUnit.x, enemyUnit.y, startPos.x, startPos.y)
            : Math.abs(enemyUnit.x - startPos.x) + Math.abs(enemyUnit.y - startPos.y);
        
        if (distanceFromStart > 2) {
            // Move back toward start
            const reachableTiles = typeof findReachableTiles !== 'undefined'
                ? findReachableTiles(enemyUnit.x, enemyUnit.y, enemyUnit.mov, false)
                : [];
            
            let bestTile = null;
            let minDistance = Infinity;
            
            reachableTiles.forEach(tile => {
                const distance = typeof getDistance !== 'undefined'
                    ? getDistance(tile.x, tile.y, startPos.x, startPos.y)
                    : Math.abs(tile.x - startPos.x) + Math.abs(tile.y - startPos.y);
                
                if (distance < minDistance) {
                    minDistance = distance;
                    bestTile = tile;
                }
            });
            
            if (bestTile) {
                return {
                    action: 'move',
                    x: bestTile.x,
                    y: bestTile.y
                };
            }
        }
    } else {
        // Attack if in range, otherwise advance
        return executeAdvanceAI(enemyUnit);
    }
    
    return { action: 'wait' };
}

// Guard AI: Hold position, block advance
function executeGuardAI(enemyUnit) {
    // Attack if in range
    if (canAttackPlayerUnit(enemyUnit)) {
        const targets = typeof getUnitsInRange !== 'undefined'
            ? getUnitsInRange(enemyUnit, 1, true)
            : [];
        
        if (targets.length > 0) {
            return {
                action: 'attack',
                target: targets[0]
            };
        }
    }
    
    // Otherwise stay in place
    return { action: 'wait' };
}

// Execute AI for an enemy unit
function executeEnemyAI(enemyUnit) {
    if (!enemyUnit || enemyUnit.currentHP <= 0) {
        return { action: 'wait' };
    }
    
    // Initialize start position if not set
    if (!enemyStartPositions.has(enemyUnit)) {
        setEnemyStartPosition(enemyUnit);
    }
    
    const preset = enemyUnit.aiPreset || AI_PRESETS.ADVANCE;
    
    switch (preset) {
        case AI_PRESETS.WAIT:
            return executeWaitAI(enemyUnit);
        case AI_PRESETS.ADVANCE:
            return executeAdvanceAI(enemyUnit);
        case AI_PRESETS.AGGRESSIVE:
            return executeAggressiveAI(enemyUnit);
        case AI_PRESETS.DEFENSIVE:
            return executeDefensiveAI(enemyUnit);
        case AI_PRESETS.GUARD:
            return executeGuardAI(enemyUnit);
        default:
            return executeAdvanceAI(enemyUnit);
    }
}


