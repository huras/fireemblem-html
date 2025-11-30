// Game State Machine for absolute control over game state

const GAME_STATES = {
    PLAYER_TURN_WAITING_COMMAND: 'player_turn_waiting_command',  // Waiting for player to select a unit
    PLAYER_ACTION_DEFINITION: 'player_action_definition',        // Unit selected, defining action
    ACTION_SELECT_DESTINATION: 'action_select_destination',       // Sub-state: selecting move destination
    ACTION_SELECT_TARGET: 'action_select_target',                // Sub-state: selecting attack target
    ANIMATING_ACTION_RESOLUTION: 'animating_action_resolution',   // Animations playing
    ENEMY_TURN: 'enemy_turn',                                     // Enemy AI phase
    TURN_TRANSITION: 'turn_transition',                          // Brief state between turns
    // Legacy states kept for compatibility during migration
    IDLE: 'idle',
    UNIT_SELECTED: 'unit_selected',
    ATTACK_MODE: 'attack_mode',
    MOVING: 'moving',
    ATTACKING: 'attacking',
    BATTLE: 'battle',
    MENU_OPEN: 'menu_open',
    ANIMATING: 'animating'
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
        this.currentState = GAME_STATES.PLAYER_TURN_WAITING_COMMAND;
        this.currentPhase = PHASE_STATES.PLAYER_PHASE;
        this.selectedUnit = null;
        this.pendingAction = null;
        this.moveRangeTiles = new Set();
        this.attackRangeTiles = new Set();
        this.hoverPreview = {
            moveTiles: new Set(),
            attackTiles: new Set(),
            path: []
        };
        this.plannedAction = null;
        this.pendingEnemyTarget = null; // Store enemy target for attack menu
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
            [GAME_STATES.PLAYER_TURN_WAITING_COMMAND]: [
                GAME_STATES.PLAYER_ACTION_DEFINITION,
                GAME_STATES.ENEMY_TURN,
                GAME_STATES.TURN_TRANSITION
            ],
            [GAME_STATES.PLAYER_ACTION_DEFINITION]: [
                GAME_STATES.PLAYER_TURN_WAITING_COMMAND,
                GAME_STATES.ACTION_SELECT_DESTINATION,
                GAME_STATES.ACTION_SELECT_TARGET,
                GAME_STATES.ANIMATING_ACTION_RESOLUTION
            ],
            [GAME_STATES.ACTION_SELECT_DESTINATION]: [
                GAME_STATES.ANIMATING_ACTION_RESOLUTION,
                GAME_STATES.PLAYER_ACTION_DEFINITION
            ],
            [GAME_STATES.ACTION_SELECT_TARGET]: [
                GAME_STATES.ANIMATING_ACTION_RESOLUTION,
                GAME_STATES.PLAYER_ACTION_DEFINITION
            ],
            [GAME_STATES.ANIMATING_ACTION_RESOLUTION]: [
                GAME_STATES.PLAYER_TURN_WAITING_COMMAND,
                GAME_STATES.ENEMY_TURN
            ],
            [GAME_STATES.ENEMY_TURN]: [
                GAME_STATES.TURN_TRANSITION,
                GAME_STATES.PLAYER_TURN_WAITING_COMMAND
            ],
            [GAME_STATES.TURN_TRANSITION]: [
                GAME_STATES.PLAYER_TURN_WAITING_COMMAND,
                GAME_STATES.ENEMY_TURN
            ],
            // Legacy state transitions for compatibility
            [GAME_STATES.IDLE]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.MENU_OPEN,
                GAME_STATES.PLAYER_TURN_WAITING_COMMAND
            ],
            [GAME_STATES.UNIT_SELECTED]: [
                GAME_STATES.IDLE,
                GAME_STATES.ATTACK_MODE,
                GAME_STATES.MOVING,
                GAME_STATES.MENU_OPEN,
                GAME_STATES.PLAYER_ACTION_DEFINITION
            ],
            [GAME_STATES.ATTACK_MODE]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACKING,
                GAME_STATES.IDLE,
                GAME_STATES.PLAYER_ACTION_DEFINITION
            ],
            [GAME_STATES.MOVING]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACK_MODE,
                GAME_STATES.IDLE,
                GAME_STATES.ANIMATING,
                GAME_STATES.ANIMATING_ACTION_RESOLUTION
            ],
            [GAME_STATES.ATTACKING]: [
                GAME_STATES.BATTLE,
                GAME_STATES.IDLE,
                GAME_STATES.ANIMATING_ACTION_RESOLUTION
            ],
            [GAME_STATES.BATTLE]: [
                GAME_STATES.IDLE,
                GAME_STATES.ANIMATING,
                GAME_STATES.ANIMATING_ACTION_RESOLUTION
            ],
            [GAME_STATES.MENU_OPEN]: [
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.IDLE
            ],
            [GAME_STATES.ANIMATING]: [
                GAME_STATES.IDLE,
                GAME_STATES.UNIT_SELECTED,
                GAME_STATES.ATTACK_MODE,
                GAME_STATES.ANIMATING_ACTION_RESOLUTION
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
        this.moveRangeTiles.clear();
        this.attackRangeTiles.clear();
        this.clearHoverPreview();
        this.plannedAction = null;
        if (this.isState(GAME_STATES.PLAYER_ACTION_DEFINITION) || 
            this.isState(GAME_STATES.UNIT_SELECTED) || 
            this.isState(GAME_STATES.ATTACK_MODE)) {
            this.transition(GAME_STATES.PLAYER_TURN_WAITING_COMMAND);
        }
    }
    
    // Get move range tiles
    getMoveRangeTiles() {
        return this.moveRangeTiles;
    }
    
    // Get attack range tiles
    getAttackRangeTiles() {
        return this.attackRangeTiles;
    }
    
    // Set move range tiles
    setMoveRangeTiles(tiles) {
        this.moveRangeTiles.clear();
        if (Array.isArray(tiles)) {
            tiles.forEach(tile => {
                const key = typeof tile === 'object' ? `${tile.x},${tile.y}` : tile;
                this.moveRangeTiles.add(key);
            });
        } else if (tiles instanceof Set) {
            tiles.forEach(tile => this.moveRangeTiles.add(tile));
        }
    }
    
    // Set attack range tiles
    setAttackRangeTiles(tiles) {
        this.attackRangeTiles.clear();
        if (Array.isArray(tiles)) {
            tiles.forEach(tile => {
                const key = typeof tile === 'object' ? `${tile.x},${tile.y}` : tile;
                this.attackRangeTiles.add(key);
            });
        } else if (tiles instanceof Set) {
            tiles.forEach(tile => this.attackRangeTiles.add(tile));
        }
    }
    
    // Clear hover preview
    clearHoverPreview() {
        this.hoverPreview.moveTiles.clear();
        this.hoverPreview.attackTiles.clear();
        this.hoverPreview.path = [];
    }
    
    // Update highlights (called after state changes or hover events)
    updateHighlights() {
        // This will be implemented in game.js to coordinate with rendering
        if (typeof updateTileOverlays !== 'undefined') {
            updateTileOverlays();
        }
        if (typeof renderMap !== 'undefined') {
            renderMap();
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


