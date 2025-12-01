import { CONFIG, debugLog } from '../config.js';
import { CombatFormulas } from './combatFormulas.js';

export class CombatSystem {
    constructor() {
        this.formulas = new CombatFormulas();
        debugLog('CombatSystem initialized');
    }
    
    calculateCombat(attacker, defender) {
        debugLog(`Calculating combat: ${attacker.name} vs ${defender.name}`);
        
        // Get attacker's weapon
        const attackerWeapon = attacker.inventory.length > 0 ? attacker.inventory[0] : null;
        if (!attackerWeapon) {
            debugLog('Attacker has no weapon!');
            return {
                attackerHits: false,
                damage: 0,
                counterAttack: false,
                defenderHits: false,
                counterDamage: 0,
            };
        }
        
        // Calculate hit rate
        const hitRate = this.formulas.calculateHitRate(attacker, defender, attackerWeapon);
        const attackerHits = Math.random() * 100 < hitRate;
        
        // Calculate damage
        const damage = attackerHits ? this.formulas.calculateDamage(attacker, defender, attackerWeapon) : 0;
        
        // Check for critical
        const critRate = this.formulas.calculateCriticalRate(attacker, defender, attackerWeapon);
        const isCritical = Math.random() * 100 < critRate;
        const finalDamage = isCritical ? damage * 3 : damage;
        
        // Counter attack
        let counterAttack = false;
        let defenderHits = false;
        let counterDamage = 0;
        
        const defenderWeapon = defender.inventory.length > 0 ? defender.inventory[0] : null;
        if (defenderWeapon && defender.hp > 0) {
            // Check if defender can counter (range check)
            const attackerRange = attackerWeapon.range || 1;
            const defenderRange = defenderWeapon.range || 1;
            
            if (defenderRange >= attackerRange) {
                counterAttack = true;
                const counterHitRate = this.formulas.calculateHitRate(defender, attacker, defenderWeapon);
                defenderHits = Math.random() * 100 < counterHitRate;
                
                if (defenderHits) {
                    counterDamage = this.formulas.calculateDamage(defender, attacker, defenderWeapon);
                    const counterCritRate = this.formulas.calculateCriticalRate(defender, attacker, defenderWeapon);
                    const isCounterCritical = Math.random() * 100 < counterCritRate;
                    counterDamage = isCounterCritical ? counterDamage * 3 : counterDamage;
                }
            }
        }
        
        const result = {
            attackerHits,
            damage: finalDamage,
            isCritical,
            counterAttack,
            defenderHits,
            counterDamage,
        };
        
        debugLog(`Combat result:`, result);
        return result;
    }
}



