import { CONFIG, debugLog } from '../config.js';
import { CombatSystem } from '../combat/combatSystem.js';
import { TradeModal } from '../ui/tradeModal.js';
import { CombatModal } from '../ui/combatModal.js';
import { UIManager } from '../ui/uiManager.js';

export class ActionMenu {
    constructor(scene, gameState, unitManager, rangeCalculator, movementSystem) {
        this.scene = scene;
        this.gameState = gameState;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.movementSystem = movementSystem;
        this.combatSystem = new CombatSystem();
        this.tradeModal = new TradeModal(scene, unitManager);
        this.uiManager = new UIManager(scene);
        this.menuElement = null;
        debugLog('ActionMenu initialized');
    }
    
    showMenu(selectedUnit, targetUnit, tileX, tileY) {
        debugLog(`Showing action menu for ${selectedUnit.name} -> ${targetUnit.name}`);
        
        this.hide();
        
        // Convert tile coordinates to screen coordinates
        const screenPos = this.uiManager.tileToScreen(tileX, tileY);
        const offsetX = 10;
        const offsetY = 10;
        
        const options = [];
        
        if (targetUnit.type === CONFIG.UNIT_TYPES.OWNED || targetUnit.type === CONFIG.UNIT_TYPES.ALLIED) {
            // Find all units that can be traded with from current position
            const tradeableUnits = this.findTradeableUnits(selectedUnit, tileX, tileY);
            tradeableUnits.forEach(unit => {
                options.push({ 
                    text: `Trade (${unit.name})`, 
                    action: () => this.handleTrade(selectedUnit, unit, unit.tileX, unit.tileY) 
                });
            });
            
            // Find all units that can be paired with
            const pairUpUnits = this.findPairUpUnits(selectedUnit, tileX, tileY);
            pairUpUnits.forEach(unit => {
                options.push({ 
                    text: `Pair Up (${unit.name})`, 
                    action: () => this.handlePairUp(selectedUnit, unit, unit.tileX, unit.tileY) 
                });
            });
            
            // Find all units that can be switched with
            const switchUnits = this.findSwitchUnits(selectedUnit, tileX, tileY);
            switchUnits.forEach(unit => {
                options.push({ 
                    text: `Switch (${unit.name})`, 
                    action: () => this.handleSwitch(selectedUnit, unit) 
                });
            });
            
            // Talk
            options.push({ text: 'Talk', action: () => this.handleTalk(selectedUnit, targetUnit) });
        } else if (targetUnit.type === CONFIG.UNIT_TYPES.ENEMY) {
            // Attack
            options.push({ text: 'Attack', action: () => this.handleAttack(selectedUnit, targetUnit, tileX, tileY) });
            
            // Talk (some enemies can be talked to)
            options.push({ text: 'Talk', action: () => this.handleTalk(selectedUnit, targetUnit) });
        }
        
        // Cancel
        options.push({ text: 'Cancel', action: () => this.handleCancel() });
        
        // Create HTML menu element
        this.menuElement = document.createElement('div');
        this.menuElement.className = 'ui-action-menu';
        
        options.forEach((option) => {
            const button = document.createElement('button');
            button.textContent = option.text;
            button.onclick = () => {
                debugLog(`Action menu option clicked: ${option.text}`);
                option.action();
            };
            this.menuElement.appendChild(button);
        });
        
        // Position relative to game container
        this.menuElement.style.left = (screenPos.x + CONFIG.TILE_DISPLAY_SIZE + offsetX) + 'px';
        this.menuElement.style.top = (screenPos.y + offsetY) + 'px';
        
        document.getElementById('game-container').appendChild(this.menuElement);
    }
    
    findTradeableUnits(selectedUnit, targetTileX, targetTileY) {
        const walkRange = this.rangeCalculator.calculateWalkRange(selectedUnit, selectedUnit.tileX, selectedUnit.tileY);
        const units = [];
        
        // Check all owned/allied units adjacent to target tile
        const allUnits = this.unitManager.getAllUnits();
        for (const unit of allUnits) {
            if (unit.id === selectedUnit.id) continue;
            if (unit.type !== CONFIG.UNIT_TYPES.OWNED && unit.type !== CONFIG.UNIT_TYPES.ALLIED) continue;
            
            // Check if unit is adjacent to target tile
            if (this.rangeCalculator.isAdjacent(unit.tileX, unit.tileY, targetTileX, targetTileY)) {
                // Check if we can reach a position adjacent to this unit
                const closestPos = this.rangeCalculator.findClosestValidPosition(
                    unit.tileX, 
                    unit.tileY, 
                    selectedUnit
                );
                if (closestPos && this.rangeCalculator.isInRange(closestPos.x, closestPos.y, walkRange)) {
                    units.push(unit);
                }
            }
        }
        
        return units;
    }
    
    findPairUpUnits(selectedUnit, targetTileX, targetTileY) {
        const walkRange = this.rangeCalculator.calculateWalkRange(selectedUnit, selectedUnit.tileX, selectedUnit.tileY);
        const units = [];
        
        // Check all owned/allied units adjacent to target tile that aren't paired
        const allUnits = this.unitManager.getAllUnits();
        for (const unit of allUnits) {
            if (unit.id === selectedUnit.id) continue;
            if (unit.type !== CONFIG.UNIT_TYPES.OWNED && unit.type !== CONFIG.UNIT_TYPES.ALLIED) continue;
            if (selectedUnit.pairedWith || unit.pairedWith) continue; // Already paired
            
            // Check if unit is adjacent to target tile
            if (this.rangeCalculator.isAdjacent(unit.tileX, unit.tileY, targetTileX, targetTileY)) {
                // Check if we can reach a position adjacent to this unit
                const closestPos = this.rangeCalculator.findClosestValidPosition(
                    unit.tileX, 
                    unit.tileY, 
                    selectedUnit
                );
                if (closestPos && this.rangeCalculator.isInRange(closestPos.x, closestPos.y, walkRange)) {
                    units.push(unit);
                }
            }
        }
        
        return units;
    }
    
    findSwitchUnits(selectedUnit, targetTileX, targetTileY) {
        const walkRange = this.rangeCalculator.calculateWalkRange(selectedUnit, selectedUnit.tileX, selectedUnit.tileY);
        const units = [];
        
        // Check all units adjacent to target tile that are paired with selected unit or vice versa
        const allUnits = this.unitManager.getAllUnits();
        for (const unit of allUnits) {
            if (unit.id === selectedUnit.id) continue;
            if (unit.type !== CONFIG.UNIT_TYPES.OWNED && unit.type !== CONFIG.UNIT_TYPES.ALLIED) continue;
            
            // Check if either unit is paired with the other
            const isPaired = (selectedUnit.pairedWith === unit.id) || (unit.pairedWith === selectedUnit.id);
            if (!isPaired) continue;
            
            // Check if unit is adjacent to target tile
            if (this.rangeCalculator.isAdjacent(unit.tileX, unit.tileY, targetTileX, targetTileY)) {
                // Check if we can reach a position adjacent to this unit
                const closestPos = this.rangeCalculator.findClosestValidPosition(
                    unit.tileX, 
                    unit.tileY, 
                    selectedUnit
                );
                if (closestPos && this.rangeCalculator.isInRange(closestPos.x, closestPos.y, walkRange)) {
                    units.push(unit);
                }
            }
        }
        
        return units;
    }
    
    showAttackMenu(selectedUnit, targetUnit, tileX, tileY) {
        debugLog(`Showing attack menu for ${selectedUnit.name} -> ${targetUnit.name}`);
        
        // Check if in range
        const walkRange = this.rangeCalculator.calculateWalkRange(
            selectedUnit,
            selectedUnit.tileX,
            selectedUnit.tileY
        );
        const attackRange = this.rangeCalculator.calculateAttackRange(selectedUnit, walkRange);
        const inAttackRange = this.rangeCalculator.isInRange(tileX, tileY, attackRange);
        
        if (!inAttackRange) {
            // Need to move closer
            debugLog('Not in attack range, moving closer');
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, showing combat preview');
                    this.showCombatPreview(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for attack');
            }
            return;
        }
        
        this.showCombatPreview(selectedUnit, targetUnit);
    }
    
    showCombatPreview(selectedUnit, targetUnit) {
        debugLog(`Showing combat preview: ${selectedUnit.name} vs ${targetUnit.name}`);
        
        // Calculate combat prediction
        const prediction = this.combatSystem.calculateCombat(selectedUnit, targetUnit);
        
        // Calculate hit rates for display
        const attackerWeapon = selectedUnit.inventory[0];
        const defenderWeapon = targetUnit.inventory[0];
        
        // Create enhanced prediction with hit rates
        const enhancedPrediction = {
            ...prediction,
            hitRate: this.combatSystem.formulas.calculateHitRate(selectedUnit, targetUnit, attackerWeapon),
            critRate: this.combatSystem.formulas.calculateCriticalRate(selectedUnit, targetUnit, attackerWeapon),
            counterHitRate: defenderWeapon ? this.combatSystem.formulas.calculateHitRate(targetUnit, selectedUnit, defenderWeapon) : 0,
            counterCritRate: defenderWeapon ? this.combatSystem.formulas.calculateCriticalRate(targetUnit, selectedUnit, defenderWeapon) : 0,
            counterAttack: prediction.counterAttack,
        };
        
        // Show combat modal
        const combatModal = new CombatModal(this.scene);
        combatModal.onConfirm = () => {
            this.handleAttackExecute(selectedUnit, targetUnit, prediction);
        };
        combatModal.show(selectedUnit, targetUnit, enhancedPrediction);
    }
    
    handleAttack(selectedUnit, targetUnit, tileX, tileY) {
        debugLog(`Attack action: ${selectedUnit.name} -> ${targetUnit.name}`);
        this.hide();
        
        // Check if in range
        const walkRange = this.rangeCalculator.calculateWalkRange(
            selectedUnit,
            selectedUnit.tileX,
            selectedUnit.tileY
        );
        const attackRange = this.rangeCalculator.calculateAttackRange(selectedUnit, walkRange);
        const inAttackRange = this.rangeCalculator.isInRange(tileX, tileY, attackRange);
        
        if (!inAttackRange) {
            // Move to closest position
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, executing attack');
                    const prediction = this.combatSystem.calculateCombat(selectedUnit, targetUnit);
                    this.handleAttackExecute(selectedUnit, targetUnit, prediction);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for attack');
            }
        } else {
            const prediction = this.combatSystem.calculateCombat(selectedUnit, targetUnit);
            this.handleAttackExecute(selectedUnit, targetUnit, prediction);
        }
    }
    
    handleAttackExecute(selectedUnit, targetUnit, prediction) {
        debugLog(`Executing attack: ${selectedUnit.name} -> ${targetUnit.name}`);
        debugLog(`Prediction: ${prediction.attackerHits ? 'Hit' : 'Miss'}, Damage: ${prediction.damage}`);
        
        // Apply damage
        if (prediction.attackerHits) {
            targetUnit.hp = Math.max(0, targetUnit.hp - prediction.damage);
            debugLog(`${targetUnit.name} HP: ${targetUnit.hp}/${targetUnit.maxHp}`);
            
            if (targetUnit.hp <= 0) {
                debugLog(`${targetUnit.name} defeated!`);
                this.unitManager.removeUnit(targetUnit.id);
            }
        }
        
        // Counter attack if applicable
        if (targetUnit.hp > 0 && prediction.counterAttack) {
            if (prediction.defenderHits) {
                selectedUnit.hp = Math.max(0, selectedUnit.hp - prediction.counterDamage);
                debugLog(`${selectedUnit.name} HP: ${selectedUnit.hp}/${selectedUnit.maxHp}`);
                
                if (selectedUnit.hp <= 0) {
                    debugLog(`${selectedUnit.name} defeated!`);
                    this.unitManager.removeUnit(selectedUnit.id);
                }
            }
        }
        
        // Mark unit as acted and reset movement for next turn
        selectedUnit.hasActed = true;
        selectedUnit.remainingMovement = selectedUnit.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(selectedUnit);
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    handleTrade(selectedUnit, targetUnit, tileX, tileY) {
        debugLog(`Trade action: ${selectedUnit.name} <-> ${targetUnit.name}`);
        this.hide();
        
        // Check if adjacent
        if (!this.rangeCalculator.isAdjacent(selectedUnit.tileX, selectedUnit.tileY, tileX, tileY)) {
            // Move to closest position
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, showing trade modal');
                    this.tradeModal.show(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for trade');
            }
        } else {
            this.tradeModal.show(selectedUnit, targetUnit);
        }
    }
    
    handlePairUp(selectedUnit, targetUnit, tileX, tileY) {
        debugLog(`Pair Up action: ${selectedUnit.name} + ${targetUnit.name}`);
        this.hide();
        
        // Check if adjacent
        if (!this.rangeCalculator.isAdjacent(selectedUnit.tileX, selectedUnit.tileY, tileX, tileY)) {
            // Move to closest position
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, executing pair up');
                    this.executePairUp(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for pair up');
            }
        } else {
            this.executePairUp(selectedUnit, targetUnit);
        }
    }
    
    executePairUp(selectedUnit, targetUnit) {
        debugLog(`Executing Pair Up: ${selectedUnit.name} + ${targetUnit.name}`);
        selectedUnit.pairedWith = targetUnit.id;
        targetUnit.pairedUnit = selectedUnit.id;
        
        // Mark as acted and reset movement for next turn
        selectedUnit.hasActed = true;
        selectedUnit.remainingMovement = selectedUnit.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(selectedUnit);
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    handleSwitch(selectedUnit, targetUnit) {
        debugLog(`Switch action: ${selectedUnit.name} <-> ${targetUnit.name}`);
        this.hide();
        
        // Swap paired status
        if (selectedUnit.pairedWith === targetUnit.id) {
            selectedUnit.pairedWith = null;
            targetUnit.pairedUnit = null;
        } else if (targetUnit.pairedWith === selectedUnit.id) {
            targetUnit.pairedWith = null;
            selectedUnit.pairedUnit = null;
        }
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
    }
    
    handleTalk(selectedUnit, targetUnit) {
        debugLog(`Talk action: ${selectedUnit.name} -> ${targetUnit.name}`);
        this.hide();
        
        // Check if adjacent
        if (!this.rangeCalculator.isAdjacent(selectedUnit.tileX, selectedUnit.tileY, targetUnit.tileX, targetUnit.tileY)) {
            // Move to closest position
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                targetUnit.tileX, 
                targetUnit.tileY,
                () => {
                    debugLog('Movement complete, executing talk');
                    this.executeTalk(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for talk');
            }
        } else {
            this.executeTalk(selectedUnit, targetUnit);
        }
    }
    
    executeTalk(selectedUnit, targetUnit) {
        debugLog(`Executing Talk: ${selectedUnit.name} -> ${targetUnit.name}`);
        // Talk action - mark as acted and reset movement for next turn
        selectedUnit.hasActed = true;
        selectedUnit.remainingMovement = selectedUnit.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(selectedUnit);
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    handleWait(selectedUnit) {
        debugLog(`Wait action: ${selectedUnit.name}`);
        this.hide();
        
        // Mark unit as acted and reset movement for next turn
        selectedUnit.hasActed = true;
        selectedUnit.remainingMovement = selectedUnit.movement; // Reset for next turn
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(selectedUnit);
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    handleCancel() {
        debugLog('Action menu cancelled');
        this.hide();
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
    }
    
    showInitialMenu(unit, tileX, tileY) {
        debugLog(`Showing initial action menu for: ${unit.name}`);
        
        this.hide();
        
        // Convert tile coordinates to screen coordinates
        const screenPos = this.uiManager.tileToScreen(unit.tileX, unit.tileY);
        const offsetX = 10;
        const offsetY = 10;
        
        const options = [];
        
        // Check if any enemy is in attack range
        const walkRange = this.rangeCalculator.calculateWalkRange(unit, unit.tileX, unit.tileY);
        const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
        const hasEnemyInRange = this.unitManager.getEnemyUnits().some(enemy => {
            return this.rangeCalculator.isInRange(enemy.tileX, enemy.tileY, attackRange);
        });
        
        if (hasEnemyInRange) {
            options.push({ text: 'Attack', action: () => this.handleInitialAttack(unit) });
        }
        
        // Check if another owned unit is adjacent
        const adjacentOwned = this.unitManager.getOwnedUnits().find(other => {
            return other.id !== unit.id && 
                   this.rangeCalculator.isAdjacent(unit.tileX, unit.tileY, other.tileX, other.tileY);
        });
        
        if (adjacentOwned) {
            options.push({ text: 'Trade', action: () => this.handleTrade(unit, adjacentOwned, adjacentOwned.tileX, adjacentOwned.tileY) });
            
            if (!unit.pairedWith && !adjacentOwned.pairedWith) {
                options.push({ text: 'Pair Up', action: () => this.handlePairUp(unit, adjacentOwned, adjacentOwned.tileX, adjacentOwned.tileY) });
            }
        }
        
        options.push({ text: 'Wait', action: () => this.handleWait(unit) });
        
        // Create HTML menu element
        this.menuElement = document.createElement('div');
        this.menuElement.className = 'ui-action-menu';
        
        options.forEach((option) => {
            const button = document.createElement('button');
            button.textContent = option.text;
            button.onclick = () => {
                debugLog(`Initial action menu option clicked: ${option.text}`);
                option.action();
            };
            this.menuElement.appendChild(button);
        });
        
        // Position relative to game container
        this.menuElement.style.left = (screenPos.x + CONFIG.TILE_DISPLAY_SIZE + offsetX) + 'px';
        this.menuElement.style.top = (screenPos.y + offsetY) + 'px';
        
        document.getElementById('game-container').appendChild(this.menuElement);
    }
    
    handleInitialAttack(unit) {
        debugLog(`Initial attack action for ${unit.name}`);
        this.hide();
        // Find closest enemy in range and show attack menu
        const walkRange = this.rangeCalculator.calculateWalkRange(unit, unit.tileX, unit.tileY);
        const attackRange = this.rangeCalculator.calculateAttackRange(unit, walkRange);
        const enemiesInRange = this.unitManager.getEnemyUnits().filter(enemy => {
            return this.rangeCalculator.isInRange(enemy.tileX, enemy.tileY, attackRange);
        });
        
        if (enemiesInRange.length > 0) {
            // Show attack menu for first enemy in range
            const targetEnemy = enemiesInRange[0];
            this.showAttackMenu(unit, targetEnemy, targetEnemy.tileX, targetEnemy.tileY);
        }
    }
    
    showMenuForSelf(unit, tileX, tileY) {
        debugLog(`Showing action menu for self: ${unit.name}`);
        
        this.hide();
        
        // Convert tile coordinates to screen coordinates
        const screenPos = this.uiManager.tileToScreen(tileX, tileY);
        const offsetX = 10;
        const offsetY = 10;
        
        const options = [
            { text: 'Wait', action: () => this.handleWait(unit) },
            { text: 'Cancel', action: () => this.handleCancelAfterMove(unit) },
        ];
        
        // Create HTML menu element
        this.menuElement = document.createElement('div');
        this.menuElement.className = 'ui-action-menu';
        
        options.forEach((option) => {
            const button = document.createElement('button');
            button.textContent = option.text;
            button.onclick = () => {
                debugLog(`Action menu option clicked: ${option.text}`);
                option.action();
            };
            this.menuElement.appendChild(button);
        });
        
        // Position relative to game container
        this.menuElement.style.left = (screenPos.x + CONFIG.TILE_DISPLAY_SIZE + offsetX) + 'px';
        this.menuElement.style.top = (screenPos.y + offsetY) + 'px';
        
        document.getElementById('game-container').appendChild(this.menuElement);
    }
    
    handleCancelAfterMove(unit) {
        debugLog(`Cancel after move for ${unit.name}`);
        this.hide();
        
        // Undo movement
        if (this.movementSystem.undoMovement(unit.id)) {
            debugLog(`Movement undone for ${unit.name}`);
            // Update visual state after undo
            this.unitManager.unitRenderer.updateUnitVisualState(unit);
            // Return to waiting command
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
        } else {
            debugLog(`No movement to undo for ${unit.name}`);
            // If no movement to undo, just cancel normally
            this.handleCancel();
        }
    }
    
    hide() {
        if (this.menuElement) {
            this.menuElement.remove();
            this.menuElement = null;
        }
    }
}

