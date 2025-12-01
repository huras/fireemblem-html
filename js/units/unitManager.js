import { CONFIG, debugLog } from '../config.js';
import { UnitRenderer } from './unitRenderer.js';
import { createSampleUnits } from './unitData.js';

export class UnitManager {
    constructor(scene) {
        this.scene = scene;
        this.units = new Map(); // key = unit.id
        this.unitRenderer = new UnitRenderer(scene);
        
        // Initialize with sample units
        this.initializeUnits();
        
        debugLog('UnitManager initialized');
    }
    
    initializeUnits() {
        debugLog('Initializing units...');
        const sampleUnits = createSampleUnits();
        
        for (const unit of sampleUnits) {
            this.addUnit(unit);
        }
    }
    
    addUnit(unit) {
        debugLog(`Adding unit: ${unit.name}`);
        
        // Check if position is already occupied (unless paired up)
        const existingUnit = this.getUnitAt(unit.tileX, unit.tileY);
        if (existingUnit && existingUnit.id !== unit.id) {
            // Check if units are paired
            const isPaired = (unit.pairedWith === existingUnit.id) || 
                           (existingUnit.pairedWith === unit.id);
            if (!isPaired) {
                debugLog(`WARNING: Cannot place ${unit.name} at (${unit.tileX}, ${unit.tileY}) - already occupied by ${existingUnit.name}`);
                // Find nearest empty tile
                let found = false;
                for (let radius = 1; radius <= 5 && !found; radius++) {
                    for (let dx = -radius; dx <= radius && !found; dx++) {
                        for (let dy = -radius; dy <= radius && !found; dy++) {
                            if (Math.abs(dx) + Math.abs(dy) === radius) {
                                const newX = unit.tileX + dx;
                                const newY = unit.tileY + dy;
                                if (!this.isUnitAt(newX, newY)) {
                                    unit.tileX = newX;
                                    unit.tileY = newY;
                                    found = true;
                                    debugLog(`Moved ${unit.name} to nearest empty tile: (${newX}, ${newY})`);
                                }
                            }
                        }
                    }
                }
            }
        }
        
        this.units.set(unit.id, unit);
        this.unitRenderer.renderUnit(unit);
    }
    
    getUnit(unitId) {
        return this.units.get(unitId);
    }
    
    getUnitAt(tileX, tileY) {
        // Find all units at this tile
        const unitsAtTile = [];
        for (const unit of this.units.values()) {
            if (unit.tileX === tileX && unit.tileY === tileY) {
                unitsAtTile.push(unit);
            }
        }
        
        if (unitsAtTile.length === 0) {
            return null;
        }
        
        // If multiple units (paired), return the front unit (the one with pairedWith set)
        // Front unit is the one that initiated the pair up
        for (const unit of unitsAtTile) {
            if (unit.pairedWith) {
                return unit; // This is the front unit
            }
        }
        
        // If no front unit found, return the first unit
        return unitsAtTile[0];
    }
    
    getAllUnitsAt(tileX, tileY) {
        // Get all units at a tile (useful for paired units)
        const unitsAtTile = [];
        for (const unit of this.units.values()) {
            if (unit.tileX === tileX && unit.tileY === tileY) {
                unitsAtTile.push(unit);
            }
        }
        return unitsAtTile;
    }
    
    getAllUnits() {
        return Array.from(this.units.values());
    }
    
    getUnitsByType(type) {
        return Array.from(this.units.values()).filter(u => u.type === type);
    }
    
    getOwnedUnits() {
        return this.getUnitsByType(CONFIG.UNIT_TYPES.OWNED);
    }
    
    getAlliedUnits() {
        return this.getUnitsByType(CONFIG.UNIT_TYPES.ALLIED);
    }
    
    getEnemyUnits() {
        return this.getUnitsByType(CONFIG.UNIT_TYPES.ENEMY);
    }
    
    moveUnit(unit, newTileX, newTileY) {
        debugLog(`Moving unit ${unit.name} from (${unit.tileX}, ${unit.tileY}) to (${newTileX}, ${newTileY})`);
        unit.tileX = newTileX;
        unit.tileY = newTileY;
        this.unitRenderer.updateUnitPosition(unit);
    }
    
    isUnitAt(tileX, tileY) {
        return this.getUnitAt(tileX, tileY) !== null;
    }
    
    removeUnit(unitId) {
        debugLog(`Removing unit: ${unitId}`);
        const unit = this.units.get(unitId);
        if (unit) {
            // Clear persistent enemy attack range if this unit's range is shown
            if (this.scene.hoverHandler && 
                this.scene.hoverHandler.rangeVisualization &&
                this.scene.hoverHandler.rangeVisualization.hasPersistentEnemyAttack(unitId)) {
                debugLog(`Clearing persistent attack range for removed unit: ${unitId}`);
                this.scene.hoverHandler.rangeVisualization.clearPersistentEnemyAttack(unitId);
            }
            
            this.unitRenderer.removeUnit(unitId);
            this.units.delete(unitId);
        }
    }
}

