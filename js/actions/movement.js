import { CONFIG, debugLog } from '../config.js';

export class MovementSystem {
    constructor(scene, mapSystem, unitManager, rangeCalculator) {
        this.scene = scene;
        this.mapSystem = mapSystem;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.movingUnits = new Map(); // Track units currently moving
        debugLog('MovementSystem initialized');
    }
    
    moveUnitTo(unit, targetX, targetY) {
        debugLog(`Moving unit ${unit.name} from (${unit.tileX}, ${unit.tileY}) to (${targetX}, ${targetY})`);
        
        // Check if unit is already moving
        if (this.movingUnits.has(unit.id)) {
            debugLog(`Unit ${unit.name} is already moving, cannot start new movement`);
            return false;
        }
        
        // Check if unit has enough remaining movement
        const remainingMovement = unit.remainingMovement !== undefined ? unit.remainingMovement : unit.movement;
        debugLog(`Unit ${unit.name} has ${remainingMovement} remaining movement`);
        
        // Calculate Manhattan distance to verify target is reachable
        const distance = Math.abs(unit.tileX - targetX) + Math.abs(unit.tileY - targetY);
        if (distance > remainingMovement) {
            debugLog(`Target (${targetX}, ${targetY}) is ${distance} steps away, but unit only has ${remainingMovement} movement`);
            return false;
        }
        
        // Find path
        const path = this.findPath(unit, unit.tileX, unit.tileY, targetX, targetY);
        
        if (!path || path.length === 0) {
            debugLog('No path found');
            return false;
        }
        
        // Check if path is within remaining movement
        const pathLength = path.length - 1; // -1 because first tile is current position
        if (pathLength > remainingMovement) {
            debugLog(`Path length (${pathLength}) exceeds remaining movement (${remainingMovement})`);
            return false;
        }
        
        debugLog(`Path validated: ${pathLength} steps, unit has ${remainingMovement} movement - OK`);
        
        // Start movement animation
        this.animateMovement(unit, path);
        return true;
    }
    
    findPath(unit, startX, startY, targetX, targetY) {
        debugLog(`A* pathfinding: Finding path from (${startX}, ${startY}) to (${targetX}, ${targetY}) for ${unit ? unit.name : 'unknown unit'}`);
        
        // A* pathfinding algorithm
        const openSet = [{ x: startX, y: startY, g: 0, h: 0, f: 0, parent: null }];
        const closedSet = new Set();
        const cameFrom = new Map();
        
        const getKey = (x, y) => `${x},${y}`;
        const heuristic = (x1, y1, x2, y2) => Math.abs(x1 - x2) + Math.abs(y1 - y2);
        
        while (openSet.length > 0) {
            // Get node with lowest f score
            openSet.sort((a, b) => a.f - b.f);
            const current = openSet.shift();
            const currentKey = getKey(current.x, current.y);
            
            if (current.x === targetX && current.y === targetY) {
                // Reconstruct path
                const path = [];
                let node = current;
                while (node) {
                    path.unshift({ x: node.x, y: node.y });
                    node = node.parent;
                }
                debugLog(`Path found with ${path.length} steps`);
                return path;
            }
            
            closedSet.add(currentKey);
            
            // Check neighbors
            const directions = [
                { x: 0, y: -1 },
                { x: 1, y: 0 },
                { x: 0, y: 1 },
                { x: -1, y: 0 },
            ];
            
            for (const dir of directions) {
                const neighborX = current.x + dir.x;
                const neighborY = current.y + dir.y;
                const neighborKey = getKey(neighborX, neighborY);
                
                if (closedSet.has(neighborKey)) {
                    continue;
                }
                
                // Check if tile is valid
                const tile = this.mapSystem.getTileAt(neighborX, neighborY);
                if (!tile || !tile.walkable) {
                    continue;
                }
                
                // Check if occupied (except target)
                if (this.unitManager.isUnitAt(neighborX, neighborY) &&
                    !(neighborX === targetX && neighborY === targetY)) {
                    continue;
                }
                
                const g = current.g + 1; // Movement cost
                const h = heuristic(neighborX, neighborY, targetX, targetY);
                const f = g + h;
                
                // Check if already in open set
                const existing = openSet.find(n => n.x === neighborX && n.y === neighborY);
                if (existing) {
                    if (g < existing.g) {
                        existing.g = g;
                        existing.f = f;
                        existing.parent = current;
                    }
                } else {
                    openSet.push({
                        x: neighborX,
                        y: neighborY,
                        g: g,
                        h: h,
                        f: f,
                        parent: current,
                    });
                }
            }
        }
        
        debugLog('No path found');
        return null;
    }
    
    animateMovement(unit, path) {
        debugLog(`Animating movement for ${unit.name} along path of ${path.length} tiles`);
        
        // Store original position for undo
        const originalX = unit.tileX;
        const originalY = unit.tileY;
        const originalRemainingMovement = unit.remainingMovement;
        
        // Ensure sprite starts at correct position
        const sprite = this.scene.unitManager.unitRenderer.getUnitSprite(unit.id);
        if (sprite) {
            const startPixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            const startPixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            sprite.setPosition(startPixelX, startPixelY);
            debugLog(`Sprite positioned at start: (${startPixelX}, ${startPixelY}) for tile (${unit.tileX}, ${unit.tileY})`);
        }
        
        // Set game state to moving
        this.scene.gameState.setState(CONFIG.STATES.MOVING_UNIT);
        this.movingUnits.set(unit.id, { 
            unit, 
            path, 
            currentIndex: 0, 
            onComplete: null,
            originalX,
            originalY,
            originalRemainingMovement
        });
        
        // Start animation
        this.animateStep(unit.id);
    }
    
    undoMovement(unitId) {
        const moveData = this.movingUnits.get(unitId);
        const unit = this.unitManager.getUnit(unitId);
        if (!unit) {
            return false;
        }
        
        let originalX, originalY, originalRemainingMovement;
        
        if (moveData) {
            // Movement is still in progress
            ({ originalX, originalY, originalRemainingMovement } = moveData);
            // Cancel movement animation
            this.movingUnits.delete(unitId);
            // Stop any tweens
            const sprite = this.scene.unitManager.unitRenderer.getUnitSprite(unit.id);
            if (sprite) {
                this.scene.tweens.killTweensOf(sprite);
            }
        } else if (unit._originalPosition) {
            // Movement completed, use stored original position
            ({ x: originalX, y: originalY, remainingMovement: originalRemainingMovement } = unit._originalPosition);
            // Clear stored position
            delete unit._originalPosition;
        } else {
            debugLog(`No movement to undo for unit ${unitId}`);
            return false;
        }
        
        debugLog(`Undoing movement for ${unit.name} back to (${originalX}, ${originalY})`);
        
        // Restore original position
        this.unitManager.moveUnit(unit, originalX, originalY);
        
        // Restore original remaining movement
        unit.remainingMovement = originalRemainingMovement;
        
        return true;
    }
    
    animateStep(unitId) {
        const moveData = this.movingUnits.get(unitId);
        if (!moveData) {
            return;
        }
        
        const { unit, path, currentIndex, onComplete } = moveData;
        
        if (currentIndex >= path.length - 1) {
            // Movement complete
            debugLog(`Movement complete for ${unit.name}`);
            this.movingUnits.delete(unitId);
            
            // Calculate movement used (path length - 1, since first tile is starting position)
            const movementUsed = path.length - 1;
            debugLog(`Unit ${unit.name} used ${movementUsed} movement`);
            
            // Update remaining movement
            unit.remainingMovement = Math.max(0, (unit.remainingMovement || unit.movement) - movementUsed);
            debugLog(`Unit ${unit.name} has ${unit.remainingMovement} movement remaining`);
            
            // Update unit position (but don't update sprite position - it's already at the correct position from animation)
            const finalTile = path[path.length - 1];
            const finalPixelX = finalTile.x * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            const finalPixelY = finalTile.y * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            
            // Ensure sprite is at final position (in case animation didn't complete exactly)
            const sprite = this.scene.unitManager.unitRenderer.getUnitSprite(unit.id);
            if (sprite) {
                sprite.setPosition(finalPixelX, finalPixelY);
                debugLog(`Sprite positioned at final: (${finalPixelX}, ${finalPixelY}) for tile (${finalTile.x}, ${finalTile.y})`);
            }
            
            // Update unit tile position
            unit.tileX = finalTile.x;
            unit.tileY = finalTile.y;
            debugLog(`Unit ${unit.name} position updated to (${finalTile.x}, ${finalTile.y})`);
            
            // Store original position for undo (even after movement completes)
            // This allows canceling after movement
            if (!unit._originalPosition) {
                unit._originalPosition = { x: moveData.originalX, y: moveData.originalY, remainingMovement: moveData.originalRemainingMovement };
            }
            
            // Call completion callback if set
            if (onComplete) {
                onComplete();
            } else {
                // After movement, show action menu (for player units only)
                this.scene.gameState.setState(CONFIG.STATES.PLAYER_ACTION_DEFINITION);
                // Update ranges with remaining movement
                this.scene.updateSelectedUnitRanges();
                // Show action menu for the unit
                const actionMenu = this.scene.clickHandler.actionMenu;
                actionMenu.showMenuForSelf(unit, finalTile.x, finalTile.y);
            }
            
            // Check for turn end after movement completes (if unit acted)
            if (unit.hasActed) {
                this.scene.time.delayedCall(100, () => {
                    if (this.scene.checkTurnEnd) {
                        this.scene.checkTurnEnd();
                    }
                });
            }
            return;
        }
        
        // Move to next tile
        const currentTile = path[currentIndex];
        const nextTile = path[currentIndex + 1];
        
        const currentPixelX = currentTile.x * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const currentPixelY = currentTile.y * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const nextPixelX = nextTile.x * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const nextPixelY = nextTile.y * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        
        const sprite = this.scene.unitManager.unitRenderer.getUnitSprite(unit.id);
        if (sprite) {
            // Kill any existing tweens for this sprite to prevent conflicts
            this.scene.tweens.killTweensOf(sprite);
            
            // Ensure sprite starts at current tile position before animating
            sprite.setPosition(currentPixelX, currentPixelY);
            debugLog(`Animating ${unit.name} from tile (${currentTile.x}, ${currentTile.y}) to (${nextTile.x}, ${nextTile.y})`);
            
            // Animate to next position
            this.scene.tweens.add({
                targets: sprite,
                x: nextPixelX,
                y: nextPixelY,
                duration: 200, // 200ms per tile
                ease: 'Linear',
                onComplete: () => {
                    // Update unit tile position after each step
                    unit.tileX = nextTile.x;
                    unit.tileY = nextTile.y;
                    // Update move data and continue
                    moveData.currentIndex++;
                    this.animateStep(unitId);
                },
            });
        } else {
            // No sprite, just update position immediately
            unit.tileX = nextTile.x;
            unit.tileY = nextTile.y;
            moveData.currentIndex++;
            this.animateStep(unitId);
        }
    }
    
    moveToClosestValidPosition(unit, targetX, targetY, onComplete = null) {
        debugLog(`Finding closest valid position to (${targetX}, ${targetY}) for ${unit.name}`);
        
        const closestPos = this.rangeCalculator.findClosestValidPosition(targetX, targetY, unit);
        
        if (closestPos) {
            // Store callback before starting movement
            const moveData = this.movingUnits.get(unit.id);
            if (moveData && onComplete) {
                moveData.onComplete = onComplete;
            }
            this.moveUnitTo(unit, closestPos.x, closestPos.y);
            // Set callback after movement starts
            const newMoveData = this.movingUnits.get(unit.id);
            if (newMoveData && onComplete) {
                newMoveData.onComplete = onComplete;
            }
            return closestPos;
        }
        
        return null;
    }
}

