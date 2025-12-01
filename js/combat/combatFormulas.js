import { CONFIG, debugLog } from '../config.js';

export class CombatFormulas {
    constructor() {
        debugLog('CombatFormulas initialized');
    }
    
    calculateHitRate(attacker, defender, weapon) {
        debugLog(`Calculating hit rate for ${attacker.name} with ${weapon.name}`);
        
        // Base hit rate from weapon
        let hitRate = weapon.hit || 80;
        
        // Add skill
        hitRate += attacker.skill * 2;
        
        // Add luck
        hitRate += attacker.luck;
        
        // Subtract enemy's avoid (speed * 2 + luck)
        const avoid = defender.speed * 2 + defender.luck;
        hitRate -= avoid;
        
        // Weapon triangle bonus/penalty
        const triangleBonus = this.getWeaponTriangleBonus(weapon.type, defender.inventory[0]?.type);
        hitRate += triangleBonus;
        
        // Clamp between 0 and 100
        hitRate = Math.max(0, Math.min(100, hitRate));
        
        debugLog(`Hit rate: ${hitRate}%`);
        return hitRate;
    }
    
    calculateDamage(attacker, defender, weapon) {
        debugLog(`Calculating damage for ${attacker.name} with ${weapon.name}`);
        
        // Base damage = weapon might + strength (or magic for magic weapons)
        let damage = weapon.might || 0;
        
        if (weapon.type === 'magic' || weapon.type === 'staff') {
            damage += attacker.magic;
        } else {
            damage += attacker.strength;
        }
        
        // Subtract defense or resistance
        if (weapon.type === 'magic' || weapon.type === 'staff') {
            damage -= defender.resistance;
        } else {
            damage -= defender.defense;
        }
        
        // Weapon triangle bonus/penalty
        const triangleBonus = this.getWeaponTriangleBonus(weapon.type, defender.inventory[0]?.type);
        damage += triangleBonus;
        
        // Minimum damage of 0
        damage = Math.max(0, damage);
        
        debugLog(`Damage: ${damage}`);
        return damage;
    }
    
    calculateCriticalRate(attacker, defender, weapon) {
        debugLog(`Calculating critical rate for ${attacker.name}`);
        
        // Base crit = skill / 2
        let critRate = attacker.skill / 2;
        
        // Weapon triangle bonus
        const triangleBonus = this.getWeaponTriangleBonus(weapon.type, defender.inventory[0]?.type);
        critRate += triangleBonus;
        
        // Clamp between 0 and 100
        critRate = Math.max(0, Math.min(100, critRate));
        
        debugLog(`Critical rate: ${critRate}%`);
        return critRate;
    }
    
    getWeaponTriangleBonus(attackerType, defenderType) {
        if (!defenderType) {
            return 0;
        }
        
        // Weapon triangle: Sword > Axe > Lance > Sword
        // Advantage: +15 hit, +1 damage
        // Disadvantage: -15 hit, -1 damage
        
        if (attackerType === 'sword' && defenderType === 'axe') {
            return 15; // Hit bonus
        } else if (attackerType === 'axe' && defenderType === 'lance') {
            return 15;
        } else if (attackerType === 'lance' && defenderType === 'sword') {
            return 15;
        } else if (attackerType === 'axe' && defenderType === 'sword') {
            return -15; // Hit penalty
        } else if (attackerType === 'lance' && defenderType === 'axe') {
            return -15;
        } else if (attackerType === 'sword' && defenderType === 'lance') {
            return -15;
        }
        
        return 0;
    }
}



