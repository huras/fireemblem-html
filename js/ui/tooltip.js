import { CONFIG, debugLog } from '../config.js';
import { UIManager } from './uiManager.js';

export class Tooltip {
    constructor(scene) {
        this.scene = scene;
        this.uiManager = new UIManager(scene);
        this.tooltipElement = null;
        this.unitTooltipElement = null;
        debugLog('Tooltip initialized');
    }
    
    showTileInfo(tile, tileX, tileY, cursorX, cursorY) {
        debugLog(`Showing tile tooltip at (${tileX}, ${tileY}): ${tile.type}`);
        
        this.hide();
        
        // cursorX and cursorY are already in screen coordinates
        const containerBounds = document.getElementById('game-container').getBoundingClientRect();
        
        // Position tooltip at bottom-right of cursor
        const offsetX = 10;
        const offsetY = 10;
        
        // Create HTML tooltip element
        this.tooltipElement = document.createElement('div');
        this.tooltipElement.className = 'ui-tooltip';
        this.tooltipElement.innerHTML = `
            <div>Tile: ${tile.type}</div>
            <div>Walkable: ${tile.walkable ? 'Yes' : 'No'}</div>
            <div>Attackable: ${tile.attackable ? 'Yes' : 'No'}</div>
            <div>Pos: (${tileX}, ${tileY})</div>
        `;
        
        // Position relative to game container (cursorX/Y are already relative to container)
        this.tooltipElement.style.left = (cursorX - containerBounds.left + offsetX) + 'px';
        this.tooltipElement.style.top = (cursorY - containerBounds.top + offsetY) + 'px';
        
        document.getElementById('game-container').appendChild(this.tooltipElement);
    }
    
    showUnitInfo(unit, tileX, tileY, cursorX, cursorY) {
        debugLog(`Showing unit tooltip: ${unit.name}`);
        
        if (!this.tooltipElement) {
            this.showTileInfo(this.scene.mapSystem.getTileAt(tileX, tileY), tileX, tileY, cursorX, cursorY);
        }
        
        const containerBounds = document.getElementById('game-container').getBoundingClientRect();
        const offsetX = 10;
        const offsetY = 10;
        const tileTooltipHeight = 80; // Height of tile tooltip
        
        // Create unit info HTML element
        this.unitTooltipElement = document.createElement('div');
        this.unitTooltipElement.className = 'ui-tooltip';
        
        const weapon = unit.inventory.length > 0 ? unit.inventory[0].name : 'None';
        this.unitTooltipElement.innerHTML = `
            <div><strong>${unit.name} (${unit.type})</strong></div>
            <div>HP: ${unit.hp}/${unit.maxHp}</div>
            <div>Level: ${unit.level}</div>
            <div>Str: ${unit.strength} Mag: ${unit.magic}</div>
            <div>Skl: ${unit.skill} Spd: ${unit.speed}</div>
            <div>Lck: ${unit.luck}</div>
            <div>Def: ${unit.defense} Res: ${unit.resistance}</div>
            <div>Mov: ${unit.movement} (Remaining: ${unit.remainingMovement !== undefined ? unit.remainingMovement : unit.movement})</div>
            <div>Weapon: ${weapon}</div>
        `;
        
        // Position below tile tooltip
        this.unitTooltipElement.style.left = (cursorX - containerBounds.left + offsetX) + 'px';
        this.unitTooltipElement.style.top = (cursorY - containerBounds.top + offsetY + tileTooltipHeight) + 'px';
        
        document.getElementById('game-container').appendChild(this.unitTooltipElement);
    }
    
    hide() {
        if (this.tooltipElement) {
            this.tooltipElement.remove();
            this.tooltipElement = null;
        }
        if (this.unitTooltipElement) {
            this.unitTooltipElement.remove();
            this.unitTooltipElement = null;
        }
    }
}

