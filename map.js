// Infinite procedural map system with chunk-based storage

const CHUNK_SIZE = 8; // 8x8 tiles per chunk
const BOARD_TILE_SIZE = 5; // 5x5 chunks = 1 board tile (40x40 tiles)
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
const BIOME_SEED_X = 5678.901; // Different seed for biome generation
const BIOME_SEED_Y = 2345.678;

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

// Biome types
const BIOME_TYPES = {
    DESERT: 'desert',
    TUNDRA: 'tundra',
    JUNGLE: 'jungle',
    PLAINS: 'plains',
    SAHEL: 'sahel'
};

// Biome configuration
const BIOME_CONFIG = {
    [BIOME_TYPES.PLAINS]: {
        name: 'Plains',
        tintColor: 0xFFFFFF, // No tint (white)
        noiseScaleMultiplier: 1.0, // Base scale
        noiseOctaves: 3,
        allowedTerrains: [TERRAIN_TYPES.PLAINS, TERRAIN_TYPES.FOREST, TERRAIN_TYPES.MOUNTAIN, TERRAIN_TYPES.WATER, TERRAIN_TYPES.FORT],
        terrainThresholdAdjustments: {}
    },
    [BIOME_TYPES.DESERT]: {
        name: 'Desert',
        tintColor: 0xFFE4B5, // Sandy beige tint
        noiseScaleMultiplier: 1.2, // Slightly more spread out
        noiseOctaves: 2, // Less detail
        allowedTerrains: [TERRAIN_TYPES.PLAINS, TERRAIN_TYPES.MOUNTAIN], // No forests, rare water
        terrainThresholdAdjustments: {
            [TERRAIN_TYPES.WATER]: { max: 0.08 } // Less water in desert
        }
    },
    [BIOME_TYPES.TUNDRA]: {
        name: 'Tundra',
        tintColor: 0xE6E6FA, // Light blue/purple tint (snowy)
        noiseScaleMultiplier: 0.9, // More compact features
        noiseOctaves: 3,
        allowedTerrains: [TERRAIN_TYPES.PLAINS, TERRAIN_TYPES.MOUNTAIN, TERRAIN_TYPES.WATER],
        terrainThresholdAdjustments: {
            [TERRAIN_TYPES.WATER]: { max: 0.20 }, // More water (frozen lakes)
            [TERRAIN_TYPES.FOREST]: { min: 0.60, max: 0.70 } // Narrower forest range
        }
    },
    [BIOME_TYPES.JUNGLE]: {
        name: 'Jungle',
        tintColor: 0x90EE90, // Green tint
        noiseScaleMultiplier: 0.8, // Denser features
        noiseOctaves: 4, // More detail
        allowedTerrains: [TERRAIN_TYPES.FOREST, TERRAIN_TYPES.PLAINS, TERRAIN_TYPES.WATER],
        terrainThresholdAdjustments: {
            [TERRAIN_TYPES.FOREST]: { min: 0.45, max: 0.75 }, // Wider forest range
            [TERRAIN_TYPES.WATER]: { max: 0.18 } // More water (rivers)
        }
    },
    [BIOME_TYPES.SAHEL]: {
        name: 'Sahel',
        tintColor: 0xF5DEB3, // Wheat/tan tint
        noiseScaleMultiplier: 1.1,
        noiseOctaves: 3,
        allowedTerrains: [TERRAIN_TYPES.PLAINS, TERRAIN_TYPES.FOREST, TERRAIN_TYPES.WATER],
        terrainThresholdAdjustments: {
            [TERRAIN_TYPES.FOREST]: { min: 0.60, max: 0.68 }, // Narrower, higher forest range
            [TERRAIN_TYPES.WATER]: { max: 0.10 } // Rare water
        }
    }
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

// Board tile coordinate system (5x5 chunks = 1 board tile)
// Board tiles contain biome information for generation

// Get board tile coordinates from world coordinates
function worldToBoardTileCoords(worldX, worldY) {
    const chunkX = Math.floor(worldX / CHUNK_SIZE);
    const chunkY = Math.floor(worldY / CHUNK_SIZE);
    const boardTileX = Math.floor(chunkX / BOARD_TILE_SIZE);
    const boardTileY = Math.floor(chunkY / BOARD_TILE_SIZE);
    return { boardTileX, boardTileY };
}

// Get board tile coordinates from chunk coordinates
function chunkToBoardTileCoords(chunkX, chunkY) {
    const boardTileX = Math.floor(chunkX / BOARD_TILE_SIZE);
    const boardTileY = Math.floor(chunkY / BOARD_TILE_SIZE);
    return { boardTileX, boardTileY };
}

// Get board tile key string
function getBoardTileKey(boardTileX, boardTileY) {
    return `${boardTileX},${boardTileY}`;
}

// Board tile storage (biome information)
let boardTileMap = new Map();

// Get or generate board tile
function getBoardTile(boardTileX, boardTileY) {
    const key = getBoardTileKey(boardTileX, boardTileY);
    
    if (boardTileMap.has(key)) {
        return boardTileMap.get(key);
    }
    
    // Generate new board tile with biome
    const boardTile = {
        boardTileX,
        boardTileY,
        biome: getBiomeForBoardTile(boardTileX, boardTileY),
        generated: true,
        lastAccessed: Date.now()
    };
    
    boardTileMap.set(key, boardTile);
    return boardTile;
}

// Track biome chunk counts
const biomeChunkCounts = new Map();
const MAX_CHUNKS_PER_BIOME = 144;

// Initialize biome counts
function initializeBiomeCounts() {
    for (const biomeType of Object.values(BIOME_TYPES)) {
        biomeChunkCounts.set(biomeType, 0);
    }
}

// Get biome count
function getBiomeCount(biomeType) {
    return biomeChunkCounts.get(biomeType) || 0;
}

// Increment biome count
function incrementBiomeCount(biomeType) {
    const current = biomeChunkCounts.get(biomeType) || 0;
    biomeChunkCounts.set(biomeType, current + 1);
}

// Check if biome is at max capacity
function isBiomeAtMax(biomeType) {
    return getBiomeCount(biomeType) >= MAX_CHUNKS_PER_BIOME;
}

// Get biome for a board tile based on noise (biome generation at board tile level)
function getBiomeForBoardTile(boardTileX, boardTileY) {
    // Use noise at board tile coordinates with different seed for biome determination
    // Use lower frequency for smoother biome transitions
    const biomeNoise = fbm(
        boardTileX * 0.1 + BIOME_SEED_X,
        boardTileY * 0.1 + BIOME_SEED_Y,
        2, // Fewer octaves for smoother transitions
        0.08, // Lower frequency for larger biome regions
        1.0
    );
    
    // Determine preferred biome based on noise thresholds
    let preferredBiome;
    if (biomeNoise < 0.2) {
        preferredBiome = BIOME_TYPES.DESERT;
    } else if (biomeNoise < 0.4) {
        preferredBiome = BIOME_TYPES.SAHEL;
    } else if (biomeNoise < 0.5) {
        preferredBiome = BIOME_TYPES.PLAINS;
    } else if (biomeNoise < 0.7) {
        preferredBiome = BIOME_TYPES.JUNGLE;
    } else {
        preferredBiome = BIOME_TYPES.TUNDRA;
    }
    
    // If preferred biome is at max, find alternative
    if (isBiomeAtMax(preferredBiome)) {
        // Find available biomes (not at max)
        const availableBiomes = Object.values(BIOME_TYPES).filter(biome => !isBiomeAtMax(biome));
        
        if (availableBiomes.length === 0) {
            // All biomes at max, return preferred anyway
            return preferredBiome;
        }
        
        // Choose biome closest to preferred based on noise value
        // Map noise ranges to biomes
        const biomeRanges = [
            { biome: BIOME_TYPES.DESERT, min: 0.0, max: 0.2 },
            { biome: BIOME_TYPES.SAHEL, min: 0.2, max: 0.4 },
            { biome: BIOME_TYPES.PLAINS, min: 0.4, max: 0.5 },
            { biome: BIOME_TYPES.JUNGLE, min: 0.5, max: 0.7 },
            { biome: BIOME_TYPES.TUNDRA, min: 0.7, max: 1.0 }
        ];
        
        // Find closest available biome to the noise value
        let closestBiome = availableBiomes[0];
        let minDistance = Infinity;
        
        for (const range of biomeRanges) {
            if (availableBiomes.includes(range.biome)) {
                const rangeCenter = (range.min + range.max) / 2;
                const distance = Math.abs(biomeNoise - rangeCenter);
                if (distance < minDistance) {
                    minDistance = distance;
                    closestBiome = range.biome;
                }
            }
        }
        
        return closestBiome;
    }
    
    return preferredBiome;
}

// Get biome for a chunk based on its board tile (legacy function, now uses board tile)
function getBiomeForChunk(chunkX, chunkY) {
    const { boardTileX, boardTileY } = chunkToBoardTileCoords(chunkX, chunkY);
    const boardTile = getBoardTile(boardTileX, boardTileY);
    return boardTile.biome;
}

// Create biome-specific terrain generation config
function createBiomeConfig(biomeType) {
    const biome = BIOME_CONFIG[biomeType];
    if (!biome) {
        // Fallback to plains config
        return TERRAIN_GENERATION_CONFIG;
    }
    
    // Start with base config
    const config = {
        noiseScale: TERRAIN_GENERATION_CONFIG.noiseScale * biome.noiseScaleMultiplier,
        noiseOctaves: biome.noiseOctaves,
        terrainLayers: [],
        defaultTerrain: TERRAIN_GENERATION_CONFIG.defaultTerrain
    };
    
    // Create variation noise for progressive parameter changes
    // This adds subtle variation even within the same biome
    const variationNoise = noise2D(
        biomeType.charCodeAt(0) * 0.05,
        biomeType.charCodeAt(1) * 0.05
    );
    
    // Apply progressive variation to noise scale (±10%)
    const variationFactor = 0.9 + variationNoise * 0.2;
    config.noiseScale *= variationFactor;
    
    // Copy and adjust terrain layers based on biome
    for (const baseLayer of TERRAIN_GENERATION_CONFIG.terrainLayers) {
        // Check if this terrain type is allowed in this biome
        if (!biome.allowedTerrains.includes(baseLayer.type)) {
            continue; // Skip this terrain type
        }
        
        // Create adjusted layer
        const adjustedLayer = {
            type: baseLayer.type,
            min: baseLayer.min,
            max: baseLayer.max,
            priority: baseLayer.priority
        };
        
        // Apply biome-specific threshold adjustments
        const adjustments = biome.terrainThresholdAdjustments[baseLayer.type];
        if (adjustments) {
            if (adjustments.min !== undefined) adjustedLayer.min = adjustments.min;
            if (adjustments.max !== undefined) adjustedLayer.max = adjustments.max;
        }
        
        // Apply progressive variation to thresholds (±5%)
        const thresholdVariation = (variationNoise - 0.5) * 0.1;
        adjustedLayer.min = Math.max(0, Math.min(1, adjustedLayer.min + thresholdVariation));
        adjustedLayer.max = Math.max(0, Math.min(1, adjustedLayer.max + thresholdVariation));
        
        config.terrainLayers.push(adjustedLayer);
    }
    
    return config;
}

// Generate a chunk at the given chunk coordinates
function generateChunk(chunkX, chunkY) {
    const chunkKey = getChunkKey(chunkX, chunkY);
    
    // Check if chunk already exists
    if (chunkMap.has(chunkKey)) {
        return chunkMap.get(chunkKey);
    }
    
    // Get biome from board tile (biome generation at board tile level)
    const { boardTileX, boardTileY } = chunkToBoardTileCoords(chunkX, chunkY);
    const boardTile = getBoardTile(boardTileX, boardTileY);
    const biomeType = boardTile.biome;
    
    // Increment biome count
    incrementBiomeCount(biomeType);
    
    // Create biome-specific terrain generation config
    const biomeConfig = createBiomeConfig(biomeType);
    
    // Create new chunk
    const chunk = {
        chunkX,
        chunkY,
        biome: biomeType,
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
            
            // Calculate noise value for this position using biome-specific config
            const noiseValue = fbm(
                worldX + MAP_SEED_X,
                worldY + MAP_SEED_Y,
                biomeConfig.noiseOctaves,
                biomeConfig.noiseScale,
                1.0
            );
            
            // Determine terrain type from noise value using biome-specific config
            const terrain = getTerrainFromNoise(noiseValue, biomeConfig);
            
            chunk.tiles[localY][localX] = {
                worldX: worldX,
                worldY: worldY,
                terrain: terrain,
                biome: biomeType, // Store biome in tile
                unit: null,
                movementOverlay: false,
                rangeOverlay: false,
                enemyRangeOverlay: false,
                globalEnemyRangeOverlay: false,
                // New overlay flags for new color system
                movePreviewOverlay: false,      // Blue - preview move range on hover
                moveConfirmedOverlay: false,     // Green - confirmed move range after selection
                attackPreviewOverlay: false,    // Red - preview attack range on hover
                attackConfirmedOverlay: false, // Orange - confirmed attack range after selection
                enemyMoveOverlay: false,        // Brown - enemy movement range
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
    initializeBiomeCounts();
}

// Generate terrain type based on noise value and config
function getTerrainFromNoise(noiseValue, config = TERRAIN_GENERATION_CONFIG) {
    // Sort terrain layers by priority (lower priority = checked first)
    const sortedLayers = [...config.terrainLayers].sort((a, b) => a.priority - b.priority);
    
    // Check each terrain layer in priority order
    for (const layer of sortedLayers) {
        if (noiseValue >= layer.min && noiseValue <= layer.max) {
            return layer.type;
        }
    }
    
    // Default terrain if no layer matches
    return config.defaultTerrain;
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
                    // Clear new overlay types
                    tile.movePreviewOverlay = false;
                    tile.moveConfirmedOverlay = false;
                    tile.attackPreviewOverlay = false;
                    tile.attackConfirmedOverlay = false;
                    tile.enemyMoveOverlay = false;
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

// Clear move preview overlay (blue)
function clearMovePreview() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.movePreviewOverlay = false;
                }
            }
        }
    }
}

// Clear move confirmed overlay (green)
function clearMoveConfirmed() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.moveConfirmedOverlay = false;
                }
            }
        }
    }
}

// Clear attack preview overlay (red)
function clearAttackPreview() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.attackPreviewOverlay = false;
                }
            }
        }
    }
}

// Clear attack confirmed overlay (orange)
function clearAttackConfirmed() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.attackConfirmedOverlay = false;
                }
            }
        }
    }
}

// Clear enemy move overlay (brown)
function clearEnemyMoveOverlay() {
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
                if (tile) {
                    tile.enemyMoveOverlay = false;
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
        BOARD_TILE_SIZE,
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
        chunkMap,
        // Board tile functions
        worldToBoardTileCoords,
        chunkToBoardTileCoords,
        getBoardTile,
        boardTileMap
    };
}
