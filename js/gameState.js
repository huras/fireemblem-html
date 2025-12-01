import { CONFIG, debugLog } from './config.js';

export class GameStateManager {
    constructor(scene) {
        this.scene = scene;
        this.currentState = CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND;
        this.selectedUnit = null;
        this.pairUpData = null; // Store pair up selection data
        
        debugLog('GameStateManager initialized, starting in:', this.currentState);
    }
    
    setState(newState) {
        debugLog(`State change: ${this.currentState} -> ${newState}`);
        this.currentState = newState;
        // Call state change callback if set
        if (this.onStateChange) {
            this.onStateChange();
        }
    }
    
    getState() {
        return this.currentState;
    }
    
    setSelectedUnit(unit) {
        debugLog(`Selected unit: ${unit ? unit.name : 'null'}`);
        this.selectedUnit = unit;
    }
    
    getSelectedUnit() {
        return this.selectedUnit;
    }
    
    isState(state) {
        return this.currentState === state;
    }
    
    isPlayerTurnWaitingCommand() {
        return this.isState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
    }
    
    isPlayerActionDefinition() {
        return this.isState(CONFIG.STATES.PLAYER_ACTION_DEFINITION);
    }
    
    isMovingUnit() {
        return this.isState(CONFIG.STATES.MOVING_UNIT);
    }
}

