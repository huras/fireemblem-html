import { CONFIG, debugLog } from '../config.js';

export class UIManager {
    constructor(scene) {
        this.scene = scene;
        this.gameContainer = document.getElementById('game-container');
        debugLog('UIManager initialized');
    }
    
    // Convert world coordinates to screen coordinates
    worldToScreen(worldX, worldY) {
        const camera = this.scene.cameras.main;
        const screenX = worldX - camera.worldView.x + camera.scrollX;
        const screenY = worldY - camera.worldView.y + camera.scrollY;
        return { x: screenX, y: screenY };
    }
    
    // Convert tile coordinates to screen coordinates
    tileToScreen(tileX, tileY) {
        const worldX = tileX * CONFIG.TILE_DISPLAY_SIZE;
        const worldY = tileY * CONFIG.TILE_DISPLAY_SIZE;
        return this.worldToScreen(worldX, worldY);
    }
    
    // Get game container bounds
    getContainerBounds() {
        const rect = this.gameContainer.getBoundingClientRect();
        return {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
        };
    }
}



