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
        
        // First check if unit can attack from current position
        const weaponRange = selectedUnit.getAttackRange();
        const isBow = selectedUnit.inventory.length > 0 && selectedUnit.inventory[0].type === 'bow';
        const currentDistance = Math.abs(selectedUnit.tileX - targetUnit.tileX) + 
                               Math.abs(selectedUnit.tileY - targetUnit.tileY);
        const canAttackFromCurrent = currentDistance > 0 && 
                                   currentDistance <= weaponRange && 
                                   (!isBow || currentDistance > 1);
        
        if (canAttackFromCurrent) {
            // Can attack from current position, show combat preview
            debugLog(`Unit can attack from current position (distance: ${currentDistance})`);
            this.showCombatPreview(selectedUnit, targetUnit);
            return;
        }
        
        // Cannot attack from current position, need to move to a valid attack position
        debugLog(`Cannot attack from current position (distance: ${currentDistance}, range: ${weaponRange}), finding attack position`);
        
        // Check if in range
        const walkRange = this.rangeCalculator.calculateWalkRange(
            selectedUnit,
            selectedUnit.tileX,
            selectedUnit.tileY
        );
        const attackRange = this.rangeCalculator.calculateAttackRange(selectedUnit, walkRange);
        const inAttackRange = this.rangeCalculator.isInRange(tileX, tileY, attackRange);
        
        if (!inAttackRange) {
            // Enemy is not in attack range from any reachable position
            debugLog('Enemy not in attack range from any reachable position');
            return;
        }
        
        // Enemy is in attack range from some reachable position, but unit cannot attack from current position
        // Need to move to a valid attack position
        debugLog('Enemy is in attack range, but unit cannot attack from current position. Finding attack position.');
        const remainingMovement = selectedUnit.remainingMovement !== undefined ? selectedUnit.remainingMovement : selectedUnit.movement;
        
        // Find best attack position: a tile within movement range that can attack the enemy
        let bestAttackPosition = null;
        let shortestPath = null;
        let shortestDistance = Infinity;
        
        // Check all tiles in walk range
        for (const walkTile of walkRange) {
            // Check if this tile can attack the enemy
            const distanceToEnemy = Math.abs(walkTile.x - targetUnit.tileX) + 
                                   Math.abs(walkTile.y - targetUnit.tileY);
            
            // Must be within weapon range and not on the enemy's tile
            // For bows, also skip adjacent tiles (distance 1)
            if (distanceToEnemy <= weaponRange && distanceToEnemy > 0 && (!isBow || distanceToEnemy > 1)) {
                // Check if tile is not occupied (can't move to enemy's position or any occupied tile)
                if (walkTile.x === targetUnit.tileX && walkTile.y === targetUnit.tileY) {
                    continue; // Can't move to enemy's position
                }
                
                // Check if this tile is occupied by another unit (unless paired)
                const tileUnit = this.unitManager.getUnitAt(walkTile.x, walkTile.y);
                if (tileUnit && tileUnit.id !== selectedUnit.id) {
                    const isPaired = (selectedUnit.pairedWith === tileUnit.id) || 
                                   (tileUnit.pairedWith === selectedUnit.id);
                    if (!isPaired) {
                        continue; // Tile is occupied, cannot move here
                    }
                }
                
                // Find path to this attack position
                const path = this.movementSystem.findPath(
                    selectedUnit,
                    selectedUnit.tileX,
                    selectedUnit.tileY,
                    walkTile.x,
                    walkTile.y
                );
                
                if (path && path.length > 1) {
                    const pathLength = path.length - 1;
                    if (pathLength <= remainingMovement && pathLength < shortestDistance) {
                        shortestDistance = pathLength;
                        shortestPath = path;
                        bestAttackPosition = walkTile;
                    }
                }
            }
        }
        
        if (bestAttackPosition && shortestPath) {
            // Move to the best attack position
            const maxSteps = Math.min(shortestPath.length - 1, remainingMovement);
            const targetTile = shortestPath[maxSteps];
            
            debugLog(`Moving ${selectedUnit.name} to (${targetTile.x}, ${targetTile.y}) to attack ${targetUnit.name}`);
            
            // Store callback for after movement
            const moveSuccess = this.movementSystem.moveUnitTo(selectedUnit, targetTile.x, targetTile.y);
            if (moveSuccess) {
                const moveData = this.movementSystem.movingUnits.get(selectedUnit.id);
                if (moveData) {
                    moveData.onComplete = () => {
                        debugLog('Movement complete, showing combat preview');
                        this.showCombatPreview(selectedUnit, targetUnit);
                    };
                }
            } else {
                debugLog('Could not move to attack position');
            }
        } else {
            debugLog('Could not find valid attack position within movement range');
        }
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
                    debugLog('Movement complete, showing combat preview');
                    this.showCombatPreview(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for attack');
            }
        } else {
            // Show combat preview modal before executing attack
            this.showCombatPreview(selectedUnit, targetUnit);
        }
    }
    
    handleAttackExecute(selectedUnit, targetUnit, prediction) {
        debugLog(`Executing attack: ${selectedUnit.name} -> ${targetUnit.name}`);
        debugLog(`Prediction: ${prediction.attackerHits ? 'Hit' : 'Miss'}, Damage: ${prediction.damage}`);
        
        // Animate attack
        this.animateAttack(selectedUnit, targetUnit, prediction);
    }
    
    animateAttack(attacker, defender, prediction, isAI = false) {
        debugLog(`Animating attack: ${attacker.name} -> ${defender.name} (AI: ${isAI})`);
        
        const attackerSprite = this.unitManager.unitRenderer.getUnitSprite(attacker.id);
        const defenderSprite = this.unitManager.unitRenderer.getUnitSprite(defender.id);
        
        if (!attackerSprite || !defenderSprite) {
            debugLog('Sprites not found, executing attack without animation');
            this.executeAttackDamage(attacker, defender, prediction, isAI);
            return;
        }
        
        // Get original positions
        const attackerX = attackerSprite.x;
        const attackerY = attackerSprite.y;
        const defenderX = defenderSprite.x;
        const defenderY = defenderSprite.y;
        
        // Calculate direction to defender
        const dx = defenderX - attackerX;
        const dy = defenderY - attackerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const moveDistance = Math.min(8, distance * 0.3); // Move 30% towards target, max 8px
        
        const moveX = (dx / distance) * moveDistance;
        const moveY = (dy / distance) * moveDistance;
        
        // Animate attacker moving towards defender
        this.scene.tweens.add({
            targets: attackerSprite,
            x: attackerX + moveX,
            y: attackerY + moveY,
            duration: 150,
            ease: 'Power2',
            yoyo: true,
            onComplete: () => {
                // After attack animation, apply damage
                this.executeAttackDamage(attacker, defender, prediction, isAI);
            }
        });
    }
    
    executeAttackDamage(attacker, defender, prediction, isAI = false) {
        debugLog(`Executing attack damage: ${attacker.name} -> ${defender.name} (AI: ${isAI})`);
        
        // Apply attacker damage
        if (prediction.attackerHits) {
            const oldHp = defender.hp;
            defender.hp = Math.max(0, defender.hp - prediction.damage);
            const damageDealt = oldHp - defender.hp;
            debugLog(`${defender.name} HP: ${defender.hp}/${defender.maxHp} (took ${damageDealt} damage)`);
            
            // Show damage number animation
            this.showDamageNumber(defender, damageDealt, false);
            
            // Animate HP bar decrease
            this.animateHPBarChange(defender, oldHp, defender.hp, defender.maxHp);
            
            if (defender.hp <= 0) {
                debugLog(`${defender.name} defeated!`);
                // Defender died, cannot counter-attack
                // Animate defeat
                this.animateDefeat(defender, () => {
                    this.unitManager.removeUnit(defender.id);
                });
                // Finish attack without counter-attack
                this.finishAttack(attacker, isAI);
            } else {
                // Counter attack if applicable (only if defender is still alive)
                if (prediction.counterAttack) {
                    this.scene.time.delayedCall(300, () => {
                        // Check if defender is still alive before counter-attacking
                        const defenderStillAlive = this.unitManager.getUnit(defender.id) && defender.hp > 0;
                        if (defenderStillAlive) {
                            this.animateCounterAttack(defender, attacker, prediction, isAI);
                        } else {
                            debugLog(`${defender.name} is dead, cannot counter-attack`);
                            this.finishAttack(attacker, isAI);
                        }
                    });
                } else {
                    this.finishAttack(attacker, isAI);
                }
            }
        } else {
            // Miss - show miss animation
            this.showDamageNumber(defender, 0, true); // 0 damage, miss = true
            this.scene.time.delayedCall(500, () => {
                this.finishAttack(attacker, isAI);
            });
        }
    }
    
    animateCounterAttack(defender, attacker, prediction, isAI = false) {
        debugLog(`Animating counter attack: ${defender.name} -> ${attacker.name} (AI: ${isAI})`);
        
        // Double-check defender is still alive before counter-attacking
        const defenderStillAlive = this.unitManager.getUnit(defender.id) && defender.hp > 0;
        if (!defenderStillAlive) {
            debugLog(`${defender.name} is dead, cannot counter-attack`);
            this.finishAttack(attacker, isAI);
            return;
        }
        
        const defenderSprite = this.unitManager.unitRenderer.getUnitSprite(defender.id);
        const attackerSprite = this.unitManager.unitRenderer.getUnitSprite(attacker.id);
        
        if (!defenderSprite || !attackerSprite) {
            this.finishAttack(attacker, isAI);
            return;
        }
        
        // Get original positions
        const defenderX = defenderSprite.x;
        const defenderY = defenderSprite.y;
        const attackerX = attackerSprite.x;
        const attackerY = attackerSprite.y;
        
        // Calculate direction to attacker
        const dx = attackerX - defenderX;
        const dy = attackerY - defenderY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const moveDistance = Math.min(8, distance * 0.3);
        
        const moveX = (dx / distance) * moveDistance;
        const moveY = (dy / distance) * moveDistance;
        
        // Animate defender counter attacking
        this.scene.tweens.add({
            targets: defenderSprite,
            x: defenderX + moveX,
            y: defenderY + moveY,
            duration: 150,
            ease: 'Power2',
            yoyo: true,
            onComplete: () => {
                // Apply counter attack damage
                if (prediction.defenderHits) {
                    const oldHp = attacker.hp;
                    attacker.hp = Math.max(0, attacker.hp - prediction.counterDamage);
                    const damageDealt = oldHp - attacker.hp;
                    debugLog(`${attacker.name} HP: ${attacker.hp}/${attacker.maxHp} (took ${damageDealt} counter damage)`);
                    
                    // Show damage number animation
                    this.showDamageNumber(attacker, damageDealt, false);
                    
                    // Animate HP bar decrease
                    this.animateHPBarChange(attacker, oldHp, attacker.hp, attacker.maxHp);
                    
                    if (attacker.hp <= 0) {
                        debugLog(`${attacker.name} defeated!`);
                        this.animateDefeat(attacker, () => {
                            this.unitManager.removeUnit(attacker.id);
                            this.finishAttack(attacker, isAI);
                        });
                    } else {
                        this.finishAttack(attacker, isAI);
                    }
                } else {
                    // Counter attack missed
                    this.showDamageNumber(attacker, 0, true);
                    this.scene.time.delayedCall(500, () => {
                        this.finishAttack(attacker, isAI);
                    });
                }
            }
        });
    }
    
    showDamageNumber(unit, damage, isMiss) {
        const sprite = this.unitManager.unitRenderer.getUnitSprite(unit.id);
        if (!sprite) return;
        
        const screenPos = this.uiManager.tileToScreen(unit.tileX, unit.tileY);
        const damageText = this.scene.add.text(screenPos.x, screenPos.y - 30, isMiss ? 'MISS' : `-${damage}`, {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: isMiss ? '#ffff00' : '#ff0000',
            stroke: '#000000',
            strokeThickness: 3,
        });
        damageText.setOrigin(0.5, 0.5);
        damageText.setDepth(200); // Above everything
        
        // Animate damage number
        this.scene.tweens.add({
            targets: damageText,
            y: screenPos.y - 60,
            alpha: 0,
            duration: 1000,
            ease: 'Power2',
            onComplete: () => {
                damageText.destroy();
            }
        });
    }
    
    animateHPBarChange(unit, oldHp, newHp, maxHp) {
        const hpBar = this.unitManager.unitRenderer.hpBars.get(unit.id);
        if (!hpBar) {
            // Create HP bar if it doesn't exist
            const sprite = this.unitManager.unitRenderer.getUnitSprite(unit.id);
            if (sprite) {
                this.unitManager.unitRenderer.createHPBar(unit, sprite.x, sprite.y);
                return;
            }
            return;
        }
        
        const oldHpPercent = oldHp / maxHp;
        const newHpPercent = newHp / maxHp;
        const barWidth = 24;
        const hpColor = newHpPercent > 0.5 ? 0x00ff00 : (newHpPercent > 0.25 ? 0xffff00 : 0xff0000);
        
        // Get current position and size
        const currentX = hpBar.foreground.x;
        const currentY = hpBar.foreground.y;
        const oldWidth = barWidth * oldHpPercent;
        const newWidth = barWidth * newHpPercent;
        
        // Create a temporary object to tween
        const tweenTarget = { width: oldWidth };
        
        // Animate HP bar width change
        this.scene.tweens.add({
            targets: tweenTarget,
            width: newWidth,
            duration: 500,
            ease: 'Power2',
            onUpdate: () => {
                // Check if HP bar still exists (unit might have been removed)
                const currentHpBar = this.unitManager.unitRenderer.hpBars.get(unit.id);
                if (!currentHpBar || !currentHpBar.foreground) {
                    return; // HP bar was destroyed, stop updating
                }
                
                const currentWidth = tweenTarget.width;
                currentHpBar.foreground.setSize(currentWidth, 4);
                // Update color if HP drops below thresholds
                const currentPercent = currentWidth / barWidth;
                const currentColor = currentPercent > 0.5 ? 0x00ff00 : (currentPercent > 0.25 ? 0xffff00 : 0xff0000);
                currentHpBar.foreground.setFillStyle(currentColor);
            },
            onComplete: () => {
                // Check if HP bar still exists (unit might have been removed)
                const currentHpBar = this.unitManager.unitRenderer.hpBars.get(unit.id);
                if (!currentHpBar || !currentHpBar.foreground) {
                    return; // HP bar was destroyed, don't try to update
                }
                
                // Ensure final size and color
                currentHpBar.foreground.setSize(newWidth, 4);
                currentHpBar.foreground.setFillStyle(hpColor);
            }
        });
    }
    
    animateDefeat(unit, onComplete) {
        const sprite = this.unitManager.unitRenderer.getUnitSprite(unit.id);
        if (!sprite) {
            onComplete();
            return;
        }
        
        // Fade out and rotate
        this.scene.tweens.add({
            targets: sprite,
            alpha: 0,
            angle: 90,
            y: sprite.y + 20,
            duration: 500,
            ease: 'Power2',
            onComplete: onComplete
        });
        
        // Also fade out HP bar
        const hpBar = this.unitManager.unitRenderer.hpBars.get(unit.id);
        if (hpBar) {
            this.scene.tweens.add({
                targets: [hpBar.background, hpBar.foreground],
                alpha: 0,
                duration: 500,
            });
        }
    }
    
    finishAttack(attacker, isAI = false) {
        // Mark unit as acted and reset movement for next turn
        attacker.hasActed = true;
        attacker.remainingMovement = attacker.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(attacker);
        
        // Clear action menu
        this.hide();
        
        // Clear ranges when unit performs action
        if (!isAI) {
            this.scene.hoverHandler.rangeVisualization.clear();
        }
        
        // Only change game state if not AI attack
        if (!isAI) {
            // Return to waiting command
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
        }
        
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
            // Move to closest position first
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                selectedUnit, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, showing tile selection for pair up');
                    this.startPairUpTileSelection(selectedUnit, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for pair up');
            }
        } else {
            // Already adjacent, show tile selection
            this.startPairUpTileSelection(selectedUnit, targetUnit);
        }
    }
    
    startPairUpTileSelection(selectedUnit, targetUnit) {
        debugLog(`Starting pair up tile selection for ${selectedUnit.name} + ${targetUnit.name}`);
        
        // Store pair up data in game state
        this.gameState.pairUpData = {
            unit1: selectedUnit,
            unit2: targetUnit
        };
        
        // Find valid tiles (adjacent to both units)
        const validTiles = this.findValidPairUpTiles(selectedUnit, targetUnit);
        
        if (validTiles.length === 0) {
            debugLog('No valid tiles for pair up');
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
            return;
        }
        
        // Show valid tiles
        this.scene.hoverHandler.rangeVisualization.showPairUpTiles(validTiles);
        
        // Set state to pair up tile selection
        this.gameState.setState(CONFIG.STATES.PAIR_UP_SELECTING_TILE);
        this.gameState.setSelectedUnit(selectedUnit);
        
        debugLog(`Showing ${validTiles.length} valid tiles for pair up`);
    }
    
    findValidPairUpTiles(unit1, unit2) {
        const validTiles = [];
        
        // Check all tiles adjacent to both units
        const directions = [
            { x: 0, y: -1 }, // Up
            { x: 1, y: 0 },  // Right
            { x: 0, y: 1 },  // Down
            { x: -1, y: 0 }, // Left
        ];
        
        // Check tiles adjacent to unit1
        for (const dir of directions) {
            const tileX = unit1.tileX + dir.x;
            const tileY = unit1.tileY + dir.y;
            
            // Check if tile is adjacent to unit2
            if (this.rangeCalculator.isAdjacent(tileX, tileY, unit2.tileX, unit2.tileY)) {
                // Check if tile is walkable and not occupied
                const tile = this.scene.mapSystem.getTileAt(tileX, tileY);
                if (tile && tile.walkable && !this.unitManager.isUnitAt(tileX, tileY)) {
                    validTiles.push({ x: tileX, y: tileY });
                }
            }
        }
        
        // Also check tiles adjacent to unit2
        for (const dir of directions) {
            const tileX = unit2.tileX + dir.x;
            const tileY = unit2.tileY + dir.y;
            
            // Check if tile is adjacent to unit1
            if (this.rangeCalculator.isAdjacent(tileX, tileY, unit1.tileX, unit1.tileY)) {
                // Check if tile is walkable and not occupied
                const tile = this.scene.mapSystem.getTileAt(tileX, tileY);
                if (tile && tile.walkable && !this.unitManager.isUnitAt(tileX, tileY)) {
                    // Avoid duplicates
                    if (!validTiles.some(t => t.x === tileX && t.y === tileY)) {
                        validTiles.push({ x: tileX, y: tileY });
                    }
                }
            }
        }
        
        // Also allow pairing on either unit's current position if the other can move there
        // (This allows pairing without moving if units are already adjacent)
        if (this.rangeCalculator.isAdjacent(unit1.tileX, unit1.tileY, unit2.tileX, unit2.tileY)) {
            // Can pair on unit1's position
            if (!this.unitManager.isUnitAt(unit1.tileX, unit1.tileY) || 
                this.unitManager.getUnitAt(unit1.tileX, unit1.tileY) === unit1) {
                if (!validTiles.some(t => t.x === unit1.tileX && t.y === unit1.tileY)) {
                    validTiles.push({ x: unit1.tileX, y: unit1.tileY });
                }
            }
            // Can pair on unit2's position
            if (!this.unitManager.isUnitAt(unit2.tileX, unit2.tileY) || 
                this.unitManager.getUnitAt(unit2.tileX, unit2.tileY) === unit2) {
                if (!validTiles.some(t => t.x === unit2.tileX && t.y === unit2.tileY)) {
                    validTiles.push({ x: unit2.tileX, y: unit2.tileY });
                }
            }
        }
        
        return validTiles;
    }
    
    executePairUp(selectedUnit, targetUnit, targetTileX, targetTileY) {
        debugLog(`Executing Pair Up: ${selectedUnit.name} + ${targetUnit.name} at (${targetTileX}, ${targetTileY})`);
        
        // Clear pair up visualization and ranges
        this.scene.hoverHandler.rangeVisualization.clear();
        
        // Move both units to the selected tile
        selectedUnit.tileX = targetTileX;
        selectedUnit.tileY = targetTileY;
        targetUnit.tileX = targetTileX;
        targetUnit.tileY = targetTileY;
        
        // Pair them up
        selectedUnit.pairedWith = targetUnit.id;
        targetUnit.pairedUnit = selectedUnit.id;
        
        // Re-render both units to show paired visual
        this.unitManager.unitRenderer.renderUnit(selectedUnit);
        this.unitManager.unitRenderer.renderUnit(targetUnit);
        
        // Mark as acted and reset movement for next turn
        selectedUnit.hasActed = true;
        selectedUnit.remainingMovement = selectedUnit.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(selectedUnit);
        this.unitManager.unitRenderer.updateUnitVisualState(targetUnit);
        
        // Clear pair up data
        this.gameState.pairUpData = null;
        
        // Clear action menu
        this.hide();
        
        // Update turn indicator count
        if (this.scene.turnIndicator) {
            this.scene.turnIndicator.updateUnitsRemaining();
        }
        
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
        
        // Swap paired status - swap front/back positions
        if (selectedUnit.pairedWith === targetUnit.id) {
            // selectedUnit is front, targetUnit is back
            // Swap: targetUnit becomes front, selectedUnit becomes back
            selectedUnit.pairedWith = null;
            targetUnit.pairedUnit = null;
            targetUnit.pairedWith = selectedUnit.id;
            selectedUnit.pairedUnit = targetUnit.id;
        } else if (targetUnit.pairedWith === selectedUnit.id) {
            // targetUnit is front, selectedUnit is back
            // Swap: selectedUnit becomes front, targetUnit becomes back
            targetUnit.pairedWith = null;
            selectedUnit.pairedUnit = null;
            selectedUnit.pairedWith = targetUnit.id;
            targetUnit.pairedUnit = selectedUnit.id;
        }
        
        // Re-render both units to show swapped positions
        this.unitManager.unitRenderer.renderUnit(selectedUnit);
        this.unitManager.unitRenderer.renderUnit(targetUnit);
        
        // Clear ranges when switching (this doesn't end the turn, but clears selection)
        this.scene.hoverHandler.rangeVisualization.clear();
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
    }
    
    handleSwitchPairOrder(frontUnit, backUnit) {
        debugLog(`Switching pair order: ${frontUnit.name} <-> ${backUnit.name}`);
        this.hide();
        
        // Swap front/back positions
        frontUnit.pairedWith = null;
        backUnit.pairedUnit = null;
        backUnit.pairedWith = frontUnit.id;
        frontUnit.pairedUnit = backUnit.id;
        
        // Re-render both units to show swapped positions
        this.unitManager.unitRenderer.renderUnit(frontUnit);
        this.unitManager.unitRenderer.renderUnit(backUnit);
        
        // Clear ranges when switching (this doesn't end the turn, but clears selection)
        this.scene.hoverHandler.rangeVisualization.clear();
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        debugLog(`Pair order switched: ${backUnit.name} is now front, ${frontUnit.name} is now back`);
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
        
        // Clear action menu
        this.hide();
        
        // Clear ranges when unit performs action
        this.scene.hoverHandler.rangeVisualization.clear();
        
        // Update turn indicator count
        if (this.scene.turnIndicator) {
            this.scene.turnIndicator.updateUnitsRemaining();
        }
        
        // Return to waiting command
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
        
        // Update turn indicator count
        if (this.scene.turnIndicator) {
            this.scene.turnIndicator.updateUnitsRemaining();
        }
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    findHealableUnits(healer, walkRange) {
        const healableUnits = [];
        const healStaff = healer.inventory.find(item => item.type === 'staff' && item.heal);
        
        if (!healStaff) {
            return healableUnits;
        }
        
        const healRange = healStaff.range || 1;
        
        // Check all owned units (blue team) that are in heal range
        const ownedUnits = this.unitManager.getOwnedUnits();
        for (const unit of ownedUnits) {
            // Check if unit is injured (HP < maxHP)
            if (unit.hp >= unit.maxHp) {
                continue; // Unit is at full health
            }
            
            // Check if unit is within heal range from any tile in walk range
            let canHeal = false;
            
            // Check from current position
            const distance = Math.abs(healer.tileX - unit.tileX) + Math.abs(healer.tileY - unit.tileY);
            if (distance <= healRange && distance > 0) {
                canHeal = true;
            }
            
            // Check from any tile in walk range
            if (!canHeal) {
                for (const tile of walkRange) {
                    const tileDistance = Math.abs(tile.x - unit.tileX) + Math.abs(tile.y - unit.tileY);
                    if (tileDistance <= healRange && tileDistance > 0) {
                        canHeal = true;
                        break;
                    }
                }
            }
            
            if (canHeal) {
                healableUnits.push(unit);
            }
        }
        
        return healableUnits;
    }
    
    handleHeal(healer, targetUnit, tileX, tileY) {
        debugLog(`Heal action: ${healer.name} -> ${targetUnit.name}`);
        this.hide();
        
        // Check if adjacent
        if (!this.rangeCalculator.isAdjacent(healer.tileX, healer.tileY, tileX, tileY)) {
            // Move to closest position
            const closestPos = this.movementSystem.moveToClosestValidPosition(
                healer, 
                tileX, 
                tileY,
                () => {
                    debugLog('Movement complete, executing heal');
                    this.executeHeal(healer, targetUnit);
                }
            );
            if (!closestPos) {
                debugLog('Could not find valid position for heal');
            }
        } else {
            this.executeHeal(healer, targetUnit);
        }
    }
    
    executeHeal(healer, targetUnit, isAI = false) {
        debugLog(`Executing Heal: ${healer.name} -> ${targetUnit.name} (AI: ${isAI})`);
        
        // Get heal staff
        const healStaff = healer.inventory.find(item => item.type === 'staff' && item.heal);
        if (!healStaff) {
            debugLog('No heal staff found');
            return;
        }
        
        const healAmount = healStaff.heal || 10;
        const oldHp = targetUnit.hp;
        targetUnit.hp = Math.min(targetUnit.maxHp, targetUnit.hp + healAmount);
        const actualHeal = targetUnit.hp - oldHp;
        
        debugLog(`${targetUnit.name} healed for ${actualHeal} HP (${targetUnit.hp}/${targetUnit.maxHp})`);
        
        // Show heal number animation
        this.showHealNumber(targetUnit, actualHeal);
        
        // Animate HP bar increase
        this.animateHPBarChange(targetUnit, oldHp, targetUnit.hp, targetUnit.maxHp);
        
        // Mark healer as acted
        healer.hasActed = true;
        healer.remainingMovement = healer.movement;
        
        // Update visual state
        this.unitManager.unitRenderer.updateUnitVisualState(healer);
        
        // Clear action menu (only if not AI)
        if (!isAI) {
            this.hide();
            
            // Clear ranges when unit performs action
            this.scene.hoverHandler.rangeVisualization.clear();
            
            // Return to waiting command
            this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
            this.gameState.setSelectedUnit(null);
        }
        
        // Update turn indicator count
        if (!isAI && this.scene.turnIndicator) {
            this.scene.turnIndicator.updateUnitsRemaining();
        }
        
        // Check for automatic turn switching
        this.scene.time.delayedCall(100, () => {
            if (this.scene.checkTurnEnd) {
                this.scene.checkTurnEnd();
            }
        });
    }
    
    showHealNumber(unit, healAmount) {
        const sprite = this.unitManager.unitRenderer.getUnitSprite(unit.id);
        if (!sprite) return;
        
        const screenPos = this.uiManager.tileToScreen(unit.tileX, unit.tileY);
        const healText = this.scene.add.text(screenPos.x, screenPos.y - 30, `+${healAmount}`, {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: '#00ff00',
            stroke: '#000000',
            strokeThickness: 3,
        });
        healText.setOrigin(0.5, 0.5);
        healText.setDepth(200); // Above everything
        
        // Animate heal number
        this.scene.tweens.add({
            targets: healText,
            y: screenPos.y - 60,
            alpha: 0,
            duration: 1000,
            ease: 'Power2',
            onComplete: () => {
                healText.destroy();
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
        
        // Clear action menu (already hidden, but ensure it's cleared)
        this.hide();
        
        // Clear ranges when unit performs action
        this.scene.hoverHandler.rangeVisualization.clear();
        
        // Update turn indicator count
        if (this.scene.turnIndicator) {
            this.scene.turnIndicator.updateUnitsRemaining();
        }
        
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
        // Clear ranges when cancelling unit selection
        this.scene.hoverHandler.rangeVisualization.clear();
        this.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        this.gameState.setSelectedUnit(null);
    }
    
    showInitialMenu(unit, tileX, tileY) {
        debugLog(`Showing initial action menu for: ${unit.name}`);
        
        this.hide();
        
        // If unit is paired, use the front unit for commands
        let activeUnit = unit;
        let backUnit = null;
        
        if (unit.pairedUnit) {
            // This is the back unit, get the front unit
            activeUnit = this.unitManager.getUnit(unit.pairedUnit);
            if (!activeUnit) {
                activeUnit = unit; // Fallback
            }
            backUnit = unit;
            debugLog(`Unit is paired, using front unit: ${activeUnit.name}`);
        } else if (unit.pairedWith) {
            // This is the front unit, get the back unit
            backUnit = this.unitManager.getUnit(unit.pairedWith);
            debugLog(`Unit is front of pair, back unit: ${backUnit ? backUnit.name : 'none'}`);
        }
        
        // Convert tile coordinates to screen coordinates
        const screenPos = this.uiManager.tileToScreen(activeUnit.tileX, activeUnit.tileY);
        const offsetX = 10;
        const offsetY = 10;
        
        const options = [];
        
        // If paired, add switch option to change order
        if (backUnit) {
            options.push({ 
                text: `Switch (${backUnit.name})`, 
                action: () => this.handleSwitchPairOrder(activeUnit, backUnit) 
            });
        }
        
        // Check if unit has a healing staff
        const hasHealStaff = activeUnit.inventory.some(item => item.type === 'staff' && item.heal);
        
        // Check for injured blue team units (owned units) that can be healed
        if (hasHealStaff && activeUnit.type === CONFIG.UNIT_TYPES.ALLIED) {
            const walkRange = this.rangeCalculator.calculateWalkRange(activeUnit, activeUnit.tileX, activeUnit.tileY);
            const healableUnits = this.findHealableUnits(activeUnit, walkRange);
            
            if (healableUnits.length > 0) {
                if (healableUnits.length === 1) {
                    options.push({ 
                        text: `Heal (${healableUnits[0].name})`, 
                        action: () => this.handleHeal(activeUnit, healableUnits[0], healableUnits[0].tileX, healableUnits[0].tileY) 
                    });
                } else {
                    // Multiple healable units - show menu for each
                    healableUnits.forEach(targetUnit => {
                        options.push({ 
                            text: `Heal (${targetUnit.name})`, 
                            action: () => this.handleHeal(activeUnit, targetUnit, targetUnit.tileX, targetUnit.tileY) 
                        });
                    });
                }
            }
        }
        
        // Check if any enemy is in attack range (using front unit's range)
        const walkRange = this.rangeCalculator.calculateWalkRange(activeUnit, activeUnit.tileX, activeUnit.tileY);
        const attackRange = this.rangeCalculator.calculateAttackRange(activeUnit, walkRange);
        const hasEnemyInRange = this.unitManager.getEnemyUnits().some(enemy => {
            return this.rangeCalculator.isInRange(enemy.tileX, enemy.tileY, attackRange);
        });
        
        if (hasEnemyInRange) {
            options.push({ text: 'Attack', action: () => this.handleInitialAttack(activeUnit) });
        }
        
        // Check if another owned unit is adjacent (excluding paired unit)
        const adjacentOwned = this.unitManager.getOwnedUnits().find(other => {
            return other.id !== activeUnit.id && 
                   other.id !== (backUnit ? backUnit.id : null) &&
                   this.rangeCalculator.isAdjacent(activeUnit.tileX, activeUnit.tileY, other.tileX, other.tileY);
        });
        
        if (adjacentOwned) {
            options.push({ text: 'Trade', action: () => this.handleTrade(activeUnit, adjacentOwned, adjacentOwned.tileX, adjacentOwned.tileY) });
            
            if (!activeUnit.pairedWith && !adjacentOwned.pairedWith && !activeUnit.pairedUnit) {
                options.push({ text: 'Pair Up', action: () => this.handlePairUp(activeUnit, adjacentOwned, adjacentOwned.tileX, adjacentOwned.tileY) });
            }
        }
        
        options.push({ text: 'Wait', action: () => this.handleWait(activeUnit) });
        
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
        
        // If unit is paired, use the front unit for commands
        let activeUnit = unit;
        let backUnit = null;
        
        if (unit.pairedUnit) {
            // This is the back unit, get the front unit
            activeUnit = this.unitManager.getUnit(unit.pairedUnit);
            if (!activeUnit) {
                activeUnit = unit; // Fallback
            }
            backUnit = unit;
            debugLog(`Unit is paired, using front unit: ${activeUnit.name}`);
        } else if (unit.pairedWith) {
            // This is the front unit, get the back unit
            backUnit = this.unitManager.getUnit(unit.pairedWith);
            debugLog(`Unit is front of pair, back unit: ${backUnit ? backUnit.name : 'none'}`);
        }
        
        // Convert tile coordinates to screen coordinates
        const screenPos = this.uiManager.tileToScreen(tileX, tileY);
        const offsetX = 10;
        const offsetY = 10;
        
        const options = [];
        
        // If paired, add switch option to change order
        if (backUnit) {
            options.push({ 
                text: `Switch (${backUnit.name})`, 
                action: () => this.handleSwitchPairOrder(activeUnit, backUnit) 
            });
        }
        
        // Check if any enemy is in attack range from current position (using front unit's range)
        const walkRange = this.rangeCalculator.calculateWalkRange(activeUnit, activeUnit.tileX, activeUnit.tileY);
        const attackRange = this.rangeCalculator.calculateAttackRange(activeUnit, walkRange);
        
        // Find enemies in attack range
        const enemiesInRange = [];
        const allUnits = this.unitManager.getAllUnits();
        for (const enemy of allUnits) {
            if (enemy.type === CONFIG.UNIT_TYPES.ENEMY) {
                if (this.rangeCalculator.isInRange(enemy.tileX, enemy.tileY, attackRange)) {
                    enemiesInRange.push(enemy);
                }
            }
        }
        
        // Add attack option if enemies are in range
        if (enemiesInRange.length > 0) {
            // If multiple enemies, show menu for each
            if (enemiesInRange.length === 1) {
                options.push({ 
                    text: 'Attack', 
                    action: () => this.handleAttack(activeUnit, enemiesInRange[0], enemiesInRange[0].tileX, enemiesInRange[0].tileY) 
                });
            } else {
                // Multiple enemies - show menu to select target
                enemiesInRange.forEach(enemy => {
                    options.push({ 
                        text: `Attack (${enemy.name})`, 
                        action: () => this.handleAttack(activeUnit, enemy, enemy.tileX, enemy.tileY) 
                    });
                });
            }
        }
        
        // Wait
        options.push({ text: 'Wait', action: () => this.handleWait(activeUnit) });
        
        // Cancel
        options.push({ text: 'Cancel', action: () => this.handleCancelAfterMove(activeUnit) });
        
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
            // Clear ranges when cancelling
            this.scene.hoverHandler.rangeVisualization.clear();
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

