import { CONFIG, debugLog } from '../config.js';

export class RangeCalculator {
    constructor(mapSystem, unitManager) {
        this.mapSystem = mapSystem;
        this.unitManager = unitManager;
        debugLog('RangeCalculator initialized');
    }
    
    calculateWalkRange(unit, startX, startY) {
        debugLog(`Calculating walk range for ${unit.name} from (${startX}, ${startY})`);
        
        // Use remaining movement instead of full movement
        const remainingMovement = unit.remainingMovement !== undefined ? unit.remainingMovement : unit.movement;
        debugLog(`Unit ${unit.name} has ${remainingMovement} remaining movement (out of ${unit.movement})`);
        
        const reachableTiles = new Set();
        const visited = new Set();
        const queue = [{ x: startX, y: startY, remaining: remainingMovement }];
        
        visited.add(`${startX},${startY}`);
        reachableTiles.add(`${startX},${startY}`);
        
        while (queue.length > 0) {
            const current = queue.shift();
            
            if (current.remaining <= 0) {
                continue;
            }
            
            // Check all 4 directions
            const directions = [
                { x: 0, y: -1 }, // Up
                { x: 1, y: 0 },  // Right
                { x: 0, y: 1 },   // Down
                { x: -1, y: 0 }, // Left
            ];
            
            for (const dir of directions) {
                const newX = current.x + dir.x;
                const newY = current.y + dir.y;
                const key = `${newX},${newY}`;
                
                if (visited.has(key)) {
                    continue;
                }
                
                // Check if tile is walkable
                const tile = this.mapSystem.getTileAt(newX, newY);
                if (!tile || !tile.walkable) {
                    continue;
                }
                
                // Check if another unit is blocking
                // Units can never occupy same space (unless paired up)
                if (this.unitManager.isUnitAt(newX, newY)) {
                    const blockingUnit = this.unitManager.getUnitAt(newX, newY);
                    // Check if units are paired up
                    const isPaired = (unit && blockingUnit) && 
                                   ((unit.pairedWith === blockingUnit.id) || 
                                    (blockingUnit.pairedWith === unit.id));
                    
                    // Never allow passing through or ending on another unit unless paired
                    if (!isPaired) {
                        continue; // Blocked by another unit
                    }
                }
                
                // Calculate movement cost (simplified - all tiles cost 1 for now)
                const movementCost = 1;
                const newRemaining = current.remaining - movementCost;
                
                if (newRemaining >= 0) {
                    visited.add(key);
                    reachableTiles.add(key);
                    queue.push({ x: newX, y: newY, remaining: newRemaining });
                }
            }
        }
        
        // Convert set to array of coordinates
        const result = Array.from(reachableTiles).map(key => {
            const [x, y] = key.split(',').map(Number);
            return { x, y };
        });
        
        debugLog(`Walk range calculated: ${result.length} tiles`);
        return result;
    }
    
    calculateAttackRange(unit, walkRange) {
        debugLog(`Calculating attack range for ${unit.name}`);
        
        const attackRange = new Set();
        const weaponRange = unit.getAttackRange();
        
        // Check if weapon is a bow (bows skip adjacent tiles)
        const isBow = unit.inventory.length > 0 && unit.inventory[0].type === 'bow';
        
        // For each tile in walk range, check attack range from that position
        // Show ALL tiles within weapon range, not just where enemies are
        for (const tile of walkRange) {
            // Check all tiles within weapon range
            for (let dx = -weaponRange; dx <= weaponRange; dx++) {
                for (let dy = -weaponRange; dy <= weaponRange; dy++) {
                    // Only check tiles within actual range (not diagonal beyond range)
                    const distance = Math.abs(dx) + Math.abs(dy);
                    if (distance > weaponRange || distance === 0) {
                        continue; // Skip if out of range or same tile
                    }
                    
                    // For bows, skip the 8 immediately adjacent tiles (4 cardinal + 4 diagonal)
                    // Distance 1 includes both cardinal (dx=0 or dy=0) and diagonal (both dx and dy != 0)
                    if (isBow && distance === 1) {
                        continue; // Skip adjacent tiles for bows
                    }
                    
                    const attackX = tile.x + dx;
                    const attackY = tile.y + dy;
                    
                    // Check if tile exists and is valid
                    const targetTile = this.mapSystem.getTileAt(attackX, attackY);
                    if (!targetTile) {
                        continue; // Tile doesn't exist
                    }
                    
                    // Add all tiles within weapon range (full attack range visualization)
                    attackRange.add(`${attackX},${attackY}`);
                }
            }
        }
        
        // Also check attack range from current position
        const currentWeaponRange = unit.getAttackRange();
        for (let dx = -currentWeaponRange; dx <= currentWeaponRange; dx++) {
            for (let dy = -currentWeaponRange; dy <= currentWeaponRange; dy++) {
                const distance = Math.abs(dx) + Math.abs(dy);
                if (distance > currentWeaponRange || distance === 0) {
                    continue; // Skip if out of range or same tile
                }
                
                // For bows, skip the 8 immediately adjacent tiles (4 cardinal + 4 diagonal)
                if (isBow && distance === 1) {
                    continue; // Skip adjacent tiles for bows
                }
                
                const attackX = unit.tileX + dx;
                const attackY = unit.tileY + dy;
                
                // Check if tile exists and is valid
                const targetTile = this.mapSystem.getTileAt(attackX, attackY);
                if (!targetTile) {
                    continue; // Tile doesn't exist
                }
                
                // Add all tiles within weapon range (full attack range visualization)
                attackRange.add(`${attackX},${attackY}`);
            }
        }
        
        // Convert set to array
        const result = Array.from(attackRange).map(key => {
            const [x, y] = key.split(',').map(Number);
            return { x, y };
        });
        
        debugLog(`Attack range calculated: ${result.length} tiles (bow: ${isBow})`);
        return result;
    }
    
    isInRange(tileX, tileY, rangeTiles) {
        return rangeTiles.some(t => t.x === tileX && t.y === tileY);
    }
    
    isAdjacent(x1, y1, x2, y2) {
        const dx = Math.abs(x1 - x2);
        const dy = Math.abs(y1 - y2);
        return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
    }
    
    findClosestValidPosition(targetX, targetY, unit, maxDistance = null) {
        debugLog(`Finding closest valid position to (${targetX}, ${targetY}) for ${unit.name}`);
        
        // Use remaining movement as max distance if not specified
        if (maxDistance === null) {
            maxDistance = unit.remainingMovement !== undefined ? unit.remainingMovement : unit.movement;
        }
        
        // BFS to find closest walkable, unoccupied tile adjacent to target
        const visited = new Set();
        const queue = [{ x: unit.tileX, y: unit.tileY, distance: 0 }];
        
        visited.add(`${unit.tileX},${unit.tileY}`);
        
        while (queue.length > 0) {
            const current = queue.shift();
            
            if (current.distance > maxDistance) {
                continue;
            }
            
            // Check if this position is adjacent to target and valid
            if (this.isAdjacent(current.x, current.y, targetX, targetY)) {
                const tile = this.mapSystem.getTileAt(current.x, current.y);
                if (tile && tile.walkable && !this.unitManager.isUnitAt(current.x, current.y)) {
                    debugLog(`Found closest position: (${current.x}, ${current.y})`);
                    return { x: current.x, y: current.y };
                }
            }
            
            // Check neighbors
            const directions = [
                { x: 0, y: -1 },
                { x: 1, y: 0 },
                { x: 0, y: 1 },
                { x: -1, y: 0 },
            ];
            
            for (const dir of directions) {
                const newX = current.x + dir.x;
                const newY = current.y + dir.y;
                const key = `${newX},${newY}`;
                
                if (visited.has(key)) {
                    continue;
                }
                
                const tile = this.mapSystem.getTileAt(newX, newY);
                if (tile && tile.walkable) {
                    // Can pass through units, but can't stop on occupied tiles (except target)
                    if (!this.unitManager.isUnitAt(newX, newY) || 
                        (newX === targetX && newY === targetY)) {
                        visited.add(key);
                        queue.push({ x: newX, y: newY, distance: current.distance + 1 });
                    }
                }
            }
        }
        
        debugLog('No valid position found');
        return null;
    }
}

