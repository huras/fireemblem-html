import { CONFIG, debugLog } from '../config.js';

export class RangeVisualization {
    constructor(scene) {
        this.scene = scene;
        this.overlays = []; // Array of overlay graphics
        debugLog('RangeVisualization initialized');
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
    
    showAttackRange(tiles, unitType) {
        debugLog(`Showing attack range for ${tiles.length} tiles, unit type: ${unitType}`);
        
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
        
        this.drawRangeOverlay(tiles, color, 0.4);
    }
    
    showCombinedRange(walkTiles, attackTiles, unitType) {
        debugLog(`Showing combined range: ${walkTiles.length} walk, ${attackTiles.length} attack`);
        
        // Show walk range first (lower z-index)
        this.showWalkRange(walkTiles, unitType);
        
        // Show attack range (will overlay on walk range)
        this.showAttackRange(attackTiles, unitType);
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
    
    clear() {
        debugLog(`Clearing ${this.overlays.length} range overlays`);
        for (const overlay of this.overlays) {
            overlay.destroy();
        }
        this.overlays = [];
    }
}

