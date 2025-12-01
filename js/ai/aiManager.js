import { CONFIG, debugLog } from '../config.js';
import { AIBehavior, AI_BEHAVIORS } from './aiBehavior.js';

export class AIManager {
    constructor(scene, unitManager, rangeCalculator, movementSystem, mapSystem) {
        this.scene = scene;
        this.unitManager = unitManager;
        this.rangeCalculator = rangeCalculator;
        this.movementSystem = movementSystem;
        this.mapSystem = mapSystem;
        this.aiBehaviors = new Map(); // unit.id -> AIBehavior
        
        this.initializeAI();
        debugLog('AIManager initialized');
    }
    
    initializeAI() {
        // Initialize AI behaviors for all enemy units
        const enemyUnits = this.unitManager.getEnemyUnits();
        for (const unit of enemyUnits) {
            // Default to aggressive behavior
            const behavior = new AIBehavior(unit, AI_BEHAVIORS.AGGRESSIVE);
            this.aiBehaviors.set(unit.id, behavior);
            debugLog(`Initialized AI for ${unit.name} with ${AI_BEHAVIORS.AGGRESSIVE} behavior`);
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
        debugLog('Processing AI turn...');
        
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
                
                const moveSuccess = this.movementSystem.moveUnitTo(unit, action.targetX, action.targetY);
                if (!moveSuccess) {
                    debugLog(`AI movement failed for ${unit.name}, marking as acted`);
                    unit.hasActed = true;
                    unit.remainingMovement = unit.movement;
                    this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    break;
                }
                
                // After movement, mark as acted
                const moveData = this.movementSystem.movingUnits.get(unit.id);
                if (moveData) {
                    moveData.onComplete = () => {
                        debugLog(`AI movement complete for ${unit.name}, marking as acted`);
                        unit.hasActed = true;
                        unit.remainingMovement = unit.movement;
                        this.unitManager.unitRenderer.updateUnitVisualState(unit);
                    };
                } else {
                    debugLog(`Warning: No moveData found for ${unit.name} after moveUnitTo call`);
                }
                break;
                
            case 'attack':
                // For now, just mark as acted
                // In a full implementation, this would trigger combat
                unit.hasActed = true;
                unit.remainingMovement = unit.movement;
                this.unitManager.unitRenderer.updateUnitVisualState(unit);
                debugLog(`${unit.name} would attack ${action.target.name}`);
                break;
        }
    }
}

