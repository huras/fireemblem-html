import { CONFIG, debugLog } from '../config.js';

// Base unit data structure
export class Unit {
    constructor(data) {
        this.id = data.id;
        this.name = data.name;
        this.emoji = data.emoji;
        this.type = data.type; // owned, allied, enemy, neutral
        
        // Position
        this.tileX = data.tileX || 0;
        this.tileY = data.tileY || 0;
        
        // Stats
        this.level = data.level || 1;
        this.hp = data.hp || data.maxHp || 20;
        this.maxHp = data.maxHp || 20;
        this.strength = data.strength || 5;
        this.magic = data.magic || 0;
        this.skill = data.skill || 5;
        this.speed = data.speed || 5;
        this.luck = data.luck || 5;
        this.defense = data.defense || 5;
        this.resistance = data.resistance || 0;
        
        // Movement
        this.movement = data.movement || 5;
        this.remainingMovement = this.movement; // Track remaining movement
        
        // Inventory
        this.inventory = data.inventory || [];
        
        // Pair up
        this.pairedWith = null;
        this.pairedUnit = null;
        
        // Action state
        this.hasActed = false;
        
        debugLog(`Unit created: ${this.name} at (${this.tileX}, ${this.tileY})`);
    }
    
    getAttackRange() {
        // Get weapon range from equipped weapon
        if (this.inventory.length > 0) {
            const weapon = this.inventory[0];
            return weapon.range || 1; // Use weapon range, default to 1
        }
        return 1;
    }
    
    canMove() {
        return !this.hasActed;
    }
}

// Sample units based on Fire Emblem characters
export function createSampleUnits() {
    debugLog('Creating sample units...');
    
    const units = [
        // Lyn - Sword user, owned unit
        new Unit({
            id: 'lyn',
            name: 'Lyn',
            emoji: '⚔️',
            type: CONFIG.UNIT_TYPES.OWNED,
            tileX: 5,
            tileY: 5,
            level: 1,
            hp: 18,
            maxHp: 18,
            strength: 4,
            skill: 8,
            speed: 9,
            luck: 5,
            defense: 2,
            resistance: 1,
            movement: 6,
            inventory: [
                { id: 'iron-sword', name: 'Iron Sword', type: 'sword', might: 5, hit: 90, range: 1 },
            ],
        }),
        
        // Eirika - Sword user, owned unit
        new Unit({
            id: 'eirika',
            name: 'Eirika',
            emoji: '🗡️',
            type: CONFIG.UNIT_TYPES.OWNED,
            tileX: 6,
            tileY: 5,
            level: 1,
            hp: 17,
            maxHp: 17,
            strength: 4,
            skill: 9,
            speed: 10,
            luck: 6,
            defense: 3,
            resistance: 2,
            movement: 6,
            inventory: [
                { id: 'iron-sword', name: 'Iron Sword', type: 'sword', might: 5, hit: 90, range: 1 },
            ],
        }),
        
        // Archer - Bow user, owned unit (blue team)
        new Unit({
            id: 'archer-blue',
            name: 'Archer',
            emoji: '🏹',
            type: CONFIG.UNIT_TYPES.OWNED,
            tileX: 7,
            tileY: 5,
            level: 1,
            hp: 18,
            maxHp: 18,
            strength: 5,
            skill: 6,
            speed: 5,
            luck: 4,
            defense: 3,
            resistance: 2,
            movement: 5,
            inventory: [
                { id: 'iron-bow', name: 'Iron Bow', type: 'bow', might: 6, hit: 85, range: 2 },
            ],
        }),
        
        // Rinkah - Axe user, enemy unit
        new Unit({
            id: 'rinkah',
            name: 'Rinkah',
            emoji: '🪓',
            type: CONFIG.UNIT_TYPES.ENEMY,
            tileX: 10,
            tileY: 10,
            level: 1,
            hp: 20,
            maxHp: 20,
            strength: 6,
            skill: 5,
            speed: 6,
            luck: 3,
            defense: 5,
            resistance: 1,
            movement: 5,
            inventory: [
                { id: 'iron-axe', name: 'Iron Axe', type: 'axe', might: 7, hit: 75, range: 1 },
            ],
        }),
        
        // Archer - Bow user, enemy unit (red team)
        new Unit({
            id: 'archer1',
            name: 'Archer',
            emoji: '🏹',
            type: CONFIG.UNIT_TYPES.ENEMY,
            tileX: 12,
            tileY: 10,
            level: 1,
            hp: 18,
            maxHp: 18,
            strength: 5,
            skill: 6,
            speed: 5,
            luck: 4,
            defense: 3,
            resistance: 2,
            movement: 5,
            inventory: [
                { id: 'iron-bow', name: 'Iron Bow', type: 'bow', might: 6, hit: 85, range: 2 },
            ],
        }),
        
        // Chaser - Sword user, enemy unit that chases closest unit
        new Unit({
            id: 'chaser',
            name: 'Chaser',
            emoji: '⚔️',
            type: CONFIG.UNIT_TYPES.ENEMY,
            tileX: 15,
            tileY: 10,
            level: 1,
            hp: 19,
            maxHp: 19,
            strength: 5,
            skill: 7,
            speed: 7,
            luck: 4,
            defense: 3,
            resistance: 1,
            movement: 6,
            inventory: [
                { id: 'iron-sword', name: 'Iron Sword', type: 'sword', might: 5, hit: 90, range: 1 },
            ],
        }),
        
        // Healer - Staff user, allied unit (helps blue team)
        new Unit({
            id: 'healer1',
            name: 'Healer',
            emoji: '💚',
            type: CONFIG.UNIT_TYPES.ALLIED,
            tileX: 8,
            tileY: 5,
            level: 1,
            hp: 16,
            maxHp: 16,
            strength: 2,
            magic: 8,
            skill: 6,
            speed: 6,
            luck: 7,
            defense: 2,
            resistance: 8,
            movement: 5,
            inventory: [
                { id: 'heal-staff', name: 'Heal Staff', type: 'staff', might: 0, hit: 100, range: 1, heal: 10 },
            ],
        }),
        
        // Archer - Bow user, allied unit (green team)
        new Unit({
            id: 'archer-green',
            name: 'Archer',
            emoji: '🏹',
            type: CONFIG.UNIT_TYPES.ALLIED,
            tileX: 9,
            tileY: 5,
            level: 1,
            hp: 18,
            maxHp: 18,
            strength: 5,
            skill: 6,
            speed: 5,
            luck: 4,
            defense: 3,
            resistance: 2,
            movement: 5,
            inventory: [
                { id: 'iron-bow', name: 'Iron Bow', type: 'bow', might: 6, hit: 85, range: 2 },
            ],
        }),
    ];
    
    debugLog(`Created ${units.length} sample units`);
    return units;
}

