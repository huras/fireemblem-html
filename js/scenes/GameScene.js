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
        this.turnIndicator = new TurnIndicator();
        this.mapSystem = new MapSystem(this);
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
                this.hoverHandler.rangeVisualization.clear();
            }
        };
        
        // Check for turn end
        this.checkTurnEnd();
        
        // Set up camera to follow map
        this.cameras.main.setBounds(
            -1000,
            -1000,
            2000,
            2000
        );
        
        // Center camera on initial units
        const ownedUnits = this.unitManager.getOwnedUnits();
        if (ownedUnits.length > 0) {
            const firstUnit = ownedUnits[0];
            const centerX = firstUnit.tileX * CONFIG.TILE_DISPLAY_SIZE;
            const centerY = firstUnit.tileY * CONFIG.TILE_DISPLAY_SIZE;
            this.cameras.main.centerOn(centerX, centerY);
        }
        
        debugLog('GameScene initialized');
    }

    update() {
        // Ranges are only recalculated when needed, not every frame
    }
    
    checkTurnEnd() {
        // Check if all player units have acted
        const ownedUnits = this.unitManager.getOwnedUnits();
        const allActed = ownedUnits.every(unit => unit.hasActed);
        
        if (allActed && ownedUnits.length > 0 && this.turnIndicator.getCurrentTurn() === 'player') {
            debugLog('All player units have acted, switching to enemy turn');
            this.endPlayerTurn();
        }
        
        // Check if all enemy units have acted
        const enemyUnits = this.unitManager.getEnemyUnits();
        const allEnemiesActed = enemyUnits.every(unit => unit.hasActed);
        
        if (allEnemiesActed && enemyUnits.length > 0 && this.turnIndicator.getCurrentTurn() === 'enemy') {
            debugLog('All enemy units have acted, switching to player turn');
            this.endEnemyTurn();
        }
    }
    
    endPlayerTurn() {
        this.turnIndicator.setEnemyTurn();
        // Start enemy turn - restore enemy units
        this.startEnemyTurn();
        // Process AI turn
        this.time.delayedCall(500, () => {
            this.processAITurn();
        });
    }
    
    endEnemyTurn() {
        this.turnIndicator.setPlayerTurn();
        // Reset all player units - restore visual state and allow them to act again
        const ownedUnits = this.unitManager.getOwnedUnits();
        for (const unit of ownedUnits) {
            unit.hasActed = false;
            unit.remainingMovement = unit.movement;
            // Restore visual state (remove gray out, restore opacity)
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
        }
        debugLog('Player turn started - all player units restored');
    }
    
    startEnemyTurn() {
        // Reset all enemy units - restore visual state and allow them to act again
        const enemyUnits = this.unitManager.getEnemyUnits();
        for (const unit of enemyUnits) {
            unit.hasActed = false;
            unit.remainingMovement = unit.movement;
            // Restore visual state (remove gray out, restore opacity)
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
        }
        debugLog('Enemy turn started - all enemy units restored');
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

