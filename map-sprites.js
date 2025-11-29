// Map tileset sprite definitions
// map-tileset.png contains 16x16 sprites in this order (left to right):
// 1. Plains (index 0) - position 0px
// 2. Forest (index 1) - position 16px
// 3. Mountain (index 2) - position 32px
// 4. Water (index 3) - position 48px
// 5. Fort (index 4) - position 64px
//
// The sprites are displayed at 36px size on the map (scaled from 16px)
// Scale factor: 36 / 16 = 2.25x
// Scaled positions: 0px, 36px, 72px, 108px, 144px

const TILESET_CONFIG = {
    imagePath: 'map-tileset.png',
    spriteSize: 16, // Each sprite is 16x16 pixels in the source image
    displaySize: 36, // Display size of tiles on map (36px)
    scaleFactor: 2.25, // 36 / 16 = 2.25
    spritesPerRow: 5, // 5 sprites in a row
    totalWidth: 80 // Total width of tileset: 5 * 16 = 80px
};

// Sprite positions in the tileset (source image coordinates in pixels)
const TILESET_SPRITES = {
    PLAINS: {
        index: 0,
        sourceX: 0,    // Position in source image
        sourceY: 0,
        displayX: 0,  // Position when scaled (0 * 2.25 = 0)
        name: 'Plains'
    },
    FOREST: {
        index: 1,
        sourceX: 16,
        sourceY: 0,
        displayX: 36, // 16 * 2.25 = 36
        name: 'Forest'
    },
    MOUNTAIN: {
        index: 2,
        sourceX: 32,
        sourceY: 0,
        displayX: 72, // 32 * 2.25 = 72
        name: 'Mountain'
    },
    WATER: {
        index: 3,
        sourceX: 48,
        sourceY: 0,
        displayX: 108, // 48 * 2.25 = 108
        name: 'Water'
    },
    FORT: {
        index: 4,
        sourceX: 64,
        sourceY: 0,
        displayX: 144, // 64 * 2.25 = 144
        name: 'Fort'
    }
};

// Get CSS background position for a terrain type (scaled for display)
function getTerrainSpritePosition(terrainType) {
    const sprite = TILESET_SPRITES[terrainType];
    if (!sprite) {
        // Default to plains if terrain not found
        return `-${TILESET_SPRITES.PLAINS.displayX}px -0px`;
    }
    return `-${sprite.displayX}px -0px`;
}

// Get CSS background size (scaled)
function getTilesetBackgroundSize() {
    const scaledWidth = TILESET_CONFIG.totalWidth * TILESET_CONFIG.scaleFactor;
    const scaledHeight = TILESET_CONFIG.spriteSize * TILESET_CONFIG.scaleFactor;
    return `${scaledWidth}px ${scaledHeight}px`;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TILESET_CONFIG,
        TILESET_SPRITES,
        getTerrainSpritePosition,
        getTilesetBackgroundSize
    };
}