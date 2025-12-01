import { CONFIG, debugLog } from '../config.js';

export class TradeModal {
    constructor(scene, unitManager) {
        this.scene = scene;
        this.unitManager = unitManager;
        this.modalElement = null;
        this.selectedUnit = null;
        this.targetUnit = null;
        debugLog('TradeModal initialized');
    }
    
    show(unit1, unit2) {
        debugLog(`Showing trade modal: ${unit1.name} <-> ${unit2.name}`);
        
        this.hide();
        
        this.selectedUnit = unit1;
        this.targetUnit = unit2;
        
        // Determine if it's a store (owned vs allied/neutral) or free trade (owned vs owned)
        const isStore = (unit1.type === CONFIG.UNIT_TYPES.OWNED && 
                        (unit2.type === CONFIG.UNIT_TYPES.ALLIED || unit2.type === CONFIG.UNIT_TYPES.NEUTRAL)) ||
                       (unit2.type === CONFIG.UNIT_TYPES.OWNED && 
                        (unit1.type === CONFIG.UNIT_TYPES.ALLIED || unit1.type === CONFIG.UNIT_TYPES.NEUTRAL));
        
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
            <h2>${isStore ? 'Trade (Store)' : 'Trade'}</h2>
            <div style="display: flex; gap: 20px; margin: 20px 0;">
                <div style="flex: 1;">
                    <h3>${unit1.name}'s Inventory</h3>
                    <div id="unit1-inventory"></div>
                </div>
                <div style="flex: 1;">
                    <h3>${unit2.name}'s Inventory</h3>
                    <div id="unit2-inventory"></div>
                </div>
            </div>
        `;
        
        // Render inventories
        this.renderInventory(unit1, content.querySelector('#unit1-inventory'), true);
        this.renderInventory(unit2, content.querySelector('#unit2-inventory'), false);
        
        const closeBtn = document.createElement('button');
        closeBtn.className = 'cancel';
        closeBtn.textContent = 'Close';
        closeBtn.onclick = () => {
            debugLog('Trade modal closed');
            this.hide();
        };
        closeBtn.style.marginTop = '20px';
        
        content.appendChild(closeBtn);
        this.modalElement.appendChild(content);
        
        document.body.appendChild(this.modalElement);
    }
    
    renderInventory(unit, container, isLeft) {
        debugLog(`Rendering inventory for ${unit.name}`);
        
        const items = unit.inventory || [];
        
        items.forEach((item) => {
            const itemDiv = document.createElement('div');
            itemDiv.style.display = 'flex';
            itemDiv.style.alignItems = 'center';
            itemDiv.style.gap = '10px';
            itemDiv.style.padding = '5px';
            itemDiv.style.margin = '5px 0';
            itemDiv.style.backgroundColor = '#333333';
            itemDiv.style.border = '1px solid #666666';
            
            const itemName = document.createElement('span');
            itemName.textContent = item.name;
            itemName.style.flex = '1';
            
            itemDiv.appendChild(itemName);
            
            // Transfer button (if applicable)
            if (isLeft && this.targetUnit && this.targetUnit.type === CONFIG.UNIT_TYPES.OWNED) {
                // Free trade
                const transferBtn = document.createElement('button');
                transferBtn.textContent = '→';
                transferBtn.style.padding = '5px 10px';
                transferBtn.style.fontSize = '14px';
                transferBtn.onclick = () => {
                    this.transferItem(unit, this.targetUnit, item);
                };
                itemDiv.appendChild(transferBtn);
            }
            
            container.appendChild(itemDiv);
        });
        
        if (items.length === 0) {
            const emptyDiv = document.createElement('div');
            emptyDiv.textContent = 'No items';
            emptyDiv.style.color = '#888888';
            emptyDiv.style.fontStyle = 'italic';
            container.appendChild(emptyDiv);
        }
    }
    
    transferItem(fromUnit, toUnit, item) {
        debugLog(`Transferring ${item.name} from ${fromUnit.name} to ${toUnit.name}`);
        
        // Remove from source
        const index = fromUnit.inventory.indexOf(item);
        if (index > -1) {
            fromUnit.inventory.splice(index, 1);
        }
        
        // Add to target
        toUnit.inventory.push(item);
        
        // Refresh modal
        this.show(this.selectedUnit, this.targetUnit);
    }
    
    hide() {
        if (this.modalElement) {
            this.modalElement.remove();
            this.modalElement = null;
        }
        this.selectedUnit = null;
        this.targetUnit = null;
    }
}

