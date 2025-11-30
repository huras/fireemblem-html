// UI update functions for map-based system

// Update all UI elements
function updateUI() {
    updateTurnIndicator();
    updateSelectedUnitInfo();
    updateInventory();
}

// Update turn indicator
function updateTurnIndicator() {
    const turnNumber = getTurnNumber ? getTurnNumber() : 1;
    const phase = getCurrentPhase ? getCurrentPhase() : PHASES.PLAYER;
    
    const turnNumberElement = document.getElementById('turnNumber');
    const phaseIndicator = document.getElementById('phaseIndicator');
    
    if (turnNumberElement) {
        turnNumberElement.textContent = turnNumber;
    }
    
    if (phaseIndicator) {
        phaseIndicator.textContent = phase === PHASES.PLAYER ? 'Player Phase' : 'Enemy Phase';
        phaseIndicator.className = `phase-indicator ${phase === PHASES.ENEMY ? 'enemy-phase' : ''}`;
    }
    
    // Update end turn button disabled state
    updateEndTurnButton();
}

// Update end turn button disabled state based on current phase
function updateEndTurnButton() {
    const endTurnBtn = document.getElementById('endTurnBtn');
    if (!endTurnBtn) return;
    
    const phase = getCurrentPhase ? getCurrentPhase() : PHASES.PLAYER;
    const isPlayerPhase = phase === PHASES.PLAYER;
    
    // Disable button during non-player turns (enemy phase, battle phase, etc.)
    endTurnBtn.disabled = !isPlayerPhase;
    
    // Add visual styling for disabled state
    if (endTurnBtn.disabled) {
        endTurnBtn.style.opacity = '0.5';
        endTurnBtn.style.cursor = 'not-allowed';
    } else {
        endTurnBtn.style.opacity = '1';
        endTurnBtn.style.cursor = 'pointer';
    }
}

// Update selected unit info panel
function updateSelectedUnitInfo() {
    const selectedUnit = getSelectedUnit ? getSelectedUnit() : null;
    const unitInfoPanel = document.getElementById('unitInfoPanel');
    
    if (!selectedUnit) {
        // Hide unit info panel
        if (unitInfoPanel) {
            unitInfoPanel.style.display = 'none';
        }
        
        // Clear all unit info fields
        const nameElement = document.getElementById('selectedUnitName');
        if (nameElement) nameElement.textContent = 'Select a Unit';
        
        const classElement = document.getElementById('selectedUnitClass');
        if (classElement) classElement.textContent = '';
        
        // Clear level
        const levelElement = document.getElementById('selectedUnitLevel');
        if (levelElement) levelElement.textContent = '1';
        
        // Clear EXP
        const expFill = document.getElementById('selectedUnitEXPFill');
        const expText = document.getElementById('selectedUnitEXPText');
        if (expFill && expText) {
            expFill.style.width = '0%';
            expText.textContent = '0/100';
        }
        
        // Clear HP
        const hpFill = document.getElementById('selectedUnitHPFill');
        const hpText = document.getElementById('selectedUnitHPText');
        if (hpFill && hpText) {
            hpFill.style.width = '0%';
            hpText.textContent = '0/0';
        }
        
        // Clear stats
        const strElement = document.getElementById('selectedUnitSTR');
        if (strElement) strElement.textContent = '0';
        
        const defElement = document.getElementById('selectedUnitDEF');
        if (defElement) defElement.textContent = '0';
        
        const spdElement = document.getElementById('selectedUnitSPD');
        if (spdElement) spdElement.textContent = '0';
        
        const sklElement = document.getElementById('selectedUnitSKL');
        if (sklElement) sklElement.textContent = '0';
        
        const movElement = document.getElementById('selectedUnitMOV');
        if (movElement) movElement.textContent = '0';
        
        const lukElement = document.getElementById('selectedUnitLUK');
        if (lukElement) lukElement.textContent = '0';
        
        // Clear weapon
        const weaponDisplay = document.getElementById('selectedUnitWeapon');
        if (weaponDisplay) {
            const icon = weaponDisplay.querySelector('.weapon-icon');
            const type = weaponDisplay.querySelector('.weapon-type');
            if (icon) icon.textContent = '⚔️';
            if (type) type.textContent = '-';
        }
        
        return;
    }
    
    // Show unit info panel
    if (unitInfoPanel) {
        unitInfoPanel.style.display = 'block';
    }
    
    // Update name
    const nameElement = document.getElementById('selectedUnitName');
    if (nameElement) nameElement.textContent = selectedUnit.name;
    
    // Update class
    const classElement = document.getElementById('selectedUnitClass');
    if (classElement) classElement.textContent = selectedUnit.class;
    
    // Update level
    const levelElement = document.getElementById('selectedUnitLevel');
    if (levelElement) levelElement.textContent = selectedUnit.level || 1;
    
    // Update EXP
    const expFill = document.getElementById('selectedUnitEXPFill');
    const expText = document.getElementById('selectedUnitEXPText');
    if (expFill && expText) {
        const exp = selectedUnit.experience || 0;
        const expPercent = (exp / 100) * 100;
        expFill.style.width = `${expPercent}%`;
        expText.textContent = `${exp}/100`;
    }
    
    // Update HP
    const hpFill = document.getElementById('selectedUnitHPFill');
    const hpText = document.getElementById('selectedUnitHPText');
    if (hpFill && hpText) {
        const hpPercent = (selectedUnit.currentHP / selectedUnit.maxHP) * 100;
        hpFill.style.width = `${hpPercent}%`;
        hpText.textContent = `${selectedUnit.currentHP}/${selectedUnit.maxHP}`;
        
        // Update HP bar color
        hpFill.classList.remove('low', 'medium');
        if (hpPercent <= 30) {
            hpFill.classList.add('low');
        } else if (hpPercent <= 60) {
            hpFill.classList.add('medium');
        }
    }
    
    // Update stats
    const strElement = document.getElementById('selectedUnitSTR');
    if (strElement) strElement.textContent = selectedUnit.str || 0;
    
    const defElement = document.getElementById('selectedUnitDEF');
    if (defElement) defElement.textContent = selectedUnit.def || 0;
    
    const spdElement = document.getElementById('selectedUnitSPD');
    if (spdElement) spdElement.textContent = selectedUnit.spd || 0;
    
    const sklElement = document.getElementById('selectedUnitSKL');
    if (sklElement) sklElement.textContent = selectedUnit.skl || 0;
    
    const movElement = document.getElementById('selectedUnitMOV');
    if (movElement) movElement.textContent = selectedUnit.mov || 0;
    
    const lukElement = document.getElementById('selectedUnitLUK');
    if (lukElement) lukElement.textContent = selectedUnit.luk || 0;
    
    // Update weapon
    const weaponDisplay = document.getElementById('selectedUnitWeapon');
    if (weaponDisplay) {
        const weapon = getUnitWeapon ? getUnitWeapon(selectedUnit) : null;
        if (weapon) {
            const icon = weaponDisplay.querySelector('.weapon-icon');
            const type = weaponDisplay.querySelector('.weapon-type');
            
            if (icon) icon.textContent = getWeaponEmoji(weapon.weaponType || selectedUnit.weapon);
            if (type) type.textContent = weapon.name || weapon.weaponType || selectedUnit.weapon;
        } else {
            const icon = weaponDisplay.querySelector('.weapon-icon');
            const type = weaponDisplay.querySelector('.weapon-type');
            if (icon) icon.textContent = '⚔️';
            if (type) type.textContent = selectedUnit.weapon || '-';
        }
    }
}

// Update inventory display
function updateInventory() {
    const inventoryList = document.getElementById('inventoryList');
    if (!inventoryList) return;
    
    const selectedUnit = getSelectedUnit ? getSelectedUnit() : null;
    
    if (!selectedUnit || !selectedUnit.inventory || selectedUnit.inventory.length === 0) {
        inventoryList.innerHTML = '<div class="inventory-empty">No items</div>';
        return;
    }
    
    inventoryList.innerHTML = '';
    
    selectedUnit.inventory.forEach((item, index) => {
        const itemElement = document.createElement('div');
        itemElement.className = 'inventory-item';
        
        if (item.type === ITEM_TYPES.WEAPON) {
            itemElement.classList.add('equipped');
            itemElement.textContent = `${item.name} (${item.uses}/${item.maxUses})`;
            itemElement.title = `Might: ${item.might}, Hit: ${item.hit}%, Crit: ${item.crit}%`;
        } else if (item.type === ITEM_TYPES.CONSUMABLE) {
            itemElement.textContent = `${item.name} (${item.uses}/${item.maxUses})`;
            itemElement.title = item.effect === 'heal' ? `Heals ${item.healAmount} HP` : '';
        }
        
        // Add click handler for items
        itemElement.addEventListener('click', () => {
            handleItemUse(selectedUnit, index);
        });
        
        inventoryList.appendChild(itemElement);
    });
}

// Handle item use
function handleItemUse(unit, itemIndex) {
    if (!unit || !unit.inventory || itemIndex >= unit.inventory.length) return;
    
    const item = unit.inventory[itemIndex];
    
    if (item.type === ITEM_TYPES.CONSUMABLE) {
        if (typeof useConsumable !== 'undefined') {
            const used = useConsumable(unit, itemIndex);
            if (used) {
                addLogEntry(`${unit.name} used ${item.name}!`, 'player-action');
                updateUI();
                updateInventory();
            }
        }
    } else if (item.type === ITEM_TYPES.WEAPON) {
        // Could implement weapon swapping here
        addLogEntry(`${unit.name} is already using ${item.name}`, 'info');
    }
}

// Add log entry
function addLogEntry(message, className = '') {
    const logContent = document.getElementById('battleLogContent');
    if (!logContent) return;
    
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${className}`;
    logEntry.textContent = message;
    
    logContent.appendChild(logEntry);
    logContent.scrollTop = logContent.scrollHeight;
}

// Display battle result
function displayBattleResult(result) {
    const modal = document.getElementById('resultModal');
    const title = document.getElementById('resultTitle');
    const message = document.getElementById('resultMessage');
    
    if (!modal) return;
    
    if (title) {
        if (result === 'victory') {
            title.textContent = 'Victory!';
            title.className = 'result-title victory';
        } else {
            title.textContent = 'Defeat...';
            title.className = 'result-title defeat';
        }
    }
    
    if (message) {
        if (result === 'victory') {
            message.textContent = 'All enemies have been defeated!';
        } else {
            message.textContent = 'All player units have been defeated...';
        }
    }
    
    modal.style.display = 'flex';
}

// Animate map battle (placeholder for future animation enhancements)
// Get unit element from the map by coordinates
function getUnitElement(unit) {
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid || !unit) return null;
    
    const tileElement = mapGrid.querySelector(`[data-x="${unit.x}"][data-y="${unit.y}"]`);
    if (!tileElement) return null;
    
    const unitContainer = tileElement.querySelector('.unit-container');
    if (!unitContainer) return null;
    
    return unitContainer.querySelector('.unit-on-tile');
}

// Get HP bar element from the map by unit
function getHPBarElement(unit) {
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid || !unit) return null;
    
    const tileElement = mapGrid.querySelector(`[data-x="${unit.x}"][data-y="${unit.y}"]`);
    if (!tileElement) return null;
    
    const unitContainer = tileElement.querySelector('.unit-container');
    if (!unitContainer) return null;
    
    return unitContainer.querySelector('.map-unit-hp-bar-fill');
}

// Animate attack flash effect
async function animateAttackFlash(attackerElement, isCritical = false) {
    if (!attackerElement) return;
    
    const originalTransform = attackerElement.style.transform || '';
    const flashClass = isCritical ? 'attack-flash-critical' : 'attack-flash';
    
    // Add flash class
    attackerElement.classList.add(flashClass);
    
    // Move unit slightly forward (attack motion)
    const direction = attackerElement.classList.contains('player') ? 'translate(-2px, -2px)' : 'translate(2px, -2px)';
    attackerElement.style.transform = `${originalTransform} ${direction}`;
    attackerElement.style.transition = 'transform 0.15s ease-out';
    
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Return to original position
    attackerElement.style.transform = originalTransform;
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Remove flash class
    attackerElement.classList.remove(flashClass);
    attackerElement.style.transition = '';
}

// Animate HP bar decrease
async function animateHPBar(unit, oldHP, newHP, maxHP, isCritical = false) {
    const hpBar = getHPBarElement(unit);
    if (!hpBar) return;
    
    // Calculate percentages
    const oldPercent = Math.max(0, Math.min(100, (oldHP / maxHP) * 100));
    const newPercent = Math.max(0, Math.min(100, (newHP / maxHP) * 100));
    
    // Calculate damage
    const damage = oldHP - newHP;
    if (damage <= 0) return;
    
    // Show damage number (always show, critical gets special styling)
    createDamageNumber(unit.x, unit.y, damage, isCritical);
    
    // Set current width to old percent (in case bar wasn't updated yet)
    const currentWidth = hpBar.style.width || `${oldPercent}%`;
    if (!hpBar.style.width || !currentWidth.includes('%')) {
        hpBar.style.width = `${oldPercent}%`;
    }
    
    // Force a reflow to ensure the old width is applied
    hpBar.offsetHeight;
    
    // Update HP color classes based on new percentage
    hpBar.classList.remove('hp-high', 'hp-medium', 'hp-low');
    if (newPercent <= 30) {
        hpBar.classList.add('hp-low');
        hpBar.style.background = 'linear-gradient(180deg,rgb(249, 8, 8) 0%,rgb(108, 12, 26) 100%)';
    } else if (newPercent <= 60) {
        hpBar.classList.add('hp-medium');
        hpBar.style.background = 'linear-gradient(180deg, #ffd93d 0%,rgb(144, 108, 16) 100%)';
    } else {
        hpBar.classList.add('hp-high');
        hpBar.style.background = 'linear-gradient(180deg,rgb(0, 249, 50) 0%,rgb(41, 147, 58) 100%)';
    }
    
    // Animate HP decrease smoothly
    hpBar.style.transition = 'width 0.6s ease-out, background 0.3s ease';
    hpBar.style.width = `${newPercent}%`;
    
    // Update unit HP for tooltip
    unit.currentHP = newHP;
    const unitElement = getUnitElement(unit);
    if (unitElement) {
        const level = unit.level || 1;
        unitElement.title = `${unit.name} (${unit.class}) Lv.${level} - HP: ${newHP}/${maxHP}`;
    }
    
    await new Promise(resolve => setTimeout(resolve, 600));
}

// Create floating damage number
function createDamageNumber(x, y, damage, isCritical = false) {
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid) return;
    
    const tileElement = mapGrid.querySelector(`[data-x="${x}"][data-y="${y}"]`);
    if (!tileElement) return;
    
    const damageNumber = document.createElement('div');
    damageNumber.className = isCritical ? 'damage-number critical' : 'damage-number';
    damageNumber.textContent = `-${damage}`;
    
    const rect = tileElement.getBoundingClientRect();
    const mapRect = mapGrid.getBoundingClientRect();
    
    damageNumber.style.position = 'absolute';
    damageNumber.style.left = `${rect.left - mapRect.left + rect.width / 2}px`;
    damageNumber.style.top = `${rect.top - mapRect.top + rect.height / 2}px`;
    damageNumber.style.pointerEvents = 'none';
    damageNumber.style.zIndex = '1000';
    
    // Ensure map grid is positioned relatively for absolute positioning
    if (window.getComputedStyle(mapGrid).position === 'static') {
        mapGrid.style.position = 'relative';
    }
    
    mapGrid.appendChild(damageNumber);
    
    // Remove element after animation completes
    setTimeout(() => {
        if (damageNumber.parentNode) {
            damageNumber.parentNode.removeChild(damageNumber);
        }
    }, 1000);
}

// Animate hit effect on defender
async function animateHitEffect(defenderElement, isCritical = false) {
    if (!defenderElement) return;
    
    const hitClass = isCritical ? 'hit-effect-critical' : 'hit-effect';
    defenderElement.classList.add(hitClass);
    
    await new Promise(resolve => setTimeout(resolve, 300));
    
    defenderElement.classList.remove(hitClass);
}

async function animateMapBattle(attacker, defender, combatResults) {
    // Store HP values before combat - need to calculate backwards from current HP
    const attackerMaxHP = attacker.maxHP;
    const defenderMaxHP = defender.maxHP;
    
    // Calculate initial HPs by working backwards from final HP
    let defenderHPBefore = defender.currentHP;
    let attackerHPBefore = attacker.currentHP;
    
    // Add back all damage taken to get initial HP
    if (combatResults.defenderSecond && combatResults.defenderSecond.hit) {
        attackerHPBefore += combatResults.defenderSecond.damage;
    }
    if (combatResults.defenderCounter && combatResults.defenderCounter.hit) {
        attackerHPBefore += combatResults.defenderCounter.damage;
    }
    
    if (combatResults.attackerSecond && combatResults.attackerSecond.hit) {
        defenderHPBefore += combatResults.attackerSecond.damage;
    }
    if (combatResults.attackerAttack && combatResults.attackerAttack.hit) {
        defenderHPBefore += combatResults.attackerAttack.damage;
    }
    
    // Clamp to max HP
    defenderHPBefore = Math.min(defenderMaxHP, defenderHPBefore);
    attackerHPBefore = Math.min(attackerMaxHP, attackerHPBefore);
    
    // Get unit elements
    const attackerElement = getUnitElement(attacker);
    const defenderElement = getUnitElement(defender);
    
    // Process attacker's first attack
    if (combatResults.attackerAttack) {
        const attack = combatResults.attackerAttack;
        if (attack.hit) {
            let msg = `${attacker.name} attacks ${defender.name} for ${attack.damage} damage!`;
            if (attack.critical) {
                msg = `🔥 CRITICAL HIT! ${msg}`;
                addLogEntry(msg, 'player-action critical');
            } else {
                addLogEntry(msg, attacker.isPlayer ? 'player-action' : 'enemy-action');
            }
            
            // Calculate HP after this attack
            const defenderHPAfter = defenderHPBefore - attack.damage;
            
            // Animate attack using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(attacker, defender, attack.critical);
            } else {
                // Fallback to DOM animation
                await animateAttackFlash(attackerElement, attack.critical);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // Animate hit effect and HP decrease
            await Promise.all([
                animateHitEffect(defenderElement, attack.critical),
                (typeof animateHPBarPixi !== 'undefined' && typeof unitSpriteMap !== 'undefined' && unitSpriteMap.get(defender))
                    ? animateHPBarPixi(defender, defenderHPBefore, Math.max(0, defenderHPAfter), defenderMaxHP, attack.critical)
                    : animateHPBar(defender, defenderHPBefore, Math.max(0, defenderHPAfter), defenderMaxHP, attack.critical)
            ]);
            
            // Update defender HP for next calculations
            defender.currentHP = Math.max(0, defenderHPAfter);
            defenderHPBefore = Math.max(0, defenderHPAfter);
        } else {
            addLogEntry(`${attacker.name} missed!`, attacker.isPlayer ? 'player-action' : 'enemy-action');
            // Animate miss using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(attacker, defender, false);
            } else {
                await animateAttackFlash(attackerElement, false);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
    }
    
    // Small delay between attacks
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Process defender's counter-attack
    if (combatResults.defenderCounter) {
        const counter = combatResults.defenderCounter;
        if (counter.hit) {
            let msg = `${defender.name} counter-attacks for ${counter.damage} damage!`;
            if (counter.critical) {
                msg = `🔥 CRITICAL HIT! ${msg}`;
                addLogEntry(msg, defender.isPlayer ? 'player-action critical' : 'enemy-action critical');
            } else {
                addLogEntry(msg, defender.isPlayer ? 'player-action' : 'enemy-action');
            }
            
            // Calculate HP after this attack
            const attackerHPAfter = attackerHPBefore - counter.damage;
            
            // Animate counter-attack using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(defender, attacker, counter.critical);
            } else {
                // Fallback to DOM animation
                await animateAttackFlash(defenderElement, counter.critical);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // Animate hit effect and HP decrease
            await Promise.all([
                animateHitEffect(attackerElement, counter.critical),
                (typeof animateHPBarPixi !== 'undefined' && typeof unitSpriteMap !== 'undefined' && unitSpriteMap.get(attacker))
                    ? animateHPBarPixi(attacker, attackerHPBefore, Math.max(0, attackerHPAfter), attackerMaxHP, counter.critical)
                    : animateHPBar(attacker, attackerHPBefore, Math.max(0, attackerHPAfter), attackerMaxHP, counter.critical)
            ]);
            
            // Update attacker HP for next calculations
            attacker.currentHP = Math.max(0, attackerHPAfter);
            attackerHPBefore = Math.max(0, attackerHPAfter);
        } else {
            addLogEntry(`${defender.name} missed!`, defender.isPlayer ? 'player-action' : 'enemy-action');
            // Animate miss using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(defender, attacker, false);
            } else {
                await animateAttackFlash(defenderElement, false);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
    }
    
    // Small delay between rounds
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Process attacker's second attack (double attack)
    if (combatResults.attackerSecond) {
        const second = combatResults.attackerSecond;
        if (second.hit) {
            let msg = `⚡ Double Attack! ${attacker.name} attacks for ${second.damage} damage!`;
            addLogEntry(msg, attacker.isPlayer ? 'player-action' : 'enemy-action');
            
            // Calculate HP after this attack
            const defenderHPAfter = defenderHPBefore - second.damage;
            
            // Animate second attack using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(attacker, defender, second.critical);
            } else {
                // Fallback to DOM animation
                await animateAttackFlash(attackerElement, second.critical);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // Animate hit effect and HP decrease
            await Promise.all([
                animateHitEffect(defenderElement, second.critical),
                (typeof animateHPBarPixi !== 'undefined' && typeof unitSpriteMap !== 'undefined' && unitSpriteMap.get(defender))
                    ? animateHPBarPixi(defender, defenderHPBefore, Math.max(0, defenderHPAfter), defenderMaxHP, second.critical)
                    : animateHPBar(defender, defenderHPBefore, Math.max(0, defenderHPAfter), defenderMaxHP, second.critical)
            ]);
            
            // Update defender HP
            defender.currentHP = Math.max(0, defenderHPAfter);
            defenderHPBefore = Math.max(0, defenderHPAfter);
        }
    }
    
    // Process defender's second attack (double attack)
    if (combatResults.defenderSecond) {
        const second = combatResults.defenderSecond;
        if (second.hit) {
            let msg = `⚡ Double Attack! ${defender.name} attacks for ${second.damage} damage!`;
            addLogEntry(msg, defender.isPlayer ? 'player-action' : 'enemy-action');
            
            // Calculate HP after this attack
            const attackerHPAfter = attackerHPBefore - second.damage;
            
            // Animate second attack using PixiJS if available
            if (typeof animateUnitAttack !== 'undefined') {
                await animateUnitAttack(defender, attacker, second.critical);
            } else {
                // Fallback to DOM animation
                await animateAttackFlash(defenderElement, second.critical);
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            // Animate hit effect and HP decrease
            await Promise.all([
                animateHitEffect(attackerElement, second.critical),
                (typeof animateHPBarPixi !== 'undefined' && typeof unitSpriteMap !== 'undefined' && unitSpriteMap.get(attacker))
                    ? animateHPBarPixi(attacker, attackerHPBefore, Math.max(0, attackerHPAfter), attackerMaxHP, second.critical)
                    : animateHPBar(attacker, attackerHPBefore, Math.max(0, attackerHPAfter), attackerMaxHP, second.critical)
            ]);
            
            // Update attacker HP
            attacker.currentHP = Math.max(0, attackerHPAfter);
            attackerHPBefore = Math.max(0, attackerHPAfter);
        }
    }
    
    // Update UI
    updateUI();
    
    // Re-render map to ensure HP bars are updated
    if (typeof renderMap !== 'undefined') {
        renderMap();
    }
    
    // Handle level ups if any occurred
    if (combatResults.levelUpResults && combatResults.levelUpResults.length > 0) {
        for (const levelUpResult of combatResults.levelUpResults) {
            // Add log entry for level up
            addLogEntry(`${levelUpResult.unit.name} leveled up to Level ${levelUpResult.newLevel}!`, 'player-action level-up');
            
            // Show level up modal
            if (typeof showLevelUpModal !== 'undefined') {
                await showLevelUpModal(levelUpResult);
            }
            
            // Update UI after level up
            updateUI();
            if (typeof renderMap !== 'undefined') {
                renderMap();
            }
        }
    }
    
    // Small delay for visibility
    await new Promise(resolve => setTimeout(resolve, 300));
}

// Show level up modal
function showLevelUpModal(levelUpResult) {
    if (!levelUpResult) return;
    
    const modal = document.getElementById('levelUpModal');
    const nameElement = document.getElementById('levelUpName');
    const classElement = document.getElementById('levelUpClass');
    const oldLevelElement = document.getElementById('levelUpOldLevel');
    const newLevelElement = document.getElementById('levelUpNewLevel');
    const statsElement = document.getElementById('levelUpStats');
    
    if (!modal) return;
    
    const unit = levelUpResult.unit;
    const statIncreases = levelUpResult.statIncreases;
    
    // Update unit info
    if (nameElement) nameElement.textContent = unit.name;
    if (classElement) classElement.textContent = unit.class;
    if (oldLevelElement) oldLevelElement.textContent = levelUpResult.oldLevel;
    if (newLevelElement) newLevelElement.textContent = levelUpResult.newLevel;
    
    // Update stat increases
    if (statsElement) {
        statsElement.innerHTML = '';
        
        const statLabels = {
            hp: 'HP',
            str: 'STR',
            def: 'DEF',
            spd: 'SPD',
            skl: 'SKL',
            luk: 'LUK'
        };
        
        for (const stat in statIncreases) {
            if (statIncreases[stat] > 0) {
                const statRow = document.createElement('div');
                statRow.className = 'level-up-stat-row';
                statRow.innerHTML = `
                    <span class="level-up-stat-label">${statLabels[stat]}</span>
                    <span class="level-up-stat-increase">+${statIncreases[stat]}</span>
                `;
                statsElement.appendChild(statRow);
            }
        }
        
        // If no stats increased, show message
        if (statsElement.children.length === 0) {
            const noIncrease = document.createElement('div');
            noIncrease.className = 'level-up-no-increase';
            noIncrease.textContent = 'No stat increases this level.';
            statsElement.appendChild(noIncrease);
        }
    }
    
    // Show modal
    modal.style.display = 'flex';
    
    // Return promise that resolves when modal is closed
    return new Promise(resolve => {
        const closeBtn = document.getElementById('closeLevelUpBtn');
        const closeHandler = () => {
            modal.style.display = 'none';
            if (closeBtn) closeBtn.removeEventListener('click', closeHandler);
            resolve();
        };
        
        if (closeBtn) {
            closeBtn.addEventListener('click', closeHandler, { once: true });
        } else {
            // Fallback: auto-close after 3 seconds
            setTimeout(closeHandler, 3000);
        }
    });
}

// Hide level up modal
function hideLevelUpModal() {
    const modal = document.getElementById('levelUpModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// ============================================================================
// Action Menu System
// ============================================================================

// Build action menu options based on unit and state
function buildActionMenuOptions(unit, state) {
    const options = [];
    
    if (!unit) return options;
    
    // Check if enemy is in attack range (from current position or any reachable position)
    const hasEnemyInRange = (() => {
        if (typeof getWeaponRange !== 'undefined' && typeof getAttackRangeFromReachableTiles !== 'undefined') {
            const weaponRange = getWeaponRange(unit);
            const attackTiles = getAttackRangeFromReachableTiles(unit, weaponRange);
            return attackTiles.some(t => {
                const tile = typeof getTile !== 'undefined' ? getTile(t.x, t.y) : null;
                return tile && tile.unit && !tile.unit.isPlayer && tile.unit.currentHP > 0;
            });
        }
        return false;
    })();
    
    if (hasEnemyInRange) {
        options.push({ id: 'attack', label: 'Attack', icon: '⚔️' });
    }
    
    // Check if another unit is adjacent for trade/pair up
    const hasAdjacentUnit = (() => {
        const playerUnits = typeof getPlayerUnits !== 'undefined' ? getPlayerUnits() : [];
        return playerUnits.some(u => {
            if (u === unit || u.currentHP <= 0) return false;
            if (typeof areUnitsAdjacent !== 'undefined') {
                return areUnitsAdjacent(unit, u);
            }
            const distance = typeof getDistance !== 'undefined'
                ? getDistance(unit.x, unit.y, u.x, u.y)
                : Math.abs(unit.x - u.x) + Math.abs(unit.y - u.y);
            return distance === 1;
        });
    })();
    
    if (hasAdjacentUnit) {
        options.push({ id: 'trade', label: 'Trade', icon: '🔄' });
        if (typeof isPaired !== 'undefined' && !isPaired(unit)) {
            options.push({ id: 'pairUp', label: 'Pair Up', icon: '👥' });
        }
    }
    
    options.push({ id: 'wait', label: 'Wait', icon: '⏸️' });
    
    return options;
}

// Show action menu near unit
function showActionMenu(unit, options, position) {
    // Hide any existing action menu
    hideActionMenu();
    
    if (!unit || !options || options.length === 0) return;
    
    // Create menu element
    const menu = document.createElement('div');
    menu.id = 'actionMenu';
    menu.className = 'action-menu';
    
    // Calculate position if not provided
    let menuX = position?.x || 0;
    let menuY = position?.y || 0;
    
    if (!position && typeof worldToScreen !== 'undefined') {
        const screenPos = worldToScreen(unit.x, unit.y);
        menuX = screenPos.x;
        menuY = screenPos.y;
    }
    
    // Create menu items
    options.forEach(option => {
        const item = document.createElement('button');
        item.className = 'action-menu-item';
        item.textContent = `${option.icon || ''} ${option.label}`;
        item.dataset.action = option.id;
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof handleActionMenuClick !== 'undefined') {
                handleActionMenuClick(option.id, unit);
            }
            hideActionMenu();
        });
        menu.appendChild(item);
    });
    
    // Position menu
    menu.style.position = 'absolute';
    menu.style.left = `${menuX}px`;
    menu.style.top = `${menuY}px`;
    menu.style.zIndex = '1000';
    
    // Add to body
    document.body.appendChild(menu);
    
    // Close on outside click
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target)) {
                hideActionMenu();
                document.removeEventListener('click', closeMenu);
            }
        }, { once: true });
    }, 0);
}

// Hide action menu
function hideActionMenu() {
    const menu = document.getElementById('actionMenu');
    if (menu) {
        menu.remove();
    }
}

// Build interaction menu options
function buildInteractionMenuOptions(unit1, unit2) {
    const options = [];
    
    if (!unit1 || !unit2) return options;
    
    // Trade is always available if adjacent
    options.push({ id: 'trade', label: 'Trade', icon: '🔄' });
    
    // Pair Up or Switch based on pairing status
    if (typeof isPaired !== 'undefined') {
        if (!isPaired(unit1) && !isPaired(unit2)) {
            options.push({ id: 'pairUp', label: 'Pair Up', icon: '👥' });
        } else if (isPaired(unit1) || isPaired(unit2)) {
            options.push({ id: 'switch', label: 'Switch', icon: '🔄' });
        }
    }
    
    // Talk is always available if adjacent
    options.push({ id: 'talk', label: 'Talk', icon: '💬' });
    
    options.push({ id: 'cancel', label: 'Cancel', icon: '❌' });
    
    return options;
}

// Show interaction menu
function showInteractionMenu(unit1, unit2, options, position) {
    // Hide any existing menu
    hideActionMenu();
    
    if (!unit1 || !unit2 || !options || options.length === 0) return;
    
    // Create menu element
    const menu = document.createElement('div');
    menu.id = 'interactionMenu';
    menu.className = 'action-menu';
    
    // Calculate position if not provided
    let menuX = position?.x || 0;
    let menuY = position?.y || 0;
    
    if (!position && typeof worldToScreen !== 'undefined') {
        const screenPos = worldToScreen(unit2.x, unit2.y);
        menuX = screenPos.x;
        menuY = screenPos.y;
    }
    
    // Create menu items
    options.forEach(option => {
        const item = document.createElement('button');
        item.className = 'action-menu-item';
        item.textContent = `${option.icon || ''} ${option.label}`;
        item.dataset.action = option.id;
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof handleInteractionMenuClick !== 'undefined') {
                handleInteractionMenuClick(option.id, unit1, unit2);
            }
            hideActionMenu();
        });
        menu.appendChild(item);
    });
    
    // Position menu
    menu.style.position = 'absolute';
    menu.style.left = `${menuX}px`;
    menu.style.top = `${menuY}px`;
    menu.style.zIndex = '1000';
    
    // Add to body
    document.body.appendChild(menu);
    
    // Close on outside click
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target)) {
                hideActionMenu();
                document.removeEventListener('click', closeMenu);
            }
        }, { once: true });
    }, 0);
}

// ============================================================================
// Trade Modal System
// ============================================================================

// Show trade modal
function showTradeModal(unit1, unit2) {
    if (!unit1 || !unit2) return;
    
    // Create or get trade modal
    let modal = document.getElementById('tradeModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'tradeModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }
    
    // Determine trade type
    const isOwnedVsOwned = unit1.isPlayer && unit2.isPlayer;
    const isOwnedVsAllied = unit1.isPlayer && !unit2.isPlayer && unit2.currentHP > 0;
    
    // Build modal content
    modal.innerHTML = `
        <div class="modal-content trade-modal-content">
            <div class="modal-header">
                <h2>Trade</h2>
                <button class="modal-close" id="closeTradeModal">&times;</button>
            </div>
            <div class="trade-container">
                <div class="trade-panel">
                    <h3>${unit1.name}</h3>
                    <div class="inventory-panel" id="tradeInventory1"></div>
                    ${isOwnedVsOwned ? '' : `<div class="gold-display">Gold: ${unit1.gold || 0}</div>`}
                </div>
                <div class="trade-panel">
                    <h3>${unit2.name}</h3>
                    <div class="inventory-panel" id="tradeInventory2"></div>
                    ${isOwnedVsOwned ? '' : `<div class="gold-display">Gold: ${unit2.gold || 0}</div>`}
                </div>
            </div>
        </div>
    `;
    
    // Populate inventories
    populateTradeInventory('tradeInventory1', unit1, unit2, isOwnedVsOwned, isOwnedVsAllied);
    populateTradeInventory('tradeInventory2', unit2, unit1, isOwnedVsOwned, isOwnedVsAllied);
    
    // Show modal
    modal.style.display = 'flex';
    
    // Close button
    const closeBtn = document.getElementById('closeTradeModal');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            hideTradeModal();
        });
    }
    
    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            hideTradeModal();
        }
    });
}

// Populate trade inventory panel
function populateTradeInventory(panelId, unit, otherUnit, isOwnedVsOwned, isOwnedVsAllied) {
    const panel = document.getElementById(panelId);
    if (!panel || !unit) return;
    
    panel.innerHTML = '';
    
    if (!unit.inventory || unit.inventory.length === 0) {
        panel.innerHTML = '<div class="inventory-empty">No items</div>';
        return;
    }
    
    unit.inventory.forEach((item, index) => {
        const itemElement = document.createElement('div');
        itemElement.className = 'trade-item';
        
        if (item.type === ITEM_TYPES.WEAPON) {
            itemElement.classList.add('weapon');
            itemElement.textContent = `${item.name} (${item.uses}/${item.maxUses})`;
        } else if (item.type === ITEM_TYPES.CONSUMABLE) {
            itemElement.classList.add('consumable');
            itemElement.textContent = `${item.name} (${item.uses}/${item.maxUses})`;
        }
        
        // Add click handler based on trade type
        if (isOwnedVsOwned) {
            // Free transfer
            itemElement.addEventListener('click', () => {
                if (typeof transferItem !== 'undefined') {
                    transferItem(unit, otherUnit, index);
                    showTradeModal(unit, otherUnit); // Refresh modal
                }
            });
            itemElement.title = 'Click to transfer';
        } else if (isOwnedVsAllied && unit.isPlayer) {
            // Player selling to allied unit
            const price = calculateItemPrice(item);
            itemElement.textContent += ` - ${price} gold`;
            itemElement.addEventListener('click', () => {
                if (typeof sellItem !== 'undefined') {
                    sellItem(unit, index);
                    showTradeModal(unit, otherUnit); // Refresh modal
                }
            });
            itemElement.title = `Click to sell for ${price} gold`;
        } else if (isOwnedVsAllied && !unit.isPlayer) {
            // Allied unit selling to player
            const price = calculateItemPrice(item);
            itemElement.textContent += ` - ${price} gold`;
            itemElement.addEventListener('click', () => {
                if (typeof buyItem !== 'undefined') {
                    buyItem(unit, otherUnit, index);
                    showTradeModal(unit, otherUnit); // Refresh modal
                }
            });
            itemElement.title = `Click to buy for ${price} gold`;
        }
        
        panel.appendChild(itemElement);
    });
}

// Calculate item price (simple formula)
function calculateItemPrice(item) {
    if (!item) return 0;
    
    let basePrice = 100;
    if (item.type === ITEM_TYPES.WEAPON) {
        basePrice = (item.might || 0) * 50 + (item.hit || 0) * 2;
    } else if (item.type === ITEM_TYPES.CONSUMABLE) {
        basePrice = (item.healAmount || 0) * 10;
    }
    
    // Adjust for durability
    const durabilityFactor = item.uses ? (item.uses / item.maxUses) : 1;
    return Math.floor(basePrice * durabilityFactor);
}

// Transfer item between units (owned vs owned)
function transferItem(fromUnit, toUnit, itemIndex) {
    if (!fromUnit || !toUnit || !fromUnit.inventory || itemIndex >= fromUnit.inventory.length) return false;
    if (!toUnit.inventory) toUnit.inventory = [];
    if (toUnit.inventory.length >= 5) {
        if (typeof addLogEntry !== 'undefined') {
            addLogEntry(`${toUnit.name}'s inventory is full`, 'info');
        }
        return false;
    }
    
    const item = fromUnit.inventory[itemIndex];
    fromUnit.inventory.splice(itemIndex, 1);
    toUnit.inventory.push(item);
    
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${fromUnit.name} gave ${item.name} to ${toUnit.name}`, 'player-action');
    }
    
    if (typeof updateInventory !== 'undefined') {
        updateInventory();
    }
    
    return true;
}

// Sell item (owned vs allied)
function sellItem(unit, itemIndex) {
    if (!unit || !unit.inventory || itemIndex >= unit.inventory.length) return false;
    
    const item = unit.inventory[itemIndex];
    const price = calculateItemPrice(item);
    
    unit.inventory.splice(itemIndex, 1);
    unit.gold = (unit.gold || 0) + price;
    
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${unit.name} sold ${item.name} for ${price} gold`, 'player-action');
    }
    
    if (typeof updateInventory !== 'undefined') {
        updateInventory();
    }
    
    return true;
}

// Buy item from allied unit
function buyItem(fromUnit, toUnit, itemIndex) {
    if (!fromUnit || !toUnit || !fromUnit.inventory || itemIndex >= fromUnit.inventory.length) return false;
    if (!toUnit.inventory) toUnit.inventory = [];
    if (toUnit.inventory.length >= 5) {
        if (typeof addLogEntry !== 'undefined') {
            addLogEntry(`${toUnit.name}'s inventory is full`, 'info');
        }
        return false;
    }
    
    const item = fromUnit.inventory[itemIndex];
    const price = calculateItemPrice(item);
    
    if ((toUnit.gold || 0) < price) {
        if (typeof addLogEntry !== 'undefined') {
            addLogEntry(`${toUnit.name} doesn't have enough gold`, 'info');
        }
        return false;
    }
    
    fromUnit.inventory.splice(itemIndex, 1);
    toUnit.inventory.push(item);
    toUnit.gold = (toUnit.gold || 0) - price;
    fromUnit.gold = (fromUnit.gold || 0) + price;
    
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry(`${toUnit.name} bought ${item.name} from ${fromUnit.name} for ${price} gold`, 'player-action');
    }
    
    if (typeof updateInventory !== 'undefined') {
        updateInventory();
    }
    
    return true;
}

// Hide trade modal
function hideTradeModal() {
    const modal = document.getElementById('tradeModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// ============================================================================
// Enhanced Tooltip System
// ============================================================================

// Show unit info tooltip
function showUnitTooltip(unit, position) {
    if (!unit) return;
    
    // Create or get tooltip
    let tooltip = document.getElementById('unitTooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'unitTooltip';
        tooltip.className = 'unit-tooltip';
        document.body.appendChild(tooltip);
    }
    
    // Build tooltip content
    const level = unit.level || 1;
    const exp = unit.experience || 0;
    const pairedInfo = typeof isPaired !== 'undefined' && isPaired(unit)
        ? `\nPaired with: ${unit.pairedWith?.name || 'Unknown'}`
        : '';
    
    tooltip.innerHTML = `
        <div class="tooltip-header">
            <strong>${unit.name}</strong> (${unit.class}) Lv.${level}
        </div>
        <div class="tooltip-stats">
            <div>HP: ${unit.currentHP}/${unit.maxHP}</div>
            <div>EXP: ${exp}/100</div>
            <div>STR: ${unit.str || 0} | DEF: ${unit.def || 0}</div>
            <div>SPD: ${unit.spd || 0} | SKL: ${unit.skl || 0}</div>
            <div>MOV: ${unit.mov || 0} | LUK: ${unit.luk || 0}</div>
            ${pairedInfo}
        </div>
        ${unit.inventory && unit.inventory.length > 0 ? `
            <div class="tooltip-inventory">
                <strong>Inventory:</strong>
                ${unit.inventory.map(item => item.name).join(', ')}
            </div>
        ` : ''}
    `;
    
    // Position tooltip
    tooltip.style.display = 'block';
    if (position) {
        tooltip.style.left = `${position.x + 10}px`;
        tooltip.style.top = `${position.y + 10}px`;
    } else if (typeof worldToScreen !== 'undefined') {
        const screenPos = worldToScreen(unit.x, unit.y);
        tooltip.style.left = `${screenPos.x + 10}px`;
        tooltip.style.top = `${screenPos.y + 10}px`;
    }
}

// Hide unit tooltip
function hideUnitTooltip() {
    const tooltip = document.getElementById('unitTooltip');
    if (tooltip) {
        tooltip.style.display = 'none';
    }
}