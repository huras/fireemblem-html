// Game State Machine for absolute control over game state

const GAME_STATES = {
    IDLE: 'idle',                    // No unit selected, waiting for input
    UNIT_SELECTED: 'unit_selected',  // Unit is selected, showing movement range
    ATTACK_MODE: 'attack_mode',       // Attack mode active, showing attack range
    MOVING: 'moving',                // Unit is currently moving
    ATTACKING: 'attacking',           // Unit is attacking
    BATTLE: 'battle',                // Battle is in progress
    MENU_OPEN: 'menu_open',          // Menu (inventory, etc.) is open
    ANIMATING: 'animating'           // Animation in progress
};

const PHASE_STATES = {
    PLAYER_PHASE: 'player_phase',
    ENEMY_PHASE: 'enemy_phase',
    VICTORY: 'victory',
    DEFEAT: 'defeat'
};

// State machine controller
class GameStateMachine {
    constructor() {
        this.currentState = GAME_STATES.IDLE;
        this.currentPhase = PHASE_STATES.PLAYER_PHASE;
        this.selectedUnit = null;
        this.pendingAction = null;
        this.listeners = new Map();
    }
    
    // Transition to a new state
    transition(newState, data = {}) {
        const oldState = this.currentState;
        
        // Validate transition
        if (!this.canTransition(oldState, newState)) {
            console.warn(`Invalid transition from ${oldState} to ${newState}`);
            return false;
        }
        
        this.currentState = newState;
        
        // Store additional data
        if (data.unit) this.selectedUnit = data.unit;
        if (data.action) this.pendingAction = data.action;
        
        // Notify listeners
        this.notifyListeners(oldState, newState, data);
        
        return true;
    }
    
    // Check if transition is valid
    canTransition(from, to) {
        const validTransitions = {
            [GAME_STATES.IDLE]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.MENU_OPEN
            ],
            [GAME_STATES.UNIT_SELECTED]: [
                GAME_STATES.IDLE,
                GAME_STATES.ATTACK_MODE,
                GAME_STATES.MOVING,
                GAME_STATES.MENU_OPEN
            ],
            [GAME_STATES.ATTACK_MODE]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACKING,
                GAME_STATES.IDLE
            ],
            [GAME_STATES.MOVING]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACK_MODE,
                GAME_STATES.IDLE,
                GAME_STATES.ANIMATING
            ],
            [GAME_STATES.ATTACKING]: [
                GAME_STATES.BATTLE,
                GAME_STATES.IDLE
            ],
            [GAME_STATES.BATTLE]: [
                GAME_STATES.IDLE,
                GAME_STATES.ANIMATING
            ],
            [GAME_STATES.MENU_OPEN]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.IDLE
            ],
            [GAME_STATES.ANIMATING]: [
                GAME_STATES.IDLE,
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACK_MODE
            ]
        };
        
        return validTransitions[from]?.includes(to) ?? false;
    }
    
    // Get current state
    getState() {
        return this.currentState;
    }
    
    // Get current phase
    getPhase() {
        return this.currentPhase;
    }
    
    // Set phase
    setPhase(phase) {
        this.currentPhase = phase;
        this.notifyListeners(this.currentPhase, phase, { phase });
    }
    
    // Check if in specific state
    isState(state) {
        return this.currentState === state;
    }
    
    // Check if in specific phase
    isPhase(phase) {
        return this.currentPhase === phase;
    }
    
    // Check if can perform action
    canPerformAction(action) {
        switch(action) {
            case 'select_unit':
                return this.isState(GAME_STATES.IDLE) || 
                       this.isState(GAME_STATES.UNIT_SELECTED) ||
                       this.isState(GAME_STATES.ATTACK_MODE);
            case 'move':
                return this.isState(GAME_STATES.UNIT_SELECTED) && 
                       this.isPhase(PHASE_STATES.PLAYER_PHASE);
            case 'attack':
                return (this.isState(GAME_STATES.UNIT_SELECTED) || 
                        this.isState(GAME_STATES.ATTACK_MODE)) &&
                       this.isPhase(PHASE_STATES.PLAYER_PHASE);
            case 'wait':
                return this.isState(GAME_STATES.UNIT_SELECTED) ||
                       this.isState(GAME_STATES.ATTACK_MODE);
            case 'use_item':
                return this.isState(GAME_STATES.UNIT_SELECTED);
            default:
                return false;
        }
    }
    
    // Add state change listener
    onStateChange(callback) {
        const id = Date.now() + Math.random();
        this.listeners.set(id, callback);
        return id;
    }
    
    // Remove listener
    removeListener(id) {
        this.listeners.delete(id);
    }
    
    // Notify all listeners
    notifyListeners(oldState, newState, data) {
        this.listeners.forEach(callback => {
            try {
                callback(oldState, newState, data);
            } catch (error) {
                console.error('State listener error:', error);
            }
        });
    }
    
    // Reset to idle
    reset() {
        this.currentState = GAME_STATES.IDLE;
        this.selectedUnit = null;
        this.pendingAction = null;
    }
    
    // Get selected unit
    getSelectedUnit() {
        return this.selectedUnit;
    }
    
    // Clear selection
    clearSelection() {
        this.selectedUnit = null;
        if (this.isState(GAME_STATES.UNIT_SELECTED) || 
            this.isState(GAME_STATES.ATTACK_MODE)) {
            this.transition(GAME_STATES.IDLE);
        }
    }
}

// Global state machine instance
let gameStateMachine = new GameStateMachine();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        GAME_STATES,
        PHASE_STATES,
        GameStateMachine,
        gameStateMachine
    };
}


