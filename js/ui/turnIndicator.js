import { CONFIG, debugLog } from '../config.js';

export class TurnIndicator {
    constructor(scene) {
        this.scene = scene;
        this.element = document.getElementById('turn-indicator');
        this.centerElement = document.getElementById('turn-indicator-center');
        this.leftElement = document.getElementById('turn-indicator-left');
        this.countElement = document.getElementById('units-remaining-count');
        this.emojiElement = document.getElementById('units-remaining-emoji');
        this.skipButton = document.getElementById('skip-all-button');
        this.currentTurn = 'player'; // 'player', 'ally', or 'enemy'
        
        // Set up skip all button
        this.skipButton.onclick = () => {
            this.skipAllRemainingUnits();
        };
        
        debugLog('TurnIndicator initialized');
    }
    
    setPlayerTurn() {
        this.currentTurn = 'player';
        this.centerElement.textContent = 'Player Turn';
        this.element.className = 'player-turn';
        this.updateUnitsRemaining();
        debugLog('Turn indicator: Player Turn');
    }
    
    setAllyTurn() {
        this.currentTurn = 'ally';
        this.centerElement.textContent = 'Ally Turn';
        this.element.className = 'ally-turn';
        this.updateUnitsRemaining();
        debugLog('Turn indicator: Ally Turn');
    }
    
    setEnemyTurn() {
        this.currentTurn = 'enemy';
        this.centerElement.textContent = 'Enemy Turn';
        this.element.className = 'enemy-turn';
        this.updateUnitsRemaining();
        debugLog('Turn indicator: Enemy Turn');
    }
    
    getCurrentTurn() {
        return this.currentTurn;
    }
    
    updateUnitsRemaining() {
        if (!this.scene || !this.scene.unitManager) {
            return;
        }
        
        let unitsRemaining = 0;
        let emoji = '⚔️';
        
        if (this.currentTurn === 'player') {
            const ownedUnits = this.scene.unitManager.getOwnedUnits();
            unitsRemaining = ownedUnits.filter(unit => !unit.hasActed).length;
            emoji = '⚔️';
            // Show button only during player turn
            this.skipButton.style.display = unitsRemaining > 0 ? 'block' : 'none';
        } else if (this.currentTurn === 'ally') {
            const alliedUnits = this.scene.unitManager.getAlliedUnits();
            unitsRemaining = alliedUnits.filter(unit => !unit.hasActed).length;
            emoji = '💚';
            this.skipButton.style.display = 'none';
        } else {
            const enemyUnits = this.scene.unitManager.getEnemyUnits();
            unitsRemaining = enemyUnits.filter(unit => !unit.hasActed).length;
            emoji = '🔴';
            this.skipButton.style.display = 'none';
        }
        
        this.countElement.textContent = unitsRemaining;
        this.emojiElement.textContent = emoji;
        
        // Enable/disable button based on remaining units
        this.skipButton.disabled = unitsRemaining === 0;
    }
    
    skipAllRemainingUnits() {
        if (!this.scene || !this.scene.unitManager) {
            return;
        }
        
        if (this.currentTurn !== 'player') {
            debugLog('Can only skip units during player turn');
            return;
        }
        
        const ownedUnits = this.scene.unitManager.getOwnedUnits();
        const unitsToSkip = ownedUnits.filter(unit => !unit.hasActed);
        
        if (unitsToSkip.length === 0) {
            debugLog('No units to skip');
            return;
        }
        
        debugLog(`Skipping ${unitsToSkip.length} units`);
        
        // Mark all remaining units as acted
        for (const unit of unitsToSkip) {
            unit.hasActed = true;
            unit.remainingMovement = unit.movement;
            this.scene.unitManager.unitRenderer.updateUnitVisualState(unit);
        }
        
        // Clear any selected unit and action menu
        if (this.scene.gameState) {
            this.scene.gameState.setSelectedUnit(null);
            this.scene.gameState.setState(CONFIG.STATES.PLAYER_TURN_WAITING_COMMAND);
        }
        
        if (this.scene.clickHandler && this.scene.clickHandler.actionMenu) {
            this.scene.clickHandler.actionMenu.hide();
        }
        
        // Clear ranges
        if (this.scene.hoverHandler && this.scene.hoverHandler.rangeVisualization) {
            this.scene.hoverHandler.rangeVisualization.clear();
        }
        
        // Update display
        this.updateUnitsRemaining();
        
        // Check for turn end
        if (this.scene.checkTurnEnd) {
            this.scene.time.delayedCall(100, () => {
                this.scene.checkTurnEnd();
            });
        }
    }
}

