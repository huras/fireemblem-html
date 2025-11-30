// PixiJS Renderer for Map System

// Make pixiApp globally accessible
window.pixiApp = null;
let pixiMapContainer = null; // PixiJS Container for the map (renamed to avoid conflict with map.js)
let terrainTextures = {}; // Cached terrain textures
let spritePool = []; // Pool of reusable sprites
let activeSprites = new Map(); // Map of world coordinates to sprites
let overlayGraphics = new Map(); // Map of overlay types to Graphics objects
let unitSprites = new Map(); // Map of units to their sprites

// Hierarchical image cache system
let chunkImageCache = new Map(); // "chunkX,chunkY" -> RenderTexture
let boardTileImageCache = new Map(); // "boardTileX,boardTileY" -> RenderTexture
let boardAreaImageCache = new Map(); // "boardAreaX,boardAreaY" -> RenderTexture
let boardImageCache = new Map(); // "boardX,boardY" -> RenderTexture

// Cache size limits
const MAX_CHUNK_IMAGES = 100;
const MAX_BOARD_TILE_IMAGES = 50;
const MAX_BOARD_AREA_IMAGES = 25;
const MAX_BOARD_IMAGES = 10;

// Containers for hierarchical rendering
let chunkImageContainer = null;
let boardTileImageContainer = null;
let boardAreaImageContainer = null;
let boardImageContainer = null;

// Active sprite maps for each level
let activeChunkImages = new Map(); // "chunkX,chunkY" -> Sprite
let activeBoardTileImages = new Map(); // "boardTileX,boardTileY" -> Sprite
let activeBoardAreaImages = new Map(); // "boardAreaX,boardAreaY" -> Sprite
let activeBoardImages = new Map(); // "boardX,boardY" -> Sprite

// Initialize PixiJS Application
async function initializePixiJS() {
    const mapContainerElement = document.querySelector('.map-container');
    if (!mapContainerElement) {
        console.error('Map container not found');
        return;
    }

    // Create PixiJS Application
    // PIXI should be available globally from CDN
    if (typeof PIXI === 'undefined') {
        console.error('PixiJS not loaded. Please include PixiJS library.');
        return;
    }
    
    window.pixiApp = new PIXI.Application();
    pixiApp = window.pixiApp; // Also set local reference for convenience
    
    await pixiApp.init({
        width: mapContainerElement.clientWidth,
        height: mapContainerElement.clientHeight,
        backgroundColor: 0x2d5016,
        antialias: false,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
        resizeTo: mapContainerElement
    });

    // Replace mapGrid div with PixiJS canvas
    const mapGrid = document.getElementById('mapGrid');
    if (mapGrid) {
        mapGrid.style.display = 'none'; // Hide DOM grid
    }
    
    // Add PixiJS canvas to map container
    mapContainerElement.appendChild(pixiApp.canvas);
    pixiApp.canvas.style.width = '100%';
    pixiApp.canvas.style.height = '100%';

    // Create main container for the map
    pixiMapContainer = new PIXI.Container();
    pixiMapContainer.sortableChildren = true; // Enable zIndex sorting
    pixiApp.stage.addChild(pixiMapContainer);

    // Initialize overlay and unit containers
    initializeOverlayContainer();
    initializeUnitContainer();
    initializeParticleContainer();
    
    // Initialize hierarchical image containers
    initializeHierarchicalContainers();

    // Load terrain textures
    await loadTerrainTextures();

    console.log('PixiJS initialized');
}

// Load terrain textures from spritesheet
async function loadTerrainTextures() {
    try {
        const texture = await PIXI.Assets.load('map-tileset.png');
        
        // In PixiJS v8, Assets.load returns a Texture
        // The texture has a 'source' property which is the TextureSource
        // We need to create new Texture instances with frame rectangles
        const source = texture.source;
        
        if (!source) {
            console.error('Failed to get source from loaded texture', texture);
            createFallbackTextures();
            return;
        }
        
        // Create individual textures for each terrain type
        // Based on the spritesheet: 5 sprites of 16px each = 80px total width
        // Each tile is 16x16 pixels, arranged horizontally
        // Use Texture constructor with source and frame rectangle
        terrainTextures = {
            [TERRAIN_TYPES.PLAINS]: new PIXI.Texture({
                source: source,
                frame: new PIXI.Rectangle(0, 0, 16, 16)
            }),
            [TERRAIN_TYPES.FOREST]: new PIXI.Texture({
                source: source,
                frame: new PIXI.Rectangle(16, 0, 16, 16)
            }),
            [TERRAIN_TYPES.MOUNTAIN]: new PIXI.Texture({
                source: source,
                frame: new PIXI.Rectangle(32, 0, 16, 16)
            }),
            [TERRAIN_TYPES.WATER]: new PIXI.Texture({
                source: source,
                frame: new PIXI.Rectangle(48, 0, 16, 16)
            }),
            [TERRAIN_TYPES.FORT]: new PIXI.Texture({
                source: source,
                frame: new PIXI.Rectangle(64, 0, 16, 16)
            })
        };

        console.log('Terrain textures loaded');
    } catch (error) {
        console.error('Failed to load terrain textures:', error);
        // Fallback: create colored rectangles as textures
        createFallbackTextures();
    }
}

// Create fallback textures if spritesheet fails to load
function createFallbackTextures() {
    if (typeof PIXI === 'undefined' || !window.pixiApp) return;
    
    const graphics = new PIXI.Graphics();
    const colors = {
        [TERRAIN_TYPES.PLAINS]: 0x90EE90,
        [TERRAIN_TYPES.FOREST]: 0x228B22,
        [TERRAIN_TYPES.MOUNTAIN]: 0x8B7355,
        [TERRAIN_TYPES.WATER]: 0x4169E1,
        [TERRAIN_TYPES.FORT]: 0xD2691E
    };

    for (const [terrainType, color] of Object.entries(colors)) {
        graphics.clear();
        graphics.rect(0, 0, 16, 16);
        graphics.fill(color);
        terrainTextures[terrainType] = window.pixiApp.renderer.generateTexture(graphics);
    }
}

// Get or create a sprite from pool
function getSpriteFromPool() {
    if (spritePool.length > 0) {
        const sprite = spritePool.pop();
        // Re-initialize sprite properties
        sprite.visible = true;
        sprite.eventMode = 'static';
        sprite.cursor = 'pointer';
        sprite.alpha = 1;
        sprite.tint = 0xFFFFFF;
         // Re-add hover border if it was removed (will be positioned when sprite is used)
         if (!sprite.hoverBorder) {
             if (!overlayContainer) {
                 initializeOverlayContainer();
             }
             
             const hoverBorder = new PIXI.Graphics();
             // Position will be set when sprite is used
             hoverBorder.x = 0;
             hoverBorder.y = 0;
             
             // Draw border as individual lines to ensure all sides are visible
             const strokeWidth = 2;
             const halfStroke = strokeWidth / 2;
             // Top line
             hoverBorder.moveTo(0, halfStroke);
             hoverBorder.lineTo(TILE_SIZE, halfStroke);
             // Right line
             hoverBorder.moveTo(TILE_SIZE - halfStroke, 0);
             hoverBorder.lineTo(TILE_SIZE - halfStroke, TILE_SIZE);
             // Bottom line
             hoverBorder.moveTo(0, TILE_SIZE - halfStroke);
             hoverBorder.lineTo(TILE_SIZE, TILE_SIZE - halfStroke);
             // Left line
             hoverBorder.moveTo(halfStroke, 0);
             hoverBorder.lineTo(halfStroke, TILE_SIZE);
             hoverBorder.stroke({ color: 0xFFFFFF, width: strokeWidth, alpha: 0.8 });
             hoverBorder.visible = false;
             hoverBorder.zIndex = 100;
             sprite.hoverBorder = hoverBorder;
             overlayContainer.addChild(hoverBorder);
         } else {
             sprite.hoverBorder.visible = false;
         }
        return sprite;
    }
    return new PIXI.Sprite();
}

// Return sprite to pool
function returnSpriteToPool(sprite) {
    sprite.texture = null;
    sprite.tint = 0xFFFFFF;
    sprite.alpha = 1;
    sprite.visible = false;
    sprite.eventMode = 'none';
    sprite.removeAllListeners();
    
    // Hide and remove hover border if it exists
    if (sprite.hoverBorder) {
        sprite.hoverBorder.visible = false;
        if (sprite.hoverBorder.parent) {
            sprite.hoverBorder.parent.removeChild(sprite.hoverBorder);
        }
        sprite.hoverBorder.destroy();
        sprite.hoverBorder = null;
    }
    
    // Clear world coordinates
    sprite.worldX = undefined;
    sprite.worldY = undefined;
    
    if (sprite.parent) {
        sprite.parent.removeChild(sprite);
    }
    spritePool.push(sprite);
}

// Create or update sprite for a tile
function createTileSprite(worldX, worldY, terrain) {
    const key = `${worldX},${worldY}`;
    
    // Check if sprite already exists (most common case - reuse existing sprite)
    if (activeSprites.has(key)) {
        const sprite = activeSprites.get(key);
        // Only update if necessary (texture or tint changed)
        const texture = terrainTextures[terrain];
        if (texture && sprite.texture !== texture) {
            sprite.texture = texture;
        }
        
        // Get biome info only if we need to update tint
        // Cache biome in sprite to avoid repeated getTile() calls
        if (!sprite._cachedBiomeTint) {
            const tile = getTile(worldX, worldY);
            const biomeType = (tile && tile.biome) ? tile.biome : (typeof BIOME_TYPES !== 'undefined' ? BIOME_TYPES.PLAINS : 'plains');
            sprite._cachedBiomeTint = (typeof BIOME_CONFIG !== 'undefined' && BIOME_CONFIG[biomeType]) 
                ? BIOME_CONFIG[biomeType].tintColor 
                : 0xFFFFFF;
        }
        
        // Only update tint if it changed
        if (sprite.tint !== sprite._cachedBiomeTint) {
            sprite.tint = sprite._cachedBiomeTint;
        }
        // Ensure hover border exists and is hidden
        if (!sprite.hoverBorder) {
            if (!overlayContainer) {
                initializeOverlayContainer();
            }
            
            const hoverBorder = new PIXI.Graphics();
            // Position relative to tile position
            hoverBorder.x = worldX * TILE_SIZE;
            hoverBorder.y = worldY * TILE_SIZE;
            
            // Draw border as individual lines to ensure all sides are visible
            const strokeWidth = 2;
            const halfStroke = strokeWidth / 2;
            // Top line
            hoverBorder.moveTo(0, halfStroke);
            hoverBorder.lineTo(TILE_SIZE, halfStroke);
            // Right line
            hoverBorder.moveTo(TILE_SIZE - halfStroke, 0);
            hoverBorder.lineTo(TILE_SIZE - halfStroke, TILE_SIZE);
            // Bottom line
            hoverBorder.moveTo(0, TILE_SIZE - halfStroke);
            hoverBorder.lineTo(TILE_SIZE, TILE_SIZE - halfStroke);
            // Left line
            hoverBorder.moveTo(halfStroke, 0);
            hoverBorder.lineTo(halfStroke, TILE_SIZE);
            hoverBorder.stroke({ color: 0xFFFFFF, width: strokeWidth, alpha: 0.8 });
            hoverBorder.visible = false;
            hoverBorder.zIndex = 100;
            sprite.hoverBorder = hoverBorder;
            overlayContainer.addChild(hoverBorder);
            
            // Remove any existing handlers to prevent duplicates
            sprite.off('pointerenter');
            sprite.off('pointerleave');
            
            // Add event handlers
            sprite.on('pointerenter', (event) => {
                if (sprite.hoverBorder) {
                    sprite.hoverBorder.visible = true;
                }
                const tile = getTile(sprite.worldX, sprite.worldY);
                if (tile) {
                    showTileTooltipPixi(event, tile, sprite.worldX, sprite.worldY);
                }
            });
            
            sprite.on('pointerleave', () => {
                if (sprite.hoverBorder) {
                    sprite.hoverBorder.visible = false;
                }
                hideTileTooltip();
            });
        } else {
            // Update position in case tile moved
            sprite.hoverBorder.x = worldX * TILE_SIZE;
            sprite.hoverBorder.y = worldY * TILE_SIZE;
            // Always ensure hover border is hidden when sprite is updated
            sprite.hoverBorder.visible = false;
        }
        // Update world coordinates in case they changed
        sprite.worldX = worldX;
        sprite.worldY = worldY;
        return sprite;
    }

    // Get sprite from pool or create new
    const sprite = getSpriteFromPool();
    const texture = terrainTextures[terrain];
    
    if (!texture) {
        console.warn(`No texture for terrain: ${terrain}`);
        return null;
    }

    sprite.texture = texture;
    sprite.x = worldX * TILE_SIZE;
    sprite.y = worldY * TILE_SIZE;
    sprite.width = TILE_SIZE;
    sprite.height = TILE_SIZE;
    sprite.eventMode = 'static';
    sprite.cursor = 'pointer';
    sprite.visible = true;
    sprite.sortableChildren = true; // Enable zIndex for children
    
    // Get biome info and cache it
    const tile = getTile(worldX, worldY);
    const biomeType = (tile && tile.biome) ? tile.biome : (typeof BIOME_TYPES !== 'undefined' ? BIOME_TYPES.PLAINS : 'plains');
    const biomeTint = (typeof BIOME_CONFIG !== 'undefined' && BIOME_CONFIG[biomeType]) 
        ? BIOME_CONFIG[biomeType].tintColor 
        : 0xFFFFFF;
    
    // Apply biome tint and cache it
    sprite.tint = biomeTint;
    sprite._cachedBiomeTint = biomeTint;

    // Store world coordinates in sprite for event handling
    sprite.worldX = worldX;
    sprite.worldY = worldY;
    
    // Create hover border graphics if it doesn't exist (initially hidden)
    // Add to overlay container instead of sprite to avoid clipping issues
    if (!sprite.hoverBorder) {
        if (!overlayContainer) {
            initializeOverlayContainer();
        }
        
        const hoverBorder = new PIXI.Graphics();
        // Position relative to tile position
        hoverBorder.x = worldX * TILE_SIZE;
        hoverBorder.y = worldY * TILE_SIZE;
        
        // Draw border as individual lines to ensure all sides are visible
        const strokeWidth = 2;
        const halfStroke = strokeWidth / 2;
        // Top line
        hoverBorder.moveTo(0, halfStroke);
        hoverBorder.lineTo(TILE_SIZE, halfStroke);
        // Right line
        hoverBorder.moveTo(TILE_SIZE - halfStroke, 0);
        hoverBorder.lineTo(TILE_SIZE - halfStroke, TILE_SIZE);
        // Bottom line
        hoverBorder.moveTo(0, TILE_SIZE - halfStroke);
        hoverBorder.lineTo(TILE_SIZE, TILE_SIZE - halfStroke);
        // Left line
        hoverBorder.moveTo(halfStroke, 0);
        hoverBorder.lineTo(halfStroke, TILE_SIZE);
        hoverBorder.stroke({ color: 0xFFFFFF, width: strokeWidth, alpha: 0.8 });
        hoverBorder.visible = false;
        hoverBorder.zIndex = 100; // Above everything
        sprite.hoverBorder = hoverBorder;
        overlayContainer.addChild(hoverBorder);
    } else {
        // Update position in case tile moved
        sprite.hoverBorder.x = worldX * TILE_SIZE;
        sprite.hoverBorder.y = worldY * TILE_SIZE;
        // Ensure hover border is hidden when sprite is reused
        sprite.hoverBorder.visible = false;
    }

    // Remove any existing event handlers to prevent duplicates
    sprite.off('pointerenter');
    sprite.off('pointerleave');
    
    // Add hover event handlers
    sprite.on('pointerenter', (event) => {
        // Show hover border
        if (sprite.hoverBorder) {
            sprite.hoverBorder.visible = true;
        }
        
        // Show tooltip
        const tile = getTile(sprite.worldX, sprite.worldY);
        if (tile) {
            showTileTooltipPixi(event, tile, sprite.worldX, sprite.worldY);
        }
    });
    
    sprite.on('pointerleave', () => {
        // Hide hover border
        if (sprite.hoverBorder) {
            sprite.hoverBorder.visible = false;
        }
        
        // Hide tooltip
        hideTileTooltip();
    });

    // Add to container and active sprites map
    pixiMapContainer.addChild(sprite);
    activeSprites.set(key, sprite);

    return sprite;
}

// Remove sprite for a tile
function removeTileSprite(worldX, worldY) {
    const key = `${worldX},${worldY}`;
    const sprite = activeSprites.get(key);
    if (sprite) {
        activeSprites.delete(key);
        returnSpriteToPool(sprite);
    }
}

// Get rendering level based on zoom
// Returns: 0 = tiles, 1 = chunks, 2 = board tiles, 3 = board areas, 4 = boards
function getRenderingLevel(zoom) {
    if (zoom >= 0.5) return 0; // Individual tiles
    if (zoom >= 0.25) return 1; // Chunk images (16x16 tiles)
    if (zoom >= 0.125) return 2; // Board tile images (3x3 chunks = 48x48 tiles)
    if (zoom >= 0.0625) return 3; // Board area images (3x3 board tiles = 144x144 tiles)
    return 4; // Board images (3x3 board areas = 432x432 tiles)
}

// Get size in tiles for a given level
function getLevelSize(level) {
    switch (level) {
        case 0: return 1; // Individual tile
        case 1: return 16; // Chunk (16x16 tiles)
        case 2: return 48; // Board tile (3x3 chunks)
        case 3: return 144; // Board area (3x3 board tiles)
        case 4: return 432; // Board (3x3 board areas)
        default: return 1;
    }
}

// Convert world coordinates to chunk coordinates
function worldToChunkCoords(worldX, worldY) {
    if (typeof getChunkCoords !== 'undefined') {
        return getChunkCoords(worldX, worldY);
    }
    return {
        chunkX: Math.floor(worldX / 16),
        chunkY: Math.floor(worldY / 16)
    };
}

// Convert world coordinates to board tile coordinates (48x48 tiles)
function worldToBoardTileCoords(worldX, worldY) {
    return {
        boardTileX: Math.floor(worldX / 48),
        boardTileY: Math.floor(worldY / 48)
    };
}

// Convert world coordinates to board area coordinates (144x144 tiles)
function worldToBoardAreaCoords(worldX, worldY) {
    return {
        boardAreaX: Math.floor(worldX / 144),
        boardAreaY: Math.floor(worldY / 144)
    };
}

// Convert world coordinates to board coordinates (432x432 tiles)
function worldToBoardCoords(worldX, worldY) {
    return {
        boardX: Math.floor(worldX / 432),
        boardY: Math.floor(worldY / 432)
    };
}

// Initialize hierarchical image containers
function initializeHierarchicalContainers() {
    if (!pixiMapContainer) return;
    
    // Chunk image container
    if (!chunkImageContainer) {
        chunkImageContainer = new PIXI.Container();
        chunkImageContainer.zIndex = 0; // Below tiles
        chunkImageContainer.sortableChildren = true;
        pixiMapContainer.addChild(chunkImageContainer);
    }
    
    // Board tile image container
    if (!boardTileImageContainer) {
        boardTileImageContainer = new PIXI.Container();
        boardTileImageContainer.zIndex = 0;
        boardTileImageContainer.sortableChildren = true;
        pixiMapContainer.addChild(boardTileImageContainer);
    }
    
    // Board area image container
    if (!boardAreaImageContainer) {
        boardAreaImageContainer = new PIXI.Container();
        boardAreaImageContainer.zIndex = 0;
        boardAreaImageContainer.sortableChildren = true;
        pixiMapContainer.addChild(boardAreaImageContainer);
    }
    
    // Board image container
    if (!boardImageContainer) {
        boardImageContainer = new PIXI.Container();
        boardImageContainer.zIndex = 0;
        boardImageContainer.sortableChildren = true;
        pixiMapContainer.addChild(boardImageContainer);
    }
}

// Generate chunk image (16x16 tiles) as RenderTexture
function generateChunkImage(chunkX, chunkY) {
    const cacheKey = `${chunkX},${chunkY}`;
    
    // Check cache first
    if (chunkImageCache.has(cacheKey)) {
        return chunkImageCache.get(cacheKey);
    }
    
    if (!pixiApp || !pixiApp.renderer) {
        console.warn('PixiJS not initialized for chunk image generation');
        return null;
    }
    
    // Get the chunk
    const chunk = typeof getChunk !== 'undefined' ? getChunk(chunkX, chunkY) : null;
    if (!chunk) {
        console.warn(`Failed to get chunk (${chunkX}, ${chunkY}) for chunk image`);
        return null;
    }
    
    // Create temporary container for rendering
    const tempContainer = new PIXI.Container();
    
    // Render all tiles in the chunk
    for (let localY = 0; localY < 16; localY++) {
        for (let localX = 0; localX < 16; localX++) {
            const tile = chunk.tiles[localY][localX];
            if (!tile) continue;
            
            // Calculate position within chunk image
            const imageX = localX * TILE_SIZE;
            const imageY = localY * TILE_SIZE;
            
            // Get biome tint
            const biomeType = tile.biome || (typeof BIOME_TYPES !== 'undefined' ? BIOME_TYPES.PLAINS : 'plains');
            const biomeTint = (typeof BIOME_CONFIG !== 'undefined' && BIOME_CONFIG[biomeType]) 
                ? BIOME_CONFIG[biomeType].tintColor 
                : 0xFFFFFF;
            
            // Create sprite for this tile
            const texture = terrainTextures[tile.terrain];
            if (!texture) continue;
            
            const sprite = new PIXI.Sprite(texture);
            sprite.x = imageX;
            sprite.y = imageY;
            sprite.width = TILE_SIZE;
            sprite.height = TILE_SIZE;
            sprite.tint = biomeTint;
            tempContainer.addChild(sprite);
        }
    }
    
    // Check if we have any sprites to render
    if (tempContainer.children.length === 0) {
        console.warn(`No tiles to render for chunk image ${cacheKey}`);
        tempContainer.destroy({ children: true });
        return null;
    }
    
    // Create RenderTexture with proper dimensions
    const textureWidth = 16 * TILE_SIZE;
    const textureHeight = 16 * TILE_SIZE;
    const renderTexture = PIXI.RenderTexture.create({
        width: textureWidth,
        height: textureHeight,
        resolution: pixiApp.renderer.resolution || 1
    });
    
    // Render container to texture
    pixiApp.renderer.render(tempContainer, { renderTexture });
    
    // Clean up temporary container
    tempContainer.destroy({ children: true });
    
    // Cache the texture
    chunkImageCache.set(cacheKey, renderTexture);
    
    return renderTexture;
}

// Generate board tile image (3x3 chunks = 48x48 tiles) as RenderTexture
function generateBoardTileImage(boardTileX, boardTileY) {
    const cacheKey = `${boardTileX},${boardTileY}`;
    
    // Check cache first
    if (boardTileImageCache.has(cacheKey)) {
        return boardTileImageCache.get(cacheKey);
    }
    
    if (!pixiApp || !pixiApp.renderer) {
        console.warn('PixiJS not initialized for board tile image generation');
        return null;
    }
    
    // Create temporary container for rendering
    const tempContainer = new PIXI.Container();
    
    // Render 3x3 chunks (each chunk is 16x16 tiles)
    for (let chunkOffsetY = 0; chunkOffsetY < 3; chunkOffsetY++) {
        for (let chunkOffsetX = 0; chunkOffsetX < 3; chunkOffsetX++) {
            const chunkX = boardTileX * 3 + chunkOffsetX;
            const chunkY = boardTileY * 3 + chunkOffsetY;
            
            // Get or generate chunk image
            const chunkImage = generateChunkImage(chunkX, chunkY);
            if (!chunkImage) continue;
            
            // Create sprite from chunk image
            const chunkSprite = new PIXI.Sprite(chunkImage);
            chunkSprite.x = chunkOffsetX * 16 * TILE_SIZE;
            chunkSprite.y = chunkOffsetY * 16 * TILE_SIZE;
            tempContainer.addChild(chunkSprite);
        }
    }
    
    // Check if we have any sprites to render
    if (tempContainer.children.length === 0) {
        console.warn(`No chunks to render for board tile image ${cacheKey}`);
        tempContainer.destroy({ children: true });
        return null;
    }
    
    // Create RenderTexture with proper dimensions (48x48 tiles)
    const textureWidth = 48 * TILE_SIZE;
    const textureHeight = 48 * TILE_SIZE;
    const renderTexture = PIXI.RenderTexture.create({
        width: textureWidth,
        height: textureHeight,
        resolution: pixiApp.renderer.resolution || 1
    });
    
    // Render container to texture
    pixiApp.renderer.render(tempContainer, { renderTexture });
    
    // Clean up temporary container
    tempContainer.destroy({ children: true });
    
    // Cache the texture with LRU eviction
    if (boardTileImageCache.size >= MAX_BOARD_TILE_IMAGES) {
        const firstKey = boardTileImageCache.keys().next().value;
        const oldTexture = boardTileImageCache.get(firstKey);
        if (oldTexture) oldTexture.destroy();
        boardTileImageCache.delete(firstKey);
    }
    boardTileImageCache.set(cacheKey, renderTexture);
    
    return renderTexture;
}

// Generate board area image (3x3 board tiles = 144x144 tiles) as RenderTexture
function generateBoardAreaImage(boardAreaX, boardAreaY) {
    const cacheKey = `${boardAreaX},${boardAreaY}`;
    
    // Check cache first
    if (boardAreaImageCache.has(cacheKey)) {
        return boardAreaImageCache.get(cacheKey);
    }
    
    if (!pixiApp || !pixiApp.renderer) {
        console.warn('PixiJS not initialized for board area image generation');
        return null;
    }
    
    // Create temporary container for rendering
    const tempContainer = new PIXI.Container();
    
    // Render 3x3 board tiles (each board tile is 48x48 tiles)
    for (let boardTileOffsetY = 0; boardTileOffsetY < 3; boardTileOffsetY++) {
        for (let boardTileOffsetX = 0; boardTileOffsetX < 3; boardTileOffsetX++) {
            const boardTileX = boardAreaX * 3 + boardTileOffsetX;
            const boardTileY = boardAreaY * 3 + boardTileOffsetY;
            
            // Get or generate board tile image
            const boardTileImage = generateBoardTileImage(boardTileX, boardTileY);
            if (!boardTileImage) continue;
            
            // Create sprite from board tile image
            const boardTileSprite = new PIXI.Sprite(boardTileImage);
            boardTileSprite.x = boardTileOffsetX * 48 * TILE_SIZE;
            boardTileSprite.y = boardTileOffsetY * 48 * TILE_SIZE;
            tempContainer.addChild(boardTileSprite);
        }
    }
    
    // Check if we have any sprites to render
    if (tempContainer.children.length === 0) {
        console.warn(`No board tiles to render for board area image ${cacheKey}`);
        tempContainer.destroy({ children: true });
        return null;
    }
    
    // Create RenderTexture with proper dimensions (144x144 tiles)
    const textureWidth = 144 * TILE_SIZE;
    const textureHeight = 144 * TILE_SIZE;
    const renderTexture = PIXI.RenderTexture.create({
        width: textureWidth,
        height: textureHeight,
        resolution: pixiApp.renderer.resolution || 1
    });
    
    // Render container to texture
    pixiApp.renderer.render(tempContainer, { renderTexture });
    
    // Clean up temporary container
    tempContainer.destroy({ children: true });
    
    // Cache the texture with LRU eviction
    if (boardAreaImageCache.size >= MAX_BOARD_AREA_IMAGES) {
        const firstKey = boardAreaImageCache.keys().next().value;
        const oldTexture = boardAreaImageCache.get(firstKey);
        if (oldTexture) oldTexture.destroy();
        boardAreaImageCache.delete(firstKey);
    }
    boardAreaImageCache.set(cacheKey, renderTexture);
    
    return renderTexture;
}

// Generate board image (3x3 board areas = 432x432 tiles) as RenderTexture
function generateBoardImage(boardX, boardY) {
    const cacheKey = `${boardX},${boardY}`;
    
    // Check cache first
    if (boardImageCache.has(cacheKey)) {
        return boardImageCache.get(cacheKey);
    }
    
    if (!pixiApp || !pixiApp.renderer) {
        console.warn('PixiJS not initialized for board image generation');
        return null;
    }
    
    // Create temporary container for rendering
    const tempContainer = new PIXI.Container();
    
    // Render 3x3 board areas (each board area is 144x144 tiles)
    for (let boardAreaOffsetY = 0; boardAreaOffsetY < 3; boardAreaOffsetY++) {
        for (let boardAreaOffsetX = 0; boardAreaOffsetX < 3; boardAreaOffsetX++) {
            const boardAreaX = boardX * 3 + boardAreaOffsetX;
            const boardAreaY = boardY * 3 + boardAreaOffsetY;
            
            // Get or generate board area image
            const boardAreaImage = generateBoardAreaImage(boardAreaX, boardAreaY);
            if (!boardAreaImage) continue;
            
            // Create sprite from board area image
            const boardAreaSprite = new PIXI.Sprite(boardAreaImage);
            boardAreaSprite.x = boardAreaOffsetX * 144 * TILE_SIZE;
            boardAreaSprite.y = boardAreaOffsetY * 144 * TILE_SIZE;
            tempContainer.addChild(boardAreaSprite);
        }
    }
    
    // Check if we have any sprites to render
    if (tempContainer.children.length === 0) {
        console.warn(`No board areas to render for board image ${cacheKey}`);
        tempContainer.destroy({ children: true });
        return null;
    }
    
    // Create RenderTexture with proper dimensions (432x432 tiles)
    const textureWidth = 432 * TILE_SIZE;
    const textureHeight = 432 * TILE_SIZE;
    const renderTexture = PIXI.RenderTexture.create({
        width: textureWidth,
        height: textureHeight,
        resolution: pixiApp.renderer.resolution || 1
    });
    
    // Render container to texture
    pixiApp.renderer.render(tempContainer, { renderTexture });
    
    // Clean up temporary container
    tempContainer.destroy({ children: true });
    
    // Cache the texture with LRU eviction
    if (boardImageCache.size >= MAX_BOARD_IMAGES) {
        const firstKey = boardImageCache.keys().next().value;
        const oldTexture = boardImageCache.get(firstKey);
        if (oldTexture) oldTexture.destroy();
        boardImageCache.delete(firstKey);
    }
    boardImageCache.set(cacheKey, renderTexture);
    
    return renderTexture;
}

// Update camera transform
function updateCameraTransform() {
    const pixiApp = window.pixiApp;
    if (!pixiMapContainer || !pixiApp) return;

    const mapContainerElement = document.querySelector('.map-container');
    if (!mapContainerElement) return;

    const containerRect = mapContainerElement.getBoundingClientRect();
    const centerX = containerRect.width / 2;
    const centerY = containerRect.height / 2;

    // Apply camera transform
    pixiMapContainer.x = centerX - camera.x * TILE_SIZE * camera.zoom;
    pixiMapContainer.y = centerY - camera.y * TILE_SIZE * camera.zoom;
    pixiMapContainer.scale.set(camera.zoom);
}

// Clear all tile sprites
function clearAllTileSprites() {
    for (const [key, sprite] of activeSprites.entries()) {
        returnSpriteToPool(sprite);
    }
    activeSprites.clear();
}

// Get sprite at world coordinates
function getSpriteAt(worldX, worldY) {
    const key = `${worldX},${worldY}`;
    return activeSprites.get(key);
}

// Overlay Graphics management
let overlayContainer = null;
let overlayGraphicsMap = new Map(); // Map of "worldX,worldY,type" to Graphics

// Initialize overlay container
function initializeOverlayContainer() {
    if (!pixiMapContainer) return;
    
    overlayContainer = new PIXI.Container();
    overlayContainer.zIndex = 10; // Above tiles
    overlayContainer.sortableChildren = true; // Enable zIndex sorting for hover borders
    pixiMapContainer.addChild(overlayContainer);
}

// Create or get overlay graphics for a tile
function getOverlayGraphics(worldX, worldY, overlayType) {
    const key = `${worldX},${worldY},${overlayType}`;
    
    if (overlayGraphicsMap.has(key)) {
        return overlayGraphicsMap.get(key);
    }
    
    const graphics = new PIXI.Graphics();
    graphics.x = worldX * TILE_SIZE;
    graphics.y = worldY * TILE_SIZE;
    graphics.zIndex = 10;
    
    overlayContainer.addChild(graphics);
    overlayGraphicsMap.set(key, graphics);
    
    return graphics;
}

// Clear all overlays (but not path preview)
function clearAllOverlays() {
    for (const graphics of overlayGraphicsMap.values()) {
        graphics.clear();
        graphics.destroy();
    }
    overlayGraphicsMap.clear();
    // Note: path preview is NOT cleared here - it's managed separately
}

// Render overlay for a tile with precedence system
// Precedence: 1. Walkable move (green/blue) - highest, 2. Attack range (orange/red/purple), 3. No highlight
function renderTileOverlay(worldX, worldY, tile) {
    const key = `${worldX},${worldY}`;
    
    // Remove existing overlays for this tile
    ['movement', 'range', 'enemyRange', 'globalEnemyRange', 'movePreview', 'moveConfirmed', 
     'attackPreview', 'attackConfirmed', 'enemyMove'].forEach(type => {
        const overlayKey = `${key},${type}`;
        if (overlayGraphicsMap.has(overlayKey)) {
            const graphics = overlayGraphicsMap.get(overlayKey);
            graphics.clear();
            graphics.visible = false;
        }
    });
    
    // PRIORITY 1: Walkable move overlays (highest precedence)
    // Check confirmed move first (green), then preview (blue), then legacy movement overlay
    if (tile.moveConfirmedOverlay) {
        // Green - confirmed move range after selection
        const graphics = getOverlayGraphics(worldX, worldY, 'moveConfirmed');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0x10B981, alpha: 0.4 });
        graphics.stroke({ color: 0x10B981, width: 2, alpha: 0.6 });
        graphics.visible = true;
        return; // Highest priority, stop here
    } else if (tile.movePreviewOverlay) {
        // Blue - preview move range on hover
        const graphics = getOverlayGraphics(worldX, worldY, 'movePreview');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0x3B82F6, alpha: 0.4 });
        graphics.stroke({ color: 0x3B82F6, width: 2, alpha: 0.6 });
        graphics.visible = true;
        return; // Highest priority, stop here
    } else if (tile.movementOverlay) {
        // Legacy blue movement overlay
        const graphics = getOverlayGraphics(worldX, worldY, 'movement');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0x3B82F6, alpha: 0.4 });
        graphics.stroke({ color: 0x3B82F6, width: 2, alpha: 0.6 });
        graphics.visible = true;
        return; // Highest priority, stop here
    } else if (tile.enemyMoveOverlay) {
        // Brown - enemy movement range
        const graphics = getOverlayGraphics(worldX, worldY, 'enemyMove');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0x92400E, alpha: 0.4 });
        graphics.stroke({ color: 0x92400E, width: 2, alpha: 0.6 });
        graphics.visible = true;
        return; // Highest priority, stop here
    }
    
    // PRIORITY 2: Attack range overlays (only if not walkable)
    // Check confirmed attack first (orange), then preview (red), then legacy range overlay
    if (tile.attackConfirmedOverlay) {
        // Orange - confirmed attack range after selection
        const graphics = getOverlayGraphics(worldX, worldY, 'attackConfirmed');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0xF97316, alpha: 0.4 });
        graphics.stroke({ color: 0xF97316, width: 2, alpha: 0.6 });
        graphics.visible = true;
    } else if (tile.attackPreviewOverlay) {
        // Red - preview attack range on hover
        const graphics = getOverlayGraphics(worldX, worldY, 'attackPreview');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0xEF4444, alpha: 0.4 });
        graphics.stroke({ color: 0xEF4444, width: 2, alpha: 0.6 });
        graphics.visible = true;
    } else if (tile.rangeOverlay) {
        // Legacy red range overlay
        const graphics = getOverlayGraphics(worldX, worldY, 'range');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0xEF4444, alpha: 0.4 });
        graphics.stroke({ color: 0xEF4444, width: 2, alpha: 0.6 });
        graphics.visible = true;
    } else if (tile.enemyRangeOverlay) {
        // Purple - enemy attack range
        const graphics = getOverlayGraphics(worldX, worldY, 'enemyRange');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0xA855F7, alpha: 0.4 });
        graphics.stroke({ color: 0xA855F7, width: 2, alpha: 0.6 });
        graphics.visible = true;
    } else if (tile.globalEnemyRangeOverlay) {
        // Pink - global enemy threat range
        const graphics = getOverlayGraphics(worldX, worldY, 'globalEnemyRange');
        graphics.clear();
        graphics.rect(0, 0, TILE_SIZE, TILE_SIZE);
        graphics.fill({ color: 0xEC4899, alpha: 0.4 });
        graphics.stroke({ color: 0xEC4899, width: 2, alpha: 0.6 });
        graphics.visible = true;
    }
}

// Unit rendering
let unitContainer = null;
let unitSpriteMap = new Map(); // Map of unit objects to their sprite containers

// Initialize unit container
function initializeUnitContainer() {
    if (!pixiMapContainer) return;
    
    unitContainer = new PIXI.Container();
    unitContainer.zIndex = 20; // Above tiles and overlays
    pixiMapContainer.addChild(unitContainer);
}

// Emoji mapping for character classes
const UNIT_EMOJI = {
    'Myrmidon': '⚔️',
    'Fighter': '🪓',
    'Soldier': '🔱',
    'default': '⚔️'
};

// Get emoji for unit
function getUnitEmoji(unit) {
    if (unit && unit.class) {
        return UNIT_EMOJI[unit.class] || UNIT_EMOJI.default;
    }
    return UNIT_EMOJI.default;
}

// Create or update unit sprite
function createUnitSprite(unit) {
    // Check if sprite already exists
    if (unitSpriteMap.has(unit)) {
        const existingContainer = unitSpriteMap.get(unit);
        // Ensure it's properly added to container and interactive
        if (existingContainer.parent !== unitContainer) {
            if (existingContainer.parent) {
                existingContainer.parent.removeChild(existingContainer);
            }
            unitContainer.addChild(existingContainer);
        }
        // Ensure interactivity is enabled
        existingContainer.eventMode = 'static';
        existingContainer.cursor = 'pointer';
        // Re-attach click handler if missing
        if (!existingContainer._clickHandlerAttached) {
            existingContainer.on('pointerdown', (event) => {
                event.stopPropagation();
                // Click on unit = click on tile at unit's position
                if (typeof handleTileClickPixi !== 'undefined') {
                    handleTileClickPixi(unit.x, unit.y);
                }
            });
            existingContainer._clickHandlerAttached = true;
        }
        return existingContainer;
    }
    
    // Create container for unit (sprite + HP bar)
    const unitSpriteContainer = new PIXI.Container();
    unitSpriteContainer.x = unit.x * TILE_SIZE;
    unitSpriteContainer.y = unit.y * TILE_SIZE;
    unitSpriteContainer.eventMode = 'static'; // Enable interactivity
    unitSpriteContainer.cursor = 'pointer';
    
    // Create unit icon using emoji text
    const unitEmoji = getUnitEmoji(unit);
    const unitText = new PIXI.Text({
        text: unitEmoji,
        style: {
            fontSize: TILE_SIZE * 0.8,
            fontFamily: 'Arial, sans-serif',
            align: 'center'
        }
    });
    unitText.anchor.set(0.5);
    unitText.x = TILE_SIZE / 2;
    unitText.y = TILE_SIZE / 2 - 2; // Slightly above center for HP bar
    unitText.tint = unit.isPlayer ? 0x3B82F6 : 0xEF4444; // Blue for player, red for enemy
    unitSpriteContainer.addChild(unitText);
    unitSpriteContainer.unitText = unitText; // Store reference for tinting during attacks
    
    // Create HP bar background
    const hpBarBg = new PIXI.Graphics();
    hpBarBg.rect(2, 2, TILE_SIZE - 4, 4);
    hpBarBg.fill(0x000000);
    unitSpriteContainer.addChild(hpBarBg);
    
    // Create HP bar fill
    const hpBarFill = new PIXI.Graphics();
    hpBarFill.rect(2, 2, TILE_SIZE - 4, 4);
    unitSpriteContainer.addChild(hpBarFill);
    
    // Store references
    unitSpriteContainer.unit = unit;
    unitSpriteContainer.hpBarFill = hpBarFill;
    unitSpriteContainer.baseTint = unit.isPlayer ? 0x3B82F6 : 0xEF4444; // Store base tint
    
    // Attach click handler
    unitSpriteContainer.on('pointerdown', (event) => {
        event.stopPropagation();
        // Click on unit = click on tile at unit's position
        if (typeof handleTileClickPixi !== 'undefined') {
            handleTileClickPixi(unit.x, unit.y);
        }
    });
    unitSpriteContainer._clickHandlerAttached = true;
    
    unitContainer.addChild(unitSpriteContainer);
    unitSpriteMap.set(unit, unitSpriteContainer);
    
    updateUnitSprite(unit);
    
    return unitSpriteContainer;
}

// Update unit sprite (position, HP bar, etc.)
function updateUnitSprite(unit) {
    const unitSpriteContainer = unitSpriteMap.get(unit);
    if (!unitSpriteContainer) return;
    
    // Hide units when zoom < 0.2 (20%)
    const currentZoom = (typeof camera !== 'undefined' && camera.zoom) ? camera.zoom : 1.0;
    if (currentZoom < 0.2) {
        unitSpriteContainer.visible = false;
        return;
    }
    
    // Show units when zoom >= 0.2
    unitSpriteContainer.visible = true;
    
    // Update position
    unitSpriteContainer.x = unit.x * TILE_SIZE;
    unitSpriteContainer.y = unit.y * TILE_SIZE;
    
    // Update HP bar
    const hpPercent = (unit.currentHP / unit.maxHP) * 100;
    const hpBarWidth = (TILE_SIZE - 4) * (hpPercent / 100);
    
    unitSpriteContainer.hpBarFill.clear();
    unitSpriteContainer.hpBarFill.rect(2, 2, hpBarWidth, 4);
    
    // Color based on HP
    if (hpPercent <= 30) {
        unitSpriteContainer.hpBarFill.fill(0xF90808);
    } else if (hpPercent <= 60) {
        unitSpriteContainer.hpBarFill.fill(0xFFD93D);
    } else {
        unitSpriteContainer.hpBarFill.fill(0x00F932);
    }
    
    // Reset tint to base if not animating
    if (unitSpriteContainer.unitText && !unitSpriteContainer.isAnimating) {
        unitSpriteContainer.unitText.tint = unitSpriteContainer.baseTint;
    }
    
    // Update opacity if unit has acted
    unitSpriteContainer.alpha = (unit.moved || unit.acted) ? 0.75 : 1.0;
}

// Remove unit sprite
function removeUnitSprite(unit) {
    const unitSpriteContainer = unitSpriteMap.get(unit);
    if (unitSpriteContainer) {
        unitSpriteContainer.destroy();
        unitSpriteMap.delete(unit);
    }
}

// Animate HP bar decrease for PixiJS units
async function animateHPBarPixi(unit, oldHP, newHP, maxHP, isCritical = false) {
    const unitSpriteContainer = unitSpriteMap.get(unit);
    if (!unitSpriteContainer || !unitSpriteContainer.hpBarFill) return;
    
    const oldPercent = (oldHP / maxHP) * 100;
    const newPercent = (newHP / maxHP) * 100;
    const oldWidth = (TILE_SIZE - 4) * (oldPercent / 100);
    const newWidth = (TILE_SIZE - 4) * (newPercent / 100);
    
    // Animation duration (slightly longer for critical hits)
    const duration = isCritical ? 800 : 600; // milliseconds
    const startTime = performance.now();
    
    return new Promise(resolve => {
        const animate = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Ease-out function for smooth animation
            const easeOut = 1 - Math.pow(1 - progress, 3);
            
            // Interpolate width
            const currentWidth = oldWidth + (newWidth - oldWidth) * easeOut;
            
            // Update HP bar
            unitSpriteContainer.hpBarFill.clear();
            unitSpriteContainer.hpBarFill.rect(2, 2, currentWidth, 4);
            
            // Update color based on current HP percentage
            const currentPercent = (currentWidth / (TILE_SIZE - 4)) * 100;
            if (currentPercent <= 30) {
                unitSpriteContainer.hpBarFill.fill(0xF90808);
            } else if (currentPercent <= 60) {
                unitSpriteContainer.hpBarFill.fill(0xFFD93D);
            } else {
                unitSpriteContainer.hpBarFill.fill(0x00F932);
            }
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                // Ensure final state is correct
                unitSpriteContainer.hpBarFill.clear();
                unitSpriteContainer.hpBarFill.rect(2, 2, newWidth, 4);
                
                // Final color
                if (newPercent <= 30) {
                    unitSpriteContainer.hpBarFill.fill(0xF90808);
                } else if (newPercent <= 60) {
                    unitSpriteContainer.hpBarFill.fill(0xFFD93D);
                } else {
                    unitSpriteContainer.hpBarFill.fill(0x00F932);
                }
                
                resolve();
            }
        };
        
        requestAnimationFrame(animate);
    });
}

// Particle system for attack effects
let particleContainer = null;

// Initialize particle container
function initializeParticleContainer() {
    if (!pixiMapContainer) return;
    
    if (!particleContainer) {
        particleContainer = new PIXI.Container();
        particleContainer.zIndex = 30; // Above units
        pixiMapContainer.addChild(particleContainer);
    }
}

// Create attack particles
function createAttackParticles(x, y, color, isCritical = false) {
    if (!particleContainer) {
        initializeParticleContainer();
    }
    
    const particleCount = isCritical ? 20 : 10;
    const particles = [];
    
    for (let i = 0; i < particleCount; i++) {
        const particle = new PIXI.Graphics();
        const size = isCritical ? 4 : 2;
        particle.circle(0, 0, size);
        particle.fill(color);
        
        const angle = (Math.PI * 2 * i) / particleCount;
        const speed = isCritical ? 8 + Math.random() * 4 : 4 + Math.random() * 2;
        const distance = isCritical ? 20 + Math.random() * 10 : 10 + Math.random() * 5;
        
        particle.x = x + Math.cos(angle) * (TILE_SIZE / 4);
        particle.y = y + Math.sin(angle) * (TILE_SIZE / 4);
        
        particle.vx = Math.cos(angle) * speed;
        particle.vy = Math.sin(angle) * speed;
        particle.life = 1.0;
        particle.fadeSpeed = 0.02 + Math.random() * 0.02;
        
        particleContainer.addChild(particle);
        particles.push(particle);
    }
    
    return particles;
}

// Animate attack particles
function animateAttackParticles(particles, duration = 500) {
    return new Promise((resolve) => {
        const startTime = performance.now();
        
        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = elapsed / duration;
            
            if (progress >= 1) {
                // Clean up particles
                particles.forEach(particle => {
                    if (particle.parent) {
                        particle.parent.removeChild(particle);
                    }
                    particle.destroy();
                });
                resolve();
                return;
            }
            
            particles.forEach(particle => {
                particle.x += particle.vx;
                particle.y += particle.vy;
                particle.vx *= 0.95; // Friction
                particle.vy *= 0.95;
                particle.life -= particle.fadeSpeed;
                particle.alpha = Math.max(0, particle.life);
            });
            
            requestAnimationFrame(animate);
        };
        
        animate();
    });
}

// Animate unit attack with tint and particles
async function animateUnitAttack(attacker, defender, isCritical = false) {
    const attackerSprite = unitSpriteMap.get(attacker);
    const defenderSprite = unitSpriteMap.get(defender);
    
    if (!attackerSprite || !defenderSprite) return;
    
    // Mark as animating
    attackerSprite.isAnimating = true;
    defenderSprite.isAnimating = true;
    
    // Get positions
    const attackerX = attackerSprite.x + TILE_SIZE / 2;
    const attackerY = attackerSprite.y + TILE_SIZE / 2;
    const defenderX = defenderSprite.x + TILE_SIZE / 2;
    const defenderY = defenderSprite.y + TILE_SIZE / 2;
    
    // Attack color (red/orange for attack, yellow for critical)
    const attackColor = isCritical ? 0xFFFF00 : 0xFF4444;
    
    // Create particles at attacker position
    const attackParticles = createAttackParticles(attackerX, attackerY, attackColor, isCritical);
    
    // Animate attacker sprite: flash white/red and move slightly toward defender
    const originalTint = attackerSprite.unitText.tint;
    const originalX = attackerSprite.x;
    const originalY = attackerSprite.y;
    
    // Calculate direction to defender
    const dx = defenderX - attackerX;
    const dy = defenderY - attackerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const moveDistance = Math.min(8, distance * 0.3);
    const moveX = (dx / distance) * moveDistance;
    const moveY = (dy / distance) * moveDistance;
    
    // Animation phases
    const attackDuration = isCritical ? 400 : 300;
    const phases = [
        { time: 0.2, tint: 0xFFFFFF, x: originalX + moveX, y: originalY + moveY }, // Flash white, move forward
        { time: 0.4, tint: attackColor, x: originalX + moveX, y: originalY + moveY }, // Attack color
        { time: 0.6, tint: originalTint, x: originalX, y: originalY } // Return to original
    ];
    
    const startTime = performance.now();
    
    const animate = () => {
        const elapsed = performance.now() - startTime;
        const progress = elapsed / attackDuration;
        
        if (progress >= 1) {
            // Reset to original state
            attackerSprite.unitText.tint = originalTint;
            attackerSprite.x = originalX;
            attackerSprite.y = originalY;
            attackerSprite.isAnimating = false;
            defenderSprite.isAnimating = false;
            return;
        }
        
        // Interpolate between phases
        let currentPhase = 0;
        for (let i = 0; i < phases.length - 1; i++) {
            if (progress >= phases[i].time && progress < phases[i + 1].time) {
                currentPhase = i;
                break;
            }
        }
        
        if (currentPhase < phases.length - 1) {
            const phase1 = phases[currentPhase];
            const phase2 = phases[currentPhase + 1];
            const phaseProgress = (progress - phase1.time) / (phase2.time - phase1.time);
            
            // Interpolate tint
            const r1 = (phase1.tint >> 16) & 0xFF;
            const g1 = (phase1.tint >> 8) & 0xFF;
            const b1 = phase1.tint & 0xFF;
            const r2 = (phase2.tint >> 16) & 0xFF;
            const g2 = (phase2.tint >> 8) & 0xFF;
            const b2 = phase2.tint & 0xFF;
            
            const r = Math.floor(r1 + (r2 - r1) * phaseProgress);
            const g = Math.floor(g1 + (g2 - g1) * phaseProgress);
            const b = Math.floor(b1 + (b2 - b1) * phaseProgress);
            attackerSprite.unitText.tint = (r << 16) | (g << 8) | b;
            
            // Interpolate position
            attackerSprite.x = phase1.x + (phase2.x - phase1.x) * phaseProgress;
            attackerSprite.y = phase1.y + (phase2.y - phase1.y) * phaseProgress;
        }
        
        requestAnimationFrame(animate);
    };
    
    animate();
    
    // Animate particles
    await animateAttackParticles(attackParticles, attackDuration);
    
    // Create hit particles at defender position
    const hitParticles = createAttackParticles(defenderX, defenderY, 0xFF0000, isCritical);
    await animateAttackParticles(hitParticles, 300);
    
    // Flash defender red briefly
    if (defenderSprite.unitText) {
        const defenderOriginalTint = defenderSprite.unitText.tint;
        defenderSprite.unitText.tint = 0xFF0000;
        setTimeout(() => {
            if (defenderSprite.unitText && !defenderSprite.isAnimating) {
                defenderSprite.unitText.tint = defenderOriginalTint;
            }
        }, 150);
    }
}

// Path preview rendering
let pathPreviewGraphics = null;

// Render path preview
function renderPathPreviewPixi(path) {
    // Clear existing path preview
    if (pathPreviewGraphics) {
        pathPreviewGraphics.destroy();
        pathPreviewGraphics = null;
    }
    
    if (!path || path.length < 2) return;
    
    if (!overlayContainer) {
        initializeOverlayContainer();
    }
    
    pathPreviewGraphics = new PIXI.Graphics();
    pathPreviewGraphics.zIndex = 25; // Above units (20) and ranges (10), below hover effects (100)
    
    // Draw lines connecting path
    // Path coordinates are in world space, so we use world coordinates directly
    const startX = path[0].x * TILE_SIZE + TILE_SIZE / 2;
    const startY = path[0].y * TILE_SIZE + TILE_SIZE / 2;
    pathPreviewGraphics.moveTo(startX, startY);
    
    for (let i = 1; i < path.length; i++) {
        const x = path[i].x * TILE_SIZE + TILE_SIZE / 2;
        const y = path[i].y * TILE_SIZE + TILE_SIZE / 2;
        pathPreviewGraphics.lineTo(x, y);
    }
    pathPreviewGraphics.stroke({ color: 0x3B82F6, width: 3, alpha: 0.9 });
    
    // Draw circle at destination
    const endPoint = path[path.length - 1];
    const circleX = endPoint.x * TILE_SIZE + TILE_SIZE / 2;
    const circleY = endPoint.y * TILE_SIZE + TILE_SIZE / 2;
    pathPreviewGraphics.circle(circleX, circleY, 8);
    pathPreviewGraphics.fill({ color: 0x3B82F6, alpha: 0.8 });
    pathPreviewGraphics.stroke({ color: 0xFFFFFF, width: 2, alpha: 0.9 });
    
    // Ensure overlay container exists and is visible
    if (!overlayContainer) {
        initializeOverlayContainer();
    }
    overlayContainer.addChild(pathPreviewGraphics);
    pathPreviewGraphics.visible = true;
}

// Clear path preview
function clearPathPreviewPixi() {
    if (pathPreviewGraphics) {
        pathPreviewGraphics.destroy();
        pathPreviewGraphics = null;
    }
}

// Show tile tooltip for PixiJS
function showTileTooltipPixi(event, tile, worldX, worldY) {
    let tooltipText = '';
    
    const terrainData = getTerrainData(tile.terrain);
    tooltipText = `${terrainData.name}`;
    
    if (tile.unit) {
        const level = tile.unit.level || 1;
        const exp = tile.unit.experience || 0;
        tooltipText += `\n${tile.unit.name} (${tile.unit.class}) Lv.${level}\nHP: ${tile.unit.currentHP}/${tile.unit.maxHP}\nEXP: ${exp}/100`;
        
        // Add weapon info if available
        if (tile.unit.weapon) {
            tooltipText += `\nWeapon: ${tile.unit.weapon.name}`;
        }
    } else {
        tooltipText += `\nMove Cost: ${terrainData.movementCost}`;
        if (terrainData.defensiveBonus > 0) {
            tooltipText += `\nDefense: +${terrainData.defensiveBonus}`;
        }
        if (terrainData.avoidBonus > 0) {
            tooltipText += `\nAvoid: +${terrainData.avoidBonus}`;
        }
    }
    
    // Create or update tooltip
    let tooltip = document.getElementById('mapTooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'mapTooltip';
        tooltip.className = 'map-tooltip';
        document.body.appendChild(tooltip);
    }
    
    // Convert PixiJS event coordinates to screen coordinates
    const pixiApp = window.pixiApp;
    let screenX, screenY;
    
    if (event && event.global) {
        // Use global coordinates from PixiJS event
        screenX = event.global.x;
        screenY = event.global.y;
    } else {
        // Fallback: convert world coordinates to screen
        const mapContainerElement = document.querySelector('.map-container');
        if (mapContainerElement) {
            const rect = mapContainerElement.getBoundingClientRect();
            const screenPos = worldToScreen(worldX, worldY);
            screenX = rect.left + screenPos.x;
            screenY = rect.top + screenPos.y;
        } else {
            screenX = 0;
            screenY = 0;
        }
    }
    
    tooltip.textContent = tooltipText;
    tooltip.style.display = 'block';
    tooltip.style.left = (screenX + 10) + 'px';
    tooltip.style.top = (screenY + 10) + 'px';
    
    // Adjust tooltip position if it goes off screen
    setTimeout(() => {
        const tooltipRect = tooltip.getBoundingClientRect();
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        
        if (tooltipRect.right > windowWidth) {
            tooltip.style.left = (screenX - tooltipRect.width - 10) + 'px';
        }
        if (tooltipRect.bottom > windowHeight) {
            tooltip.style.top = (screenY - tooltipRect.height - 10) + 'px';
        }
    }, 0);
}

