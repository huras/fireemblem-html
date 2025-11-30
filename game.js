// Main game initialization and setup

let pendingBattle = null; // Store pending battle info

// Camera and viewport system
const TILE_SIZE = 36; // Base tile size in pixels
const TILE_GAP = 0; // Gap between tiles

const camera = {
    x: 0, // World X coordinate of camera center
    y: 0, // World Y coordinate of camera center
    zoom: 1.0, // Zoom level (0.1 to 4.0)
    minZoom: 0.1,
    maxZoom: 4.0
};

// Pan state
let isPanning = false;
let panStartX = 0;
let panStartY = 0;
let panStartCameraX = 0;
let panStartCameraY = 0;

// Coordinate conversion utilities
function worldToScreen(worldX, worldY) {
    const mapContainer = document.querySelector('.map-container');
    if (!mapContainer) return { x: 0, y: 0 };
    
    const containerRect = mapContainer.getBoundingClientRect();
    const centerX = containerRect.width / 2;
    const centerY = containerRect.height / 2;
    
    // Calculate screen position relative to container center
    const screenX = centerX + (worldX - camera.x) * TILE_SIZE * camera.zoom;
    const screenY = centerY + (worldY - camera.y) * TILE_SIZE * camera.zoom;
    
    return { x: screenX, y: screenY };
}

function screenToWorld(screenX, screenY) {
    const mapContainer = document.querySelector('.map-container');
    if (!mapContainer) return { x: 0, y: 0 };
    
    const containerRect = mapContainer.getBoundingClientRect();
    const centerX = containerRect.width / 2;
    const centerY = containerRect.height / 2;
    
    // Calculate world position from screen position
    const worldX = camera.x + (screenX - centerX) / (TILE_SIZE * camera.zoom);
    const worldY = camera.y + (screenY - centerY) / (TILE_SIZE * camera.zoom);
    
    return { x: worldX, y: worldY };
}

// Get visible chunk range based on camera
function getVisibleChunkRange() {
    const mapContainer = document.querySelector('.map-container');
    if (!mapContainer) {
        return { minChunkX: -1, maxChunkX: 1, minChunkY: -1, maxChunkY: 1 };
    }
    
    const containerRect = mapContainer.getBoundingClientRect();
    const viewportWidth = containerRect.width;
    const viewportHeight = containerRect.height;
    
    // Calculate world coordinates of viewport corners
    const topLeft = screenToWorld(0, 0);
    const bottomRight = screenToWorld(viewportWidth, viewportHeight);
    
    // Get chunk coordinates
    const topLeftChunk = getChunkCoords(Math.floor(topLeft.x), Math.floor(topLeft.y));
    const bottomRightChunk = getChunkCoords(Math.ceil(bottomRight.x), Math.ceil(bottomRight.y));
    
    return {
        minChunkX: topLeftChunk.chunkX - 1,
        maxChunkX: bottomRightChunk.chunkX + 1,
        minChunkY: topLeftChunk.chunkY - 1,
        maxChunkY: bottomRightChunk.chunkY + 1,
        viewportWidth: Math.ceil(viewportWidth / (TILE_SIZE * camera.zoom)) + 2,
        viewportHeight: Math.ceil(viewportHeight / (TILE_SIZE * camera.zoom)) + 2
    };
}

// Initialize the game
async function initializeGame() {
    // Initialize PixiJS first
    await initializePixiJS();
    
    // Generate map
    generateDefaultMap();
    
    // Initialize units array
    initializeUnits();
    
    // Create player units
    const player1 = createCharacter('Ike', CHARACTER_CLASSES.MYRMIDON, true, 2, 2);
    initializeCharacterInventory(player1);
    addUnit(player1);
    
    const player2 = createCharacter('Ephraim', CHARACTER_CLASSES.SOLDIER, true, 4, 2);
    initializeCharacterInventory(player2);
    addUnit(player2);
    
    // Create enemy units
    const enemy1 = createCharacter('Hector', CHARACTER_CLASSES.FIGHTER, false, 10, 7);
    enemy1.aiPreset = 'advance';
    initializeCharacterInventory(enemy1);
    addUnit(enemy1);
    
    const enemy2 = createCharacter('Dimitri', CHARACTER_CLASSES.SOLDIER, false, 22, 17);
    enemy2.aiPreset = 'wait';
    initializeCharacterInventory(enemy2);
    addUnit(enemy2);
    
    const enemy3 = createCharacter('Edelgard', CHARACTER_CLASSES.FIGHTER, false, 21, 18);
    enemy3.aiPreset = 'aggressive';
    initializeCharacterInventory(enemy3);
    addUnit(enemy3);
    
    // Center camera on first player unit
    if (player1) {
        camera.x = player1.x;
        camera.y = player1.y;
    }
    
    // Render map
    renderMap();
    
    // Initialize turn system (but don't auto-select units)
    initializeTurnSystem();
    
    // Clear any selection that might have been set
    if (typeof deselectUnit !== 'undefined') {
        deselectUnit();
    }
    if (typeof clearOverlays !== 'undefined') {
        clearOverlays();
    }
    
    // Ensure state machine is in correct initial state
    if (typeof gameStateMachine !== 'undefined') {
        gameStateMachine.setPhase(PHASE_STATES.PLAYER_PHASE);
        gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        gameStateMachine.clearSelection();
        gameStateMachine.clearHoverPreview();
    }
    
    // Update UI to clear any default values and ensure proper initial state
    if (typeof updateUI !== 'undefined') {
        updateUI();
    }
    
    // Update zoom indicator
    updateZoomIndicator();
    
    // Ensure action panel is hidden
    if (typeof showActionPanel !== 'undefined') {
        showActionPanel(null);
    }
    
    // Add log entry
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry('Battle begins! Select a unit to start.', 'info');
    }
}

// Update tile overlays without full re-render (PixiJS version)
function updateTileOverlays() {
    // Re-render overlays for all active sprites
    if (typeof renderOverlays !== 'undefined') {
        renderOverlays();
    } else {
        // Fallback: re-render map
        renderMap();
    }
}

// Render the map using PixiJS (chunk-based with camera)
function renderMap() {
    const pixiApp = window.pixiApp;
    if (!pixiApp || !pixiMapContainer) {
        console.warn('PixiJS not initialized');
        return;
    }
    
    // Get visible chunk range
    const visibleRange = getVisibleChunkRange();
    
    // Load/generate chunks in visible range
    for (let chunkY = visibleRange.minChunkY; chunkY <= visibleRange.maxChunkY; chunkY++) {
        for (let chunkX = visibleRange.minChunkX; chunkX <= visibleRange.maxChunkX; chunkX++) {
            getChunk(chunkX, chunkY);
        }
    }
    
    // Unload distant chunks
    if (typeof unloadDistantChunks !== 'undefined') {
        unloadDistantChunks(
            visibleRange.minChunkX,
            visibleRange.minChunkY,
            visibleRange.maxChunkX - visibleRange.minChunkX + 1,
            visibleRange.maxChunkY - visibleRange.minChunkY + 1
        );
    }
    
    // Clear hover states from loaded chunks
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const tile = chunk.tiles[y][x];
            if (tile) {
                tile.hovered = false;
                }
            }
        }
    }
    
    // Update camera transform
    updateCameraTransform();
    
    // Update zoom indicator
    updateZoomIndicator();
    
    // Calculate visible world bounds for efficient culling
    const mapContainerElement = document.querySelector('.map-container');
    let visibleWorldBounds = null;
    if (mapContainerElement) {
        const containerRect = mapContainerElement.getBoundingClientRect();
        const tileSize = TILE_SIZE * camera.zoom;
        const buffer = tileSize * 2; // Buffer for off-screen tiles
        
        // Convert screen bounds to world bounds
        const topLeft = screenToWorld(-buffer, -buffer);
        const bottomRight = screenToWorld(containerRect.width + buffer, containerRect.height + buffer);
        
        visibleWorldBounds = {
            minX: Math.floor(topLeft.x),
            maxX: Math.ceil(bottomRight.x),
            minY: Math.floor(topLeft.y),
            maxY: Math.ceil(bottomRight.y)
        };
    }
    
    // Determine rendering level based on zoom
    const renderingLevel = typeof getRenderingLevel !== 'undefined' ? getRenderingLevel(camera.zoom) : 0;
    
    // Hide/show appropriate containers based on level
    if (typeof chunkImageContainer !== 'undefined') {
        chunkImageContainer.visible = (renderingLevel === 1);
    }
    if (typeof boardTileImageContainer !== 'undefined') {
        boardTileImageContainer.visible = (renderingLevel === 2);
    }
    if (typeof boardAreaImageContainer !== 'undefined') {
        boardAreaImageContainer.visible = (renderingLevel === 3);
    }
    if (typeof boardImageContainer !== 'undefined') {
        boardImageContainer.visible = (renderingLevel === 4);
    }
    
    // Track which tiles/areas should be visible
    const visibleTiles = new Set();
    const visibleChunks = new Set();
    const visibleBoardTiles = new Set();
    const visibleBoardAreas = new Set();
    const visibleBoards = new Set();
    
    if (renderingLevel === 0) {
        // Render individual tiles (current behavior)
        for (let chunkY = visibleRange.minChunkY; chunkY <= visibleRange.maxChunkY; chunkY++) {
            for (let chunkX = visibleRange.minChunkX; chunkX <= visibleRange.maxChunkX; chunkX++) {
                const chunk = getChunk(chunkX, chunkY);
                if (!chunk) continue;
                
                // Calculate chunk world bounds for early exit
                const chunkWorldMinX = chunkX * CHUNK_SIZE;
                const chunkWorldMaxX = chunkWorldMinX + CHUNK_SIZE - 1;
                const chunkWorldMinY = chunkY * CHUNK_SIZE;
                const chunkWorldMaxY = chunkWorldMinY + CHUNK_SIZE - 1;
                
                // Skip entire chunk if outside visible bounds
                if (visibleWorldBounds && (
                    chunkWorldMaxX < visibleWorldBounds.minX ||
                    chunkWorldMinX > visibleWorldBounds.maxX ||
                    chunkWorldMaxY < visibleWorldBounds.minY ||
                    chunkWorldMinY > visibleWorldBounds.maxY
                )) {
                    continue;
                }
                
                for (let localY = 0; localY < CHUNK_SIZE; localY++) {
                    for (let localX = 0; localX < CHUNK_SIZE; localX++) {
                        const tile = chunk.tiles[localY][localX];
            if (!tile) continue;
            
                        const worldX = tile.worldX;
                        const worldY = tile.worldY;
                        
                        // Early culling: skip if outside visible bounds
                        if (visibleWorldBounds && (
                            worldX < visibleWorldBounds.minX ||
                            worldX > visibleWorldBounds.maxX ||
                            worldY < visibleWorldBounds.minY ||
                            worldY > visibleWorldBounds.maxY
                        )) {
                            continue;
                        }
                        
                        const tileKey = `${worldX},${worldY}`;
                        
                        // Skip if already processed
                        if (visibleTiles.has(tileKey)) continue;
                        visibleTiles.add(tileKey);
                        
                        // Create or update sprite for this tile
                        const sprite = createTileSprite(worldX, worldY, tile.terrain);
                        if (!sprite) continue;
                        
                        // Attach click handler if not already attached (hover handlers are in createTileSprite)
                        if (!sprite._clickHandlerAttached) {
                            sprite.on('pointerdown', (event) => {
                                event.stopPropagation();
                                handleTileClickPixi(sprite.worldX, sprite.worldY);
                            });
                            sprite._clickHandlerAttached = true;
                        }
                        
                        // Always ensure hover border is hidden when sprite is updated (prevents stuck hover states)
                        if (sprite.hoverBorder) {
                            sprite.hoverBorder.visible = false;
                        }
                    }
                }
            }
        }
        
        // Remove sprites for tiles that are no longer visible
        for (const [key, sprite] of activeSprites.entries()) {
            if (!visibleTiles.has(key)) {
                removeTileSprite(sprite.worldX, sprite.worldY);
            }
        }
    } else if (renderingLevel === 1) {
        // Render chunk images
        for (let chunkY = visibleRange.minChunkY; chunkY <= visibleRange.maxChunkY; chunkY++) {
            for (let chunkX = visibleRange.minChunkX; chunkX <= visibleRange.maxChunkX; chunkX++) {
                const chunkKey = `${chunkX},${chunkY}`;
                if (visibleChunks.has(chunkKey)) continue;
                visibleChunks.add(chunkKey);
                
                // Generate or get chunk image
                const chunkImage = typeof generateChunkImage !== 'undefined' ? generateChunkImage(chunkX, chunkY) : null;
                if (!chunkImage) continue;
                
                // Get or create sprite for chunk image
                let chunkSprite = typeof activeChunkImages !== 'undefined' ? activeChunkImages.get(chunkKey) : null;
                if (!chunkSprite && typeof chunkImageContainer !== 'undefined') {
                    chunkSprite = new PIXI.Sprite(chunkImage);
                    chunkSprite.x = chunkX * 16 * TILE_SIZE;
                    chunkSprite.y = chunkY * 16 * TILE_SIZE;
                    chunkImageContainer.addChild(chunkSprite);
                    if (typeof activeChunkImages !== 'undefined') {
                        activeChunkImages.set(chunkKey, chunkSprite);
                    }
                } else if (chunkSprite) {
                    chunkSprite.texture = chunkImage;
                }
            }
        }
        
        // Remove chunk images that are no longer visible
        if (typeof activeChunkImages !== 'undefined') {
            for (const [key, sprite] of activeChunkImages.entries()) {
                if (!visibleChunks.has(key)) {
                    if (sprite.parent) sprite.parent.removeChild(sprite);
                    sprite.destroy();
                    activeChunkImages.delete(key);
                }
            }
        }
        
        // Hide individual tile sprites
        if (typeof clearAllTileSprites !== 'undefined') {
            clearAllTileSprites();
        }
    } else if (renderingLevel === 2) {
        // Render board tile images (3x3 chunks)
        const boardTileCoords = typeof worldToBoardTileCoords !== 'undefined' ? worldToBoardTileCoords(visibleWorldBounds.minX, visibleWorldBounds.minY) : { boardTileX: 0, boardTileY: 0 };
        const boardTileCoordsMax = typeof worldToBoardTileCoords !== 'undefined' ? worldToBoardTileCoords(visibleWorldBounds.maxX, visibleWorldBounds.maxY) : { boardTileX: 0, boardTileY: 0 };
        
        for (let boardTileY = boardTileCoords.boardTileY; boardTileY <= boardTileCoordsMax.boardTileY; boardTileY++) {
            for (let boardTileX = boardTileCoords.boardTileX; boardTileX <= boardTileCoordsMax.boardTileX; boardTileX++) {
                const boardTileKey = `${boardTileX},${boardTileY}`;
                if (visibleBoardTiles.has(boardTileKey)) continue;
                visibleBoardTiles.add(boardTileKey);
                
                // Generate or get board tile image
                const boardTileImage = typeof generateBoardTileImage !== 'undefined' ? generateBoardTileImage(boardTileX, boardTileY) : null;
                if (!boardTileImage) continue;
                
                // Get or create sprite for board tile image
                let boardTileSprite = typeof activeBoardTileImages !== 'undefined' ? activeBoardTileImages.get(boardTileKey) : null;
                if (!boardTileSprite && typeof boardTileImageContainer !== 'undefined') {
                    boardTileSprite = new PIXI.Sprite(boardTileImage);
                    boardTileSprite.x = boardTileX * 48 * TILE_SIZE;
                    boardTileSprite.y = boardTileY * 48 * TILE_SIZE;
                    boardTileImageContainer.addChild(boardTileSprite);
                    if (typeof activeBoardTileImages !== 'undefined') {
                        activeBoardTileImages.set(boardTileKey, boardTileSprite);
                    }
                } else if (boardTileSprite) {
                    boardTileSprite.texture = boardTileImage;
                }
            }
        }
        
        // Remove board tile images that are no longer visible
        if (typeof activeBoardTileImages !== 'undefined') {
            for (const [key, sprite] of activeBoardTileImages.entries()) {
                if (!visibleBoardTiles.has(key)) {
                    if (sprite.parent) sprite.parent.removeChild(sprite);
                    sprite.destroy();
                    activeBoardTileImages.delete(key);
                }
            }
        }
        
        // Hide individual tile sprites and chunk images
        if (typeof clearAllTileSprites !== 'undefined') {
            clearAllTileSprites();
        }
    } else if (renderingLevel === 3) {
        // Render board area images (3x3 board tiles)
        const boardAreaCoords = typeof worldToBoardAreaCoords !== 'undefined' ? worldToBoardAreaCoords(visibleWorldBounds.minX, visibleWorldBounds.minY) : { boardAreaX: 0, boardAreaY: 0 };
        const boardAreaCoordsMax = typeof worldToBoardAreaCoords !== 'undefined' ? worldToBoardAreaCoords(visibleWorldBounds.maxX, visibleWorldBounds.maxY) : { boardAreaX: 0, boardAreaY: 0 };
        
        for (let boardAreaY = boardAreaCoords.boardAreaY; boardAreaY <= boardAreaCoordsMax.boardAreaY; boardAreaY++) {
            for (let boardAreaX = boardAreaCoords.boardAreaX; boardAreaX <= boardAreaCoordsMax.boardAreaX; boardAreaX++) {
                const boardAreaKey = `${boardAreaX},${boardAreaY}`;
                if (visibleBoardAreas.has(boardAreaKey)) continue;
                visibleBoardAreas.add(boardAreaKey);
                
                // Generate or get board area image
                const boardAreaImage = typeof generateBoardAreaImage !== 'undefined' ? generateBoardAreaImage(boardAreaX, boardAreaY) : null;
                if (!boardAreaImage) continue;
                
                // Get or create sprite for board area image
                let boardAreaSprite = typeof activeBoardAreaImages !== 'undefined' ? activeBoardAreaImages.get(boardAreaKey) : null;
                if (!boardAreaSprite && typeof boardAreaImageContainer !== 'undefined') {
                    boardAreaSprite = new PIXI.Sprite(boardAreaImage);
                    boardAreaSprite.x = boardAreaX * 144 * TILE_SIZE;
                    boardAreaSprite.y = boardAreaY * 144 * TILE_SIZE;
                    boardAreaImageContainer.addChild(boardAreaSprite);
                    if (typeof activeBoardAreaImages !== 'undefined') {
                        activeBoardAreaImages.set(boardAreaKey, boardAreaSprite);
                    }
                } else if (boardAreaSprite) {
                    boardAreaSprite.texture = boardAreaImage;
                }
            }
        }
        
        // Remove board area images that are no longer visible
        if (typeof activeBoardAreaImages !== 'undefined') {
            for (const [key, sprite] of activeBoardAreaImages.entries()) {
                if (!visibleBoardAreas.has(key)) {
                    if (sprite.parent) sprite.parent.removeChild(sprite);
                    sprite.destroy();
                    activeBoardAreaImages.delete(key);
                }
            }
        }
        
        // Hide individual tile sprites, chunk images, and board tile images
        if (typeof clearAllTileSprites !== 'undefined') {
            clearAllTileSprites();
        }
    } else if (renderingLevel === 4) {
        // Render board images (3x3 board areas)
        const boardCoords = typeof worldToBoardCoords !== 'undefined' ? worldToBoardCoords(visibleWorldBounds.minX, visibleWorldBounds.minY) : { boardX: 0, boardY: 0 };
        const boardCoordsMax = typeof worldToBoardCoords !== 'undefined' ? worldToBoardCoords(visibleWorldBounds.maxX, visibleWorldBounds.maxY) : { boardX: 0, boardY: 0 };
        
        for (let boardY = boardCoords.boardY; boardY <= boardCoordsMax.boardY; boardY++) {
            for (let boardX = boardCoords.boardX; boardX <= boardCoordsMax.boardX; boardX++) {
                const boardKey = `${boardX},${boardY}`;
                if (visibleBoards.has(boardKey)) continue;
                visibleBoards.add(boardKey);
                
                // Generate or get board image
                const boardImage = typeof generateBoardImage !== 'undefined' ? generateBoardImage(boardX, boardY) : null;
                if (!boardImage) continue;
                
                // Get or create sprite for board image
                let boardSprite = typeof activeBoardImages !== 'undefined' ? activeBoardImages.get(boardKey) : null;
                if (!boardSprite && typeof boardImageContainer !== 'undefined') {
                    boardSprite = new PIXI.Sprite(boardImage);
                    boardSprite.x = boardX * 432 * TILE_SIZE;
                    boardSprite.y = boardY * 432 * TILE_SIZE;
                    boardImageContainer.addChild(boardSprite);
                    if (typeof activeBoardImages !== 'undefined') {
                        activeBoardImages.set(boardKey, boardSprite);
                    }
                } else if (boardSprite) {
                    boardSprite.texture = boardImage;
                }
            }
        }
        
        // Remove board images that are no longer visible
        if (typeof activeBoardImages !== 'undefined') {
            for (const [key, sprite] of activeBoardImages.entries()) {
                if (!visibleBoards.has(key)) {
                    if (sprite.parent) sprite.parent.removeChild(sprite);
                    sprite.destroy();
                    activeBoardImages.delete(key);
                }
            }
        }
        
        // Hide all lower level sprites
        if (typeof clearAllTileSprites !== 'undefined') {
            clearAllTileSprites();
        }
    }
    
    // Render overlays
    renderOverlays();
    
    // Render units
    renderUnits();
    
    // Render path preview (after overlays and units so it appears on top)
    if (typeof currentPathPreview !== 'undefined' && currentPathPreview && currentPathPreview.length > 1) {
        if (typeof renderPathPreviewPixi !== 'undefined') {
            renderPathPreviewPixi(currentPathPreview);
        }
    } else {
        if (typeof clearPathPreviewPixi !== 'undefined') {
            clearPathPreviewPixi();
        }
    }
    
    // Restore enemy ranges if needed
    if (selectedEnemyForRanges && typeof showEnemyRanges !== 'undefined') {
        const currentTile = getTile(selectedEnemyForRanges.x, selectedEnemyForRanges.y);
        if (currentTile && currentTile.unit === selectedEnemyForRanges && selectedEnemyForRanges.currentHP > 0) {
            showEnemyRanges(selectedEnemyForRanges);
        } else {
            selectedEnemyForRanges = null;
        }
    }
    
    if (globalEnemyRangesActive && typeof showGlobalEnemyRanges !== 'undefined') {
        showGlobalEnemyRanges();
    }
}

// Render overlays using PixiJS
function renderOverlays() {
    if (!overlayContainer) return;
    
    // Clear all overlays first
    clearAllOverlays();
    
    // Render overlays for visible tiles
    for (const [key, sprite] of activeSprites.entries()) {
        const tile = getTile(sprite.worldX, sprite.worldY);
        if (tile) {
            renderTileOverlay(sprite.worldX, sprite.worldY, tile);
        }
    }
}

// Render units using PixiJS
function renderUnits() {
    if (!unitContainer) return;
    
    // Get all units
    let allUnits = [];
    if (typeof getPlayerUnits !== 'undefined') {
        allUnits.push(...getPlayerUnits());
    }
    if (typeof getEnemyUnits !== 'undefined') {
        allUnits.push(...getEnemyUnits());
    }
    
    // Track which units should be visible
    const visibleUnits = new Set();
    
    // Create/update sprites for all units
    for (const unit of allUnits) {
        if (unit.currentHP <= 0) {
            removeUnitSprite(unit);
            continue;
        }
        
        visibleUnits.add(unit);
        createUnitSprite(unit);
        updateUnitSprite(unit);
    }
    
    // Remove sprites for units that no longer exist
    for (const unit of unitSpriteMap.keys()) {
        if (!visibleUnits.has(unit)) {
            removeUnitSprite(unit);
        }
    }
}

// PixiJS event handlers - create synthetic events for compatibility
function handleTileClickPixi(worldX, worldY) {
    const syntheticEvent = {
        currentTarget: {
            dataset: {
                worldX: worldX,
                worldY: worldY
            }
        },
        stopPropagation: () => {}
    };
    handleTileClick(syntheticEvent);
}

function handleTileHoverPixi(worldX, worldY) {
    const syntheticEvent = {
        currentTarget: {
            dataset: {
                worldX: worldX,
                worldY: worldY
            }
        }
    };
    handleTileHover(syntheticEvent);
}

function handleTileHoverEndPixi(worldX, worldY) {
    const syntheticEvent = {
        currentTarget: {
            dataset: {
                worldX: worldX,
                worldY: worldY
            }
        }
    };
    handleTileHoverEnd(syntheticEvent);
}

// Attach click handlers to tiles
function attachTileHandlers() {
    const tiles = document.querySelectorAll('.map-tile');
    tiles.forEach(tile => {
        tile.addEventListener('click', handleTileClick);
        tile.addEventListener('mouseenter', handleTileHover);
        tile.addEventListener('mouseleave', handleTileHoverEnd);
    });
}

// ============================================================================
// NEW STATE HANDLERS - Fire Emblem style game state system
// ============================================================================

// Update highlights based on current state and hover preview
function updateHighlights() {
    // Clear all preview overlays first
    if (typeof clearMovePreview !== 'undefined') clearMovePreview();
    if (typeof clearAttackPreview !== 'undefined') clearAttackPreview();
    
    const state = gameStateMachine.getState();
    const selectedUnit = gameStateMachine.getSelectedUnit();
    
    // Apply selection highlights based on state
    if (state === GAME_STATES.PLAYER_ACTION_DEFINITION && selectedUnit) {
        // Show confirmed move range (green) and attack range (orange)
        const moveTiles = Array.from(gameStateMachine.getMoveRangeTiles());
        const attackTiles = Array.from(gameStateMachine.getAttackRangeTiles());
        
        moveTiles.forEach(tileKey => {
            const [x, y] = tileKey.split(',').map(Number);
            const tile = getTile(x, y);
            if (tile) {
                tile.moveConfirmedOverlay = true;
            }
        });
        
        attackTiles.forEach(tileKey => {
            const [x, y] = tileKey.split(',').map(Number);
            const tile = getTile(x, y);
            if (tile) {
                // Only show attack overlay if not already a move tile
                if (!moveTiles.includes(tileKey)) {
                    tile.attackConfirmedOverlay = true;
                }
            }
        });
    }
    
    // Apply hover previews (with precedence)
    const hoverPreview = gameStateMachine.hoverPreview;
    if (hoverPreview.moveTiles.size > 0 || hoverPreview.attackTiles.size > 0) {
        hoverPreview.moveTiles.forEach(tileKey => {
            const [x, y] = tileKey.split(',').map(Number);
            const tile = getTile(x, y);
            if (tile) {
                tile.movePreviewOverlay = true;
            }
        });
        
        hoverPreview.attackTiles.forEach(tileKey => {
            const [x, y] = tileKey.split(',').map(Number);
            const tile = getTile(x, y);
            if (tile) {
                // Only show attack preview if not already a move tile
                if (!hoverPreview.moveTiles.has(tileKey)) {
                    tile.attackPreviewOverlay = true;
                }
            }
        });
    }
    
    // Update rendering
    if (typeof updateTileOverlays !== 'undefined') {
        updateTileOverlays();
    }
    if (typeof renderMap !== 'undefined') {
        renderMap();
    }
}

// Handle click in PLAYER_TURN_WAITING_COMMAND state
function handleClickWaitingCommand(tile) {
    if (!tile) return;
    
    const clickedUnit = tile.unit;
    
    // Click on owned unit - transition to PLAYER_ACTION_DEFINITION and show action menu
    if (clickedUnit && clickedUnit.isPlayer && !clickedUnit.hasActed) {
        // Transition to PLAYER_ACTION_DEFINITION first
        gameStateMachine.selectedUnit = clickedUnit;
        selectUnit(clickedUnit);
        
        // Compute and cache ranges
        const moveRangeTiles = getMovementRangeTiles(clickedUnit);
        const weaponRange = getWeaponRange(clickedUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(clickedUnit, weaponRange);
        
        const moveKeys = new Set(moveRangeTiles.map(t => `${t.x},${t.y}`));
        const attackKeys = new Set(attackRangeTiles.map(t => `${t.x},${t.y}`));
        
        gameStateMachine.setMoveRangeTiles(moveKeys);
        gameStateMachine.setAttackRangeTiles(attackKeys);
        
        gameStateMachine.transition(GAME_STATES.PLAYER_ACTION_DEFINITION, { unit: clickedUnit });
        updateHighlights();
        
        // Show action menu with possible actions
        const options = typeof buildActionMenuOptions !== 'undefined'
            ? buildActionMenuOptions(clickedUnit, GAME_STATES.PLAYER_ACTION_DEFINITION)
            : [];
        
        if (options.length > 0 && typeof showActionMenu !== 'undefined') {
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(clickedUnit.x, clickedUnit.y)
                : { x: 0, y: 0 };
            showActionMenu(clickedUnit, options, screenPos);
        }
        
        if (typeof updateUI !== 'undefined') updateUI();
        if (typeof showActionPanel !== 'undefined') showActionPanel(clickedUnit);
        
        return;
    }
    
    // Click on allied unit (non-controlled but friendly) - inspect mode
    if (clickedUnit && clickedUnit.isPlayer && clickedUnit.hasActed) {
        // Show ranges but don't change state
        const moveRangeTiles = getMovementRangeTiles(clickedUnit);
        const weaponRange = getWeaponRange(clickedUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(clickedUnit, weaponRange);
        
        // Show green move + orange attack (temporary, will be cleared on next hover/click)
        moveRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile) mapTile.moveConfirmedOverlay = true;
        });
        
        attackRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile && !moveRangeTiles.some(m => m.x === t.x && m.y === t.y)) {
                mapTile.attackConfirmedOverlay = true;
            }
        });
        
        updateHighlights();
        return;
    }
    
    // Click on enemy unit - show enemy ranges
    if (clickedUnit && !clickedUnit.isPlayer) {
        // Show brown movement + purple attack
        const moveRangeTiles = getMovementRangeTiles(clickedUnit);
        const weaponRange = getWeaponRange(clickedUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(clickedUnit, weaponRange);
        
        moveRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile) mapTile.enemyMoveOverlay = true;
        });
        
        attackRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile) mapTile.enemyRangeOverlay = true;
        });
        
        updateHighlights();
        return;
    }
    
    // Click on empty tile - clear previews
    if (!clickedUnit) {
        gameStateMachine.clearHoverPreview();
        updateHighlights();
    }
}

// Handle hover in PLAYER_TURN_WAITING_COMMAND state
function handleHoverWaitingCommand(tile) {
    if (!tile) return;
    
    const hoveredUnit = tile.unit;
    
    // Clear previous hover preview
    gameStateMachine.clearHoverPreview();
    
    // Hover over owned unit
    if (hoveredUnit && hoveredUnit.isPlayer && !hoveredUnit.hasActed) {
        const moveRangeTiles = getMovementRangeTiles(hoveredUnit);
        const weaponRange = getWeaponRange(hoveredUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(hoveredUnit, weaponRange);
        
        // Add to hover preview (blue move, red attack)
        moveRangeTiles.forEach(t => {
            gameStateMachine.hoverPreview.moveTiles.add(`${t.x},${t.y}`);
        });
        
        attackRangeTiles.forEach(t => {
            const key = `${t.x},${t.y}`;
            if (!gameStateMachine.hoverPreview.moveTiles.has(key)) {
                gameStateMachine.hoverPreview.attackTiles.add(key);
            }
        });
        
        updateHighlights();
        showTileTooltip(null, tile);
        // Show unit tooltip
        if (typeof showUnitTooltip !== 'undefined') {
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(hoveredUnit.x, hoveredUnit.y)
                : { x: 0, y: 0 };
            showUnitTooltip(hoveredUnit, screenPos);
        }
        return;
    }
    
    // Hover over allied unit
    if (hoveredUnit && hoveredUnit.isPlayer) {
        const moveRangeTiles = getMovementRangeTiles(hoveredUnit);
        const weaponRange = getWeaponRange(hoveredUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(hoveredUnit, weaponRange);
        
        moveRangeTiles.forEach(t => {
            gameStateMachine.hoverPreview.moveTiles.add(`${t.x},${t.y}`);
        });
        
        attackRangeTiles.forEach(t => {
            const key = `${t.x},${t.y}`;
            if (!gameStateMachine.hoverPreview.moveTiles.has(key)) {
                gameStateMachine.hoverPreview.attackTiles.add(key);
            }
        });
        
        updateHighlights();
        showTileTooltip(null, tile);
        // Show unit tooltip
        if (typeof showUnitTooltip !== 'undefined') {
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(hoveredUnit.x, hoveredUnit.y)
                : { x: 0, y: 0 };
            showUnitTooltip(hoveredUnit, screenPos);
        }
        return;
    }
    
    // Hover over enemy unit
    if (hoveredUnit && !hoveredUnit.isPlayer) {
        const moveRangeTiles = getMovementRangeTiles(hoveredUnit);
        const weaponRange = getWeaponRange(hoveredUnit);
        const attackRangeTiles = getAttackRangeFromReachableTiles(hoveredUnit, weaponRange);
        
        // Show brown move + purple attack (using enemy overlays)
        moveRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile) mapTile.enemyMoveOverlay = true;
        });
        
        attackRangeTiles.forEach(t => {
            const mapTile = getTile(t.x, t.y);
            if (mapTile) mapTile.enemyRangeOverlay = true;
        });
        
        updateHighlights();
        showTileTooltip(null, tile);
        // Show unit tooltip
        if (typeof showUnitTooltip !== 'undefined') {
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(hoveredUnit.x, hoveredUnit.y)
                : { x: 0, y: 0 };
            showUnitTooltip(hoveredUnit, screenPos);
        }
        return;
    }
    
    // Hover over empty tile - just show tooltip
    if (!hoveredUnit) {
        showTileTooltip(null, tile);
    }
}

// Handle action menu click
function handleActionMenuClick(action, unit) {
    if (!unit) return;
    
    switch (action) {
        case 'attack':
            // Check if we have a pending enemy target (from action definition state)
            const enemyTarget = gameStateMachine.pendingEnemyTarget;
            const currentState = gameStateMachine.getState();
            
            if (enemyTarget && currentState === GAME_STATES.PLAYER_ACTION_DEFINITION) {
                // Attack the enemy target from action definition state
                const weapon = getUnitWeapon(unit);
                if (weapon) {
                    gameStateMachine.plannedAction = {
                        type: "attack",
                        target: enemyTarget
                    };
                    gameStateMachine.transition(GAME_STATES.ANIMATING_ACTION_RESOLUTION);
                    
                    if (typeof showBattleForecastModal !== 'undefined') {
                        showBattleForecastModal(unit, enemyTarget, weapon);
                        pendingBattle = {
                            attacker: unit,
                            defender: enemyTarget
                        };
                    }
                }
                gameStateMachine.pendingEnemyTarget = null;
            } else if (currentState === GAME_STATES.PLAYER_ACTION_DEFINITION) {
                // Already in action definition - just ensure ranges are shown
                // Ranges should already be visible, so just close the menu
                // User can now click on enemies to attack
            } else {
                // From waiting command state - transition to action definition and show attack range
                gameStateMachine.selectedUnit = unit;
                selectUnit(unit);
                
                const moveRangeTiles = getMovementRangeTiles(unit);
                const weaponRange = getWeaponRange(unit);
                const attackRangeTiles = getAttackRangeFromReachableTiles(unit, weaponRange);
                
                const moveKeys = new Set(moveRangeTiles.map(t => `${t.x},${t.y}`));
                const attackKeys = new Set(attackRangeTiles.map(t => `${t.x},${t.y}`));
                
                gameStateMachine.setMoveRangeTiles(moveKeys);
                gameStateMachine.setAttackRangeTiles(attackKeys);
                
                gameStateMachine.transition(GAME_STATES.PLAYER_ACTION_DEFINITION, { unit: unit });
                updateHighlights();
                
                if (typeof updateUI !== 'undefined') updateUI();
                if (typeof showActionPanel !== 'undefined') showActionPanel(unit);
            }
            break;
            
        case 'talk':
            // Handle talk action (if enemy target exists)
            if (gameStateMachine.pendingEnemyTarget) {
                if (typeof initiateTalk !== 'undefined') {
                    initiateTalk(unit, gameStateMachine.pendingEnemyTarget);
                }
                gameStateMachine.pendingEnemyTarget = null;
                // Return to waiting command after talk
                gameStateMachine.clearSelection();
                gameStateMachine.clearHoverPreview();
                updateHighlights();
                gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
            }
            break;
            
        case 'trade':
            // Find adjacent unit to trade with
            const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
            const adjacentUnit = playerUnits.find(u => {
                if (u === unit || u.currentHP <= 0) return false;
                return typeof areUnitsAdjacent !== 'undefined' ? areUnitsAdjacent(unit, u) : false;
            });
            
            if (adjacentUnit && typeof initiateTrade !== 'undefined') {
                initiateTrade(unit, adjacentUnit);
            }
            break;
            
        case 'pairUp':
            // Find adjacent unit to pair with
            const playerUnitsForPair = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
            const adjacentUnitForPair = playerUnitsForPair.find(u => {
                if (u === unit || u.currentHP <= 0) return false;
                return typeof areUnitsAdjacent !== 'undefined' ? areUnitsAdjacent(unit, u) : false;
            });
            
            if (adjacentUnitForPair && typeof pairUp !== 'undefined') {
                pairUp(unit, adjacentUnitForPair);
                if (typeof renderMap !== 'undefined') renderMap();
            }
            break;
            
        case 'wait':
            // Mark unit as acted
            unit.hasActed = true;
            unit.acted = true;
            
            if (typeof addLogEntry !== 'undefined') {
                addLogEntry(`${unit.name} waits...`, 'player-action');
            }
            
            gameStateMachine.clearSelection();
            gameStateMachine.clearHoverPreview();
            updateHighlights();
            
            if (typeof checkPlayerPhaseComplete !== 'undefined' && checkPlayerPhaseComplete()) {
                if (typeof endPlayerPhase !== 'undefined') endPlayerPhase();
            } else {
                gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
            }
            
            if (typeof updateUI !== 'undefined') updateUI();
            if (typeof showActionPanel !== 'undefined') showActionPanel(null);
            break;
    }
}

// Handle interaction menu click
function handleInteractionMenuClick(action, unit1, unit2) {
    if (!unit1 || !unit2) return;
    
    switch (action) {
        case 'trade':
            if (typeof initiateTrade !== 'undefined') {
                initiateTrade(unit1, unit2);
            }
            break;
            
        case 'pairUp':
            if (typeof pairUp !== 'undefined') {
                pairUp(unit1, unit2);
                if (typeof renderMap !== 'undefined') renderMap();
                // Return to waiting command after pairing
                gameStateMachine.clearSelection();
                gameStateMachine.clearHoverPreview();
                updateHighlights();
                gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
            }
            break;
            
        case 'switch':
            if (typeof switchPairedUnits !== 'undefined') {
                switchPairedUnits(unit1);
                if (typeof renderMap !== 'undefined') renderMap();
            }
            break;
            
        case 'talk':
            if (typeof initiateTalk !== 'undefined') {
                initiateTalk(unit1, unit2);
            }
            break;
            
        case 'cancel':
            // Clear pending enemy target and return to waiting command if needed
            if (gameStateMachine.pendingEnemyTarget) {
                gameStateMachine.pendingEnemyTarget = null;
            }
            // Do nothing else, just close menu
            break;
            
        case 'talk':
            if (typeof initiateTalk !== 'undefined') {
                initiateTalk(unit1, unit2);
            }
            break;
    }
}

// Handle click in PLAYER_ACTION_DEFINITION state
function handleClickActionDefinition(tile) {
    if (!tile) return;
    
    const selectedUnit = gameStateMachine.getSelectedUnit();
    if (!selectedUnit) {
        gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        return;
    }
    
    const clickedUnit = tile.unit;
    const moveRangeTiles = Array.from(gameStateMachine.getMoveRangeTiles());
    const attackRangeTiles = Array.from(gameStateMachine.getAttackRangeTiles());
    const tileKey = `${tile.worldX},${tile.worldY}`;
    
    // Click same unit - do nothing
    if (clickedUnit === selectedUnit) {
        return;
    }
    
    // Click different owned unit
    if (clickedUnit && clickedUnit.isPlayer && !clickedUnit.hasActed) {
        // Check if in range
        if (isUnitInRange(selectedUnit, clickedUnit)) {
            // Show interaction menu
            const options = typeof buildInteractionMenuOptions !== 'undefined'
                ? buildInteractionMenuOptions(selectedUnit, clickedUnit)
                : [];
            
            if (options.length > 0) {
                const screenPos = typeof worldToScreen !== 'undefined'
                    ? worldToScreen(clickedUnit.x, clickedUnit.y)
                    : { x: 0, y: 0 };
                
                if (typeof showInteractionMenu !== 'undefined') {
                    showInteractionMenu(selectedUnit, clickedUnit, options, screenPos);
                }
            }
        } else {
            // Not in range, return to waiting command
            gameStateMachine.clearSelection();
            gameStateMachine.clearHoverPreview();
            updateHighlights();
            gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        }
        return;
    }
    
    // Click allied unit
    if (clickedUnit && clickedUnit.isPlayer && clickedUnit.hasActed) {
        // Check if in range
        if (isUnitInRange(selectedUnit, clickedUnit)) {
            // Show interaction menu
            const options = typeof buildInteractionMenuOptions !== 'undefined'
                ? buildInteractionMenuOptions(selectedUnit, clickedUnit)
                : [];
            
            if (options.length > 0) {
                const screenPos = typeof worldToScreen !== 'undefined'
                    ? worldToScreen(clickedUnit.x, clickedUnit.y)
                    : { x: 0, y: 0 };
                
                if (typeof showInteractionMenu !== 'undefined') {
                    showInteractionMenu(selectedUnit, clickedUnit, options, screenPos);
                }
            }
        } else {
            // Not in range, return to waiting command
            gameStateMachine.clearSelection();
            gameStateMachine.clearHoverPreview();
            updateHighlights();
            gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        }
        return;
    }
    
    // Click enemy unit
    if (clickedUnit && !clickedUnit.isPlayer) {
        // Check if in attack range
        if (attackRangeTiles.includes(tileKey)) {
            // Show action menu: Attack, Talk, Cancel
            const options = [
                { id: 'attack', label: 'Attack', icon: '⚔️' },
                { id: 'talk', label: 'Talk', icon: '💬' },
                { id: 'cancel', label: 'Cancel', icon: '❌' }
            ];
            
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(clickedUnit.x, clickedUnit.y)
                : { x: 0, y: 0 };
            
            if (typeof showActionMenu !== 'undefined') {
                showActionMenu(selectedUnit, options, screenPos);
                // Store enemy for attack action
                gameStateMachine.pendingEnemyTarget = clickedUnit;
            }
        } else {
            // Not in range, return to waiting command
            gameStateMachine.clearSelection();
            gameStateMachine.clearHoverPreview();
            updateHighlights();
            gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        }
        return;
    }
    
    // Click empty tile in move range
    if (moveRangeTiles.includes(tileKey) && !clickedUnit) {
        // Set planned action for move
        gameStateMachine.plannedAction = {
            type: "move",
            destination: { x: tile.worldX, y: tile.worldY }
        };
        
        // Start move animation
        const path = findPath(selectedUnit.x, selectedUnit.y, tile.worldX, tile.worldY, selectedUnit.mov);
        if (path && path.length > 1) {
            gameStateMachine.transition(GAME_STATES.ANIMATING_ACTION_RESOLUTION);
            animateUnitMovement(selectedUnit, path).then(() => {
                // After movement, check if attack is available
                const weapon = getUnitWeapon(selectedUnit);
                if (weapon) {
                    const weaponRange = getWeaponRange(selectedUnit);
                    const attackTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, weaponRange);
                    const hasEnemyInRange = attackTiles.some(t => {
                        const targetTile = getTile(t.x, t.y);
                        return targetTile && targetTile.unit && !targetTile.unit.isPlayer;
                    });
                    
                    if (hasEnemyInRange) {
                        // Could transition to ACTION_SELECT_TARGET here, but for now just mark as moved
                        selectedUnit.moved = true;
                        gameStateMachine.transition(GAME_STATES.PLAYER_ACTION_DEFINITION, { unit: selectedUnit });
                        // Recompute ranges from new position
                        const newMoveTiles = getMovementRangeTiles(selectedUnit);
                        const newAttackTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, weaponRange);
                        gameStateMachine.setMoveRangeTiles(new Set());
                        gameStateMachine.setAttackRangeTiles(new Set(newAttackTiles.map(t => `${t.x},${t.y}`)));
                        updateHighlights();
                    } else {
                        // No attack available, mark as acted
                        selectedUnit.hasActed = true;
                        selectedUnit.acted = true; // Legacy flag
                        selectedUnit.moved = true;
                        gameStateMachine.clearSelection();
                        gameStateMachine.clearHoverPreview();
                        updateHighlights();
                        
                        // Check if more units can act
                        if (checkPlayerPhaseComplete && checkPlayerPhaseComplete()) {
                            endPlayerPhase();
                        } else {
                            gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
                        }
                    }
                } else {
                    selectedUnit.hasActed = true;
                    selectedUnit.acted = true; // Legacy flag
                    selectedUnit.moved = true;
                    gameStateMachine.clearSelection();
                    updateHighlights();
                    
                    if (checkPlayerPhaseComplete && checkPlayerPhaseComplete()) {
                        endPlayerPhase();
                    } else {
                        gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
                    }
                }
                
                if (typeof updateUI !== 'undefined') updateUI();
                if (typeof showActionPanel !== 'undefined') showActionPanel(selectedUnit);
            });
        }
        return;
    }
    
    // Click outside range - cancel action
    if (!moveRangeTiles.includes(tileKey) && !attackRangeTiles.includes(tileKey)) {
        gameStateMachine.clearSelection();
        gameStateMachine.clearHoverPreview();
        updateHighlights();
        if (typeof showActionPanel !== 'undefined') showActionPanel(null);
    }
}

// Process action resolution completion
function processActionResolutionComplete(unit) {
    // Clear selection and highlights
    gameStateMachine.clearSelection();
    gameStateMachine.clearHoverPreview();
    hoveredUnit = null;
    
    // Clear all overlays
    if (typeof clearOverlays !== 'undefined') clearOverlays();
    if (typeof clearMovementRange !== 'undefined') clearMovementRange();
    if (typeof clearAttackRange !== 'undefined') clearAttackRange();
    
    // Update UI
    if (typeof updateUI !== 'undefined') updateUI();
    if (typeof renderMap !== 'undefined') renderMap();
    if (typeof showActionPanel !== 'undefined') showActionPanel(null);
    
    // Check if more player units can act
    const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
    const unitsCanAct = playerUnits.filter(u => u.currentHP > 0 && !u.hasActed);
    
    if (unitsCanAct.length === 0) {
        // All units have acted, transition to enemy turn
        if (typeof endPlayerPhase !== 'undefined') {
            endPlayerPhase();
        } else {
            gameStateMachine.transition(GAME_STATES.ENEMY_TURN);
        }
    } else {
        // More units can act, return to waiting command
        gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
    }
}

// Range checking helpers
function isUnitInRange(unit1, unit2) {
    if (!unit1 || !unit2) return false;
    
    // Get movement range tiles for unit1
    const moveRangeTiles = getMovementRangeTiles(unit1);
    const unit2Key = `${unit2.x},${unit2.y}`;
    
    // Check if unit2's position is in unit1's movement range
    return moveRangeTiles.some(t => `${t.x},${t.y}` === unit2Key);
}

function areUnitsAdjacent(unit1, unit2) {
    if (!unit1 || !unit2) return false;
    
    const distance = getDistance(unit1.x, unit1.y, unit2.x, unit2.y);
    return distance === 1; // Adjacent means exactly 1 tile away (Manhattan distance)
}

// Handle hover in PLAYER_ACTION_DEFINITION state
function handleHoverActionDefinition(tile) {
    if (!tile) return;
    
    const selectedUnit = gameStateMachine.getSelectedUnit();
    if (!selectedUnit) return;
    
    // Clear previous hover preview
    gameStateMachine.clearHoverPreview();
    
    const moveRangeTiles = Array.from(gameStateMachine.getMoveRangeTiles());
    const tileKey = `${tile.worldX},${tile.worldY}`;
    
    // Hover tile in move range
    if (moveRangeTiles.includes(tileKey) && !tile.unit) {
        // Show path preview
        const path = findPath(selectedUnit.x, selectedUnit.y, tile.worldX, tile.worldY, selectedUnit.mov);
        if (path && path.length > 1) {
            gameStateMachine.hoverPreview.path = path;
            if (typeof currentPathPreview !== 'undefined') {
                currentPathPreview = path;
                if (typeof renderPathPreview !== 'undefined') {
                    renderPathPreview();
                }
            }
        }
        
        // Show attack range from that position
        const weaponRange = getWeaponRange(selectedUnit);
        const attackTiles = getAttackRangeFromPosition(tile.worldX, tile.worldY, weaponRange);
        
        attackTiles.forEach(t => {
            const key = `${t.x},${t.y}`;
            if (!moveRangeTiles.includes(key)) {
                gameStateMachine.hoverPreview.attackTiles.add(key);
            }
        });
        
        updateHighlights();
        showTileTooltip(null, tile);
        return;
    }
    
    // Hover enemy in attack range
    if (tile.unit && !tile.unit.isPlayer) {
        const attackRangeTiles = Array.from(gameStateMachine.getAttackRangeTiles());
        if (attackRangeTiles.includes(tileKey)) {
            // Highlight path to attack position
            const weapon = getUnitWeapon(selectedUnit);
            if (weapon) {
                const weaponRange = getWeaponRange(selectedUnit);
                const attackTiles = getAttackRangeFromPosition(tile.unit.x, tile.unit.y, weaponRange);
                const bestMoveTile = moveRangeTiles.find(moveKey => {
                    const [mx, my] = moveKey.split(',').map(Number);
                    return attackTiles.some(at => at.x === mx && at.y === my);
                });
                
                if (bestMoveTile) {
                    const [mx, my] = bestMoveTile.split(',').map(Number);
                    const path = findPath(selectedUnit.x, selectedUnit.y, mx, my, selectedUnit.mov);
                    if (path && path.length > 1) {
                        gameStateMachine.hoverPreview.path = path;
                        if (typeof currentPathPreview !== 'undefined') {
                            currentPathPreview = path;
                            if (typeof renderPathPreview !== 'undefined') {
                                renderPathPreview();
                            }
                        }
                    }
                }
            }
            
            // Show enemy tile with strong border (could enhance this)
            updateHighlights();
            showTileTooltip(null, tile);
            // Show unit tooltip
            if (typeof showUnitTooltip !== 'undefined') {
                const screenPos = typeof worldToScreen !== 'undefined'
                    ? worldToScreen(tile.unit.x, tile.unit.y)
                    : { x: 0, y: 0 };
                showUnitTooltip(tile.unit, screenPos);
            }
            return;
        }
    }
    
    // Hover any tile with unit - show both tooltips
    if (tile.unit) {
        showTileTooltip(null, tile);
        if (typeof showUnitTooltip !== 'undefined') {
            const screenPos = typeof worldToScreen !== 'undefined'
                ? worldToScreen(tile.unit.x, tile.unit.y)
                : { x: 0, y: 0 };
            showUnitTooltip(tile.unit, screenPos);
        }
    } else {
        // Hover empty tile - show tile tooltip only
        showTileTooltip(null, tile);
    }
}

// Handle tile click
function handleTileClick(event) {
    // Stop propagation to ensure click is handled
    event.stopPropagation();
    
    const worldX = parseInt(event.currentTarget.dataset.worldX);
    const worldY = parseInt(event.currentTarget.dataset.worldY);
    
    // Check phase - use state machine if available, fallback to old system
    // Units can only be selected during player phase
    let canAct = false;
    let currentPhase = null;
    
    if (typeof gameStateMachine !== 'undefined' && gameStateMachine.isPhase) {
        currentPhase = gameStateMachine.getPhase();
        canAct = currentPhase === PHASE_STATES.PLAYER_PHASE;
    } else if (typeof getCurrentPhase !== 'undefined') {
        currentPhase = getCurrentPhase();
        canAct = currentPhase === PHASES.PLAYER;
    } else {
        // If phase system isn't available, allow (for initialization)
        canAct = true;
    }
    
    // Block all interactions during enemy phase
    if (currentPhase === PHASE_STATES.ENEMY_PHASE || currentPhase === PHASES.ENEMY) {
        console.log('[CLICK] Blocked: Enemy phase active');
        return;
    }
    
    // Block all interactions if not in player phase (unless phase system isn't ready)
    if (!canAct && currentPhase !== null) {
        console.log('[CLICK] Blocked: Not in player phase');
        return;
    }
    
    const clickedTile = getTile(worldX, worldY);
    
    if (!clickedTile) return;
    
    // Route to new state-specific handlers if using new state system
    const currentState = gameStateMachine ? gameStateMachine.getState() : null;
    if (currentState === GAME_STATES.PLAYER_TURN_WAITING_COMMAND) {
        handleClickWaitingCommand(clickedTile);
        return;
    } else if (currentState === GAME_STATES.PLAYER_ACTION_DEFINITION) {
        handleClickActionDefinition(clickedTile);
        return;
    } else if (currentState === GAME_STATES.ANIMATING_ACTION_RESOLUTION) {
        // Disable input during animations
        return;
    }
    
    // Fallback to old system for legacy states
    const selectedUnit = (typeof gameStateMachine !== 'undefined' && gameStateMachine.getSelectedUnit) 
        ? gameStateMachine.getSelectedUnit() 
        : getSelectedUnit();
    
    // PRIORITY: If unit selected and in attack mode, check for attack target FIRST
    // This prevents enemy range toggle from interfering with attack orders
    if (selectedUnit && (selectedUnit.attackMode || (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState && gameStateMachine.isState(GAME_STATES.ATTACK_MODE))) && !selectedUnit.acted) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, worldX, worldY);
            
            // If clicking on enemy in attack range, initiate attack
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                console.log('[CLICK] Attack mode: initiating attack on', clickedTile.unit.name);
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                        unit: selectedUnit,
                        action: { target: clickedTile.unit, weapon: weapon }
                    });
                }
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If clicking on an enemy unit (and NOT in attack mode), toggle its range display (purple overlay)
    if (clickedTile.unit && !clickedTile.unit.isPlayer) {
        const clickedEnemy = clickedTile.unit;
        
        // Only show enemy ranges if we're NOT in attack mode
        const isInAttackMode = selectedUnit && (selectedUnit.attackMode || (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState && gameStateMachine.isState(GAME_STATES.ATTACK_MODE)));
        
        if (!isInAttackMode) {
            // If clicking the same enemy, toggle off
            if (selectedEnemyForRanges === clickedEnemy) {
                console.log('[CLICK] Toggling off enemy range display for:', clickedEnemy.name);
                selectedEnemyForRanges = null;
                if (typeof clearEnemyRangeOverlay !== 'undefined') {
                    clearEnemyRangeOverlay();
                }
                updateTileOverlays();
                renderMap();
                return;
            }
            
            // Select new enemy and show its ranges
            console.log('[CLICK] Showing enemy ranges for:', clickedEnemy.name);
            selectedEnemyForRanges = clickedEnemy;
            showEnemyRanges(clickedEnemy);
            updateTileOverlays();
            renderMap();
            return;
        }
    }
    
    // If clicking on a player unit, select it
    if (clickedTile.unit && clickedTile.unit.isPlayer) {
        // Double-check: Cannot select units during enemy phase
        const currentPhase = (typeof gameStateMachine !== 'undefined' && gameStateMachine.isPhase) 
            ? gameStateMachine.getPhase() 
            : (typeof getCurrentPhase !== 'undefined' ? getCurrentPhase() : null);
        
        if (currentPhase === PHASE_STATES.ENEMY_PHASE || currentPhase === PHASES.ENEMY) {
            console.log('[CLICK] Cannot select units during enemy phase');
            return;
        }
        
        const clickedUnit = clickedTile.unit;
        
        // If clicking the same unit, toggle attack mode (only if unit hasn't moved/acted)
        if (selectedUnit === clickedUnit) {
            // Don't allow toggling if unit has moved or acted
            if (clickedUnit.moved || clickedUnit.acted) {
                console.log('[CLICK] Unit has moved/acted, cannot toggle attack mode');
                clearMovementRange();
                clearAttackRange();
                clickedUnit.attackMode = false;
                const attackBtn = document.getElementById('attackBtn');
                if (attackBtn) attackBtn.classList.remove('active');
                return;
            }
            
            // Use state machine if available
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState) {
                if (gameStateMachine.isState(GAME_STATES.UNIT_SELECTED)) {
                    // Switch to attack mode
                    clickedUnit.attackMode = true;
                    gameStateMachine.transition(GAME_STATES.ATTACK_MODE, { unit: clickedUnit });
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.add('active');
                } else if (gameStateMachine.isState(GAME_STATES.ATTACK_MODE)) {
                    // Switch back to movement mode (but still show both ranges)
                    clickedUnit.attackMode = false;
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: clickedUnit });
                    clearAttackRange();
                    clearMovementRange();
                    showAttackRange(clickedUnit); // Show both movement and attack ranges
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                }
            } else {
                // Fallback: simple toggle
                clickedUnit.attackMode = !clickedUnit.attackMode;
                if (clickedUnit.attackMode) {
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.add('active');
                } else {
                    // Show both movement and attack ranges even when not in attack mode
                    clearAttackRange();
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                }
            }
        } else {
            // Block selecting another unit if one is already selected
            if (selectedUnit && !selectedUnit.acted) {
                console.log('[CLICK] Another unit is already selected, cannot select new unit');
                return;
            }
            
            // Select new unit (only if no unit is selected or previous unit has acted)
            if (selectedUnit) {
                selectedUnit.attackMode = false;
            }
            selectUnit(clickedUnit);
            clickedUnit.attackMode = false;
            hoveredUnit = null; // Clear hovered unit when selecting
            // Log entry is handled in selectUnit()
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: clickedUnit });
            }
            clearOverlays();
            // Show ranges when selecting (only if unit hasn't moved and can still act)
            if (clickedUnit.moved || clickedUnit.acted) {
                // Unit has moved or acted, don't show any ranges
                console.log('[CLICK] Unit has moved/acted, not showing ranges');
                clearMovementRange();
                clearAttackRange();
            } else {
                // Unit hasn't moved, show both movement and attack ranges
                console.log('[CLICK] Unit has not moved, showing ranges');
                showAttackRange(clickedUnit);
            }
            const attackBtn = document.getElementById('attackBtn');
            if (attackBtn) attackBtn.classList.remove('active');
        }
        
        updateUI();
        renderMap();
        showActionPanel(clickedUnit);
        return;
    }
    
    // If unit selected and in attack mode, check for attack target
    if (selectedUnit && selectedUnit.attackMode && !selectedUnit.acted) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, worldX, worldY);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                // Show battle forecast
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If unit selected, try to move or attack
    if (selectedUnit && !selectedUnit.moved) {
        // Check if clicking on movement range
        const reachableTiles = getMovementRangeTiles(selectedUnit);
        const canMove = reachableTiles.some(t => t.x === worldX && t.y === worldY);
        
        if (canMove && !clickedTile.unit) {
            // Store original position before movement (for undo)
            if (!selectedUnit.originalX && !selectedUnit.originalY) {
                selectedUnit.originalX = selectedUnit.x;
                selectedUnit.originalY = selectedUnit.y;
            }
            
            // Move unit with animation
            const path = findPath(selectedUnit.x, selectedUnit.y, worldX, worldY, selectedUnit.mov);
            if (path && path.length > 1) {
                animateUnitMovement(selectedUnit, path).then(() => {
                    // Log movement
                    if (typeof addLogEntry !== 'undefined') {
                        addLogEntry(`${selectedUnit.name} moved to (${selectedUnit.x}, ${selectedUnit.y})`, 'player-action');
                    }
                    
                    // After movement, show only attack range (not movement range)
                    clearMovementRange();
                    clearAttackRange();
                    // Show only attack range from new position (no movement range since unit has moved)
                    const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                    attackRangeTiles.forEach(tile => {
                        const mapTile = getTile(tile.x, tile.y);
                        if (mapTile) {
                            mapTile.rangeOverlay = true; // Red overlay for attack-only range
                        }
                    });
                    selectedUnit.attackMode = false;
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                    updateUI();
                    updateTileOverlays();
                    renderMap();
                    showActionPanel(selectedUnit);
                });
            }
            return;
        }
        
        // If clicking on enemy in movement range, move then attack
        if (canMove && clickedTile.unit && !clickedTile.unit.isPlayer) {
            // Move adjacent to enemy
            const adjacentTiles = getAdjacentTiles(worldX, worldY);
            const bestAdjacent = adjacentTiles.find(t => {
                const reachable = reachableTiles.find(r => r.x === t.x && r.y === t.y);
                return reachable && !t.unit;
            });
            
            if (bestAdjacent) {
                // Store original position before movement (for undo)
                if (!selectedUnit.originalX && !selectedUnit.originalY) {
                    selectedUnit.originalX = selectedUnit.x;
                    selectedUnit.originalY = selectedUnit.y;
                }
                
                const path = findPath(selectedUnit.x, selectedUnit.y, bestAdjacent.x, bestAdjacent.y, selectedUnit.mov);
                if (path && path.length > 1) {
                    animateUnitMovement(selectedUnit, path).then(() => {
                        // Log movement
                        if (typeof addLogEntry !== 'undefined') {
                            addLogEntry(`${selectedUnit.name} moved to (${selectedUnit.x}, ${selectedUnit.y})`, 'player-action');
                        }
                        
                        // After movement, show only attack range (not movement range)
                        clearMovementRange();
                        clearAttackRange();
                        // Show only attack range from new position
                        const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                        attackRangeTiles.forEach(tile => {
                            const mapTile = getTile(tile.x, tile.y);
                            if (mapTile) {
                                mapTile.rangeOverlay = true; // Red overlay for attack-only range
                            }
                        });
                        updateUI();
                        updateTileOverlays();
                        renderMap();
                        
                        // Auto-show attack range and enter attack mode
                        selectedUnit.attackMode = true;
                        showAttackRange(selectedUnit);
                        const attackBtn = document.getElementById('attackBtn');
                        if (attackBtn) attackBtn.classList.add('active');
                        renderMap();
                        showActionPanel(selectedUnit);
                    });
                }
                return;
            }
        }
    }
    
    // If unit selected and moved, check for attack
    if (selectedUnit && selectedUnit.moved && !selectedUnit.acted && 
        gameStateMachine.canPerformAction('attack')) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, worldX, worldY);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                // Transition to attacking state
                gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                    unit: selectedUnit,
                    action: { target: clickedTile.unit, weapon: weapon }
                });
                
                // Show battle forecast
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If in attack mode, check for attack target (works whether unit has moved or not)
    if (gameStateMachine.isState(GAME_STATES.ATTACK_MODE) && selectedUnit && !selectedUnit.acted) {
        console.log('[CLICK] In attack mode, checking for attack target');
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, worldX, worldY);
            
            console.log('[CLICK] Weapon range:', weaponRange, 'distance:', distance, 'has enemy:', clickedTile.unit && !clickedTile.unit.isPlayer);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                console.log('[CLICK] Enemy in range, showing attack modal');
                gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                    unit: selectedUnit,
                    action: { target: clickedTile.unit, weapon: weapon }
                });
                
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If unit is selected and clicked on empty tile or out of range, deselect
    if (selectedUnit) {
        // Check if tile is empty (no unit)
        const isEmptyTile = !clickedTile.unit;
        
        // Check if tile is in movement range (only if unit hasn't moved)
        let isInMovementRange = false;
        if (!selectedUnit.moved && typeof getMovementRangeTiles !== 'undefined') {
            const reachableTiles = getMovementRangeTiles(selectedUnit);
            isInMovementRange = reachableTiles.some(t => t.x === worldX && t.y === worldY);
        }
        
        // Check if tile is in attack range
        let isInAttackRange = false;
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon && typeof getWeaponRange !== 'undefined' && typeof getDistance !== 'undefined') {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, worldX, worldY);
            isInAttackRange = distance <= weaponRange;
        }
        
        // Deselect if clicked on empty tile that's out of all valid ranges
        // (movement range if unit hasn't moved, or attack range if unit has moved)
        const isInValidRange = isInMovementRange || isInAttackRange;
        
        if (isEmptyTile && !isInValidRange) {
            // Clear attack mode
            selectedUnit.attackMode = false;
            const attackBtn = document.getElementById('attackBtn');
            if (attackBtn) attackBtn.classList.remove('active');
            
            // Clear hovered unit reference
            hoveredUnit = null;
            
            // Clear all overlays
            clearOverlays();
            clearMovementRange();
            clearAttackRange();
            
            // Deselect unit
            deselectUnit();
            
            // Transition state machine to IDLE
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                gameStateMachine.transition(GAME_STATES.IDLE);
            }
            
            // Update UI
            updateUI();
            
            // Re-render map to ensure all overlays are cleared
            renderMap();
            
            // Hide action panel
            showActionPanel(null);
            
            // Force clear any remaining overlays after render
            clearOverlays();
            clearMovementRange();
            clearAttackRange();
            updateTileOverlays();
        }
    }
}

// Store currently hovered unit for range display
let hoveredUnit = null;

// Store currently selected enemy for range display (purple overlay)
let selectedEnemyForRanges = null;

// Global toggle for showing all enemy ranges combined (pink overlay)
let globalEnemyRangesActive = false;

// Global game state object (extends state machine)
let game = {
    state: GAME_STATES.PLAYER_TURN_WAITING_COMMAND,
    selectedUnit: null,
    moveRangeTiles: new Set(),
    attackRangeTiles: new Set(),
    hoverPreview: {
        moveTiles: new Set(),
        attackTiles: new Set(),
        path: []
    },
    plannedAction: null
};

// Handle tile hover
function handleTileHover(event) {
    const worldX = parseInt(event.currentTarget.dataset.worldX);
    const worldY = parseInt(event.currentTarget.dataset.worldY);
    const tile = getTile(worldX, worldY);
    
    if (!tile) return;
    
    // Update tile state
    tile.hovered = true;
    if (event.currentTarget && event.currentTarget.classList) {
        event.currentTarget.classList.add('hovered');
    }
    
    // Clear previous path preview
    clearPathPreview();
    
    // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        return;
    }
    
    // Route to new state-specific handlers if using new state system
    const currentState = gameStateMachine ? gameStateMachine.getState() : null;
    if (currentState === GAME_STATES.PLAYER_TURN_WAITING_COMMAND) {
        handleHoverWaitingCommand(tile);
        return;
    } else if (currentState === GAME_STATES.PLAYER_ACTION_DEFINITION) {
        handleHoverActionDefinition(tile);
        return;
    } else if (currentState === GAME_STATES.ANIMATING_ACTION_RESOLUTION) {
        // Disable input during animations
        return;
    }
    
    // Fallback to old system for legacy states
    const selectedUnit = gameStateMachine.getSelectedUnit ? gameStateMachine.getSelectedUnit() : getSelectedUnit();
    
    // If hovering over a unit, show its movement and attack ranges (allies and enemies)
    if (tile.unit) {
        console.log('[HOVER] Hovering over unit:', tile.unit.name, 'acted:', tile.unit.acted, 'selected:', selectedUnit?.name === tile.unit.name, 'isPlayer:', tile.unit.isPlayer);
        hoveredUnit = tile.unit;
        
        // Show ranges for hovered unit if it hasn't acted (works for both allies and enemies)
        if (!tile.unit.acted) {
            console.log('[HOVER] Showing ranges for hovered unit:', tile.unit.name);
            // Clear selected unit ranges temporarily
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            
            // Show movement and attack ranges for hovered unit (allies and enemies)
            // This will show blue for reachable+attackable, red for only attackable
            showAttackRange(tile.unit);
            
            // Update overlays without full re-render to preserve event listeners
            updateTileOverlays();
        } else if (tile.unit.acted) {
            console.log('[HOVER] Unit has acted, NOT showing ranges');
            // Unit has acted, don't show ranges - restore selected unit ranges if any
            hoveredUnit = null;
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            
            // Restore selected unit ranges if available
            if (selectedUnit && !selectedUnit.acted) {
                const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
                if (isAttackMode) {
                    showAttackRangeFromCurrentPosition(selectedUnit);
                } else {
                    showAttackRange(selectedUnit);
                }
            }
            updateTileOverlays();
        } else {
            console.log('[HOVER] Hovering over selected unit');
            // Hovering over selected unit - just show path preview if applicable
            updateTileOverlays();
        }
    } else {
        console.log('[HOVER] Hovering over empty tile. Selected unit:', selectedUnit?.name);
        hoveredUnit = null;
        
        // If we have a selected unit, restore its ranges (only if it hasn't acted)
        if (selectedUnit) {
            console.log('[HOVER] Restoring ranges for selected unit:', selectedUnit.name, 'moved:', selectedUnit.moved, 'acted:', selectedUnit.acted);
            // Check if we're in attack mode
            const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
            
            // Don't show ranges if unit has acted
            if (selectedUnit.acted) {
                console.log('[HOVER] Unit has acted, NOT restoring ranges');
                clearMovementRange();
                clearAttackRange();
                clearOverlays();
            } else if (isAttackMode) {
                // In attack mode, show only attack range from current position
                console.log('[HOVER] In attack mode, showing only attack range from current position');
                clearMovementRange();
                clearAttackRange();
                if (typeof showAttackRangeFromCurrentPosition !== 'undefined') {
                    showAttackRangeFromCurrentPosition(selectedUnit);
                }
            } else if (selectedUnit.moved) {
                // Unit has moved but not acted, show only attack range
                clearMovementRange();
                clearAttackRange();
                const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                attackRangeTiles.forEach(tile => {
                    const mapTile = getTile(tile.x, tile.y);
                    if (mapTile) {
                        mapTile.rangeOverlay = true;
                    }
                });
            } else {
                // Unit hasn't moved, show both movement and attack ranges
                showAttackRange(selectedUnit);
            }
            updateTileOverlays();
        } else {
            console.log('[HOVER] No selected unit, clearing all ranges');
            // No selected unit, clear all ranges and overlays
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            updateTileOverlays();
        }
        
        // Show path preview if unit is selected and hovering over movement range (but not in attack mode)
        const isAttackMode = selectedUnit && (gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode);
        if (selectedUnit && !selectedUnit.moved && !isAttackMode) {
            const reachableTiles = getMovementRangeTiles(selectedUnit);
            const canReach = reachableTiles.some(t => t.x === worldX && t.y === worldY);
            
            if (canReach) { // Can only move to empty tiles
                // Show path to this tile
                const path = findPath(selectedUnit.x, selectedUnit.y, worldX, worldY, selectedUnit.mov);
                if (path && path.length > 1) { // Path should have at least 2 tiles (start and end)
                    // Store path for line rendering (include unit's current position for line start)
                    currentPathPreview = path;
                    renderPathPreview();
                }
            }
        } else if (isAttackMode) {
            // In attack mode, clear any path preview
            clearPathPreview();
        }
    }
    
    showTileTooltip(event, tile);
}

// Handle tile hover end
function handleTileHoverEnd(event) {
    // Hide unit tooltip
    if (typeof hideUnitTooltip !== 'undefined') {
        hideUnitTooltip();
    }
    const worldX = parseInt(event.currentTarget.dataset.worldX);
    const worldY = parseInt(event.currentTarget.dataset.worldY);
    const tile = getTile(worldX, worldY);
    
    if (!tile) return;
    
    // Update tile state
    tile.hovered = false;
    event.currentTarget.classList.remove('hovered');
    
    // Clear path preview
    clearPathPreview();
    
    // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        return;
    }
    
    // Get selected unit
    const selectedUnit = gameStateMachine.getSelectedUnit ? gameStateMachine.getSelectedUnit() : getSelectedUnit();
    
    // Check if mouse moved to another tile with a unit
    const hoveredElement = document.elementFromPoint(event.clientX, event.clientY);
    const hoveredTile = hoveredElement?.closest('.map-tile');
    
    if (hoveredTile) {
        const hoveredX = parseInt(hoveredTile.dataset.worldX);
        const hoveredY = parseInt(hoveredTile.dataset.worldY);
        const hoveredTileData = getTile(hoveredX, hoveredY);
        
        // If hovering over a different unit, keep showing its ranges (only if it hasn't acted)
        if (hoveredTileData && hoveredTileData.unit && 
            (!selectedUnit || hoveredTileData.unit !== selectedUnit) &&
            !hoveredTileData.unit.acted) {
            console.log('[HOVER_END] Still hovering over unit:', hoveredTileData.unit.name, 'keeping ranges');
            hoveredUnit = hoveredTileData.unit;
            return; // Don't restore selected unit ranges yet
        } else if (hoveredTileData && hoveredTileData.unit && hoveredTileData.unit.acted) {
            console.log('[HOVER_END] Hovered unit has acted:', hoveredTileData.unit.name, 'clearing ranges');
            // Unit has acted, clear hover and ranges
            hoveredUnit = null;
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            updateTileOverlays();
        }
    }
    
    hoveredUnit = null;
    console.log('[HOVER_END] Hover ended. Selected unit:', selectedUnit?.name);
    
        // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        console.log('[HOVER_END] Unit is moving, skipping range update');
        return;
    }
    
    // Restore selected unit ranges if one is selected (only if it hasn't acted)
    if (selectedUnit) {
        console.log('[HOVER_END] Restoring ranges for selected unit:', selectedUnit.name, 'moved:', selectedUnit.moved, 'acted:', selectedUnit.acted);
        clearMovementRange();
        clearAttackRange();
        // Check if we're in attack mode
        const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
        
        // Don't show ranges if unit has acted
        if (selectedUnit.acted) {
            console.log('[HOVER_END] Unit has acted, NOT restoring ranges');
            clearOverlays();
        } else if (isAttackMode) {
            // In attack mode, show only attack range from current position
            console.log('[HOVER_END] In attack mode, showing only attack range from current position');
            if (typeof showAttackRangeFromCurrentPosition !== 'undefined') {
                showAttackRangeFromCurrentPosition(selectedUnit);
            }
        } else if (selectedUnit.moved) {
            // Unit has moved but not acted, show only attack range
            const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
            attackRangeTiles.forEach(tile => {
                const mapTile = getTile(tile.x, tile.y);
                if (mapTile) {
                    mapTile.rangeOverlay = true;
                }
            });
        } else {
            // Unit hasn't moved, show both movement and attack ranges
            showAttackRange(selectedUnit);
        }
        updateTileOverlays();
    } else {
        console.log('[HOVER_END] No selected unit, clearing all ranges');
        // No selected unit, clear all ranges and overlays
        clearMovementRange();
        clearAttackRange();
        clearOverlays();
        updateTileOverlays();
    }
    
    hideTileTooltip();
}

// Clear path preview from all tiles
function clearPathPreview() {
    currentPathPreview = null;
    
    // Clear PixiJS path preview
    if (typeof clearPathPreviewPixi !== 'undefined') {
        clearPathPreviewPixi();
    }
    
    // Remove SVG overlay if it exists (fallback for DOM)
    const pathOverlay = document.getElementById('pathPreviewOverlay');
    if (pathOverlay) {
        pathOverlay.remove();
    }
    
    // Clear tile pathPreview flags
    for (const chunk of chunkMap.values()) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 0; x < CHUNK_SIZE; x++) {
                const t = chunk.tiles[y][x];
                if (t && t.pathPreview) {
                    t.pathPreview = false;
                }
            }
        }
    }
}

// Render path preview as lines with circle at end (PixiJS version)
function renderPathPreview() {
    // Use PixiJS path preview if available
    if (typeof renderPathPreviewPixi !== 'undefined') {
        renderPathPreviewPixi(currentPathPreview);
        return;
    }
    
    // Fallback to SVG (should not be needed if PixiJS is working)
    const existingOverlay = document.getElementById('pathPreviewOverlay');
    if (existingOverlay) {
        existingOverlay.remove();
    }
    
    if (!currentPathPreview || currentPathPreview.length < 2) {
        return;
    }
    
    // SVG fallback code (kept for compatibility)
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid) return;
    
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'pathPreviewOverlay';
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '10';
    
    const gridRect = mapGrid.getBoundingClientRect();
    const pathPoints = currentPathPreview.map((tile) => {
        const screenPos = worldToScreen(tile.x, tile.y);
        return { x: screenPos.x, y: screenPos.y, tile };
    });
    
    if (pathPoints.length >= 2) {
        const pathLine = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        const points = pathPoints.map(p => `${p.x},${p.y}`).join(' ');
        pathLine.setAttribute('points', points);
        pathLine.setAttribute('fill', 'none');
        pathLine.setAttribute('stroke', 'rgba(59, 130, 246, 0.9)');
        pathLine.setAttribute('stroke-width', '3');
        pathLine.setAttribute('stroke-linecap', 'round');
        pathLine.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(pathLine);
        
        const endPoint = pathPoints[pathPoints.length - 1];
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', endPoint.x);
        circle.setAttribute('cy', endPoint.y);
        circle.setAttribute('r', '8');
        circle.setAttribute('fill', 'rgba(59, 130, 246, 0.8)');
        circle.setAttribute('stroke', 'rgba(255, 255, 255, 0.9)');
        circle.setAttribute('stroke-width', '2');
        svg.appendChild(circle);
    }
    
    mapGrid.style.position = 'relative';
    mapGrid.appendChild(svg);
}

// Show tile tooltip
function showTileTooltip(event, tile) {
    if (!tile) return;
    
    let tooltipText = '';
    
    const terrainData = getTerrainData(tile.terrain);
    tooltipText = `${terrainData.name}`;
    
    if (tile.unit) {
        const level = tile.unit.level || 1;
        const exp = tile.unit.experience || 0;
        tooltipText += `\n${tile.unit.name} (${tile.unit.class}) Lv.${level}\nHP: ${tile.unit.currentHP}/${tile.unit.maxHP}\nEXP: ${exp}/100`;
    } else {
        tooltipText += `\nMove Cost: ${terrainData.movementCost}`;
        if (terrainData.defensiveBonus > 0) {
            tooltipText += `\nDefense: +${terrainData.defensiveBonus}`;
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
    
    tooltip.textContent = tooltipText;
    tooltip.style.display = 'block';
    
    // Handle event being null (for programmatic calls)
    if (event && event.pageX !== undefined && event.pageY !== undefined) {
        tooltip.style.left = (event.pageX + 10) + 'px';
        tooltip.style.top = (event.pageY + 10) + 'px';
    } else {
        // Use mouse position if available, otherwise center
        const mouseEvent = window.event || (typeof MouseEvent !== 'undefined' ? new MouseEvent('mousemove') : null);
        if (mouseEvent && mouseEvent.clientX) {
            tooltip.style.left = (mouseEvent.clientX + 10) + 'px';
            tooltip.style.top = (mouseEvent.clientY + 10) + 'px';
        } else {
            tooltip.style.left = '50%';
            tooltip.style.top = '50%';
        }
    }
}

// Hide tile tooltip
function hideTileTooltip() {
    const tooltip = document.getElementById('mapTooltip');
    if (tooltip) {
        tooltip.style.display = 'none';
    }
}

// Show action panel
function showActionPanel(unit) {
    const actionPanel = document.getElementById('actionPanel');
    if (!actionPanel) return;
    
    actionPanel.style.display = unit && canUnitAct(unit) ? 'block' : 'none';
}

// Show battle forecast modal
function showBattleForecastModal(attacker, defender, weapon) {
    console.log('[MODAL] showBattleForecastModal called for', attacker?.name, 'vs', defender?.name);
    const modal = document.getElementById('battleForecastModal');
    const content = document.getElementById('forecastContent');
    
    if (!modal || !content) return;
    
    // Ensure we're in ATTACKING state
    if (typeof gameStateMachine !== 'undefined' && !gameStateMachine.isState(GAME_STATES.ATTACKING)) {
        gameStateMachine.transition(GAME_STATES.ATTACKING, {
            unit: attacker,
            action: { target: defender, weapon: weapon }
        });
    }
    
    const forecast = getBattleForecast(attacker, defender, weapon);
    
    content.innerHTML = `
        <div class="forecast-unit">
            <div>
                <strong>${attacker.name}</strong><br>
                <small>${attacker.class}</small>
            </div>
            <div>
                <div class="forecast-stats">
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Damage</div>
                        <div class="forecast-stat-value">${forecast.attackerDamage}</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Hit</div>
                        <div class="forecast-stat-value">${forecast.attackerHitRate}%</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Crit</div>
                        <div class="forecast-stat-value">${forecast.attackerCritRate}%</div>
                    </div>
                </div>
            </div>
        </div>
        <div class="forecast-unit">
            <div>
                <strong>${defender.name}</strong><br>
                <small>${defender.class}</small>
            </div>
            <div>
                <div class="forecast-stats">
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Damage</div>
                        <div class="forecast-stat-value">${forecast.defenderDamage}</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Hit</div>
                        <div class="forecast-stat-value">${forecast.defenderHitRate}%</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Crit</div>
                        <div class="forecast-stat-value">${forecast.defenderCritRate}%</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    modal.style.display = 'flex';
}

// Hide battle forecast modal
function hideBattleForecastModal() {
    const modal = document.getElementById('battleForecastModal');
    if (modal) {
        modal.style.display = 'none';
    }
    pendingBattle = null;
}

// Show battle forecast (used by battle system)
function showBattleForecast(attacker, defender, weapon) {
    // This is called by the battle system - could show a preview
}

// Initialize event listeners
function initializeEventListeners() {
    // Toggle global enemy ranges button
    const toggleGlobalEnemyRangesBtn = document.getElementById('toggleGlobalEnemyRangesBtn');
    if (toggleGlobalEnemyRangesBtn) {
        toggleGlobalEnemyRangesBtn.addEventListener('click', () => {
            globalEnemyRangesActive = !globalEnemyRangesActive;
            
            if (globalEnemyRangesActive) {
                console.log('[TOGGLE] Showing global enemy ranges');
                toggleGlobalEnemyRangesBtn.textContent = 'Hide Enemy Threat';
                toggleGlobalEnemyRangesBtn.classList.add('active');
                
                if (typeof showGlobalEnemyRanges !== 'undefined') {
                    showGlobalEnemyRanges();
                    updateTileOverlays();
                    renderMap();
                }
            } else {
                console.log('[TOGGLE] Hiding global enemy ranges');
                toggleGlobalEnemyRangesBtn.textContent = 'Show Enemy Threat';
                toggleGlobalEnemyRangesBtn.classList.remove('active');
                
                if (typeof clearGlobalEnemyRangeOverlay !== 'undefined') {
                    clearGlobalEnemyRangeOverlay();
                    updateTileOverlays();
                    renderMap();
                }
            }
        });
    }
    
    // End turn button
    const endTurnBtn = document.getElementById('endTurnBtn');
    if (endTurnBtn) {
        endTurnBtn.addEventListener('click', () => {
            if (getCurrentPhase() === PHASES.PLAYER) {
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry('Player phase ended', 'info');
                }
                endPlayerPhase();
            }
        });
    }
    
    // Attack button
    const attackBtn = document.getElementById('attackBtn');
    if (attackBtn) {
        attackBtn.addEventListener('click', () => {
            console.log('[ATTACK_BTN] Attack button clicked');
            const selectedUnit = getSelectedUnit();
            if (!selectedUnit || selectedUnit.acted) {
                console.log('[ATTACK_BTN] No unit selected or unit has acted');
                return;
            }
            
            // Toggle attack mode
            const isAttackMode = selectedUnit.attackMode || false;
            selectedUnit.attackMode = !isAttackMode;
            
            if (selectedUnit.attackMode) {
                console.log('[ATTACK_BTN] Entering attack mode for:', selectedUnit.name);
                // Log attack mode activation
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} enters attack mode`, 'player-action');
                }
                // Transition to ATTACK_MODE state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.ATTACK_MODE, { unit: selectedUnit });
                }
                // Clear movement range and show attack range ONLY from current position
                clearMovementRange();
                clearAttackRange();
                showAttackRangeFromCurrentPosition(selectedUnit);
                attackBtn.classList.add('active');
            } else {
                console.log('[ATTACK_BTN] Exiting attack mode for:', selectedUnit.name);
                // Log attack mode deactivation
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} exits attack mode`, 'player-action');
                }
                // Transition back to UNIT_SELECTED state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: selectedUnit });
                }
                // Show movement range again
                clearAttackRange();
                if (typeof showMovementRange !== 'undefined') {
                    showMovementRange(selectedUnit);
                }
                attackBtn.classList.remove('active');
            }
            renderMap();
        });
    }
    
    // Item button
    const itemBtn = document.getElementById('itemBtn');
    if (itemBtn) {
        itemBtn.addEventListener('click', () => {
            const selectedUnit = getSelectedUnit();
            if (!selectedUnit || selectedUnit.acted) return;
            
            // Show item selection (for now, just show inventory)
            // Could expand to show a dropdown/modal for item selection
            if (selectedUnit.inventory && selectedUnit.inventory.length > 0) {
                const consumables = selectedUnit.inventory.filter(item => item.type === ITEM_TYPES.CONSUMABLE);
                if (consumables.length > 0) {
                    // Auto-use first consumable (could be improved with a selection UI)
                    const firstConsumable = selectedUnit.inventory.findIndex(item => item.type === ITEM_TYPES.CONSUMABLE);
                    if (typeof handleItemUse !== 'undefined') {
                        handleItemUse(selectedUnit, firstConsumable);
                        updateInventory();
                        updateUI();
                    }
                } else {
                    addLogEntry('No usable items in inventory', 'info');
                }
            }
        });
    }
    
    // Cancel button
    const cancelActionBtn = document.getElementById('cancelActionBtn');
    if (cancelActionBtn) {
        cancelActionBtn.addEventListener('click', () => {
            const selectedUnit = getSelectedUnit();
            if (!selectedUnit) return;
            
            // If unit has moved but not acted, undo movement
            if (selectedUnit.moved && !selectedUnit.acted && selectedUnit.originalX !== undefined && selectedUnit.originalY !== undefined) {
                // Restore original position
                const originalX = selectedUnit.originalX;
                const originalY = selectedUnit.originalY;
                
                // Move unit back to original position
                if (typeof moveUnit !== 'undefined') {
                    moveUnit(selectedUnit, originalX, originalY);
                } else {
                    // Fallback: manually update position
                    if (typeof removeUnitFromTile !== 'undefined') {
                        removeUnitFromTile(selectedUnit.x, selectedUnit.y);
                    }
                    selectedUnit.x = originalX;
                    selectedUnit.y = originalY;
                    if (typeof setUnitOnTile !== 'undefined') {
                        setUnitOnTile(originalX, originalY, selectedUnit);
                    }
                }
                
                // Reset movement flag
                selectedUnit.moved = false;
                
                // Clear original position storage
                selectedUnit.originalX = undefined;
                selectedUnit.originalY = undefined;
                
                // Clear attack mode if active
                selectedUnit.attackMode = false;
                const attackBtn = document.getElementById('attackBtn');
                if (attackBtn) {
                    attackBtn.classList.remove('active');
                }
                
                // Transition back to UNIT_SELECTED state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: selectedUnit });
                }
                
                // Clear overlays and show movement range again
                if (typeof clearOverlays !== 'undefined') {
                    clearOverlays();
                }
                if (typeof clearAttackRange !== 'undefined') {
                    clearAttackRange();
                }
                if (typeof clearPathPreview !== 'undefined') {
                    clearPathPreview();
                }
                if (typeof showMovementRange !== 'undefined') {
                    showMovementRange(selectedUnit);
                }
                
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} cancels movement`, 'info');
                }
                
                // Update UI and render
                if (typeof updateUI !== 'undefined') {
                    updateUI();
                }
                renderMap();
                return;
            }
            
            // Exit attack mode if active
            if (selectedUnit.attackMode) {
                selectedUnit.attackMode = false;
                const attackBtn = document.getElementById('attackBtn');
                if (attackBtn) {
                    attackBtn.classList.remove('active');
                }
                
                // Transition back to UNIT_SELECTED state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: selectedUnit });
                }
                
                // Clear attack range and show movement range
                if (typeof clearAttackRange !== 'undefined') {
                    clearAttackRange();
                }
                if (typeof showMovementRange !== 'undefined') {
                    showMovementRange(selectedUnit);
                }
                
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} cancels action`, 'info');
                }
            } else {
                // If not in attack mode, just clear overlays and path preview
                if (typeof clearOverlays !== 'undefined') {
                    clearOverlays();
                }
                if (typeof clearPathPreview !== 'undefined') {
                    clearPathPreview();
                }
            }
            
            renderMap();
        });
    }
    
    // Wait button
    const waitBtn = document.getElementById('waitBtn');
    if (waitBtn) {
        waitBtn.addEventListener('click', () => {
            const selectedUnit = getSelectedUnit();
            console.log('[WAIT] Wait button clicked. Selected unit:', selectedUnit?.name, 'acted:', selectedUnit?.acted);
            if (selectedUnit && !selectedUnit.acted) {
                // Log wait action
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} waits...`, 'player-action');
                }
                
                // Mark unit as acted (turn ended)
                console.log('[WAIT] Marking unit as acted');
                selectedUnit.acted = true;
                
                // Clear hovered unit reference
                console.log('[WAIT] Clearing hoveredUnit');
                hoveredUnit = null;
                
                // Clear all ranges and overlays
                console.log('[WAIT] Clearing overlays');
                clearOverlays();
                clearMovementRange();
                clearAttackRange();
                
                // Deselect unit (this will also clear state machine)
                console.log('[WAIT] Calling deselectUnit()');
                deselectUnit();
                
                // Transition state machine to IDLE (neutral state) - deselectUnit might have done this already
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition && !gameStateMachine.isState(GAME_STATES.IDLE)) {
                    console.log('[WAIT] Transitioning to IDLE state');
                    gameStateMachine.transition(GAME_STATES.IDLE);
                }
                
                // Double-check state machine is cleared
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.getSelectedUnit) {
                    const smUnit = gameStateMachine.getSelectedUnit();
                    console.log('[WAIT] State machine selectedUnit after deselect:', smUnit?.name || 'null');
                    if (smUnit) {
                        console.log('[WAIT] WARNING: State machine still has unit selected! Clearing manually.');
                        gameStateMachine.selectedUnit = null;
                    }
                }
                
                // Update UI and hide action panel
                updateUI();
                
                // Re-render map to clear visual indicators
                console.log('[WAIT] Re-rendering map');
                renderMap();
                
                // Force clear any remaining overlays after render
                console.log('[WAIT] Force clearing overlays after render');
                clearOverlays();
                clearMovementRange();
                clearAttackRange();
                if (typeof updateTileOverlays !== 'undefined') {
                    updateTileOverlays();
                }
                
                showActionPanel(null);
                console.log('[WAIT] Wait complete. Selected unit:', getSelectedUnit());
                
                // Check if all player units have acted
                if (typeof checkPlayerPhaseComplete !== 'undefined') {
                    if (checkPlayerPhaseComplete()) {
                        // All units have acted, end player phase
                        endPlayerPhase();
                    }
                } else if (typeof allPlayerUnitsActed !== 'undefined') {
                    // Fallback: use allPlayerUnitsActed directly
                    if (allPlayerUnitsActed()) {
                        endPlayerPhase();
                    }
                }
                // Otherwise, state machine is in IDLE and user can manually select next unit
            }
        });
    }
    
    // Confirm attack button
    const confirmAttackBtn = document.getElementById('confirmAttackBtn');
    if (confirmAttackBtn) {
        confirmAttackBtn.addEventListener('click', async () => {
            console.log('[ATTACK_MODAL] confirmAttackBtn clicked, pendingBattle:', pendingBattle, 'state:', gameStateMachine.getState());
            if (pendingBattle && pendingBattle.attacker && pendingBattle.defender) {
                // Save references before clearing pendingBattle
                const attacker = pendingBattle.attacker;
                const defender = pendingBattle.defender;
                
                console.log('[ATTACK_MODAL] Starting battle:', attacker.name, 'vs', defender.name);
                
                // Ensure we're in the right state for battle
                const currentState = gameStateMachine.getState();
                if (currentState === GAME_STATES.ANIMATING_ACTION_RESOLUTION) {
                    // Already in animation state, proceed with battle
                } else if (currentState !== GAME_STATES.ATTACKING && currentState !== GAME_STATES.BATTLE) {
                    gameStateMachine.transition(GAME_STATES.ANIMATING_ACTION_RESOLUTION);
                }
                
                // Hide modal and clear pendingBattle
                hideBattleForecastModal();
                
                // Execute battle (skip forecast since we already showed the modal)
                console.log('[ATTACK_MODAL] Calling triggerBattle...');
                await triggerBattle(attacker, defender, true, true);
                console.log('[ATTACK_MODAL] Battle complete');
                
                // Mark attacker as acted (set both flags for compatibility)
                attacker.hasActed = true;
                attacker.acted = true; // Legacy flag
                attacker.moved = true; // Assume they moved if attacking
                
                // Also update defender if they died
                if (defender.currentHP <= 0) {
                    defender.hasActed = true;
                    defender.acted = true;
                }
                
                // Clear attack mode
                attacker.attackMode = false;
                
                // Process action resolution completion
                processActionResolutionComplete(attacker);
            } else {
                console.warn('[ATTACK_MODAL] confirmAttackBtn clicked but no pendingBattle or invalid battle data');
            }
        });
    }
    
    // Cancel attack button
    const cancelAttackBtn = document.getElementById('cancelAttackBtn');
    if (cancelAttackBtn) {
        cancelAttackBtn.addEventListener('click', () => {
            hideBattleForecastModal();
            clearOverlays();
            renderMap();
        });
    }
    
    // Restart button
    const restartBtn = document.getElementById('restartBtn');
    if (restartBtn) {
        restartBtn.addEventListener('click', () => {
            location.reload();
        });
    }
    
    // Zoom and pan handlers
    setupZoomAndPan();
}

// Setup zoom and pan controls
function setupZoomAndPan() {
    const mapContainerElement = document.querySelector('.map-container');
    if (!mapContainerElement) return;
    
    // Mouse wheel zoom - attach to PixiJS canvas if available, otherwise DOM
    const pixiApp = window.pixiApp;
    const zoomTarget = (pixiApp && pixiApp.canvas) ? pixiApp.canvas : mapContainerElement;
    if (!zoomTarget) return;
    
    zoomTarget.addEventListener('wheel', (e) => {
        e.preventDefault();
        
        // Logarithmic zoom: multiply/divide by a factor instead of adding/subtracting
        // This gives natural proportional scaling (10% zoom change is always 10% regardless of current level)
        const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1; // Zoom out: multiply by 0.9, zoom in: multiply by 1.1
        const newZoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, camera.zoom * zoomFactor));
        
        // Zoom towards mouse position
        const rect = (pixiApp && pixiApp.canvas) ? pixiApp.canvas.getBoundingClientRect() : mapContainerElement.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        // Get world coordinates at mouse position before zoom
        const worldBefore = screenToWorld(mouseX, mouseY);
        
        // Update zoom
        camera.zoom = newZoom;
        
        // Get world coordinates at mouse position after zoom
        const worldAfter = screenToWorld(mouseX, mouseY);
        
        // Adjust camera to keep the same world point under the mouse
        camera.x += worldBefore.x - worldAfter.x;
        camera.y += worldBefore.y - worldAfter.y;
        
        updateZoomIndicator();
        
        // Throttle renders during zoom for better performance
        if (!window._renderThrottle) {
            window._renderThrottle = requestAnimationFrame(() => {
                renderMap();
                window._renderThrottle = null;
            });
        }
    }, { passive: false });
    
    // Mouse drag pan - attach to PixiJS canvas if available, otherwise DOM
    const panTarget = (pixiApp && pixiApp.canvas) ? pixiApp.canvas : mapContainerElement;
    if (!panTarget) return;
    
    panTarget.addEventListener('mousedown', (e) => {
        // Only pan with middle mouse button or right mouse button, or if no unit is selected
        if (e.button === 1 || e.button === 2 || !getSelectedUnit()) {
            e.preventDefault();
            isPanning = true;
            panStartX = e.clientX;
            panStartY = e.clientY;
            panStartCameraX = camera.x;
            panStartCameraY = camera.y;
            if (mapContainerElement) {
                mapContainerElement.style.cursor = 'grabbing';
            }
        }
    });
    
    document.addEventListener('mousemove', (e) => {
        if (isPanning) {
            if (!mapContainerElement) return;
            
            const rect = mapContainerElement.getBoundingClientRect();
            const deltaX = (e.clientX - panStartX) / (TILE_SIZE * camera.zoom);
            const deltaY = (e.clientY - panStartY) / (TILE_SIZE * camera.zoom);
            
            camera.x = panStartCameraX - deltaX;
            camera.y = panStartCameraY - deltaY;
            
            renderMap();
        }
    });
    
    document.addEventListener('mouseup', (e) => {
        if (isPanning) {
            isPanning = false;
            if (mapContainerElement) {
                mapContainerElement.style.cursor = '';
            }
        }
    });
    
    // Prevent context menu on right click (for panning)
    const contextMenuTarget = (pixiApp && pixiApp.canvas) ? pixiApp.canvas : mapContainerElement;
    if (contextMenuTarget) {
        contextMenuTarget.addEventListener('contextmenu', (e) => {
            if (!getSelectedUnit()) {
                e.preventDefault();
            }
        });
    }
    
    // Arrow key panning
    const panKeys = {
        'ArrowUp': { x: 0, y: -1 },
        'ArrowDown': { x: 0, y: 1 },
        'ArrowLeft': { x: -1, y: 0 },
        'ArrowRight': { x: 1, y: 0 }
    };
    
    let panKeyState = {};
    
    document.addEventListener('keydown', (e) => {
        if (panKeys[e.key] && !panKeyState[e.key]) {
            panKeyState[e.key] = true;
            const panSpeed = 0.5 / camera.zoom; // Pan faster when zoomed out
            camera.x += panKeys[e.key].x * panSpeed;
            camera.y += panKeys[e.key].y * panSpeed;
            renderMap();
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (panKeys[e.key]) {
            panKeyState[e.key] = false;
        }
    });
    
    // Zoom in/out buttons (optional - can be added to HTML)
    const zoomInBtn = document.getElementById('zoomInBtn');
    if (zoomInBtn) {
        zoomInBtn.addEventListener('click', () => {
            // Logarithmic zoom: multiply by factor (10% increase)
            camera.zoom = Math.min(camera.maxZoom, camera.zoom * 1.1);
            updateZoomIndicator();
            renderMap();
        });
    }
    
    const zoomOutBtn = document.getElementById('zoomOutBtn');
    if (zoomOutBtn) {
        zoomOutBtn.addEventListener('click', () => {
            // Logarithmic zoom: divide by factor (10% decrease)
            camera.zoom = Math.max(camera.minZoom, camera.zoom / 1.1);
            updateZoomIndicator();
            renderMap();
        });
    }
}

// Flag to track if unit is currently moving (prevents range updates during movement)
let isUnitMoving = false;

// Store current path preview for line rendering
let currentPathPreview = null;

// Animate unit movement along a path (PixiJS version)
async function animateUnitMovement(unit, path) {
    if (!path || path.length < 2) {
        // No path or already at destination
        if (path && path.length > 0) {
            const finalTile = path[path.length - 1];
            moveUnit(unit, finalTile.x, finalTile.y);
            updateUnitSprite(unit);
        }
        return Promise.resolve();
    }
    
    // Set flag to prevent range updates during movement
    isUnitMoving = true;
    
    // Get unit sprite
    const unitSpriteContainer = unitSpriteMap.get(unit);
    if (!unitSpriteContainer) {
        // Unit sprite doesn't exist, just move instantly
        moveUnit(unit, path[path.length - 1].x, path[path.length - 1].y);
        renderMap();
        isUnitMoving = false;
        return;
    }
    
    // Animate through each step of the path
    for (let i = 1; i < path.length; i++) {
        const currentTile = path[i - 1];
        const nextTile = path[i];
        
        // Update unit position in data
            moveUnit(unit, nextTile.x, nextTile.y);
        
        // Animate sprite position
        const startX = currentTile.x * TILE_SIZE;
        const startY = currentTile.y * TILE_SIZE;
        const endX = nextTile.x * TILE_SIZE;
        const endY = nextTile.y * TILE_SIZE;
        
        // Use PixiJS ticker for smooth animation
        await new Promise(resolve => {
            const startTime = performance.now();
            const duration = 150; // 150ms per step
            
            const animate = () => {
                const elapsed = performance.now() - startTime;
                const progress = Math.min(elapsed / duration, 1);
                
                // Ease function for smooth animation
                const easeProgress = progress * (2 - progress);
                
                unitSpriteContainer.x = startX + (endX - startX) * easeProgress;
                unitSpriteContainer.y = startY + (endY - startY) * easeProgress;
                
                if (progress < 1) {
                    requestAnimationFrame(animate);
                } else {
                    // Animation complete
                    unitSpriteContainer.x = endX;
                    unitSpriteContainer.y = endY;
                    updateUnitSprite(unit);
                    resolve();
                }
            };
            
            animate();
        });
        
        // Small delay between steps
        if (i < path.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 25));
        }
    }
    
    // Final render to ensure unit is in correct position
    renderMap();
    
    // Clear movement flag - movement complete
    isUnitMoving = false;
}

// Update zoom level indicator
function updateZoomIndicator() {
    const zoomIndicator = document.getElementById('zoomIndicator');
    if (zoomIndicator) {
        const zoomPercent = Math.round(camera.zoom * 100);
        zoomIndicator.textContent = `${zoomPercent}%`;
    }
}

// Start game when page loads
document.addEventListener('DOMContentLoaded', async () => {
    // Initialize state machine phase
    if (typeof gameStateMachine !== 'undefined') {
        gameStateMachine.setPhase(PHASE_STATES.PLAYER_PHASE);
        gameStateMachine.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        // Initialize game state object
        game.state = GAME_STATES.PLAYER_TURN_WAITING_COMMAND;
    }
    
    initializeEventListeners();
    await initializeGame();
});
