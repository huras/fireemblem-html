import { CONFIG, debugLog } from '../config.js';
import { MapSystem } from '../map/mapSystem.js';
import { UnitManager } from '../units/unitManager.js';
import { GameStateManager } from '../gameState.js';
import { RangeCalculator } from '../actions/rangeCalculator.js';
import { MovementSystem } from '../actions/movement.js';
import { ClickHandler } from '../input/clickHandler.js';
import { HoverHandler } from '../input/hoverHandler.js';
import { AIManager } from '../ai/aiManager.js';
import { TurnIndicator } from '../ui/turnIndicator.js';

export class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
        debugLog('GameScene constructor');
    }

    preload() {
        debugLog('GameScene preload() called');
        
        // Load map tileset as a spritesheet
        // The tileset is 80x16 with 5 tiles of 16x16 each in a row
        this.load.spritesheet('map-tileset', 'map-tileset.png', {
            frameWidth: 16,
            frameHeight: 16,
            spacing: 0,
            margin: 0
        });
    }
    
    create() {
        debugLog('GameScene create() called');
        
        // Patch input manager to catch hitAreaCallback errors
        const originalHitTestPointer = this.input.hitTestPointer.bind(this.input);
        this.input.hitTestPointer = (pointer, gameObjects, camera, output) => {
            try {
                return originalHitTestPointer(pointer, gameObjects, camera, output);
            } catch (e) {
                if (e.message && e.message.includes('hitAreaCallback')) {
                    debugLog('Caught hitAreaCallback error, returning empty array');
                    return [];
                }
                throw e;
            }
        };
        
        // Set background color
        this.cameras.main.setBackgroundColor(0x2d2d2d);
        
        // Initialize game systems
        this.gameState = new GameStateManager(this);
        this.mapSystem = new MapSystem(this);
        this.turnIndicator = new TurnIndicator(this);
        this.unitManager = new UnitManager(this);
        
        // Store references for easy access
        this.mapSystem.scene = this;
        this.unitManager.scene = this;
        
        // Initialize map tileset rendering
        // Texture should be loaded from preload()
        const texture = this.textures.get('map-tileset');
        if (texture) {
            debugLog('Map tileset texture found, initializing renderer');
            this.mapSystem.tileRenderer.initialize(texture);
            // Generate board after a small delay to ensure everything is ready
            this.time.delayedCall(50, () => {
                this.mapSystem.generateInitialBoard();
                // Re-render units after map is generated to ensure they're on top
                this.time.delayedCall(10, () => {
                    debugLog('Re-rendering units after map generation');
                    const allUnits = this.unitManager.getAllUnits();
                    for (const unit of allUnits) {
                        this.unitManager.unitRenderer.renderUnit(unit);
                    }
                });
            });
        } else {
            debugLog('ERROR: Map tileset texture not found!');
        }
        
        // Initialize range calculator and movement system
        this.rangeCalculator = new RangeCalculator(this.mapSystem, this.unitManager);
        this.movementSystem = new MovementSystem(this, this.mapSystem, this.unitManager, this.rangeCalculator);
        
        // Store references
        this.movementSystem.scene = this;
        this.movementSystem.gameState = this.gameState;
        
        // Initialize input handlers
        this.clickHandler = new ClickHandler(
            this,
            this.gameState,
            this.mapSystem,
            this.unitManager,
            this.rangeCalculator,
            this.movementSystem
        );
        
        this.hoverHandler = new HoverHandler(
            this,
            this.gameState,
            this.mapSystem,
            this.unitManager,
            this.rangeCalculator
        );
        
        // Store references for tooltip access
        this.hoverHandler.tooltip.scene = this;
        this.hoverHandler.tooltip.scene.mapSystem = this.mapSystem;
        
        // Initialize AI manager
        this.aiManager = new AIManager(
            this,
            this.unitManager,
            this.rangeCalculator,
            this.movementSystem,
            this.mapSystem
        );
        
        // Update selected unit ranges when state changes to Action Definition
        this.gameState.onStateChange = () => {
            if (this.gameState.isPlayerActionDefinition()) {
                this.updateSelectedUnitRanges();
            } else {
                // Clear ranges when leaving Action Definition state
                // (Action handlers will also clear ranges explicitly, but this ensures cleanup)
                this.hoverHandler.rangeVisualization.clear();
            }
            // Update units remaining count
            if (this.turnIndicator) {
                this.turnIndicator.updateUnitsRemaining();
            }
        };
        
        // Ensure player units start in correct state
        const ownedUnits = this.unitManager.getOwnedUnits();
        for (const unit of ownedUnits) {
            if (unit.hasActed === undefined) {
                unit.hasActed = false;
            }
            if (unit.remainingMovement === undefined) {
                unit.remainingMovement = unit.movement;
            }
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
        }
        
        // Initialize turn indicator for first player turn
        this.turnIndicator.setPlayerTurn();
        
        // Check for turn end
        this.checkTurnEnd();
        
        // Set up camera to follow map
        this.cameras.main.setBounds(
            -1000,
            -1000,
            2000,
            2000
        );
        
        // Center camera on initial units (reuse ownedUnits from above)
        if (ownedUnits.length > 0) {
            const firstUnit = ownedUnits[0];
            const centerX = firstUnit.tileX * CONFIG.TILE_DISPLAY_SIZE;
            const centerY = firstUnit.tileY * CONFIG.TILE_DISPLAY_SIZE;
            this.cameras.main.centerOn(centerX, centerY);
        }
        
        // Initialize grid graphics
        this.gridGraphics = this.add.graphics();
        this.gridGraphics.setDepth(1); // Above tiles, below units
        // Ensure grid graphics uses world coordinates
        this.gridGraphics.setScrollFactor(1, 1);
        
        // Set up grid toggle checkbox
        this.setupGridToggle();
        
        // Draw initial grid
        this.updateGrid();
        
        debugLog('GameScene initialized');
    }
    
    setupGridToggle() {
        const gridToggle = document.getElementById('grid-toggle');
        if (gridToggle) {
            gridToggle.checked = CONFIG.SHOW_GRID;
            gridToggle.addEventListener('change', (e) => {
                CONFIG.SHOW_GRID = e.target.checked;
                this.updateGrid();
                debugLog(`Grid visibility: ${CONFIG.SHOW_GRID}`);
            });
        }
    }
    
    updateGrid() {
        if (!this.gridGraphics) {
            return;
        }
        
        this.gridGraphics.clear();
        
        if (!CONFIG.SHOW_GRID) {
            return;
        }
        
        // Get camera world view bounds (this gives us the actual visible world area)
        const camera = this.cameras.main;
        const cameraWorldView = camera.worldView;
        
        // Calculate visible world bounds with padding
        const padding = CONFIG.TILE_DISPLAY_SIZE * 2; // Extra padding to ensure grid extends beyond view
        const worldLeft = cameraWorldView.x - padding;
        const worldRight = cameraWorldView.x + cameraWorldView.width + padding;
        const worldTop = cameraWorldView.y - padding;
        const worldBottom = cameraWorldView.y + cameraWorldView.height + padding;
        
        // Calculate tile bounds (convert world coordinates to tile coordinates)
        const startTileX = Math.floor(worldLeft / CONFIG.TILE_DISPLAY_SIZE);
        const endTileX = Math.ceil(worldRight / CONFIG.TILE_DISPLAY_SIZE);
        const startTileY = Math.floor(worldTop / CONFIG.TILE_DISPLAY_SIZE);
        const endTileY = Math.ceil(worldBottom / CONFIG.TILE_DISPLAY_SIZE);
        
        // Draw grid lines
        this.gridGraphics.lineStyle(1, 0xFFFFFF, 0.5);
        
        // Calculate pixel bounds for grid lines
        const startPixelX = startTileX * CONFIG.TILE_DISPLAY_SIZE;
        const endPixelX = endTileX * CONFIG.TILE_DISPLAY_SIZE;
        const startPixelY = startTileY * CONFIG.TILE_DISPLAY_SIZE;
        const endPixelY = endTileY * CONFIG.TILE_DISPLAY_SIZE;
        
        // Draw vertical lines (at tile boundaries)
        for (let x = startTileX; x <= endTileX; x++) {
            const pixelX = x * CONFIG.TILE_DISPLAY_SIZE;
            this.gridGraphics.moveTo(pixelX, startPixelY);
            this.gridGraphics.lineTo(pixelX, endPixelY);
        }
        
        // Draw horizontal lines (at tile boundaries)
        for (let y = startTileY; y <= endTileY; y++) {
            const pixelY = y * CONFIG.TILE_DISPLAY_SIZE;
            this.gridGraphics.moveTo(startPixelX, pixelY);
            this.gridGraphics.lineTo(endPixelX, pixelY);
        }
        
        this.gridGraphics.strokePath();
    }

    update() {
        // Ranges are only recalculated when needed, not every frame
        
        // Update grid if camera moved (only if grid is visible)
        if (CONFIG.SHOW_GRID && this.gridGraphics) {
            // Always update grid to ensure it covers the visible area
            // (This is cheap since we only draw visible tiles)
            this.updateGrid();
        }
    }
    
    checkTurnEnd() {
        const currentTurn = this.turnIndicator.getCurrentTurn();
        
        // Check if all player units have acted
        if (currentTurn === 'player') {
            const ownedUnits = this.unitManager.getOwnedUnits();
            
            // If no player units exist, skip player turn
            if (ownedUnits.length === 0) {
                debugLog('No player units exist, skipping player turn');
                this.endPlayerTurn();
                return;
            }
            
            const allActed = ownedUnits.every(unit => unit.hasActed);
            
            if (allActed && ownedUnits.length > 0) {
                debugLog('All player units have acted, switching to ally turn');
                this.endPlayerTurn();
            }
        }
        
        // Check if all ally units have acted
        if (currentTurn === 'ally') {
            const alliedUnits = this.unitManager.getAlliedUnits();
            
            // If no ally units exist, skip ally turn
            if (alliedUnits.length === 0) {
                debugLog('No ally units exist, skipping ally turn');
                this.endAllyTurn();
                return;
            }
            
            const allActed = alliedUnits.every(unit => unit.hasActed);
            
            if (allActed && alliedUnits.length > 0) {
                debugLog('All ally units have acted, switching to enemy turn');
                this.endAllyTurn();
            }
        }
        
        // Check if all enemy units have acted
        if (currentTurn === 'enemy') {
            const enemyUnits = this.unitManager.getEnemyUnits();
            
            // If no enemy units exist, skip enemy turn
            if (enemyUnits.length === 0) {
                debugLog('No enemy units exist, skipping enemy turn');
                this.endEnemyTurn();
                return;
            }
            
            const allEnemiesActed = enemyUnits.every(unit => unit.hasActed);
            
            if (allEnemiesActed && enemyUnits.length > 0) {
                debugLog('All enemy units have acted, switching to player turn');
                this.endEnemyTurn();
            }
        }
    }
    
    endPlayerTurn() {
        // Clear action menu
        if (this.clickHandler && this.clickHandler.actionMenu) {
            this.clickHandler.actionMenu.hide();
        }
        
        // Refresh all player units - reset their turn for next cycle
        const ownedUnits = this.unitManager.getOwnedUnits();
        debugLog(`Refreshing ${ownedUnits.length} player units at end of player turn`);
        for (const unit of ownedUnits) {
            unit.hasActed = false;
            unit.remainingMovement = unit.movement;
            // Restore visual state (remove gray out, restore opacity)
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
            debugLog(`Refreshed unit ${unit.name}: hasActed=${unit.hasActed}, remainingMovement=${unit.remainingMovement}`);
        }
        
        // Check if ally units exist before switching
        const alliedUnits = this.unitManager.getAlliedUnits();
        if (alliedUnits.length === 0) {
            debugLog('No ally units exist, skipping to enemy turn');
            this.endAllyTurn();
            return;
        }
        
        this.turnIndicator.setAllyTurn();
        // Start ally turn - restore ally units
        this.startAllyTurn();
    }
    
    endAllyTurn() {
        // Clear action menu
        if (this.clickHandler && this.clickHandler.actionMenu) {
            this.clickHandler.actionMenu.hide();
        }
        
        // Refresh all ally units - reset their turn for next cycle
        const alliedUnits = this.unitManager.getAlliedUnits();
        debugLog(`Refreshing ${alliedUnits.length} ally units at end of ally turn`);
        for (const unit of alliedUnits) {
            unit.hasActed = false;
            unit.remainingMovement = unit.movement;
            // Restore visual state (remove gray out, restore opacity)
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
            debugLog(`Refreshed unit ${unit.name}: hasActed=${unit.hasActed}, remainingMovement=${unit.remainingMovement}`);
        }
        
        // Check if enemy units exist before switching
        const enemyUnits = this.unitManager.getEnemyUnits();
        if (enemyUnits.length === 0) {
            debugLog('No enemy units exist, skipping to player turn');
            this.endEnemyTurn();
            return;
        }
        
        this.turnIndicator.setEnemyTurn();
        // Start enemy turn - restore enemy units
        this.startEnemyTurn();
        // Process AI turn
        this.time.delayedCall(500, () => {
            this.processAITurn();
        });
    }
    
    startAllyTurn() {
        // Ally units should already be refreshed from endAllyTurn(), but ensure they're ready
        const alliedUnits = this.unitManager.getAlliedUnits();
        debugLog('Ally turn started - ensuring all ally units are ready');
        for (const unit of alliedUnits) {
            if (unit.hasActed) {
                debugLog(`Unit ${unit.name} still marked as acted, refreshing`);
                unit.hasActed = false;
                unit.remainingMovement = unit.movement;
                this.unitManager.unitRenderer.updateUnitVisualState(unit);
            }
        }
        
        // Reset game state to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Process AI for allies
        this.time.delayedCall(500, () => {
            this.processAllyAITurn();
        });
    }
    
    processAllyAITurn() {
        debugLog('Processing ally AI turn...');
        
        // Check if there are any ally units left to act
        const alliedUnits = this.unitManager.getAlliedUnits();
        const unitsToAct = alliedUnits.filter(unit => !unit.hasActed && !this.movementSystem.movingUnits.has(unit.id));
        
        if (unitsToAct.length === 0) {
            debugLog('All ally units have acted, ending ally turn');
            this.endAllyTurn();
            return;
        }
        
        // Process first ally unit
        if (this.aiManager.processAllyAITurn()) {
            // Continue processing after a delay
            this.time.delayedCall(1000, () => {
                this.checkTurnEnd();
                // If still ally turn and there are units to act, continue
                if (this.turnIndicator.getCurrentTurn() === 'ally') {
                    const unitsToAct = alliedUnits.filter(unit => !unit.hasActed);
                    if (unitsToAct.length > 0) {
                        this.processAllyAITurn();
                    } else {
                        // All ally units have acted, end turn
                        this.endAllyTurn();
                    }
                }
            });
        } else {
            // No more AI actions, check if all allies have acted
            this.time.delayedCall(100, () => {
                this.checkTurnEnd();
                // If all allies have acted, end turn
                if (this.turnIndicator.getCurrentTurn() === 'ally') {
                    const unitsToAct = alliedUnits.filter(unit => !unit.hasActed);
                    if (unitsToAct.length === 0) {
                        this.endAllyTurn();
                    }
                }
            });
        }
    }
    
    endEnemyTurn() {
        debugLog('Ending enemy turn, switching to player turn');
        
        // Clear action menu
        if (this.clickHandler && this.clickHandler.actionMenu) {
            this.clickHandler.actionMenu.hide();
        }
        
        // Refresh all enemy units - reset their turn for next cycle
        const enemyUnits = this.unitManager.getEnemyUnits();
        debugLog(`Refreshing ${enemyUnits.length} enemy units at end of enemy turn`);
        for (const unit of enemyUnits) {
            unit.hasActed = false;
            unit.remainingMovement = unit.movement;
            // Restore visual state (remove gray out, restore opacity)
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
            debugLog(`Refreshed unit ${unit.name}: hasActed=${unit.hasActed}, remainingMovement=${unit.remainingMovement}`);
        }
        
        // Check if player units exist before switching
        const ownedUnits = this.unitManager.getOwnedUnits();
        if (ownedUnits.length === 0) {
            debugLog('No player units exist, skipping to ally turn');
            this.endPlayerTurn();
            return;
        }
        
        this.turnIndicator.setPlayerTurn();
        
        // Reset game state to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Player units should already be refreshed from endPlayerTurn(), but ensure they're ready
        debugLog(`Ensuring ${ownedUnits.length} player units are ready for their turn`);
        for (const unit of ownedUnits) {
            if (unit.hasActed) {
                debugLog(`Unit ${unit.name} still marked as acted, refreshing`);
                unit.hasActed = false;
                unit.remainingMovement = unit.movement;
                this.unitManager.unitRenderer.updateUnitVisualState(unit);
            }
        }
        debugLog('Player turn started - all player units ready');
    }
    
    startEnemyTurn() {
        // Enemy units should already be refreshed from endAllyTurn(), but ensure they're ready
        const enemyUnits = this.unitManager.getEnemyUnits();
        debugLog('Enemy turn started - ensuring all enemy units are ready');
        for (const unit of enemyUnits) {
            if (unit.hasActed) {
                debugLog(`Unit ${unit.name} still marked as acted, refreshing`);
                unit.hasActed = false;
                unit.remainingMovement = unit.movement;
                this.unitManager.unitRenderer.updateUnitVisualState(unit);
            }
        }
    }
    
    processAITurn() {
        if (this.aiManager.processAITurn()) {
            // Continue processing AI turns after a delay
            this.time.delayedCall(1000, () => {
                this.checkTurnEnd();
                // If still enemy turn and there are units to act, continue
                if (this.turnIndicator.getCurrentTurn() === 'enemy') {
                    const enemyUnits = this.unitManager.getEnemyUnits();
                    const unitsToAct = enemyUnits.filter(unit => !unit.hasActed);
                    if (unitsToAct.length > 0) {
                        this.processAITurn();
                    } else {
                        // All enemy units have acted, end turn
                        this.endEnemyTurn();
                    }
                }
            });
        } else {
            // No more AI actions, check if all enemies have acted
            this.time.delayedCall(100, () => {
                this.checkTurnEnd();
                // If all enemies have acted, end enemy turn
                if (this.turnIndicator.getCurrentTurn() === 'enemy') {
                    const enemyUnits = this.unitManager.getEnemyUnits();
                    const allEnemiesActed = enemyUnits.every(unit => unit.hasActed);
                    if (allEnemiesActed && enemyUnits.length > 0) {
                        this.endEnemyTurn();
                    }
                }
            });
        }
    }
    
    updateSelectedUnitRanges() {
        const selectedUnit = this.gameState.getSelectedUnit();
        if (selectedUnit && this.gameState.isPlayerActionDefinition()) {
            // Only recalculate if unit position or remaining movement changed
            const cacheKey = `${selectedUnit.id}_${selectedUnit.tileX}_${selectedUnit.tileY}_${selectedUnit.remainingMovement}`;
            
            // Check if we need to recalculate
            if (!this._lastRangeCacheKey || this._lastRangeCacheKey !== cacheKey) {
                debugLog(`Recalculating ranges for ${selectedUnit.name} (cache key: ${cacheKey})`);
                
                // Clear previous ranges
                this.hoverHandler.rangeVisualization.clear();
                
                // Calculate ranges with remaining movement
                const walkRange = this.rangeCalculator.calculateWalkRange(
                    selectedUnit,
                    selectedUnit.tileX,
                    selectedUnit.tileY
                );
                const attackRange = this.rangeCalculator.calculateAttackRange(selectedUnit, walkRange);
                this.hoverHandler.rangeVisualization.showCombinedRange(walkRange, attackRange, CONFIG.UNIT_TYPES.OWNED);
                
                // Cache the key
                this._lastRangeCacheKey = cacheKey;
            }
        } else {
            // Clear cache when no unit selected or not in Action Definition
            this._lastRangeCacheKey = null;
        }
    }
}

