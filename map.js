// Infinite procedural map system with chunk-based storage

const CHUNK_SIZE = 16; // 16x16 tiles per chunk
const MAX_LOADED_CHUNKS = 100; // Maximum chunks to keep in memory
const CHUNK_UNLOAD_DISTANCE = 3; // Unload chunks beyond this distance from viewport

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

// Chunk-based map storage
// Key format: "chunkX,chunkY" (e.g., "0,0", "1,-1")
let chunkMap = new Map();
let mapContainer = null;

// Global seed for procedural generation (deterministic)
const MAP_SEED_X = 1234.567;
const MAP_SEED_Y = 9876.543;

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
            max: 0.15,      // Low areas = water (lakes)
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

// Get chunk coordinates from world coordinates
function getChunkCoords(worldX, worldY) {
    const chunkX = Math.floor(worldX / CHUNK_SIZE);
    const chunkY = Math.floor(worldY / CHUNK_SIZE);
    return { chunkX, chunkY };
}

// Get local tile coordinates within a chunk
function getLocalCoords(worldX, worldY) {
    const localX = ((worldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localY = ((worldY % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { localX, localY };
}

// Get chunk key string
function getChunkKey(chunkX, chunkY) {
    return `${chunkX},${chunkY}`;
}

// Generate a chunk at the given chunk coordinates
function generateChunk(chunkX, chunkY) {
    const chunkKey = getChunkKey(chunkX, chunkY);
    
    // Check if chunk already exists
    if (chunkMap.has(chunkKey)) {
        return chunkMap.get(chunkKey);
    }
    
    // Create new chunk
    const chunk = {
        chunkX,
        chunkY,
        tiles: [],
        generated: true,
        lastAccessed: Date.now()
    };
    
    // Generate tiles for this chunk
    for (let localY = 0; localY < CHUNK_SIZE; localY++) {
        chunk.tiles[localY] = [];
        for (let localX = 0; localX < CHUNK_SIZE; localX++) {
            // Convert to world coordinates
            const worldX = chunkX * CHUNK_SIZE + localX;
            const worldY = chunkY * CHUNK_SIZE + localY;
            
            // Calculate noise value for this position
            const noiseValue = fbm(
                worldX + MAP_SEED_X,
                worldY + MAP_SEED_Y,
                TERRAIN_GENERATION_CONFIG.noiseOctaves,
                TERRAIN_GENERATION_CONFIG.noiseScale,
                1.0
            );
            
            // Determine terrain type from noise value
            const terrain = getTerrainFromNoise(noiseValue);
            
            chunk.tiles[localY][localX] = {
                worldX: worldX,
                worldY: worldY,
                terrain: terrain,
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
    
    // Store chunk
    chunkMap.set(chunkKey, chunk);
    
    return chunk;
}

// Get or generate a chunk
function getChunk(chunkX, chunkY) {
    const chunkKey = getChunkKey(chunkX, chunkY);
    
    if (chunkMap.has(chunkKey)) {
        const chunk = chunkMap.get(chunkKey);
        chunk.lastAccessed = Date.now(); // Update access time
        return chunk;
    }
    
    return generateChunk(chunkX, chunkY);
}

// Unload chunks that are too far from the viewport
function unloadDistantChunks(viewportChunkX, viewportChunkY, viewportChunkWidth, viewportChunkHeight) {
    const chunksToKeep = new Set();
    
    // Mark chunks within viewport + buffer as keepers
    const buffer = CHUNK_UNLOAD_DISTANCE;
    for (let cy = viewportChunkY - buffer; cy <= viewportChunkY + viewportChunkHeight + buffer; cy++) {
        for (let cx = viewportChunkX - buffer; cx <= viewportChunkX + viewportChunkWidth + buffer; cx++) {
            chunksToKeep.add(getChunkKey(cx, cy));
        }
    }
    
    // Unload chunks not in the keep set
    const chunksToUnload = [];
    for (const [key, chunk] of chunkMap.entries()) {
        if (!chunksToKeep.has(key)) {
            chunksToUnload.push(key);
        }
    }
    
    // Also enforce max loaded chunks limit
    if (chunkMap.size > MAX_LOADED_CHUNKS) {
        // Sort chunks by last accessed time and unload oldest
        const sortedChunks = Array.from(chunkMap.entries())
            .sort((a, b) => a[1].lastAccessed - b[1].lastAccessed);
        
        const toRemove = sortedChunks.slice(0, chunkMap.size - MAX_LOADED_CHUNKS);
        toRemove.forEach(([key]) => {
            if (!chunksToKeep.has(key)) {
                chunksToUnload.push(key);
            }
        });
    }
    
    // Remove units from tiles before unloading (units are stored separately)
    chunksToUnload.forEach(key => {
        const chunk = chunkMap.get(key);
        if (chunk) {
            for (let y = 0; y < CHUNK_SIZE; y++) {
                for (let x = 0; x < CHUNK_SIZE; x++) {
                    if (chunk.tiles[y][x].unit) {
                        chunk.tiles[y][x].unit = null; // Units persist in units.js
                    }
                }
            }
        }
    });
    
    // Actually unload chunks
    chunksToUnload.forEach(key => chunkMap.delete(key));
    
    if (chunksToUnload.length > 0) {
        console.log(`[MEMORY] Unloaded ${chunksToUnload.length} chunks`);
    }
}

// Initialize empty map (no longer needed, but kept for compatibility)
function initializeMap() {
    chunkMap.clear();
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

// Generate initial map area (chunks will be generated on-demand)
function generateDefaultMap() {
    initializeMap();
    
    // Generate initial chunks around origin (0,0)
    // This ensures the starting area is loaded
    for (let cy = -1; cy <= 1; cy++) {
        for (let cx = -1; cx <= 1; cx++) {
            generateChunk(cx, cy);
        }
    }
    
    // Add a few forts at specific world coordinates
    addFort(5, 5);
    addFort(25, 15);
}

// Add fort at world position
function addFort(worldX, worldY) {
    const tile = getTile(worldX, worldY);
    if (tile) {
        tile.terrain = TERRAIN_TYPES.FORT;
    }
}

// Get tile at world coordinates (loads chunk if needed)
function getTile(worldX, worldY) {
    const { chunkX, chunkY } = getChunkCoords(worldX, worldY);
    const { localX, localY } = getLocalCoords(worldX, worldY);
    
    const chunk = getChunk(chunkX, chunkY);
    if (!chunk || !chunk.tiles[localY] || !chunk.tiles[localY][localX]) {
        return null;
    }
    
    return chunk.tiles[localY][localX];
}

// Check if coordinates are valid (always true for infinite map, but we check if chunk exists)
function isValidTile(worldX, worldY) {
    // For infinite map, all coordinates are technically valid
    // We just need to ensure the chunk can be generated
    return true;
}

// Get terrain data
function getTerrainData(terrainType) {
    return TERRAIN_DATA[terrainType] || TERRAIN_DATA[TERRAIN_TYPES.PLAINS];
}

// Check if tile is passable
function isTilePassable(worldX, worldY, ignoreUnits = false) {
    const tile = getTile(worldX, worldY);
    if (!tile) return false;
    
    const terrain = getTerrainData(tile.terrain);
    if (terrain.impassable) return false;
    
    if (!ignoreUnits && tile.unit !== null) return false;
    
    return true;
}

// Set unit on tile
function setUnitOnTile(worldX, worldY, unit) {
    const tile = getTile(worldX, worldY);
    if (!tile) return false;
    
    tile.unit = unit;
    return true;
}

// Remove unit from tile
function removeUnitFromTile(worldX, worldY) {
    const tile = getTile(worldX, worldY);
    if (!tile) return false;
    
    tile.unit = null;
    return true;
}

// Get movement cost for tile
function getMovementCost(worldX, worldY) {
    const tile = getTile(worldX, worldY);
    if (!tile) return 999;
    
    return getTerrainData(tile.terrain).movementCost;
}

// Get defensive bonus for tile
function getDefensiveBonus(worldX, worldY) {
    const tile = getTile(worldX, worldY);
    if (!tile) return 0;
    
    return getTerrainData(tile.terrain).defensiveBonus;
}

// Clear all overlays (but preserve enemy range overlays if active)
function clearOverlays() {
    console.log('[CLEAR] clearOverlays() called');
    const preserveEnemyRanges = typeof selectedEnemyForRanges !== 'undefined' && selectedEnemyForRanges !== null;
    const preserveGlobalEnemyRanges = typeof globalEnemyRangesActive !== 'undefined' && globalEnemyRangesActive === true;
    
    // Clear overlays from all loaded chunks
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.movementOverlay = false;
                    tile.rangeOverlay = false;
                    // Don't clear enemyRangeOverlay if an enemy is selected for range display
                    if (!preserveEnemyRanges) {
                        tile.enemyRangeOverlay = false;
                    }
                    // Don't clear globalEnemyRangeOverlay if toggle is active
                    if (!preserveGlobalEnemyRanges) {
                        tile.globalEnemyRangeOverlay = false;
                    }
                    tile.hovered = false;
                    tile.selected = false;
                    tile.pathPreview = false;
                }
            }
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
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.enemyRangeOverlay = false;
                }
            }
        }
    }
}

// Clear global enemy range overlay (pink)
function clearGlobalEnemyRangeOverlay() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.globalEnemyRangeOverlay = false;
                }
            }
        }
    }
}

// Clear movement overlay
function clearMovementOverlay() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.movementOverlay = false;
                }
            }
        }
    }
}

// Clear range overlay
function clearRangeOverlay() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.rangeOverlay = false;
                }
            }
        }
    }
}

// Get adjacent tiles
function getAdjacentTiles(worldX, worldY) {
    const adjacent = [];
    const directions = [
        { x: 0, y: -1 }, // North
        { x: 1, y: 0 },  // East
        { x: 0, y: 1 },  // South
        { x: -1, y: 0 }  // West
    ];
    
    for (const dir of directions) {
        const newX = worldX + dir.x;
        const newY = worldY + dir.y;
        const tile = getTile(newX, newY);
        if (tile) {
            adjacent.push(tile);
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
        CHUNK_SIZE,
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
        getChunkCoords,
        getLocalCoords,
        getChunk,
        generateChunk,
        unloadDistantChunks,
        chunkMap
    };
}
