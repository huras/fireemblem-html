import { CONFIG, debugLog } from '../config.js';

export class TileRenderer {
    constructor(scene) {
        this.scene = scene;
        this.tilesetTexture = null;
        this.tileSprites = new Map(); // key = "worldX,worldY"
        debugLog('TileRenderer created');
    }
    
    initialize(texture) {
        this.tilesetTexture = texture;
        debugLog('TileRenderer initialized with texture');
    }
    
    renderBoardTile(boardTile) {
        debugLog(`Rendering board tile at (${boardTile.x}, ${boardTile.y})`);
        
        for (const chunk of boardTile.chunks) {
            for (const tile of chunk.tiles) {
                this.renderTile(tile);
            }
        }
    }
    
    renderTile(tile) {
        const key = `${tile.worldX},${tile.worldY}`;
        
        if (this.tileSprites.has(key)) {
            return; // Already rendered
        }
        
        if (!this.tilesetTexture) {
            debugLog('Tileset texture not initialized yet');
            return;
        }
        
        // Get tile index from type
        const tileIndex = this.getTileIndex(tile.type);
        
        // Calculate world pixel position
        const worldPixelX = tile.worldX * CONFIG.TILE_DISPLAY_SIZE;
        const worldPixelY = tile.worldY * CONFIG.TILE_DISPLAY_SIZE;
        
        // Create sprite using the frame from spritesheet
        // Since we loaded it as a spritesheet, frames are automatically created (0-4)
        const sprite = this.scene.add.image(worldPixelX, worldPixelY, 'map-tileset', tileIndex);
        
        // Scale to display size (16x16 -> 32x32)
        const scale = CONFIG.TILE_DISPLAY_SIZE / CONFIG.TILE_TEXTURE_SIZE;
        sprite.setScale(scale);
        
        // Set origin to top-left corner for proper positioning
        sprite.setOrigin(0, 0);
        
        // Set depth so tiles render behind units
        sprite.setDepth(0);
        
        // Enable pixel perfect rendering
        sprite.setTint(0xffffff);
        
        // Don't make tiles interactive - we use scene-level pointer events instead
        // This avoids hitAreaCallback errors and click blocking issues
        
        this.tileSprites.set(key, sprite);
        
        debugLog(`Rendered tile ${tile.type} (index ${tileIndex}) at (${tile.worldX}, ${tile.worldY}) -> pixel (${worldPixelX}, ${worldPixelY})`);
    }
    
    getTileIndex(tileType) {
        // Map tile types to indices based on map-tileset.tsx
        const typeMap = {
            'plains': 0,
            'high-vegetation': 1,
            'mountains': 2,
            'sea-or-lake': 3,
            'fort': 4,
        };
        
        return typeMap[tileType] || 0;
    }
    
    getTileSprite(worldX, worldY) {
        const key = `${worldX},${worldY}`;
        return this.tileSprites.get(key);
    }
}

