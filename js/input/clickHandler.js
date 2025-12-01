import { CONFIG, debugLog } from '../config.js';
import { ActionMenu } from '../actions/actionMenu.js';

export class ClickHandler {
    constructor(scene, gameState, mapSystem, unitManager, rangeCalculator, movementSystem) {
        this.scene = scene;
        this.gameState = gameState;
        this.mapSystem = mapSystem;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.movementSystem = movementSystem;
        this.actionMenu = new ActionMenu(scene, gameState, unitManager, rangeCalculator, movementSystem);
        
        this.setupClickHandling();
        debugLog('ClickHandler initialized');
    }
    
    setupClickHandling() {
        // Make the entire game area clickable
        this.scene.input.on('pointerdown', (pointer) => {
            this.handleClick(pointer);
        });
    }
    
    handleClick(pointer) {
        // Check if action menu is open - if so, check if click is on menu
        if (this.actionMenu.menuElement) {
            const menuRect = this.actionMenu.menuElement.getBoundingClientRect();
            const containerBounds = document.getElementById('game-container').getBoundingClientRect();
            const clickX = pointer.x;
            const clickY = pointer.y;
            
            // Check if click is within menu bounds
            if (clickX >= menuRect.left - containerBounds.left && 
                clickX <= menuRect.right - containerBounds.left &&
                clickY >= menuRect.top - containerBounds.top && 
                clickY <= menuRect.bottom - containerBounds.top) {
                debugLog('Click on action menu, letting menu handle it');
                return;
            }
        }
        
        // Convert pixel coordinates to tile coordinates
        const tileX = Math.floor(pointer.worldX / CONFIG.TILE_DISPLAY_SIZE);
        const tileY = Math.floor(pointer.worldY / CONFIG.TILE_DISPLAY_SIZE);
        
        debugLog(`Click at tile (${tileX}, ${tileY}) in state: ${this.gameState.getState()}`);
        
        const tile = this.mapSystem.getTileAt(tileX, tileY);
        if (!tile) {
            debugLog('Click on invalid tile');
            return;
        }
        
        const unit = this.unitManager.getUnitAt(tileX, tileY);
        
        if (this.gameState.isPlayerTurnWaitingCommand()) {
            this.handleClickWaitingCommand(tileX, tileY, unit);
        } else if (this.gameState.isPlayerActionDefinition()) {
            this.handleClickActionDefinition(tileX, tileY, unit);
        } else if (this.gameState.getState() === CONFIG.STATES.PAIR_UP_SELECTING_TILE) {
            this.handleClickPairUpTileSelection(tileX, tileY, unit);
        }
    }
    
    handleClickWaitingCommand(tileX, tileY, unit) {
        debugLog('Handling click in PLAYER_TURN_WAITING_COMMAND state');
        debugLog(`Current turn: ${this.scene.turnIndicator ? this.scene.turnIndicator.getCurrentTurn() : 'unknown'}`);
        
        if (unit) {
            if (unit.type === CONFIG.UNIT_TYPES.OWNED) {
                // Only allow selection during player turn
                if (this.scene.turnIndicator.getCurrentTurn() !== 'player') {
                    debugLog('Not player turn, cannot select owned unit');
                    return;
                }
                
                // Check if unit is paired - if so, get the front unit
                let selectedUnit = unit;
                if (unit.pairedUnit) {
                    // This is the back unit, get the front unit
                    selectedUnit = this.unitManager.getUnit(unit.pairedUnit);
                    if (!selectedUnit) {
                        selectedUnit = unit; // Fallback
                    }
                    debugLog(`Back unit clicked, using front unit: ${selectedUnit.name}`);
                }
                
                // Check if unit has already acted this turn
                debugLog(`Checking unit ${selectedUnit.name}: hasActed=${selectedUnit.hasActed}, type=${selectedUnit.type}`);
                if (selectedUnit.hasActed) {
                    debugLog(`Unit ${selectedUnit.name} has already acted this turn, cannot select`);
                    return;
                }
                
                // Click on owned unit -> show action menu immediately
                debugLog(`Selected owned unit: ${selectedUnit.name}`);
                // Reset remaining movement when unit is selected (if not already set)
                if (selectedUnit.remainingMovement === undefined) {
                    selectedUnit.remainingMovement = selectedUnit.movement;
                }
                this.gameState.setSelectedUnit(selectedUnit);
                this.gameState.setState(CONFIG.STATES.PLAYER_ACTION_DEFINITION);
                // Recalculate and show ranges for selected unit
                this.scene.updateSelectedUnitRanges();
                // Show action menu with available actions
                this.actionMenu.showInitialMenu(selectedUnit, tileX, tileY);
            } else if (unit.type === CONFIG.UNIT_TYPES.ALLIED) {
                // Allies are AI controlled - no player interaction
                debugLog('Allied units are AI controlled, cannot select');
                return;
            } else if (unit.type === CONFIG.UNIT_TYPES.ENEMY) {
                // Click on enemy unit -> toggle purple attack areas (persistent)
                const rangeViz = this.scene.hoverHandler.rangeVisualization;
                
                if (rangeViz.hasPersistentEnemyAttack(unit.id)) {
                    // Same enemy clicked again -> clear persistent attack range for this enemy
                    debugLog(`Same enemy unit clicked again: ${unit.name}, clearing attack areas`);
                    rangeViz.clearPersistentEnemyAttack(unit.id);
                } else {
                    // Different or no enemy -> show persistent attack range for this enemy
                    debugLog(`Clicked enemy unit: ${unit.name}, showing persistent attack areas`);
                const walkRange = this.rangeCalculator.calculateWalkRange(unit, unit.tileX, unit.tileY);
                const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
                    // Show purple attack areas (persistent) for this enemy
                    rangeViz.showAttackRange(attackRange, CONFIG.UNIT_TYPES.ENEMY, true, unit.id);
                }
            }
            // Click on allied unit -> nothing
        }
        // Click on empty tile -> nothing
    }
    
    handleClickActionDefinition(tileX, tileY, unit) {
        debugLog('Handling click in PLAYER_ACTION_DEFINITION state');
        
        const selectedUnit = this.gameState.getSelectedUnit();
        if (!selectedUnit) {
            debugLog('No unit selected, returning to waiting command');
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            return;
        }
        
        // Check if unit has already acted (e.g., after attacking)
        if (selectedUnit.hasActed) {
            debugLog(`Unit ${selectedUnit.name} has already acted, cannot perform more actions`);
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
            return;
        }
        
        // Calculate range for selected unit
        const walkRange = this.rangeCalculator.calculateWalkRange(
            selectedUnit,
            selectedUnit.tileX,
            selectedUnit.tileY
        );
        const attackRange = this.rangeCalculator.calculateAttackRange(selectedUnit, walkRange);
        const inRange = this.rangeCalculator.isInRange(tileX, tileY, walkRange);
        
        if (unit) {
            if (unit.type === CONFIG.UNIT_TYPES.OWNED) {
                // Click on different owned unit
                if (unit.id !== selectedUnit.id) {
                    if (inRange) {
                        // Show action menu
                        debugLog(`Showing action menu for owned unit: ${unit.name}`);
                        this.actionMenu.showMenu(selectedUnit, unit, tileX, tileY);
                    } else {
                        // Out of range -> return to waiting command
                        debugLog('Unit out of range, returning to waiting command');
                        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
                        this.gameState.setSelectedUnit(null);
                    }
                } else {
                    // Same unit -> show action menu with Wait option
                    debugLog('Clicked same unit, showing action menu');
                    this.actionMenu.showMenuForSelf(selectedUnit, tileX, tileY);
                }
            } else if (unit.type === CONFIG.UNIT_TYPES.ALLIED) {
                // Click on allied unit
                if (inRange) {
                    debugLog(`Showing action menu for allied unit: ${unit.name}`);
                    this.actionMenu.showMenu(selectedUnit, unit, tileX, tileY);
                } else {
                    debugLog('Allied unit out of range, returning to waiting command');
                    this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
                    this.gameState.setSelectedUnit(null);
                }
            } else if (unit.type === CONFIG.UNIT_TYPES.ENEMY) {
                // Click on enemy unit
                if (inRange || this.rangeCalculator.isInRange(tileX, tileY, attackRange)) {
                    debugLog(`Showing attack menu for enemy unit: ${unit.name}`);
                    this.actionMenu.showAttackMenu(selectedUnit, unit, tileX, tileY);
                } else {
                    debugLog('Enemy unit out of range, returning to waiting command');
                    this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
                    this.gameState.setSelectedUnit(null);
                }
            }
        } else {
            // Click on empty tile
            if (inRange) {
                // Move unit
                debugLog(`Moving unit to (${tileX}, ${tileY})`);
                this.movementSystem.moveUnitTo(selectedUnit, tileX, tileY);
            } else {
                debugLog('Tile out of range, returning to waiting command');
                this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
                this.gameState.setSelectedUnit(null);
            }
        }
    }
    
    handleClickPairUpTileSelection(tileX, tileY, unit) {
        debugLog(`Handling click in PAIR_UP_SELECTING_TILE state at (${tileX}, ${tileY})`);
        
        const pairUpData = this.gameState.pairUpData;
        if (!pairUpData) {
            debugLog('No pair up data, canceling');
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
            this.scene.hoverHandler.rangeVisualization.clear();
            return;
        }
        
        const { unit1, unit2 } = pairUpData;
        
        // Check if clicked tile is valid for pair up
        const validTiles = this.actionMenu.findValidPairUpTiles(unit1, unit2);
        const isValidTile = validTiles.some(t => t.x === tileX && t.y === tileY);
        
        if (isValidTile) {
            // Execute pair up at selected tile
            debugLog(`Valid tile selected for pair up: (${tileX}, ${tileY})`);
            this.actionMenu.executePairUp(unit1, unit2, tileX, tileY);
        } else {
            debugLog(`Invalid tile for pair up: (${tileX}, ${tileY})`);
            // Cancel pair up
            this.gameState.pairUpData = null;
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
            this.scene.hoverHandler.rangeVisualization.clear();
        }
    }
}

