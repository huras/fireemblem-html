import { CONFIG, debugLog } from '../config.js';

export class UnitRenderer {
    constructor(scene) {
        this.scene = scene;
        this.unitSprites = new Map(); // key = unit.id
        this.hpBars = new Map(); // key = unit.id, value = { background, foreground }
        debugLog('UnitRenderer created');
    }
    
    renderUnit(unit) {
        debugLog(`Rendering unit: ${unit.name} at (${unit.tileX}, ${unit.tileY})`);
        
        // Remove existing sprite if present
        if (this.unitSprites.has(unit.id)) {
            this.removeUnit(unit.id);
        }
        
        // Calculate base pixel position (center of tile)
        const basePixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const basePixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        
        // Check if unit is paired and determine positioning
        let pixelX = basePixelX;
        let pixelY = basePixelY;
        let depth = 100;
        
        // Get paired unit if exists
        const pairedUnit = unit.pairedWith ? this.scene.unitManager.getUnit(unit.pairedWith) : null;
        const isPairedWith = unit.pairedUnit ? this.scene.unitManager.getUnit(unit.pairedUnit) : null;
        
        if (pairedUnit) {
            // This unit is the front unit (initiated pair up)
            // Position at bottom-right (front)
            pixelX = basePixelX + 8;  // Offset right
            pixelY = basePixelY + 8;  // Offset down
            depth = 101; // Front unit on top
            debugLog(`${unit.name} is front unit in pair with ${pairedUnit.name}`);
        } else if (isPairedWith) {
            // This unit is the back unit (was paired with)
            // Position at top-left (back)
            pixelX = basePixelX - 8;  // Offset left
            pixelY = basePixelY - 8;  // Offset up
            depth = 100; // Back unit behind
            debugLog(`${unit.name} is back unit in pair with ${isPairedWith.name}`);
        }
        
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
        
        // Ensure emoji unit size is capped at 32x32 pixels
        // Text width/height are available immediately after creation
        const maxSize = 32;
        const currentWidth = text.width;
        const currentHeight = text.height;
        
        if (currentWidth > maxSize || currentHeight > maxSize) {
            // Calculate scale to fit within 32x32
            const scaleX = maxSize / currentWidth;
            const scaleY = maxSize / currentHeight;
            const scale = Math.min(scaleX, scaleY); // Use the smaller scale to ensure it fits
            text.setScale(scale);
            debugLog(`Unit ${unit.name} emoji scaled to fit 32x32: original ${currentWidth.toFixed(1)}x${currentHeight.toFixed(1)}, scaled to ${(currentWidth * scale).toFixed(1)}x${(currentHeight * scale).toFixed(1)}`);
        }
        
        // Apply team color tint
        const teamColor = CONFIG.TEAM_COLORS[unit.type.toUpperCase()] || CONFIG.TEAM_COLORS.NEUTRAL;
        text.setTint(teamColor);
        
        // Set depth - front unit on top, back unit behind
        text.setDepth(depth);
        
        // Make sure text is visible
        text.setVisible(true);
        
        // Update visual state based on whether unit has acted
        this.updateUnitVisualState(unit, text);
        
        // Store reference
        this.unitSprites.set(unit.id, text);
        
        // Create HP bar above the unit (only show front unit's HP bar if paired)
        if (!isPairedWith) {
            this.createHPBar(unit, pixelX, pixelY);
        }
        
        // Don't make units interactive - we use scene-level pointer events
        // This avoids hitAreaCallback errors and we can detect units via getUnitAt()
        text.unit = unit; // Attach unit reference for easy access
        
        debugLog(`Unit ${unit.name} rendered at pixel (${pixelX}, ${pixelY}) with depth ${depth}, emoji: ${unit.emoji}, team: ${unit.type}, tint: 0x${teamColor.toString(16)}`);
    }
    
    createHPBar(unit, pixelX, pixelY) {
        debugLog(`Creating HP bar for unit: ${unit.name}`);
        
        // Remove existing HP bar if present
        if (this.hpBars.has(unit.id)) {
            this.removeHPBar(unit.id);
        }
        
        // HP bar dimensions
        const barWidth = 24;
        const barHeight = 4;
        const barOffsetY = -20; // Position above unit
        
        // Background bar (red/dark)
        const bgBar = this.scene.add.rectangle(
            pixelX,
            pixelY + barOffsetY,
            barWidth,
            barHeight,
            0x000000
        );
        bgBar.setDepth(101); // Above unit sprite (100)
        bgBar.setAlpha(0.8);
        
        // Foreground bar (green/red based on HP)
        const hpPercent = unit.hp / unit.maxHp;
        const hpColor = hpPercent > 0.5 ? 0x00ff00 : (hpPercent > 0.25 ? 0xffff00 : 0xff0000);
        
        const fgBar = this.scene.add.rectangle(
            pixelX - barWidth / 2,
            pixelY + barOffsetY,
            barWidth * hpPercent,
            barHeight,
            hpColor
        );
        fgBar.setOrigin(0, 0.5); // Left-aligned
        fgBar.setDepth(102); // Above background
        fgBar.setAlpha(0.9);
        
        // Store HP bar references
        this.hpBars.set(unit.id, {
            background: bgBar,
            foreground: fgBar,
            unit: unit
        });
        
        debugLog(`HP bar created for ${unit.name}: ${unit.hp}/${unit.maxHp} (${(hpPercent * 100).toFixed(0)}%)`);
    }
    
    updateHPBar(unit) {
        const hpBar = this.hpBars.get(unit.id);
        if (!hpBar) {
            // If HP bar doesn't exist, create it
            const sprite = this.unitSprites.get(unit.id);
            if (sprite) {
                const pixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
                const pixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
                this.createHPBar(unit, pixelX, pixelY);
                return;
            }
            return;
        }
        
        // Update HP bar position and size
        const pixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const pixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
        const barWidth = 24;
        const barHeight = 4;
        const barOffsetY = -20;
        
        // Safety check: ensure HP bar graphics still exist
        if (!hpBar.background || !hpBar.foreground) {
            debugLog(`HP bar graphics destroyed for unit: ${unit.id}`);
            return;
        }
        
        // Update background position
        hpBar.background.setPosition(pixelX, pixelY + barOffsetY);
        
        // Update foreground bar
        const hpPercent = unit.hp / unit.maxHp;
        const hpColor = hpPercent > 0.5 ? 0x00ff00 : (hpPercent > 0.25 ? 0xffff00 : 0xff0000);
        
        hpBar.foreground.setPosition(pixelX - barWidth / 2, pixelY + barOffsetY);
        hpBar.foreground.setSize(barWidth * hpPercent, barHeight);
        hpBar.foreground.setFillStyle(hpColor);
        
        debugLog(`HP bar updated for ${unit.name}: ${unit.hp}/${unit.maxHp} (${(hpPercent * 100).toFixed(0)}%)`);
    }
    
    removeHPBar(unitId) {
        const hpBar = this.hpBars.get(unitId);
        if (hpBar) {
            // Kill any running tweens on the HP bar to prevent errors
            if (this.scene && this.scene.tweens) {
                this.scene.tweens.killTweensOf(hpBar.background);
                this.scene.tweens.killTweensOf(hpBar.foreground);
            }
            hpBar.background.destroy();
            hpBar.foreground.destroy();
            this.hpBars.delete(unitId);
            debugLog(`HP bar removed for unit: ${unitId}`);
        }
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
            // Calculate base position
            const basePixelX = unit.tileX * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            const basePixelY = unit.tileY * CONFIG.TILE_DISPLAY_SIZE + CONFIG.TILE_DISPLAY_SIZE / 2;
            
            // Check if paired and adjust position
            let pixelX = basePixelX;
            let pixelY = basePixelY;
            
            const pairedUnit = unit.pairedWith ? this.scene.unitManager.getUnit(unit.pairedWith) : null;
            const isPairedWith = unit.pairedUnit ? this.scene.unitManager.getUnit(unit.pairedUnit) : null;
            
            if (pairedUnit) {
                // Front unit - bottom-right
                pixelX = basePixelX + 8;
                pixelY = basePixelY + 8;
            } else if (isPairedWith) {
                // Back unit - top-left
                pixelX = basePixelX - 8;
                pixelY = basePixelY - 8;
            }
            
            sprite.setPosition(pixelX, pixelY);
            // Update visual state after position change
            this.updateUnitVisualState(unit, sprite);
            // Update HP bar position (only if front unit)
            if (!isPairedWith) {
                this.updateHPBar(unit);
            }
        }
        
        // If this unit is paired with another, update that unit's position too
        if (unit.pairedWith) {
            const pairedUnit = this.scene.unitManager.getUnit(unit.pairedWith);
            if (pairedUnit) {
                // Move paired unit to same tile
                pairedUnit.tileX = unit.tileX;
                pairedUnit.tileY = unit.tileY;
                this.updateUnitPosition(pairedUnit);
            }
        }
        
        // If this unit is the back unit, update the front unit's position
        if (unit.pairedUnit) {
            const frontUnit = this.scene.unitManager.getUnit(unit.pairedUnit);
            if (frontUnit) {
                // Move front unit to same tile
                frontUnit.tileX = unit.tileX;
                frontUnit.tileY = unit.tileY;
                this.updateUnitPosition(frontUnit);
            }
        }
    }
    
    removeUnit(unitId) {
        debugLog(`Removing unit sprite: ${unitId}`);
        const sprite = this.unitSprites.get(unitId);
        if (sprite) {
            sprite.destroy();
            this.unitSprites.delete(unitId);
        }
        // Remove HP bar as well
        this.removeHPBar(unitId);
    }
    
    getUnitSprite(unitId) {
        return this.unitSprites.get(unitId);
    }
    
    getAllUnitSprites() {
        return Array.from(this.unitSprites.values());
    }
}

