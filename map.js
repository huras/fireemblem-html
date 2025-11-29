// Map system for 30x20 grid tactical map

const MAP_WIDTH = 30;
const MAP_HEIGHT = 20;

const TERRAIN_TYPES = {
    PLAINS: 'plains',
    FOREST: 'forest',
    MOUNTAIN: 'mountain',
    WATER: 'water',
    FORT: 'fort'
};

// Terrain properties
const TERRAIN_DATA = {
    [TERRAIN_TYPES.PLAINS]: {
        name: 'Plains',
        movementCost: 1,
        defensiveBonus: 0,
        color: '#90EE90',
        impassable: false
    },
    [TERRAIN_TYPES.FOREST]: {
        name: 'Forest',
        movementCost: 2,
        defensiveBonus: 10,
        color: '#228B22',
        impassable: false
    },
    [TERRAIN_TYPES.MOUNTAIN]: {
        name: 'Mountain',
        movementCost: 3,
        defensiveBonus: 20,
        color: '#8B7355',
        impassable: false
    },
    [TERRAIN_TYPES.WATER]: {
        name: 'Water',
        movementCost: 999, // Effectively impassable for most units
        defensiveBonus: 0,
        color: '#4169E1',
        impassable: true
    },
    [TERRAIN_TYPES.FORT]: {
        name: 'Fort',
        movementCost: 1,
        defensiveBonus: 30,
        color: '#D2691E',
        impassable: false
    }
};

// Map data structure
let gameMap = [];
let mapContainer = null;

// Noise-based terrain generation system
// Simple hash-based noise function (efficient and deterministic)
function hash(x, y) {
    let h = x * 374761393 + y * 668265263;
    h = ((h << 13) ^ h) >>> 0;
    h = h * 1274126177;
    return (h % 2147483647) / 2147483647;
}

// Smooth interpolation between values
function lerp(a, b, t) {
    return a + (b - a) * t;
}

// Smooth step function
function smoothStep(t) {
    return t * t * (3 - 2 * t);
}

// 2D noise function (simplified Perlin-like noise)
function noise2D(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;
    
    const fx = x - x0;
    const fy = y - y0;
    
    const n00 = hash(x0, y0);
    const n10 = hash(x1, y0);
    const n01 = hash(x0, y1);
    const n11 = hash(x1, y1);
    
    const sx = smoothStep(fx);
    const sy = smoothStep(fy);
    
    const nx0 = lerp(n00, n10, sx);
    const nx1 = lerp(n01, n11, sx);
    
    return lerp(nx0, nx1, sy);
}

// Multi-octave noise for more natural patterns
function fbm(x, y, octaves = 3, frequency = 0.1, amplitude = 1.0) {
    let value = 0;
    let amp = amplitude;
    let freq = frequency;
    let maxValue = 0;
    
    for (let i = 0; i < octaves; i++) {
        value += noise2D(x * freq, y * freq) * amp;
        maxValue += amp;
        amp *= 0.5;
        freq *= 2.0;
    }
    
    return value / maxValue;
}

// Terrain generation configuration
// Easily extensible for new terrain types
const TERRAIN_GENERATION_CONFIG = {
    // Base noise settings
    noiseScale: 0.15,        // Controls how spread out terrain features are
    noiseOctaves: 3,        // Number of noise layers (more = more detail)
    
    // Terrain thresholds (ordered from lowest to highest)
    // Each terrain type has a min and max noise value
    terrainLayers: [
        {
            type: TERRAIN_TYPES.WATER,
            min: 0.0,
            max: 0.35,      // Low areas = water (lakes)
            priority: 1     // Higher priority = checked first
        },
        {
            type: TERRAIN_TYPES.MOUNTAIN,
            min: 0.75,
            max: 1.0,       // High areas = mountains
            priority: 2
        },
        {
            type: TERRAIN_TYPES.FOREST,
            min: 0.55,
            max: 0.65,      // Medium areas = forests
            priority: 3
        }
        // Future terrain types can be added here:
        // {
        //     type: TERRAIN_TYPES.DESERT,
        //     min: 0.25,
        //     max: 0.40,
        //     priority: 4
        // },
        // {
        //     type: TERRAIN_TYPES.TUNDRA,
        //     min: 0.65,
        //     max: 0.75,
        //     priority: 5
        // },
        // {
        //     type: TERRAIN_TYPES.JUNGLE,
        //     min: 0.30,
        //     max: 0.45,
        //     priority: 6
        // }
    ],
    
    // Default terrain if no layer matches
    defaultTerrain: TERRAIN_TYPES.PLAINS
};

// Initialize empty map
function initializeMap() {
    gameMap = [];
    for (let y = 0; y < MAP_HEIGHT; y++) {
        gameMap[y] = [];
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x] = {
                x: x,
                y: y,
                terrain: TERRAIN_TYPES.PLAINS,
                unit: null,
                movementOverlay: false,
                rangeOverlay: false,
                enemyRangeOverlay: false,
                globalEnemyRangeOverlay: false,
                hovered: false,
                selected: false,
                pathPreview: false
            };
        }
    }
}

// Generate terrain type based on noise value
function getTerrainFromNoise(noiseValue) {
    // Sort terrain layers by priority (lower priority = checked first)
    const sortedLayers = [...TERRAIN_GENERATION_CONFIG.terrainLayers].sort((a, b) => a.priority - b.priority);
    
    // Check each terrain layer in priority order
    for (const layer of sortedLayers) {
        if (noiseValue >= layer.min && noiseValue <= layer.max) {
            return layer.type;
        }
    }
    
    // Default terrain if no layer matches
    return TERRAIN_GENERATION_CONFIG.defaultTerrain;
}

// Generate a default map with noise-based terrain
function generateDefaultMap() {
    initializeMap();
    
    // Random seed offset for map variation
    const seedX = Math.random() * 1000;
    const seedY = Math.random() * 1000;
    
    // Generate terrain using noise
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            // Calculate noise value for this position
            const noiseValue = fbm(
                x + seedX,
                y + seedY,
                TERRAIN_GENERATION_CONFIG.noiseOctaves,
                TERRAIN_GENERATION_CONFIG.noiseScale,
                1.0
            );
            
            // Determine terrain type from noise value
            const terrain = getTerrainFromNoise(noiseValue);
            gameMap[y][x].terrain = terrain;
        }
    }
    
    // Add a few forts (on passable terrain)
    addFort(5, 5);
    addFort(25, 15);
}

// Add fort at position
function addFort(x, y) {
    if (isValidTile(x, y)) {
        gameMap[y][x].terrain = TERRAIN_TYPES.FORT;
    }
}

// Get tile at coordinates
function getTile(x, y) {
    if (!isValidTile(x, y)) return null;
    return gameMap[y][x];
}

// Check if coordinates are valid
function isValidTile(x, y) {
    return x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT;
}

// Get terrain data
function getTerrainData(terrainType) {
    return TERRAIN_DATA[terrainType] || TERRAIN_DATA[TERRAIN_TYPES.PLAINS];
}

// Check if tile is passable
function isTilePassable(x, y, ignoreUnits = false) {
    const tile = getTile(x, y);
    if (!tile) return false;
    
    const terrain = getTerrainData(tile.terrain);
    if (terrain.impassable) return false;
    
    if (!ignoreUnits && tile.unit !== null) return false;
    
    return true;
}

// Set unit on tile
function setUnitOnTile(x, y, unit) {
    const tile = getTile(x, y);
    if (!tile) return false;
    
    tile.unit = unit;
    return true;
}

// Remove unit from tile
function removeUnitFromTile(x, y) {
    const tile = getTile(x, y);
    if (!tile) return false;
    
    tile.unit = null;
    return true;
}

// Get movement cost for tile
function getMovementCost(x, y) {
    const tile = getTile(x, y);
    if (!tile) return 999;
    
    return getTerrainData(tile.terrain).movementCost;
}

// Get defensive bonus for tile
function getDefensiveBonus(x, y) {
    const tile = getTile(x, y);
    if (!tile) return 0;
    
    return getTerrainData(tile.terrain).defensiveBonus;
}

// Clear all overlays (but preserve enemy range overlays if active)
function clearOverlays() {
    console.log('[CLEAR] clearOverlays() called');
    const preserveEnemyRanges = typeof selectedEnemyForRanges !== 'undefined' && selectedEnemyForRanges !== null;
    const preserveGlobalEnemyRanges = typeof globalEnemyRangesActive !== 'undefined' && globalEnemyRangesActive === true;
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x].movementOverlay = false;
            gameMap[y][x].rangeOverlay = false;
            // Don't clear enemyRangeOverlay if an enemy is selected for range display
            if (!preserveEnemyRanges) {
                gameMap[y][x].enemyRangeOverlay = false;
            }
            // Don't clear globalEnemyRangeOverlay if toggle is active
            if (!preserveGlobalEnemyRanges) {
                gameMap[y][x].globalEnemyRangeOverlay = false;
            }
            gameMap[y][x].hovered = false;
            gameMap[y][x].selected = false;
            gameMap[y][x].pathPreview = false;
        }
    }
    
    // If we preserved enemy ranges, restore them after clearing
    if (preserveEnemyRanges && typeof showEnemyRanges !== 'undefined') {
        showEnemyRanges(selectedEnemyForRanges);
    }
    
    // If we preserved global enemy ranges, restore them after clearing
    if (preserveGlobalEnemyRanges && typeof showGlobalEnemyRanges !== 'undefined') {
        showGlobalEnemyRanges();
    }
}

// Clear enemy range overlay
function clearEnemyRangeOverlay() {
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x].enemyRangeOverlay = false;
        }
    }
}

// Clear global enemy range overlay (pink)
function clearGlobalEnemyRangeOverlay() {
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x].globalEnemyRangeOverlay = false;
        }
    }
}

// Clear movement overlay
function clearMovementOverlay() {
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x].movementOverlay = false;
        }
    }
}

// Clear range overlay
function clearRangeOverlay() {
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            gameMap[y][x].rangeOverlay = false;
        }
    }
}

// Get adjacent tiles
function getAdjacentTiles(x, y) {
    const adjacent = [];
    const directions = [
        { x: 0, y: -1 }, // North
        { x: 1, y: 0 },  // East
        { x: 0, y: 1 },  // South
        { x: -1, y: 0 }  // West
    ];
    
    for (const dir of directions) {
        const newX = x + dir.x;
        const newY = y + dir.y;
        if (isValidTile(newX, newY)) {
            adjacent.push(getTile(newX, newY));
        }
    }
    
    return adjacent;
}

// Get distance between two tiles (Manhattan distance)
function getDistance(x1, y1, x2, y2) {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        MAP_WIDTH,
        MAP_HEIGHT,
        TERRAIN_TYPES,
        TERRAIN_DATA,
        initializeMap,
        generateDefaultMap,
        getTile,
        isValidTile,
        isTilePassable,
        setUnitOnTile,
        removeUnitFromTile,
        getMovementCost,
        getDefensiveBonus,
        clearOverlays,
        clearMovementOverlay,
        clearRangeOverlay,
        getAdjacentTiles,
        getDistance,
        gameMap
    };
}
