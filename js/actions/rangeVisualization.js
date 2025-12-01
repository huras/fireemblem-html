import { CONFIG, debugLog } from '../config.js';

export class RangeVisualization {
    constructor(scene) {
        this.scene = scene;
        this.overlays = []; // Array of overlay graphics
        this.persistentEnemyAttackOverlays = new Map(); // Map of enemyId -> graphics overlay for persistent enemy attack ranges
        this.rangeCalculator = null; // Will be set by hover handler
        debugLog('RangeVisualization initialized');
    }
    
    setRangeCalculator(rangeCalculator) {
        this.rangeCalculator = rangeCalculator;
    }
    
    showWalkRange(tiles, unitType) {
        debugLog(`Showing walk range for ${tiles.length} tiles, unit type: ${unitType}`);
        
        let color;
        switch (unitType) {
            case CONFIG.UNIT_TYPES.OWNED:
                color = CONFIG.COLORS.WALK_OWNED;
                break;
            case CONFIG.UNIT_TYPES.ALLIED:
                color = CONFIG.COLORS.WALK_ALLIED;
                break;
            case CONFIG.UNIT_TYPES.ENEMY:
                color = CONFIG.COLORS.WALK_ENEMY;
                break;
            default:
                color = 0xffffff;
        }
        
        this.drawRangeOverlay(tiles, color, 0.3);
    }
    
    showAttackRange(tiles, unitType, persistent = false, enemyId = null) {
        debugLog(`Showing attack range for ${tiles.length} tiles, unit type: ${unitType}, persistent: ${persistent}, enemyId: ${enemyId}`);
        
        let color;
        switch (unitType) {
            case CONFIG.UNIT_TYPES.OWNED:
                color = CONFIG.COLORS.ATTACK_OWNED;
                break;
            case CONFIG.UNIT_TYPES.ALLIED:
                color = CONFIG.COLORS.ATTACK_ALLIED;
                break;
            case CONFIG.UNIT_TYPES.ENEMY:
                color = CONFIG.COLORS.ATTACK_ENEMY;
                break;
            default:
                color = 0xffffff;
        }
        
        if (persistent && unitType === CONFIG.UNIT_TYPES.ENEMY && enemyId) {
            // Clear previous persistent enemy attack range for this specific enemy if exists
            this.clearPersistentEnemyAttack(enemyId);
            // Create new persistent overlay
            const overlay = this.scene.add.graphics();
            overlay.setAlpha(0.4);
            
            for (const tile of tiles) {
                const pixelX = tile.x * CONFIG.TILE_DISPLAY_SIZE;
                const pixelY = tile.y * CONFIG.TILE_DISPLAY_SIZE;
                
                overlay.fillStyle(color);
                overlay.fillRect(
                    pixelX,
                    pixelY,
                    CONFIG.TILE_DISPLAY_SIZE,
                    CONFIG.TILE_DISPLAY_SIZE
                );
            }
            
            // Store overlay and tiles for this enemy
            this.persistentEnemyAttackOverlays.set(enemyId, {
                overlay: overlay,
                tiles: tiles
            });
            debugLog(`Persistent enemy attack overlay drawn for enemy ${enemyId}: ${tiles.length} tiles`);
        } else {
        this.drawRangeOverlay(tiles, color, 0.4);
        }
    }
    
    clearPersistentEnemyAttack(enemyId = null) {
        if (enemyId === null) {
            // Clear all persistent enemy attack ranges
            debugLog(`Clearing all persistent enemy attack ranges (${this.persistentEnemyAttackOverlays.size} enemies)`);
            for (const [id, data] of this.persistentEnemyAttackOverlays.entries()) {
                data.overlay.destroy();
            }
            this.persistentEnemyAttackOverlays.clear();
        } else {
            // Clear specific enemy's persistent attack range
            const data = this.persistentEnemyAttackOverlays.get(enemyId);
            if (data) {
                debugLog(`Clearing persistent enemy attack range for enemy ${enemyId}`);
                data.overlay.destroy();
                this.persistentEnemyAttackOverlays.delete(enemyId);
            }
        }
    }
    
    hasPersistentEnemyAttack(enemyId) {
        return this.persistentEnemyAttackOverlays.has(enemyId);
    }
    
    getPersistentEnemyIds() {
        return Array.from(this.persistentEnemyAttackOverlays.keys());
    }
    
    updatePersistentEnemyAttackRanges(unitManager) {
        if (!this.rangeCalculator || this.persistentEnemyAttackOverlays.size === 0) {
            return;
        }
        
        debugLog(`Updating persistent enemy attack ranges for ${this.persistentEnemyAttackOverlays.size} enemies`);
        
        // Create a copy of entries to avoid modification during iteration
        const entriesToUpdate = Array.from(this.persistentEnemyAttackOverlays.entries());
        
        // Update each persistent enemy attack range
        for (const [enemyId, data] of entriesToUpdate) {
            const enemy = unitManager.getUnit(enemyId);
            if (!enemy) {
                // Enemy no longer exists, remove its overlay
                debugLog(`Enemy ${enemyId} no longer exists, removing persistent attack range`);
                data.overlay.destroy();
                this.persistentEnemyAttackOverlays.delete(enemyId);
                continue;
            }
            
            // Recalculate attack range for this enemy
            const walkRange = this.rangeCalculator.calculateWalkRange(enemy, enemy.tileX, enemy.tileY);
            const attackRange = this.rangeCalculator.calculateAttackRange(enemy, walkRange);
            
            // Destroy old overlay
            data.overlay.destroy();
            
            // Create new overlay with updated range
            const overlay = this.scene.add.graphics();
            overlay.setAlpha(0.4);
            const color = CONFIG.COLORS.ATTACK_ENEMY;
            
            for (const tile of attackRange) {
                const pixelX = tile.x * CONFIG.TILE_DISPLAY_SIZE;
                const pixelY = tile.y * CONFIG.TILE_DISPLAY_SIZE;
                
                overlay.fillStyle(color);
                overlay.fillRect(
                    pixelX,
                    pixelY,
                    CONFIG.TILE_DISPLAY_SIZE,
                    CONFIG.TILE_DISPLAY_SIZE
                );
            }
            
            // Update stored data
            this.persistentEnemyAttackOverlays.set(enemyId, {
                overlay: overlay,
                tiles: attackRange
            });
            
            debugLog(`Updated persistent enemy attack range for enemy ${enemyId}: ${attackRange.length} tiles`);
        }
    }
    
    showCombinedRange(walkTiles, attackTiles, unitType) {
        debugLog(`Showing combined range: ${walkTiles.length} walk, ${attackTiles.length} attack`);
        
        // Create a set of walk tile keys for quick lookup
        const walkTileKeys = new Set(walkTiles.map(t => `${t.x},${t.y}`));
        
        // Filter out attack tiles that are already in walk range
        // If a tile is both walkable and attackable, show only walk range
        const attackOnlyTiles = attackTiles.filter(t => !walkTileKeys.has(`${t.x},${t.y}`));
        
        debugLog(`After filtering: ${walkTiles.length} walk, ${attackOnlyTiles.length} attack-only`);
        
        // Show walk range first (lower z-index)
        this.showWalkRange(walkTiles, unitType);
        
        // Show only attack range tiles that are NOT in walk range
        this.showAttackRange(attackOnlyTiles, unitType);
    }
    
    drawRangeOverlay(tiles, color, alpha) {
        const graphics = this.scene.add.graphics();
        graphics.setAlpha(alpha);
        
        for (const tile of tiles) {
            const pixelX = tile.x * CONFIG.TILE_DISPLAY_SIZE;
            const pixelY = tile.y * CONFIG.TILE_DISPLAY_SIZE;
            
            graphics.fillStyle(color);
            graphics.fillRect(
                pixelX,
                pixelY,
                CONFIG.TILE_DISPLAY_SIZE,
                CONFIG.TILE_DISPLAY_SIZE
            );
        }
        
        this.overlays.push(graphics);
        debugLog(`Range overlay drawn: ${tiles.length} tiles`);
    }
    
    showPairUpTiles(tiles) {
        debugLog(`Showing ${tiles.length} valid pair up tiles`);
        this.drawRangeOverlay(tiles, 0x00ffff, 0.5); // Cyan color for pair up tiles
    }
    
    clear(clearPersistent = false) {
        debugLog(`Clearing ${this.overlays.length} range overlays, clearPersistent: ${clearPersistent}`);
        for (const overlay of this.overlays) {
            overlay.destroy();
        }
        this.overlays = [];
        
        if (clearPersistent) {
            this.clearPersistentEnemyAttack(); // Clear all persistent enemy attacks
        }
    }
}

