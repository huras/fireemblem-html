import { CONFIG, debugLog } from '../config.js';

export const AI_BEHAVIORS = {
    WAIT: 'wait',
    AGGRESSIVE: 'aggressive',
    DEFENSIVE: 'defensive',
};

export class AIBehavior {
    constructor(unit, behavior = AI_BEHAVIORS.WAIT) {
        this.unit = unit;
        this.currentBehavior = behavior;
        this.conditions = []; // Array of condition objects
        debugLog(`AIBehavior created for ${unit.name} with behavior: ${behavior}`);
    }
    
    setBehavior(behavior) {
        debugLog(`Changing behavior for ${this.unit.name}: ${this.currentBehavior} -> ${behavior}`);
        this.currentBehavior = behavior;
    }
    
    addCondition(condition) {
        // Condition format: { type: 'unit_on_tile', params: {...}, targetBehavior: AI_BEHAVIORS.AGGRESSIVE }
        this.conditions.push(condition);
        debugLog(`Added condition to ${this.unit.name}: ${condition.type}`);
    }
    
    checkConditions(unitManager, mapSystem) {
        for (const condition of this.conditions) {
            if (this.evaluateCondition(condition, unitManager, mapSystem)) {
                debugLog(`Condition met for ${this.unit.name}: ${condition.type}, changing to ${condition.targetBehavior}`);
                this.setBehavior(condition.targetBehavior);
                return true;
            }
        }
        return false;
    }
    
    evaluateCondition(condition, unitManager, mapSystem) {
        switch (condition.type) {
            case 'unit_on_tile':
                // Check if a specific unit or unit type is on a specific tile
                const unit = unitManager.getUnitAt(condition.params.tileX, condition.params.tileY);
                if (condition.params.unitId) {
                    return unit && unit.id === condition.params.unitId;
                } else if (condition.params.unitType) {
                    return unit && unit.type === condition.params.unitType;
                }
                return unit !== null;
                
            case 'unit_has_item':
                // Check if a unit has a specific item
                const targetUnit = unitManager.getUnit(condition.params.unitId);
                if (!targetUnit) return false;
                return targetUnit.inventory.some(item => item.id === condition.params.itemId);
                
            case 'unit_in_range':
                // Check if a unit is within range
                const rangeUnit = unitManager.getUnit(condition.params.unitId);
                if (!rangeUnit) return false;
                const distance = Math.abs(this.unit.tileX - rangeUnit.tileX) + 
                               Math.abs(this.unit.tileY - rangeUnit.tileY);
                return distance <= condition.params.range;
                
            case 'tile_type':
                // Check if a tile is of a specific type
                const tile = mapSystem.getTileAt(condition.params.tileX, condition.params.tileY);
                return tile && tile.type === condition.params.tileType;
                
            default:
                debugLog(`Unknown condition type: ${condition.type}`);
                return false;
        }
    }
    
    decideAction(unitManager, rangeCalculator, movementSystem, mapSystem) {
        debugLog(`AI deciding action for ${this.unit.name} with behavior: ${this.currentBehavior}`);
        
        // Check conditions first
        this.checkConditions(unitManager, mapSystem);
        
        switch (this.currentBehavior) {
            case AI_BEHAVIORS.WAIT:
                return this.waitAction();
                
            case AI_BEHAVIORS.AGGRESSIVE:
                return this.aggressiveAction(unitManager, rangeCalculator, movementSystem);
                
            case AI_BEHAVIORS.DEFENSIVE:
                return this.defensiveAction(unitManager, rangeCalculator, movementSystem, mapSystem);
                
            case 'healing':
                return this.healingAction(unitManager, rangeCalculator, movementSystem);
                
            default:
                return this.waitAction();
        }
    }
    
    waitAction() {
        debugLog(`${this.unit.name} waiting (AI behavior)`);
        return { type: 'wait' };
    }
    
    aggressiveAction(unitManager, rangeCalculator, movementSystem) {
        debugLog(`${this.unit.name} acting aggressively`);
        
        // Find closest enemy
        const enemies = unitManager.getOwnedUnits(); // Enemy units see owned units as enemies
        if (enemies.length === 0) {
            return this.waitAction();
        }
        
        // Find closest enemy
        let closestEnemy = null;
        let closestDistance = Infinity;
        
        for (const enemy of enemies) {
            const distance = Math.abs(this.unit.tileX - enemy.tileX) + 
                           Math.abs(this.unit.tileY - enemy.tileY);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        }
        
        if (!closestEnemy) {
            return this.waitAction();
        }
        
        // Calculate walk and attack ranges
        const walkRange = rangeCalculator.calculateWalkRange(
            this.unit, 
            this.unit.tileX, 
            this.unit.tileY
        );
        const attackRange = rangeCalculator.calculateAttackRange(this.unit, walkRange);
        
        // Check if enemy is in attack range from current position
        const weaponRange = this.unit.getAttackRange();
        const currentDistance = Math.abs(this.unit.tileX - closestEnemy.tileX) + 
                               Math.abs(this.unit.tileY - closestEnemy.tileY);
        const canAttackFromCurrent = currentDistance <= weaponRange && currentDistance > 0;
        
        if (canAttackFromCurrent) {
            // Can attack from current position!
            debugLog(`${this.unit.name} can attack ${closestEnemy.name} from current position (distance: ${currentDistance}, range: ${weaponRange})`);
            return { 
                type: 'attack', 
                target: closestEnemy,
                targetX: closestEnemy.tileX,
                targetY: closestEnemy.tileY
            };
        }
        
        // Need to move to a position to attack from
        // Find all tiles within walk range that can attack the enemy
        debugLog(`Finding attack position for ${this.unit.name} to attack ${closestEnemy.name}`);
        const remainingMovement = this.unit.remainingMovement !== undefined ? this.unit.remainingMovement : this.unit.movement;
        
        // Find best attack position: a tile within movement range that can attack the enemy
        let bestAttackPosition = null;
        let shortestPath = null;
        let shortestDistance = Infinity;
        
        // Check all tiles in walk range
        for (const walkTile of walkRange) {
            // Check if this tile can attack the enemy
            const distanceToEnemy = Math.abs(walkTile.x - closestEnemy.tileX) + 
                                   Math.abs(walkTile.y - closestEnemy.tileY);
            
            // Must be within weapon range and not on the enemy's tile
            if (distanceToEnemy <= weaponRange && distanceToEnemy > 0) {
                // Check if tile is not occupied (can't move to enemy's position)
                if (walkTile.x === closestEnemy.tileX && walkTile.y === closestEnemy.tileY) {
                    continue; // Can't move to enemy's position
                }
                
                // Find path to this attack position
                const path = movementSystem.findPath(
                    this.unit,
                    this.unit.tileX,
                    this.unit.tileY,
                    walkTile.x,
                    walkTile.y
                );
                
                if (path && path.length > 1) {
                    const pathLength = path.length - 1;
                    if (pathLength <= remainingMovement && pathLength < shortestDistance) {
                        shortestDistance = pathLength;
                        shortestPath = path;
                        bestAttackPosition = walkTile;
                    }
                }
            }
        }
        
        if (bestAttackPosition && shortestPath) {
            // Move to the best attack position
            const maxSteps = Math.min(shortestPath.length - 1, remainingMovement);
            const targetTile = shortestPath[maxSteps];
            
            debugLog(`Found attack position: (${bestAttackPosition.x}, ${bestAttackPosition.y}) at distance ${shortestDistance} steps`);
            debugLog(`Moving ${this.unit.name} to (${targetTile.x}, ${targetTile.y}) to attack ${closestEnemy.name}`);
            
            return {
                type: 'move',
                targetX: targetTile.x,
                targetY: targetTile.y,
                attackAfterMove: true,
                attackTarget: closestEnemy
            };
        }
        
        // Can't reach attack position, move towards enemy
        debugLog(`Cannot reach attack position, moving ${this.unit.name} towards ${closestEnemy.name}`);
        const path = movementSystem.findPath(
            this.unit,
            this.unit.tileX,
            this.unit.tileY,
            closestEnemy.tileX,
            closestEnemy.tileY
        );
        
        if (path && path.length > 1) {
            const availableSteps = path.length - 1;
            const maxSteps = Math.min(availableSteps, remainingMovement);
            
            if (maxSteps <= 0) {
                debugLog(`Cannot move ${this.unit.name} - no movement remaining (has ${remainingMovement})`);
                return this.waitAction();
            }
            
            // Don't move to enemy's position - stop one tile before if possible
            let targetTile = path[maxSteps];
            if (targetTile.x === closestEnemy.tileX && targetTile.y === closestEnemy.tileY && maxSteps > 1) {
                targetTile = path[maxSteps - 1];
            }
            
            debugLog(`Moving ${maxSteps} steps to (${targetTile.x}, ${targetTile.y})`);
            
            return {
                type: 'move',
                targetX: targetTile.x,
                targetY: targetTile.y
            };
        } else {
            debugLog(`A* pathfinding failed for ${this.unit.name}`);
        }
        
        return this.waitAction();
    }
    
    defensiveAction(unitManager, rangeCalculator, movementSystem, mapSystem) {
        debugLog(`${this.unit.name} acting defensively`);
        
        // Find closest enemy
        const enemies = unitManager.getOwnedUnits();
        if (enemies.length === 0) {
            return this.waitAction();
        }
        
        // Find closest enemy
        let closestEnemy = null;
        let closestDistance = Infinity;
        
        for (const enemy of enemies) {
            const distance = Math.abs(this.unit.tileX - enemy.tileX) + 
                           Math.abs(this.unit.tileY - enemy.tileY);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        }
        
        if (!closestEnemy) {
            return this.waitAction();
        }
        
        // Calculate ranges
        const walkRange = rangeCalculator.calculateWalkRange(
            this.unit, 
            this.unit.tileX, 
            this.unit.tileY
        );
        const attackRange = rangeCalculator.calculateAttackRange(this.unit, walkRange);
        
        // Check if enemy is in attack range
        const canAttack = rangeCalculator.isInRange(
            closestEnemy.tileX, 
            closestEnemy.tileY, 
            attackRange
        );
        
        if (canAttack) {
            // Attack if in range
            return { 
                type: 'attack', 
                target: closestEnemy,
                targetX: closestEnemy.tileX,
                targetY: closestEnemy.tileY
            };
        } else {
            // Move away from enemy if too close, or towards if safe
            const safeDistance = 3; // Preferred distance
            if (closestDistance < safeDistance) {
                // Move away
                const directions = [
                    { x: 0, y: -1 }, { x: 1, y: 0 }, 
                    { x: 0, y: 1 }, { x: -1, y: 0 }
                ];
                
                for (const dir of directions) {
                    const newX = this.unit.tileX + dir.x;
                    const newY = this.unit.tileY + dir.y;
                    const newDistance = Math.abs(newX - closestEnemy.tileX) + 
                                      Math.abs(newY - closestEnemy.tileY);
                    
                    if (newDistance > closestDistance) {
                        const tile = mapSystem.getTileAt(newX, newY);
                        if (tile && tile.walkable && !unitManager.isUnitAt(newX, newY)) {
                            return {
                                type: 'move',
                                targetX: newX,
                                targetY: newY
                            };
                        }
                    }
                }
            } else {
                // Use A* pathfinding to move towards enemy (but not too close)
                debugLog(`Using A* pathfinding to move ${this.unit.name} towards ${closestEnemy.name} (defensive)`);
                const path = movementSystem.findPath(
                    this.unit,
                    this.unit.tileX,
                    this.unit.tileY,
                    closestEnemy.tileX,
                    closestEnemy.tileY
                );
                
                if (path && path.length > 1) {
                    // Move as far as possible towards enemy (limited by movement)
                    // path[0] is the starting position, so we can move path.length - 1 steps
                    const availableSteps = path.length - 1;
                    const remainingMovement = this.unit.remainingMovement !== undefined ? this.unit.remainingMovement : this.unit.movement;
                    const maxSteps = Math.min(availableSteps, remainingMovement);
                    
                    // Ensure we don't exceed movement range
                    if (maxSteps <= 0) {
                        debugLog(`Cannot move ${this.unit.name} - no movement remaining (has ${remainingMovement})`);
                        return this.waitAction();
                    }
                    
                    // path[maxSteps] is the target tile (0-indexed, where 0 is start)
                    // This means we move maxSteps tiles from the start
                    const targetTile = path[maxSteps];
                    debugLog(`A* path found: ${path.length} tiles (${availableSteps} steps available), moving ${maxSteps} steps to (${targetTile.x}, ${targetTile.y})`);
                    debugLog(`Unit ${this.unit.name} has ${remainingMovement} movement remaining, will use ${maxSteps}`);
                    
                    // Verify the target is within range
                    const distanceFromStart = Math.abs(targetTile.x - this.unit.tileX) + Math.abs(targetTile.y - this.unit.tileY);
                    if (distanceFromStart > remainingMovement) {
                        debugLog(`ERROR: Target tile (${targetTile.x}, ${targetTile.y}) is ${distanceFromStart} steps away, but unit only has ${remainingMovement} movement!`);
                        return this.waitAction();
                    }
                    
                    return {
                        type: 'move',
                        targetX: targetTile.x,
                        targetY: targetTile.y
                    };
                } else {
                    debugLog(`A* pathfinding failed for ${this.unit.name}`);
                }
            }
        }
        
        return this.waitAction();
    }
    
    healingAction(unitManager, rangeCalculator, movementSystem) {
        debugLog(`${this.unit.name} acting as healer`);
        
        // Get heal staff
        const healStaff = this.unit.inventory.find(item => item.type === 'staff' && item.heal);
        if (!healStaff) {
            debugLog(`${this.unit.name} has no heal staff, waiting`);
            return this.waitAction();
        }
        
        const healRange = healStaff.range || 1;
        
        // Find injured blue team (owned) units
        const ownedUnits = unitManager.getOwnedUnits();
        const injuredUnits = ownedUnits.filter(unit => unit.hp < unit.maxHp);
        
        if (injuredUnits.length === 0) {
            debugLog('No injured units to heal, waiting');
            return this.waitAction();
        }
        
        // Find closest injured unit
        let closestInjured = null;
        let closestDistance = Infinity;
        
        for (const unit of injuredUnits) {
            const distance = Math.abs(this.unit.tileX - unit.tileX) + 
                           Math.abs(this.unit.tileY - unit.tileY);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestInjured = unit;
            }
        }
        
        if (!closestInjured) {
            return this.waitAction();
        }
        
        // Calculate walk range
        const walkRange = rangeCalculator.calculateWalkRange(
            this.unit,
            this.unit.tileX,
            this.unit.tileY
        );
        
        // Check if we can heal from current position
        const currentDistance = Math.abs(this.unit.tileX - closestInjured.tileX) + 
                               Math.abs(this.unit.tileY - closestInjured.tileY);
        const canHealFromCurrent = currentDistance <= healRange && currentDistance > 0;
        
        if (canHealFromCurrent) {
            // Can heal from current position!
            debugLog(`${this.unit.name} can heal ${closestInjured.name} from current position`);
            return {
                type: 'heal',
                target: closestInjured,
                targetX: closestInjured.tileX,
                targetY: closestInjured.tileY
            };
        }
        
        // Need to move closer to heal
        // Find best position to heal from
        let bestHealPosition = null;
        let shortestPath = null;
        let shortestDistance = Infinity;
        const remainingMovement = this.unit.remainingMovement !== undefined ? this.unit.remainingMovement : this.unit.movement;
        
        // Check all tiles in walk range
        for (const walkTile of walkRange) {
            const distanceToTarget = Math.abs(walkTile.x - closestInjured.tileX) + 
                                   Math.abs(walkTile.y - closestInjured.tileY);
            
            // Must be within heal range and not on target's tile
            if (distanceToTarget <= healRange && distanceToTarget > 0) {
                if (walkTile.x === closestInjured.tileX && walkTile.y === closestInjured.tileY) {
                    continue; // Can't move to target's position
                }
                
                // Find path to this heal position
                const path = movementSystem.findPath(
                    this.unit,
                    this.unit.tileX,
                    this.unit.tileY,
                    walkTile.x,
                    walkTile.y
                );
                
                if (path && path.length > 1) {
                    const pathLength = path.length - 1;
                    if (pathLength <= remainingMovement && pathLength < shortestDistance) {
                        shortestDistance = pathLength;
                        shortestPath = path;
                        bestHealPosition = walkTile;
                    }
                }
            }
        }
        
        if (bestHealPosition && shortestPath) {
            // Move to the best heal position
            const maxSteps = Math.min(shortestPath.length - 1, remainingMovement);
            const targetTile = shortestPath[maxSteps];
            
            debugLog(`Moving ${this.unit.name} to (${targetTile.x}, ${targetTile.y}) to heal ${closestInjured.name}`);
            
            return {
                type: 'move',
                targetX: targetTile.x,
                targetY: targetTile.y,
                healAfterMove: true,
                healTarget: closestInjured
            };
        }
        
        // Can't reach heal position, move towards target
        debugLog(`Cannot reach heal position, moving ${this.unit.name} towards ${closestInjured.name}`);
        const path = movementSystem.findPath(
            this.unit,
            this.unit.tileX,
            this.unit.tileY,
            closestInjured.tileX,
            closestInjured.tileY
        );
        
        if (path && path.length > 1) {
            const availableSteps = path.length - 1;
            const maxSteps = Math.min(availableSteps, remainingMovement);
            
            if (maxSteps <= 0) {
                return this.waitAction();
            }
            
            // Don't move to target's position - stop one tile before if possible
            let targetTile = path[maxSteps];
            if (targetTile.x === closestInjured.tileX && targetTile.y === closestInjured.tileY && maxSteps > 1) {
                targetTile = path[maxSteps - 1];
            }
            
            return {
                type: 'move',
                targetX: targetTile.x,
                targetY: targetTile.y
            };
        }
        
        return this.waitAction();
    }
}

