import { CONFIG, debugLog } from '../config.js';

export class CombatModal {
    constructor(scene) {
        this.scene = scene;
        this.modalElement = null;
        debugLog('CombatModal initialized');
    }
    
    show(attacker, defender, prediction) {
        debugLog(`Showing combat modal: ${attacker.name} vs ${defender.name}`);
        
        this.hide();
        
        // Create HTML modal
        this.modalElement = document.createElement('div');
        this.modalElement.className = 'ui-modal';
        this.modalElement.onclick = (e) => {
            // Close if clicking on overlay (not content)
            if (e.target === this.modalElement) {
                this.hide();
            }
        };
        
        const content = document.createElement('div');
        content.className = 'ui-modal-content';
        content.onclick = (e) => e.stopPropagation(); // Prevent closing when clicking content
        
        content.innerHTML = `
            <h2>Combat Preview</h2>
            <div style="display: flex; gap: 20px; margin: 20px 0;">
                <div style="flex: 1;">
                    <h3>${attacker.name}</h3>
                    <div>HP: ${attacker.hp}/${attacker.maxHp}</div>
                    <div>Weapon: ${attacker.inventory[0]?.name || 'None'}</div>
                    <div>Hit: ${prediction.hitRate || 0}%</div>
                    <div>Damage: ${prediction.damage || 0}</div>
                    <div>Crit: ${prediction.critRate || 0}%</div>
                </div>
                <div style="flex: 1;">
                    <h3>${defender.name}</h3>
                    <div>HP: ${defender.hp}/${defender.maxHp}</div>
                    <div>Weapon: ${defender.inventory[0]?.name || 'None'}</div>
                    ${prediction.counterAttack ? `
                        <div>Counter Hit: ${prediction.counterHitRate || 0}%</div>
                        <div>Counter Damage: ${prediction.counterDamage || 0}</div>
                        <div>Counter Crit: ${prediction.counterCritRate || 0}%</div>
                    ` : '<div>No Counter</div>'}
                </div>
            </div>
        `;
        
        const buttonContainer = document.createElement('div');
        buttonContainer.style.textAlign = 'center';
        buttonContainer.style.marginTop = '20px';
        
        const confirmBtn = document.createElement('button');
        confirmBtn.className = 'confirm';
        confirmBtn.textContent = 'Confirm';
        confirmBtn.onclick = () => {
            debugLog('Combat confirmed');
            this.hide();
            if (this.onConfirm) {
                this.onConfirm();
            }
        };
        
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'cancel';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = () => {
            debugLog('Combat cancelled');
            this.hide();
        };
        
        buttonContainer.appendChild(confirmBtn);
        buttonContainer.appendChild(cancelBtn);
        content.appendChild(buttonContainer);
        this.modalElement.appendChild(content);
        
        document.body.appendChild(this.modalElement);
    }
    
    hide() {
        if (this.modalElement) {
            this.modalElement.remove();
            this.modalElement = null;
        }
    }
}

