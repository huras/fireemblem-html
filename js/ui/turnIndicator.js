import { CONFIG, debugLog } from '../config.js';

export class TurnIndicator {
    constructor() {
        this.element = document.getElementById('turn-indicator');
        this.currentTurn = 'player'; // 'player' or 'enemy'
        debugLog('TurnIndicator initialized');
    }
    
    setPlayerTurn() {
        this.currentTurn = 'player';
        this.element.textContent = 'Player Turn';
        this.element.className = 'player-turn';
        debugLog('Turn indicator: Player Turn');
    }
    
    setEnemyTurn() {
        this.currentTurn = 'enemy';
        this.element.textContent = 'Enemy Turn';
        this.element.className = 'enemy-turn';
        debugLog('Turn indicator: Enemy Turn');
    }
    
    getCurrentTurn() {
        return this.currentTurn;
    }
}

