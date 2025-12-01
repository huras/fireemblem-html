import { CONFIG, debugLog } from '../config.js';

export class UnitRenderer {
    constructor(scene) {
        this.scene = scene;
        this.unitSprites = new Map(); // key = unit.id
        debugLog('UnitRenderer created');
    }
    
    renderUnit(unit) {
        debugLog(`Rendering unit: ${unit.name} at (${unit.tileX}, ${unit.tileY})`);
        
        // Remove existing sprite if present
        if (this.unitSprites.has(unit.id)) {
            this.removeUnit(unit.id);
        }
        
        // Calculate pixel position (center of tile)
        const pixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const pixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        
        // Create text sprite for emoji
        // Use a larger font size and ensure emoji rendering
        const text = this.scene.add.text(pixelX, pixelY, unit.emoji, {
            fontSize: '32px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 2,
        });
        text.setOrigin(0.5, 0.5);
        
        // Apply team color tint
        const teamColor = CONFIG.TEAM_COLORS[unit.type.toUpperCase()] || CONFIG.TEAM_COLORS.NEUTRAL;
        text.setTint(teamColor);
        
        // Set depth higher than tiles so units appear on top
        text.setDepth(100);
        
        // Make sure text is visible
        text.setVisible(true);
        
        // Update visual state based on whether unit has acted
        this.updateUnitVisualState(unit, text);
        
        // Store reference
        this.unitSprites.set(unit.id, text);
        
        // Don't make units interactive - we use scene-level pointer events
        // This avoids hitAreaCallback errors and we can detect units via getUnitAt()
        text.unit = unit; // Attach unit reference for easy access
        
        debugLog(`Unit ${unit.name} rendered at pixel (${pixelX}, ${pixelY}) with depth 100, emoji: ${unit.emoji}, team: ${unit.type}, tint: 0x${teamColor.toString(16)}`);
    }
    
    updateUnitVisualState(unit, sprite) {
        if (!sprite) {
            sprite = this.unitSprites.get(unit.id);
        }
        if (!sprite) {
            return;
        }
        
        if (unit.hasActed) {
            // Unit has acted - gray out and reduce opacity
            sprite.setAlpha(0.5); // Reduce opacity to 50%
            // Apply gray tint by blending with gray
            sprite.setTint(0x888888); // Gray tint
            debugLog(`Unit ${unit.name} visual state updated: grayed out (hasActed)`);
        } else {
            // Unit hasn't acted - full opacity and normal color
            sprite.setAlpha(1.0); // Full opacity
            // Restore team color tint
            const teamColor = CONFIG.TEAM_COLORS[unit.type.toUpperCase()] || CONFIG.TEAM_COLORS.NEUTRAL;
            sprite.setTint(teamColor);
            debugLog(`Unit ${unit.name} visual state updated: normal (not acted)`);
        }
    }
    
    updateUnitPosition(unit) {
        debugLog(`Updating unit position: ${unit.name} to (${unit.tileX}, ${unit.tileY})`);
        
        const sprite = this.unitSprites.get(unit.id);
        if (sprite) {
            const pixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            const pixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            sprite.setPosition(pixelX, pixelY);
            // Update visual state after position change
            this.updateUnitVisualState(unit, sprite);
        }
    }
    
    removeUnit(unitId) {
        debugLog(`Removing unit sprite: ${unitId}`);
        const sprite = this.unitSprites.get(unitId);
        if (sprite) {
            sprite.destroy();
            this.unitSprites.delete(unitId);
        }
    }
    
    getUnitSprite(unitId) {
        return this.unitSprites.get(unitId);
    }
    
    getAllUnitSprites() {
        return Array.from(this.unitSprites.values());
    }
}

