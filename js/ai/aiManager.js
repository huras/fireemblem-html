import { CONFIG, debugLog } from '../config.js';
import { AIBehavior, AI_BEHAVIORS } from './aiBehavior.js';
import { CombatSystem } from '../combat/combatSystem.js';

export class AIManager {
    constructor(scene, unitManager, rangeCalculator, movementSystem, mapSystem) {
        this.scene = scene;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.movementSystem = movementSystem;
        this.mapSystem = mapSystem;
        this.aiBehaviors = new Map(); // unit.id -> AIBehavior
        this.combatSystem = new CombatSystem();
        
        this.initializeAI();
        debugLog('AIManager initialized');
    }
    
    initializeAI() {
        // Initialize AI behaviors for all enemy units
        const enemyUnits = this.unitManager.getEnemyUnits();
        for (const unit of enemyUnits) {
            // Set chase behavior for chaser unit, aggressive for others
            let behaviorType = AI_BEHAVIORS.AGGRESSIVE;
            if (unit.id === 'chaser') {
                behaviorType = AI_BEHAVIORS.CHASE;
            }
            const behavior = new AIBehavior(unit, behaviorType);
            this.aiBehaviors.set(unit.id, behavior);
            debugLog(`Initialized AI for ${unit.name} with ${behaviorType} behavior`);
        }
        
        // Initialize AI behaviors for all allied units
        const alliedUnits = this.unitManager.getAlliedUnits();
        for (const unit of alliedUnits) {
            // Check if unit has healing staff - use healing behavior
            const hasHealStaff = unit.inventory.some(item => item.type === 'staff' && item.heal);
            const behaviorType = hasHealStaff ? 'healing' : AI_BEHAVIORS.DEFENSIVE;
            const behavior = new AIBehavior(unit, behaviorType);
            this.aiBehaviors.set(unit.id, behavior);
            debugLog(`Initialized AI for ally ${unit.name} with ${behaviorType} behavior`);
        }
    }
    
    setUnitBehavior(unitId, behavior) {
        const aiBehavior = this.aiBehaviors.get(unitId);
        if (aiBehavior) {
            aiBehavior.setBehavior(behavior);
        } else {
            const unit = this.unitManager.getUnit(unitId);
            if (unit) {
                const newBehavior = new AIBehavior(unit, behavior);
                this.aiBehaviors.set(unitId, newBehavior);
            }
        }
    }
    
    addCondition(unitId, condition) {
        const aiBehavior = this.aiBehaviors.get(unitId);
        if (aiBehavior) {
            aiBehavior.addCondition(condition);
        }
    }
    
    processAITurn() {
        debugLog('Processing AI turn (enemies)...');
        
        const enemyUnits = this.unitManager.getEnemyUnits();
        const unitsToAct = enemyUnits.filter(unit => !unit.hasActed && !this.movementSystem.movingUnits.has(unit.id));
        
        if (unitsToAct.length === 0) {
            debugLog('No AI units to act (all have acted or are currently moving)');
            return false;
        }
        
        // Process first unit that isn't already moving
        const unit = unitsToAct[0];
        
        // Double-check unit hasn't acted and isn't moving
        if (unit.hasActed) {
            debugLog(`Unit ${unit.name} has already acted, skipping`);
            return false;
        }
        
        if (this.movementSystem.movingUnits.has(unit.id)) {
            debugLog(`Unit ${unit.name} is already moving, skipping`);
            return false;
        }
        
        const aiBehavior = this.aiBehaviors.get(unit.id);
        
        if (!aiBehavior) {
            debugLog(`No AI behavior for ${unit.name}, skipping`);
            return false;
        }
        
        // Reset remaining movement at start of turn
        unit.remainingMovement = unit.movement;
        debugLog(`AI unit ${unit.name} starting turn with ${unit.remainingMovement} movement`);
        
        // Decide action
        const action = aiBehavior.decideAction(
            this.unitManager,
            this.rangeCalculator,
            this.movementSystem,
            this.mapSystem
        );
        
        debugLog(`AI ${unit.name} decided action: ${action.type}`);
        
        // Execute action
        this.executeAIAction(unit, action);
        
        return true;
    }
    
    processAllyAITurn() {
        debugLog('Processing AI turn (allies)...');
        
        const alliedUnits = this.unitManager.getAlliedUnits();
        const unitsToAct = alliedUnits.filter(unit => !unit.hasActed && !this.movementSystem.movingUnits.has(unit.id));
        
        if (unitsToAct.length === 0) {
            debugLog('No ally units to act (all have acted or are currently moving)');
            return false;
        }
        
        // Process first unit that isn't already moving
        const unit = unitsToAct[0];
        
        // Double-check unit hasn't acted and isn't moving
        if (unit.hasActed) {
            debugLog(`Ally unit ${unit.name} has already acted, skipping`);
            return false;
        }
        
        if (this.movementSystem.movingUnits.has(unit.id)) {
            debugLog(`Ally unit ${unit.name} is already moving, skipping`);
            return false;
        }
        
        const aiBehavior = this.aiBehaviors.get(unit.id);
        
        if (!aiBehavior) {
            debugLog(`No AI behavior for ally ${unit.name}, skipping`);
            return false;
        }
        
        // Reset remaining movement at start of turn
        unit.remainingMovement = unit.movement;
        debugLog(`Ally AI unit ${unit.name} starting turn with ${unit.remainingMovement} movement`);
        
        // Decide action
        const action = aiBehavior.decideAction(
            this.unitManager,
            this.rangeCalculator,
            this.movementSystem,
            this.mapSystem
        );
        
        debugLog(`Ally AI ${unit.name} decided action: ${action.type}`);
        
        // Execute action
        this.executeAIAction(unit, action);
        
        return true;
    }
    
    executeAIAction(unit, action) {
        debugLog(`Executing AI action for ${unit.name}: ${action.type}`);
        
        switch (action.type) {
            case 'wait':
                unit.hasActed = true;
                unit.remainingMovement = unit.movement;
                this.unitManager.unitRenderer.updateUnitVisualState(unit);
                break;
                
            case 'move':
                debugLog(`AI ${unit.name} attempting to move to (${action.targetX}, ${action.targetY})`);
                debugLog(`Unit ${unit.name} current position: (${unit.tileX}, ${unit.tileY}), remaining movement: ${unit.remainingMovement}`);
                
                // Use provided path if available, otherwise let moveUnitTo find path
                const moveSuccess = this.movementSystem.moveUnitTo(unit, action.targetX, action.targetY, action.path);
                if (!moveSuccess) {
                    debugLog(`AI movement failed for ${unit.name}, marking as acted`);
                    unit.hasActed = true;
                    unit.remainingMovement = unit.movement;
                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    break;
                }
                
                // After movement, check if we should attack or heal
                const moveData = this.movementSystem.movingUnits.get(unit.id);
                if (moveData) {
                    moveData.onComplete = () => {
                        debugLog(`AI movement complete for ${unit.name}`);
                        
                        // Check if we should attack after moving
                        if (action.attackAfterMove && action.attackTarget) {
                            debugLog(`${unit.name} will attack ${action.attackTarget.name} after movement`);
                            // Check if still in range
                            const weaponRange = unit.getAttackRange();
                            const isBow = unit.inventory.length > 0 && unit.inventory[0].type === 'bow';
                            const distance = Math.abs(unit.tileX - action.attackTarget.tileX) + 
                                           Math.abs(unit.tileY - action.attackTarget.tileY);
                            
                            if (distance <= weaponRange && distance > 0 && (!isBow || distance > 1)) {
                                // Execute attack
                                this.executeAIAction(unit, {
                                    type: 'attack',
                                    target: action.attackTarget,
                                    targetX: action.attackTarget.tileX,
                                    targetY: action.attackTarget.tileY
                                });
                            } else {
                                // Out of range, just mark as acted
                                unit.hasActed = true;
                                unit.remainingMovement = unit.movement;
                                this.unitManager.unitRenderer.updateUnitVisualState(unit);
                            }
                        } else if (action.healAfterMove && action.healTarget) {
                            debugLog(`${unit.name} will heal ${action.healTarget.name} after movement`);
                            // Check if still in heal range
                            const healStaff = unit.inventory.find(item => item.type === 'staff' && item.heal);
                            if (healStaff) {
                                const healRange = healStaff.range || 1;
                                const distance = Math.abs(unit.tileX - action.healTarget.tileX) + 
                                               Math.abs(unit.tileY - action.healTarget.tileY);
                                
                                if (distance <= healRange && distance > 0) {
                                    // Execute heal
                                    this.executeAIAction(unit, {
                                        type: 'heal',
                                        target: action.healTarget,
                                        targetX: action.healTarget.tileX,
                                        targetY: action.healTarget.tileY
                                    });
                                } else {
                                    // Out of range, just mark as acted
                                    unit.hasActed = true;
                                    unit.remainingMovement = unit.movement;
                                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                                }
                            }
                        } else {
                            // Just mark as acted
                            unit.hasActed = true;
                            unit.remainingMovement = unit.movement;
                            this.unitManager.unitRenderer.updateUnitVisualState(unit);
                        }
                    };
                } else {
                    debugLog(`Warning: No moveData found for ${unit.name} after moveUnitTo call`);
                }
                break;
                
            case 'attack':
                // Validate weapon range before executing attack
                if (!action.target) {
                    debugLog(`AI attack cancelled: target is null for ${unit.name}`);
                    unit.hasActed = true;
                    unit.remainingMovement = unit.movement;
                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    break;
                }
                
                // Get fresh target reference from unitManager to ensure it still exists
                const targetUnit = this.unitManager.getUnit(action.target.id);
                if (!targetUnit) {
                    debugLog(`AI attack cancelled: target ${action.target.name || action.target.id} no longer exists`);
                    unit.hasActed = true;
                    unit.remainingMovement = unit.movement;
                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    break;
                }
                
                // Validate weapon range (must obey weapon range logic including bow restrictions)
                const weaponRange = unit.getAttackRange();
                const isBow = unit.inventory.length > 0 && unit.inventory[0].type === 'bow';
                const distance = Math.abs(unit.tileX - targetUnit.tileX) + 
                               Math.abs(unit.tileY - targetUnit.tileY);
                
                // Check if in valid range (respecting bow range logic - bows skip adjacent tiles)
                const isValidRange = distance > 0 && 
                                   distance <= weaponRange && 
                                   (!isBow || distance > 1);
                
                if (!isValidRange) {
                    debugLog(`AI attack cancelled: ${unit.name} is out of range (distance: ${distance}, range: ${weaponRange}, isBow: ${isBow})`);
                    unit.hasActed = true;
                    unit.remainingMovement = unit.movement;
                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    break;
                }
                
                // Execute attack with animation
                debugLog(`${unit.name} attacking ${targetUnit.name} (distance: ${distance}, range: ${weaponRange}, isBow: ${isBow})`);
                
                // Calculate combat
                const prediction = this.combatSystem.calculateCombat(unit, targetUnit);
                
                // Use actionMenu's animation system for AI attacks
                if (this.scene.clickHandler && this.scene.clickHandler.actionMenu) {
                    this.scene.clickHandler.actionMenu.animateAttack(unit, targetUnit, prediction, true);
                } else {
                    // Fallback if actionMenu not available
                    debugLog('ActionMenu not available, executing attack without animation');
                    this.executeAIAttackDirect(unit, targetUnit, prediction);
                }
                break;
                
            case 'heal':
                // Execute heal with animation
                debugLog(`${unit.name} healing ${action.target.name}`);
                
                // Use actionMenu's healing system
                if (this.scene.clickHandler && this.scene.clickHandler.actionMenu) {
                    this.scene.clickHandler.actionMenu.executeHeal(unit, action.target, true);
                } else {
                    // Fallback direct heal
                    this.executeAIHealDirect(unit, action.target);
                }
                break;
        }
    }
    
    executeAIAttackDirect(attacker, defender, prediction) {
        // Fallback direct attack execution (no animation)
        debugLog(`Direct AI attack: ${attacker.name} -> ${defender.name}`);
        
        // Apply attacker damage
        if (prediction.attackerHits) {
            defender.hp = Math.max(0, defender.hp - prediction.damage);
            this.unitManager.unitRenderer.updateHPBar(defender);
            
            if (defender.hp <= 0) {
                debugLog(`${defender.name} defeated!`);
                this.unitManager.removeUnit(defender.id);
            }
        }
        
        // Counter attack
        if (defender.hp > 0 && prediction.counterAttack && prediction.defenderHits) {
            attacker.hp = Math.max(0, attacker.hp - prediction.counterDamage);
            this.unitManager.unitRenderer.updateHPBar(attacker);
            
            if (attacker.hp <= 0) {
                debugLog(`${attacker.name} defeated!`);
                this.unitManager.removeUnit(attacker.id);
            }
        }
        
        attacker.hasActed = true;
        attacker.remainingMovement = attacker.movement;
        this.unitManager.unitRenderer.updateUnitVisualState(attacker);
    }
    
    executeAIHealDirect(healer, target) {
        // Fallback direct heal execution (no animation)
        debugLog(`Direct AI heal: ${healer.name} -> ${target.name}`);
        
        const healStaff = healer.inventory.find(item => item.type === 'staff' && item.heal);
        if (!healStaff) {
            debugLog('No heal staff found');
            healer.hasActed = true;
            healer.remainingMovement = healer.movement;
            this.unitManager.unitRenderer.updateUnitVisualState(healer);
            return;
        }
        
        const healAmount = healStaff.heal || 10;
        const oldHp = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + healAmount);
        const actualHeal = target.hp - oldHp;
        
        debugLog(`${target.name} healed for ${actualHeal} HP (${target.hp}/${target.maxHp})`);
        
        // Update HP bar
        this.unitManager.unitRenderer.updateHPBar(target);
        
        healer.hasActed = true;
        healer.remainingMovement = healer.movement;
        this.unitManager.unitRenderer.updateUnitVisualState(healer);
    }
}

