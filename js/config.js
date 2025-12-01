// Game configuration constants
export const CONFIG = {
    // Phaser game config
    GAME_WIDTH: 800,
    GAME_HEIGHT: 600,
    
    // Tile configuration
    TILE_TEXTURE_SIZE: 16,  // Source texture size
    TILE_DISPLAY_SIZE: 32,  // Display size (stretched)
    
    // Map structure
    TILES_PER_CHUNK: 8,
    CHUNKS_PER_BOARD_TILE: 5,
    
    // Biome generation
    BIOME_SEED: 1231,
    
    // Range visualization colors
    COLORS: {
        WALK_OWNED: 0x0000ff,      // Blue
        ATTACK_OWNED: 0xff0000,    // Red
        WALK_ALLIED: 0x00ff00,     // Green
        ATTACK_ALLIED: 0xff8800,   // Orange
        WALK_ENEMY: 0x8b4513,      // Brown
        ATTACK_ENEMY: 0x800080,    // Purple
    },
    
    // Unit team colors for tinting
    TEAM_COLORS: {
        OWNED: 0x00aaff,      // Bright blue
        ALLIED: 0x00ff00,     // Green
        ENEMY: 0xff0000,      // Red
        NEUTRAL: 0xffffff,    // White (no tint)
    },
    
    // Game states
    STATES: {
        PLAYER_TURN_WAITING_COMMAND: 'PLAYER_TURN_WAITING_COMMAND',
        PLAYER_ACTION_DEFINITION: 'PLAYER_ACTION_DEFINITION',
        MOVING_UNIT: 'MOVING_UNIT',
        PAIR_UP_SELECTING_TILE: 'PAIR_UP_SELECTING_TILE',
    },
    
    // Unit types
    UNIT_TYPES: {
        OWNED: 'owned',
        ALLIED: 'allied',
        ENEMY: 'enemy',
        NEUTRAL: 'neutral',
    },
    
    // Debug
    DEBUG: true,
    
    // Grid visibility
    SHOW_GRID: true,
};

// Helper function for console logging
export function debugLog(...args) {
    if (CONFIG.DEBUG) {
        console.log('[Fire Emblem]', ...args);
    }
}

