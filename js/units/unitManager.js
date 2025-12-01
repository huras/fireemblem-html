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
        this.units.set(unit.id, unit);
        this.unitRenderer.renderUnit(unit);
    }
    
    getUnit(unitId) {
        return this.units.get(unitId);
    }
    
    getUnitAt(tileX, tileY) {
        for (const unit of this.units.values()) {
            if (unit.tileX === tileX && unit.tileY === tileY) {
                return unit;
            }
        }
        return null;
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
            this.unitRenderer.removeUnit(unitId);
            this.units.delete(unitId);
        }
    }
}

