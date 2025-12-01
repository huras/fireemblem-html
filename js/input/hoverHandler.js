import { CONFIG, debugLog } from '../config.js';
import { RangeVisualization } from '../actions/rangeVisualization.js';
import { Tooltip } from '../ui/tooltip.js';

export class HoverHandler {
    constructor(scene, gameState, mapSystem, unitManager, rangeCalculator) {
        this.scene = scene;
        this.gameState = gameState;
        this.mapSystem = mapSystem;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.rangeVisualization = new RangeVisualization(scene);
        this.rangeVisualization.setRangeCalculator(rangeCalculator);
        this.tooltip = new Tooltip(scene);
        
        this.currentHoverTile = null;
        this.setupHoverHandling();
        debugLog('HoverHandler initialized');
    }
    
    setupHoverHandling() {
        this.scene.input.on('pointermove', (pointer) => {
            this.handleHover(pointer);
        });
        
        // Clear on pointer out
        this.scene.input.on('pointerout', () => {
            this.handleUnhover();
        });
    }
    
    handleHover(pointer) {
        try {
            const tileX = Math.floor(pointer.worldX / CONFIG.TILE_DISPLAY_SIZE);
            const tileY = Math.floor(pointer.worldY / CONFIG.TILE_DISPLAY_SIZE);
            
            // Only update if hovering different tile
            if (this.currentHoverTile && 
                this.currentHoverTile.x === tileX && 
                this.currentHoverTile.y === tileY) {
                return;
            }
            
            this.currentHoverTile = { x: tileX, y: tileY };
            
            const tile = this.mapSystem.getTileAt(tileX, tileY);
            if (!tile) {
                return;
            }
            
            const unit = this.unitManager.getUnitAt(tileX, tileY);
            
            // Clear previous visualization only if not in Action Definition state
            // (ranges should persist when action menu is open)
            // Don't clear persistent enemy attack ranges
            if (!this.gameState.isPlayerActionDefinition()) {
                this.rangeVisualization.clear(false); // false = don't clear persistent enemy attack
            }
            this.tooltip.hide();
            
            // Convert world coordinates to screen for tooltip positioning
            const containerBounds = document.getElementById('game-container').getBoundingClientRect();
            const camera = this.scene.cameras.main;
            const screenX = pointer.x + containerBounds.left;
            const screenY = pointer.y + containerBounds.top;
            
            // Show tooltip at cursor position
            this.tooltip.showTileInfo(tile, tileX, tileY, screenX, screenY);
            if (unit) {
                this.tooltip.showUnitInfo(unit, tileX, tileY, screenX, screenY);
            }
            
            // Show range visualization based on state and unit
            if (this.gameState.isPlayerTurnWaitingCommand()) {
                this.handleHoverWaitingCommand(tileX, tileY, unit);
            } else if (this.gameState.isPlayerActionDefinition()) {
                // In Action Definition, ranges are already shown and cached
                // No need to recalculate on hover - they're already displayed
                // Ranges should persist while action menu is open
            }
        } catch (e) {
            // Catch any errors during hover to prevent crashes
            debugLog('Error in handleHover:', e);
        }
    }
    
    handleHoverWaitingCommand(tileX, tileY, unit) {
        debugLog(`Hover in PLAYER_TURN_WAITING_COMMAND at (${tileX}, ${tileY})`);
        
        if (unit) {
            if (unit.type === CONFIG.UNIT_TYPES.OWNED) {
                // Show walk reach (blue) and attack reach (red)
                const walkRange = this.rangeCalculator.calculateWalkRange(
                    unit,
                    unit.tileX,
                    unit.tileY
                );
                const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
                this.rangeVisualization.showCombinedRange(walkRange, attackRange, CONFIG.UNIT_TYPES.OWNED);
            } else if (unit.type === CONFIG.UNIT_TYPES.ALLIED) {
                // Show move green reach and orange attack areas (allied)
                const walkRange = this.rangeCalculator.calculateWalkRange(
                    unit,
                    unit.tileX,
                    unit.tileY
                );
                const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
                this.rangeVisualization.showCombinedRange(walkRange, attackRange, CONFIG.UNIT_TYPES.ALLIED);
                
                // Also show walk reach blue and attack reach red (as per spec)
                // This seems to be showing the allied unit's ranges in owned colors too
                this.rangeVisualization.showCombinedRange(walkRange, attackRange, CONFIG.UNIT_TYPES.OWNED);
            } else if (unit.type === CONFIG.UNIT_TYPES.ENEMY) {
                // Show walk reach brown and attack reach purple
                // But don't override persistent enemy attack range if it's already shown for this enemy
                if (!this.rangeVisualization.hasPersistentEnemyAttack(unit.id)) {
                const walkRange = this.rangeCalculator.calculateWalkRange(
                    unit,
                    unit.tileX,
                    unit.tileY
                );
                const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
                this.rangeVisualization.showCombinedRange(walkRange, attackRange, CONFIG.UNIT_TYPES.ENEMY);
                }
            }
        }
    }
    
    handleHoverActionDefinition(tileX, tileY, unit) {
        debugLog(`Hover in PLAYER_ACTION_DEFINITION at (${tileX}, ${tileY})`);
        // Ranges are shown continuously in update loop, no need to do anything here
    }
    
    handleUnhover() {
        debugLog('Pointer unhovered');
        this.currentHoverTile = null;
        // Don't clear ranges if in Action Definition state (action menu is open)
        // Don't clear persistent enemy attack ranges
        if (!this.gameState.isPlayerActionDefinition()) {
            this.rangeVisualization.clear(false); // false = don't clear persistent enemy attack
        }
        this.tooltip.hide();
    }
}

