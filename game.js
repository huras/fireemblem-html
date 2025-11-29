// Main game initialization and setup

let pendingBattle = null; // Store pending battle info

// Initialize the game
function initializeGame() {
    // Generate map
    generateDefaultMap();
    
    // Initialize units array
    initializeUnits();
    
    // Create player units
    const player1 = createCharacter('Ike', CHARACTER_CLASSES.MYRMIDON, true, 2, 2);
    initializeCharacterInventory(player1);
    addUnit(player1);
    
    const player2 = createCharacter('Ephraim', CHARACTER_CLASSES.SOLDIER, true, 4, 2);
    initializeCharacterInventory(player2);
    addUnit(player2);
    
    // Create enemy units
    const enemy1 = createCharacter('Hector', CHARACTER_CLASSES.FIGHTER, false, 10, 7);
    enemy1.aiPreset = 'advance';
    initializeCharacterInventory(enemy1);
    addUnit(enemy1);
    
    const enemy2 = createCharacter('Dimitri', CHARACTER_CLASSES.SOLDIER, false, 22, 17);
    enemy2.aiPreset = 'wait';
    initializeCharacterInventory(enemy2);
    addUnit(enemy2);
    
    const enemy3 = createCharacter('Edelgard', CHARACTER_CLASSES.FIGHTER, false, 21, 18);
    enemy3.aiPreset = 'aggressive';
    initializeCharacterInventory(enemy3);
    addUnit(enemy3);
    
    // Render map
    renderMap();
    
    // Initialize turn system (but don't auto-select units)
    initializeTurnSystem();
    
    // Clear any selection that might have been set
    if (typeof deselectUnit !== 'undefined') {
        deselectUnit();
    }
    if (typeof clearOverlays !== 'undefined') {
        clearOverlays();
    }
    
    // Update UI to clear any default values and ensure proper initial state
    if (typeof updateUI !== 'undefined') {
        updateUI();
    }
    
    // Ensure action panel is hidden
    if (typeof showActionPanel !== 'undefined') {
        showActionPanel(null);
    }
    
    // Add log entry
    if (typeof addLogEntry !== 'undefined') {
        addLogEntry('Battle begins! Select a unit to start.', 'info');
    }
}

// Update tile overlays without full re-render (preserves event listeners)
function updateTileOverlays() {
    const tiles = document.querySelectorAll('.map-tile');
    tiles.forEach(tileElement => {
        const x = parseInt(tileElement.dataset.x);
        const y = parseInt(tileElement.dataset.y);
        const tile = getTile(x, y);
        
        if (!tile) return;
        
        // Update overlay classes without removing element
        tileElement.classList.toggle('movement-overlay', tile.movementOverlay);
        tileElement.classList.toggle('range-overlay', tile.rangeOverlay);
        tileElement.classList.toggle('enemy-range-overlay', tile.enemyRangeOverlay);
        tileElement.classList.toggle('global-enemy-range-overlay', tile.globalEnemyRangeOverlay);
        tileElement.classList.toggle('path-preview', tile.pathPreview);
    });
}

// Render the map
function renderMap() {
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid) return;
    
    // Clear hover states before re-rendering to prevent stuck hovers
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            const tile = getTile(x, y);
            if (tile) {
                tile.hovered = false;
            }
        }
    }
    
    mapGrid.innerHTML = '';
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            const tile = getTile(x, y);
            if (!tile) continue;
            
            const tileElement = document.createElement('div');
            tileElement.className = `map-tile ${tile.terrain}`;
            tileElement.dataset.x = x;
            tileElement.dataset.y = y;
            
            // Add overlays
            if (tile.movementOverlay) {
                tileElement.classList.add('movement-overlay');
            }
            if (tile.rangeOverlay) {
                tileElement.classList.add('range-overlay');
            }
            if (tile.enemyRangeOverlay) {
                tileElement.classList.add('enemy-range-overlay');
            }
            if (tile.globalEnemyRangeOverlay) {
                tileElement.classList.add('global-enemy-range-overlay');
            }
            if (tile.selected) {
                tileElement.classList.add('selected');
            }
            // Don't add hovered class here - it will be set by hover handlers
            if (tile.pathPreview) {
                tileElement.classList.add('path-preview');
            }
            
            // Add unit if present
            if (tile.unit) {
                // Create unit container
                const unitContainer = document.createElement('div');
                unitContainer.className = 'unit-container';
                
                // Create HP bar
                const hpBarContainer = document.createElement('div');
                hpBarContainer.className = 'map-unit-hp-bar-container';
                
                const hpBarFill = document.createElement('div');
                hpBarFill.className = 'map-unit-hp-bar-fill';
                const hpPercent = (tile.unit.currentHP / tile.unit.maxHP) * 100;
                hpBarFill.style.width = `${hpPercent}%`;
                
                // Color based on HP percentage with Fire Emblem style gradients
                if (hpPercent <= 30) {
                    hpBarFill.style.background = 'linear-gradient(180deg,rgb(249, 8, 8) 0%,rgb(108, 12, 26) 100%)'; // Light red gradient
                    hpBarFill.classList.add('hp-low');
                } else if (hpPercent <= 60) {
                    hpBarFill.style.background = 'linear-gradient(180deg, #ffd93d 0%,rgb(144, 108, 16) 100%)'; // Light yellow/gold gradient
                    hpBarFill.classList.add('hp-medium');
                } else {
                    hpBarFill.style.background = 'linear-gradient(180deg,rgb(0, 249, 50) 0%,rgb(41, 147, 58) 100%)'; // Light green gradient
                    hpBarFill.classList.add('hp-high');
                }
                
                hpBarContainer.appendChild(hpBarFill);
                unitContainer.appendChild(hpBarContainer);
                
                // Create unit element
                const unitElement = document.createElement('div');
                unitElement.className = `unit-on-tile ${tile.unit.isPlayer ? 'player' : 'enemy'}`;
                unitElement.textContent = tile.unit.isPlayer ? '⚔️' : '👹';
                const level = tile.unit.level || 1;
                unitElement.title = `${tile.unit.name} (${tile.unit.class}) Lv.${level} - HP: ${tile.unit.currentHP}/${tile.unit.maxHP}`;
                
                // Apply reduced opacity if unit has moved or acted
                if (tile.unit.moved || tile.unit.acted) {
                    unitElement.classList.add('acted');
                    hpBarContainer.style.opacity = '0.75';
                }
                
                unitContainer.appendChild(unitElement);
                tileElement.appendChild(unitContainer);
            }
            
            mapGrid.appendChild(tileElement);
        }
    }
    
    // Attach click handlers
    attachTileHandlers();
    
    // Render path preview lines if there's a path
    renderPathPreview();
    
    // Restore enemy ranges if an enemy is selected for range display
    if (selectedEnemyForRanges && typeof showEnemyRanges !== 'undefined') {
        // Check if enemy still exists and is alive
        const currentTile = getTile(selectedEnemyForRanges.x, selectedEnemyForRanges.y);
        if (currentTile && currentTile.unit === selectedEnemyForRanges && selectedEnemyForRanges.currentHP > 0) {
            showEnemyRanges(selectedEnemyForRanges);
            updateTileOverlays();
        } else {
            // Enemy no longer exists or moved, clear selection
            selectedEnemyForRanges = null;
        }
    }
    
    // Restore global enemy ranges if toggle is active
    if (globalEnemyRangesActive && typeof showGlobalEnemyRanges !== 'undefined') {
        showGlobalEnemyRanges();
        updateTileOverlays();
    }
}

// Attach click handlers to tiles
function attachTileHandlers() {
    const tiles = document.querySelectorAll('.map-tile');
    tiles.forEach(tile => {
        tile.addEventListener('click', handleTileClick);
        tile.addEventListener('mouseenter', handleTileHover);
        tile.addEventListener('mouseleave', handleTileHoverEnd);
    });
}

// Handle tile click
function handleTileClick(event) {
    // Stop propagation to ensure click is handled
    event.stopPropagation();
    
    const x = parseInt(event.currentTarget.dataset.x);
    const y = parseInt(event.currentTarget.dataset.y);
    
    // Check phase - use state machine if available, fallback to old system
    // Always allow clicks during initialization - phase will be set properly
    let canAct = true;
    
    if (typeof gameStateMachine !== 'undefined' && gameStateMachine.isPhase) {
        const currentPhase = gameStateMachine.getPhase();
        canAct = currentPhase === PHASE_STATES.PLAYER_PHASE;
    } else if (typeof getCurrentPhase !== 'undefined') {
        canAct = getCurrentPhase() === PHASES.PLAYER;
    }
    
    // Don't block if phase system isn't ready yet
    if (!canAct && typeof gameStateMachine !== 'undefined' && gameStateMachine.getPhase) {
        const phase = gameStateMachine.getPhase();
        // Allow if phase is not set yet (initialization)
        if (!phase) {
            canAct = true;
        }
    }
    
    if (!canAct) {
        return;
    }
    
    const selectedUnit = (typeof gameStateMachine !== 'undefined' && gameStateMachine.getSelectedUnit) 
        ? gameStateMachine.getSelectedUnit() 
        : getSelectedUnit();
    const clickedTile = getTile(x, y);
    
    if (!clickedTile) return;
    
    // PRIORITY: If unit selected and in attack mode, check for attack target FIRST
    // This prevents enemy range toggle from interfering with attack orders
    if (selectedUnit && (selectedUnit.attackMode || (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState && gameStateMachine.isState(GAME_STATES.ATTACK_MODE))) && !selectedUnit.acted) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, x, y);
            
            // If clicking on enemy in attack range, initiate attack
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                console.log('[CLICK] Attack mode: initiating attack on', clickedTile.unit.name);
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                        unit: selectedUnit,
                        action: { target: clickedTile.unit, weapon: weapon }
                    });
                }
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If clicking on an enemy unit (and NOT in attack mode), toggle its range display (purple overlay)
    if (clickedTile.unit && !clickedTile.unit.isPlayer) {
        const clickedEnemy = clickedTile.unit;
        
        // Only show enemy ranges if we're NOT in attack mode
        const isInAttackMode = selectedUnit && (selectedUnit.attackMode || (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState && gameStateMachine.isState(GAME_STATES.ATTACK_MODE)));
        
        if (!isInAttackMode) {
            // If clicking the same enemy, toggle off
            if (selectedEnemyForRanges === clickedEnemy) {
                console.log('[CLICK] Toggling off enemy range display for:', clickedEnemy.name);
                selectedEnemyForRanges = null;
                if (typeof clearEnemyRangeOverlay !== 'undefined') {
                    clearEnemyRangeOverlay();
                }
                updateTileOverlays();
                renderMap();
                return;
            }
            
            // Select new enemy and show its ranges
            console.log('[CLICK] Showing enemy ranges for:', clickedEnemy.name);
            selectedEnemyForRanges = clickedEnemy;
            showEnemyRanges(clickedEnemy);
            updateTileOverlays();
            renderMap();
            return;
        }
    }
    
    // If clicking on a player unit, select it
    if (clickedTile.unit && clickedTile.unit.isPlayer) {
        const clickedUnit = clickedTile.unit;
        
        // If clicking the same unit, toggle attack mode (only if unit hasn't moved/acted)
        if (selectedUnit === clickedUnit) {
            // Don't allow toggling if unit has moved or acted
            if (clickedUnit.moved || clickedUnit.acted) {
                console.log('[CLICK] Unit has moved/acted, cannot toggle attack mode');
                clearMovementRange();
                clearAttackRange();
                clickedUnit.attackMode = false;
                const attackBtn = document.getElementById('attackBtn');
                if (attackBtn) attackBtn.classList.remove('active');
                return;
            }
            
            // Use state machine if available
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.isState) {
                if (gameStateMachine.isState(GAME_STATES.UNIT_SELECTED)) {
                    // Switch to attack mode
                    clickedUnit.attackMode = true;
                    gameStateMachine.transition(GAME_STATES.ATTACK_MODE, { unit: clickedUnit });
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.add('active');
                } else if (gameStateMachine.isState(GAME_STATES.ATTACK_MODE)) {
                    // Switch back to movement mode (but still show both ranges)
                    clickedUnit.attackMode = false;
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: clickedUnit });
                    clearAttackRange();
                    clearMovementRange();
                    showAttackRange(clickedUnit); // Show both movement and attack ranges
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                }
            } else {
                // Fallback: simple toggle
                clickedUnit.attackMode = !clickedUnit.attackMode;
                if (clickedUnit.attackMode) {
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.add('active');
                } else {
                    // Show both movement and attack ranges even when not in attack mode
                    clearAttackRange();
                    clearMovementRange();
                    showAttackRange(clickedUnit);
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                }
            }
        } else {
            // Block selecting another unit if one is already selected
            if (selectedUnit && !selectedUnit.acted) {
                console.log('[CLICK] Another unit is already selected, cannot select new unit');
                return;
            }
            
            // Select new unit (only if no unit is selected or previous unit has acted)
            if (selectedUnit) {
                selectedUnit.attackMode = false;
            }
            selectUnit(clickedUnit);
            clickedUnit.attackMode = false;
            hoveredUnit = null; // Clear hovered unit when selecting
            // Log entry is handled in selectUnit()
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: clickedUnit });
            }
            clearOverlays();
            // Show ranges when selecting (only if unit hasn't moved and can still act)
            if (clickedUnit.moved || clickedUnit.acted) {
                // Unit has moved or acted, don't show any ranges
                console.log('[CLICK] Unit has moved/acted, not showing ranges');
                clearMovementRange();
                clearAttackRange();
            } else {
                // Unit hasn't moved, show both movement and attack ranges
                console.log('[CLICK] Unit has not moved, showing ranges');
                showAttackRange(clickedUnit);
            }
            const attackBtn = document.getElementById('attackBtn');
            if (attackBtn) attackBtn.classList.remove('active');
        }
        
        updateUI();
        renderMap();
        showActionPanel(clickedUnit);
        return;
    }
    
    // If unit selected and in attack mode, check for attack target
    if (selectedUnit && selectedUnit.attackMode && !selectedUnit.acted) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, x, y);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                // Show battle forecast
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If unit selected, try to move or attack
    if (selectedUnit && !selectedUnit.moved) {
        // Check if clicking on movement range
        const reachableTiles = getMovementRangeTiles(selectedUnit);
        const canMove = reachableTiles.some(t => t.x === x && t.y === y);
        
        if (canMove && !clickedTile.unit) {
            // Move unit with animation
            const path = findPath(selectedUnit.x, selectedUnit.y, x, y, selectedUnit.mov);
            if (path && path.length > 1) {
                animateUnitMovement(selectedUnit, path).then(() => {
                    // Log movement
                    if (typeof addLogEntry !== 'undefined') {
                        addLogEntry(`${selectedUnit.name} moved to (${selectedUnit.x}, ${selectedUnit.y})`, 'player-action');
                    }
                    
                    // After movement, show only attack range (not movement range)
                    clearMovementRange();
                    clearAttackRange();
                    // Show only attack range from new position (no movement range since unit has moved)
                    const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                    attackRangeTiles.forEach(tile => {
                        const mapTile = getTile(tile.x, tile.y);
                        if (mapTile) {
                            mapTile.rangeOverlay = true; // Red overlay for attack-only range
                        }
                    });
                    selectedUnit.attackMode = false;
                    const attackBtn = document.getElementById('attackBtn');
                    if (attackBtn) attackBtn.classList.remove('active');
                    updateUI();
                    updateTileOverlays();
                    renderMap();
                    showActionPanel(selectedUnit);
                });
            }
            return;
        }
        
        // If clicking on enemy in movement range, move then attack
        if (canMove && clickedTile.unit && !clickedTile.unit.isPlayer) {
            // Move adjacent to enemy
            const adjacentTiles = getAdjacentTiles(clickedTile.x, clickedTile.y);
            const bestAdjacent = adjacentTiles.find(t => {
                const reachable = reachableTiles.find(r => r.x === t.x && r.y === t.y);
                return reachable && !t.unit;
            });
            
            if (bestAdjacent) {
                const path = findPath(selectedUnit.x, selectedUnit.y, bestAdjacent.x, bestAdjacent.y, selectedUnit.mov);
                if (path && path.length > 1) {
                    animateUnitMovement(selectedUnit, path).then(() => {
                        // Log movement
                        if (typeof addLogEntry !== 'undefined') {
                            addLogEntry(`${selectedUnit.name} moved to (${selectedUnit.x}, ${selectedUnit.y})`, 'player-action');
                        }
                        
                        // After movement, show only attack range (not movement range)
                        clearMovementRange();
                        clearAttackRange();
                        // Show only attack range from new position
                        const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                        attackRangeTiles.forEach(tile => {
                            const mapTile = getTile(tile.x, tile.y);
                            if (mapTile) {
                                mapTile.rangeOverlay = true; // Red overlay for attack-only range
                            }
                        });
                        updateUI();
                        updateTileOverlays();
                        renderMap();
                        
                        // Auto-show attack range and enter attack mode
                        selectedUnit.attackMode = true;
                        showAttackRange(selectedUnit);
                        const attackBtn = document.getElementById('attackBtn');
                        if (attackBtn) attackBtn.classList.add('active');
                        renderMap();
                        showActionPanel(selectedUnit);
                    });
                }
                return;
            }
        }
    }
    
    // If unit selected and moved, check for attack
    if (selectedUnit && selectedUnit.moved && !selectedUnit.acted && 
        gameStateMachine.canPerformAction('attack')) {
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, x, y);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                // Transition to attacking state
                gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                    unit: selectedUnit,
                    action: { target: clickedTile.unit, weapon: weapon }
                });
                
                // Show battle forecast
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If in attack mode, check for attack target (works whether unit has moved or not)
    if (gameStateMachine.isState(GAME_STATES.ATTACK_MODE) && selectedUnit && !selectedUnit.acted) {
        console.log('[CLICK] In attack mode, checking for attack target');
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon) {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, x, y);
            
            console.log('[CLICK] Weapon range:', weaponRange, 'distance:', distance, 'has enemy:', clickedTile.unit && !clickedTile.unit.isPlayer);
            
            if (distance <= weaponRange && clickedTile.unit && !clickedTile.unit.isPlayer) {
                console.log('[CLICK] Enemy in range, showing attack modal');
                gameStateMachine.transition(GAME_STATES.ATTACKING, { 
                    unit: selectedUnit,
                    action: { target: clickedTile.unit, weapon: weapon }
                });
                
                showBattleForecastModal(selectedUnit, clickedTile.unit, weapon);
                pendingBattle = {
                    attacker: selectedUnit,
                    defender: clickedTile.unit
                };
                return;
            }
        }
    }
    
    // If unit is selected and clicked on empty tile or out of range, deselect
    if (selectedUnit) {
        // Check if tile is empty (no unit)
        const isEmptyTile = !clickedTile.unit;
        
        // Check if tile is in movement range (only if unit hasn't moved)
        let isInMovementRange = false;
        if (!selectedUnit.moved && typeof getMovementRangeTiles !== 'undefined') {
            const reachableTiles = getMovementRangeTiles(selectedUnit);
            isInMovementRange = reachableTiles.some(t => t.x === x && t.y === y);
        }
        
        // Check if tile is in attack range
        let isInAttackRange = false;
        const weapon = getUnitWeapon(selectedUnit);
        if (weapon && typeof getWeaponRange !== 'undefined' && typeof getDistance !== 'undefined') {
            const weaponRange = getWeaponRange(selectedUnit);
            const distance = getDistance(selectedUnit.x, selectedUnit.y, x, y);
            isInAttackRange = distance <= weaponRange;
        }
        
        // Deselect if clicked on empty tile that's out of all valid ranges
        // (movement range if unit hasn't moved, or attack range if unit has moved)
        const isInValidRange = isInMovementRange || isInAttackRange;
        
        if (isEmptyTile && !isInValidRange) {
            // Clear attack mode
            selectedUnit.attackMode = false;
            const attackBtn = document.getElementById('attackBtn');
            if (attackBtn) attackBtn.classList.remove('active');
            
            // Clear hovered unit reference
            hoveredUnit = null;
            
            // Clear all overlays
            clearOverlays();
            clearMovementRange();
            clearAttackRange();
            
            // Deselect unit
            deselectUnit();
            
            // Transition state machine to IDLE
            if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                gameStateMachine.transition(GAME_STATES.IDLE);
            }
            
            // Update UI
            updateUI();
            
            // Re-render map to ensure all overlays are cleared
            renderMap();
            
            // Hide action panel
            showActionPanel(null);
            
            // Force clear any remaining overlays after render
            clearOverlays();
            clearMovementRange();
            clearAttackRange();
            updateTileOverlays();
        }
    }
}

// Store currently hovered unit for range display
let hoveredUnit = null;

// Store currently selected enemy for range display (purple overlay)
let selectedEnemyForRanges = null;

// Global toggle for showing all enemy ranges combined (pink overlay)
let globalEnemyRangesActive = false;

// Handle tile hover
function handleTileHover(event) {
    const x = parseInt(event.currentTarget.dataset.x);
    const y = parseInt(event.currentTarget.dataset.y);
    const tile = getTile(x, y);
    
    if (!tile) return;
    
    // Update tile state
    tile.hovered = true;
    event.currentTarget.classList.add('hovered');
    
    // Clear previous path preview
    clearPathPreview();
    
    // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        return;
    }
    
    // Get selected unit
    const selectedUnit = gameStateMachine.getSelectedUnit ? gameStateMachine.getSelectedUnit() : getSelectedUnit();
    
    // If hovering over a unit, show its movement and attack ranges (allies and enemies)
    if (tile.unit) {
        console.log('[HOVER] Hovering over unit:', tile.unit.name, 'acted:', tile.unit.acted, 'selected:', selectedUnit?.name === tile.unit.name, 'isPlayer:', tile.unit.isPlayer);
        hoveredUnit = tile.unit;
        
        // Show ranges for hovered unit if it hasn't acted (works for both allies and enemies)
        if (!tile.unit.acted) {
            console.log('[HOVER] Showing ranges for hovered unit:', tile.unit.name);
            // Clear selected unit ranges temporarily
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            
            // Show movement and attack ranges for hovered unit (allies and enemies)
            // This will show blue for reachable+attackable, red for only attackable
            showAttackRange(tile.unit);
            
            // Update overlays without full re-render to preserve event listeners
            updateTileOverlays();
        } else if (tile.unit.acted) {
            console.log('[HOVER] Unit has acted, NOT showing ranges');
            // Unit has acted, don't show ranges - restore selected unit ranges if any
            hoveredUnit = null;
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            
            // Restore selected unit ranges if available
            if (selectedUnit && !selectedUnit.acted) {
                const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
                if (isAttackMode) {
                    showAttackRangeFromCurrentPosition(selectedUnit);
                } else {
                    showAttackRange(selectedUnit);
                }
            }
            updateTileOverlays();
        } else {
            console.log('[HOVER] Hovering over selected unit');
            // Hovering over selected unit - just show path preview if applicable
            updateTileOverlays();
        }
    } else {
        console.log('[HOVER] Hovering over empty tile. Selected unit:', selectedUnit?.name);
        hoveredUnit = null;
        
        // If we have a selected unit, restore its ranges (only if it hasn't acted)
        if (selectedUnit) {
            console.log('[HOVER] Restoring ranges for selected unit:', selectedUnit.name, 'moved:', selectedUnit.moved, 'acted:', selectedUnit.acted);
            // Check if we're in attack mode
            const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
            
            // Don't show ranges if unit has acted
            if (selectedUnit.acted) {
                console.log('[HOVER] Unit has acted, NOT restoring ranges');
                clearMovementRange();
                clearAttackRange();
                clearOverlays();
            } else if (isAttackMode) {
                // In attack mode, show only attack range from current position
                console.log('[HOVER] In attack mode, showing only attack range from current position');
                clearMovementRange();
                clearAttackRange();
                if (typeof showAttackRangeFromCurrentPosition !== 'undefined') {
                    showAttackRangeFromCurrentPosition(selectedUnit);
                }
            } else if (selectedUnit.moved) {
                // Unit has moved but not acted, show only attack range
                clearMovementRange();
                clearAttackRange();
                const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
                attackRangeTiles.forEach(tile => {
                    const mapTile = getTile(tile.x, tile.y);
                    if (mapTile) {
                        mapTile.rangeOverlay = true;
                    }
                });
            } else {
                // Unit hasn't moved, show both movement and attack ranges
                showAttackRange(selectedUnit);
            }
            updateTileOverlays();
        } else {
            console.log('[HOVER] No selected unit, clearing all ranges');
            // No selected unit, clear all ranges and overlays
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            updateTileOverlays();
        }
        
        // Show path preview if unit is selected and hovering over movement range (but not in attack mode)
        const isAttackMode = selectedUnit && (gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode);
        if (selectedUnit && !selectedUnit.moved && !isAttackMode) {
            const reachableTiles = getMovementRangeTiles(selectedUnit);
            const canReach = reachableTiles.some(t => t.x === x && t.y === y);
            
            if (canReach) { // Can only move to empty tiles
                // Show path to this tile
                const path = findPath(selectedUnit.x, selectedUnit.y, x, y, selectedUnit.mov);
                if (path && path.length > 1) { // Path should have at least 2 tiles (start and end)
                    // Store path for line rendering (include unit's current position for line start)
                    currentPathPreview = path;
                    renderPathPreview();
                }
            }
        } else if (isAttackMode) {
            // In attack mode, clear any path preview
            clearPathPreview();
        }
    }
    
    showTileTooltip(event, tile);
}

// Handle tile hover end
function handleTileHoverEnd(event) {
    const x = parseInt(event.currentTarget.dataset.x);
    const y = parseInt(event.currentTarget.dataset.y);
    const tile = getTile(x, y);
    
    if (!tile) return;
    
    // Update tile state
    tile.hovered = false;
    event.currentTarget.classList.remove('hovered');
    
    // Clear path preview
    clearPathPreview();
    
    // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        return;
    }
    
    // Get selected unit
    const selectedUnit = gameStateMachine.getSelectedUnit ? gameStateMachine.getSelectedUnit() : getSelectedUnit();
    
    // Check if mouse moved to another tile with a unit
    const hoveredElement = document.elementFromPoint(event.clientX, event.clientY);
    const hoveredTile = hoveredElement?.closest('.map-tile');
    
    if (hoveredTile) {
        const hoveredX = parseInt(hoveredTile.dataset.x);
        const hoveredY = parseInt(hoveredTile.dataset.y);
        const hoveredTileData = getTile(hoveredX, hoveredY);
        
        // If hovering over a different unit, keep showing its ranges (only if it hasn't acted)
        if (hoveredTileData && hoveredTileData.unit && 
            (!selectedUnit || hoveredTileData.unit !== selectedUnit) &&
            !hoveredTileData.unit.acted) {
            console.log('[HOVER_END] Still hovering over unit:', hoveredTileData.unit.name, 'keeping ranges');
            hoveredUnit = hoveredTileData.unit;
            return; // Don't restore selected unit ranges yet
        } else if (hoveredTileData && hoveredTileData.unit && hoveredTileData.unit.acted) {
            console.log('[HOVER_END] Hovered unit has acted:', hoveredTileData.unit.name, 'clearing ranges');
            // Unit has acted, clear hover and ranges
            hoveredUnit = null;
            clearMovementRange();
            clearAttackRange();
            clearOverlays();
            updateTileOverlays();
        }
    }
    
    hoveredUnit = null;
    console.log('[HOVER_END] Hover ended. Selected unit:', selectedUnit?.name);
    
        // Don't update ranges if unit is currently moving
    if (isUnitMoving) {
        console.log('[HOVER_END] Unit is moving, skipping range update');
        return;
    }
    
    // Restore selected unit ranges if one is selected (only if it hasn't acted)
    if (selectedUnit) {
        console.log('[HOVER_END] Restoring ranges for selected unit:', selectedUnit.name, 'moved:', selectedUnit.moved, 'acted:', selectedUnit.acted);
        clearMovementRange();
        clearAttackRange();
        // Check if we're in attack mode
        const isAttackMode = gameStateMachine.isState(GAME_STATES.ATTACK_MODE) || selectedUnit.attackMode;
        
        // Don't show ranges if unit has acted
        if (selectedUnit.acted) {
            console.log('[HOVER_END] Unit has acted, NOT restoring ranges');
            clearOverlays();
        } else if (isAttackMode) {
            // In attack mode, show only attack range from current position
            console.log('[HOVER_END] In attack mode, showing only attack range from current position');
            if (typeof showAttackRangeFromCurrentPosition !== 'undefined') {
                showAttackRangeFromCurrentPosition(selectedUnit);
            }
        } else if (selectedUnit.moved) {
            // Unit has moved but not acted, show only attack range
            const attackRangeTiles = getAttackRangeFromPosition(selectedUnit.x, selectedUnit.y, getWeaponRange(selectedUnit));
            attackRangeTiles.forEach(tile => {
                const mapTile = getTile(tile.x, tile.y);
                if (mapTile) {
                    mapTile.rangeOverlay = true;
                }
            });
        } else {
            // Unit hasn't moved, show both movement and attack ranges
            showAttackRange(selectedUnit);
        }
        updateTileOverlays();
    } else {
        console.log('[HOVER_END] No selected unit, clearing all ranges');
        // No selected unit, clear all ranges and overlays
        clearMovementRange();
        clearAttackRange();
        clearOverlays();
        updateTileOverlays();
    }
    
    hideTileTooltip();
}

// Clear path preview from all tiles
function clearPathPreview() {
    currentPathPreview = null;
    // Remove SVG overlay if it exists
    const pathOverlay = document.getElementById('pathPreviewOverlay');
    if (pathOverlay) {
        pathOverlay.remove();
    }
    
    // Also clear tile pathPreview flags for backwards compatibility
    if (typeof MAP_HEIGHT !== 'undefined' && typeof MAP_WIDTH !== 'undefined') {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            for (let x = 0; x < MAP_WIDTH; x++) {
                const t = getTile(x, y);
                if (t && t.pathPreview) {
                    t.pathPreview = false;
                }
            }
        }
    }
}

// Render path preview as lines with circle at end
function renderPathPreview() {
    // Remove existing overlay
    const existingOverlay = document.getElementById('pathPreviewOverlay');
    if (existingOverlay) {
        existingOverlay.remove();
    }
    
    if (!currentPathPreview || currentPathPreview.length < 2) {
        return;
    }
    
    const mapGrid = document.getElementById('mapGrid');
    if (!mapGrid) return;
    
    // Create SVG overlay
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'pathPreviewOverlay';
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '10';
    
    // Get grid bounding box for relative positioning
    const gridRect = mapGrid.getBoundingClientRect();
    
    // Calculate center positions for each tile in the path using actual DOM positions
    const pathPoints = currentPathPreview.map((tile) => {
        // Find the actual tile element in the DOM
        const tileElement = mapGrid.querySelector(`[data-x="${tile.x}"][data-y="${tile.y}"]`);
        if (tileElement) {
            const tileRect = tileElement.getBoundingClientRect();
            // Calculate relative position to the map grid
            const x = tileRect.left - gridRect.left + tileRect.width / 2;
            const y = tileRect.top - gridRect.top + tileRect.height / 2;
            return { x, y, tile };
        } else {
            // Fallback: calculate position assuming no gap
            const tileSize = 36;
            const padding = 20;
            const x = padding + tile.x * tileSize + tileSize / 2;
            const y = padding + tile.y * tileSize + tileSize / 2;
            return { x, y, tile };
        }
    });
    
    // Draw lines connecting path tiles (from unit position to destination)
    if (pathPoints.length >= 2) {
        const pathLine = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        const points = pathPoints.map(p => `${p.x},${p.y}`).join(' ');
        pathLine.setAttribute('points', points);
        pathLine.setAttribute('fill', 'none');
        pathLine.setAttribute('stroke', 'rgba(59, 130, 246, 0.9)');
        pathLine.setAttribute('stroke-width', '3');
        pathLine.setAttribute('stroke-linecap', 'round');
        pathLine.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(pathLine);
        
        // Add circle at the end (destination)
        const endPoint = pathPoints[pathPoints.length - 1];
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', endPoint.x);
        circle.setAttribute('cy', endPoint.y);
        circle.setAttribute('r', '8');
        circle.setAttribute('fill', 'rgba(59, 130, 246, 0.8)');
        circle.setAttribute('stroke', 'rgba(255, 255, 255, 0.9)');
        circle.setAttribute('stroke-width', '2');
        svg.appendChild(circle);
    }
    
    // Append SVG to map grid
    mapGrid.style.position = 'relative';
    mapGrid.appendChild(svg);
}

// Show tile tooltip
function showTileTooltip(event, tile) {
    let tooltipText = '';
    
    const terrainData = getTerrainData(tile.terrain);
    tooltipText = `${terrainData.name}`;
    
    if (tile.unit) {
        const level = tile.unit.level || 1;
        const exp = tile.unit.experience || 0;
        tooltipText += `\n${tile.unit.name} (${tile.unit.class}) Lv.${level}\nHP: ${tile.unit.currentHP}/${tile.unit.maxHP}\nEXP: ${exp}/100`;
    } else {
        tooltipText += `\nMove Cost: ${terrainData.movementCost}`;
        if (terrainData.defensiveBonus > 0) {
            tooltipText += `\nDefense: +${terrainData.defensiveBonus}`;
        }
    }
    
    // Create or update tooltip
    let tooltip = document.getElementById('mapTooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'mapTooltip';
        tooltip.className = 'map-tooltip';
        document.body.appendChild(tooltip);
    }
    
    tooltip.textContent = tooltipText;
    tooltip.style.display = 'block';
    tooltip.style.left = (event.pageX + 10) + 'px';
    tooltip.style.top = (event.pageY + 10) + 'px';
}

// Hide tile tooltip
function hideTileTooltip() {
    const tooltip = document.getElementById('mapTooltip');
    if (tooltip) {
        tooltip.style.display = 'none';
    }
}

// Show action panel
function showActionPanel(unit) {
    const actionPanel = document.getElementById('actionPanel');
    if (!actionPanel) return;
    
    actionPanel.style.display = unit && canUnitAct(unit) ? 'block' : 'none';
}

// Show battle forecast modal
function showBattleForecastModal(attacker, defender, weapon) {
    console.log('[MODAL] showBattleForecastModal called for', attacker?.name, 'vs', defender?.name);
    const modal = document.getElementById('battleForecastModal');
    const content = document.getElementById('forecastContent');
    
    if (!modal || !content) return;
    
    // Ensure we're in ATTACKING state
    if (typeof gameStateMachine !== 'undefined' && !gameStateMachine.isState(GAME_STATES.ATTACKING)) {
        gameStateMachine.transition(GAME_STATES.ATTACKING, {
            unit: attacker,
            action: { target: defender, weapon: weapon }
        });
    }
    
    const forecast = getBattleForecast(attacker, defender, weapon);
    
    content.innerHTML = `
        <div class="forecast-unit">
            <div>
                <strong>${attacker.name}</strong><br>
                <small>${attacker.class}</small>
            </div>
            <div>
                <div class="forecast-stats">
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Damage</div>
                        <div class="forecast-stat-value">${forecast.attackerDamage}</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Hit</div>
                        <div class="forecast-stat-value">${forecast.attackerHitRate}%</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Crit</div>
                        <div class="forecast-stat-value">${forecast.attackerCritRate}%</div>
                    </div>
                </div>
            </div>
        </div>
        <div class="forecast-unit">
            <div>
                <strong>${defender.name}</strong><br>
                <small>${defender.class}</small>
            </div>
            <div>
                <div class="forecast-stats">
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Damage</div>
                        <div class="forecast-stat-value">${forecast.defenderDamage}</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Hit</div>
                        <div class="forecast-stat-value">${forecast.defenderHitRate}%</div>
                    </div>
                    <div class="forecast-stat">
                        <div class="forecast-stat-label">Crit</div>
                        <div class="forecast-stat-value">${forecast.defenderCritRate}%</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    modal.style.display = 'flex';
}

// Hide battle forecast modal
function hideBattleForecastModal() {
    const modal = document.getElementById('battleForecastModal');
    if (modal) {
        modal.style.display = 'none';
    }
    pendingBattle = null;
}

// Show battle forecast (used by battle system)
function showBattleForecast(attacker, defender, weapon) {
    // This is called by the battle system - could show a preview
}

// Initialize event listeners
function initializeEventListeners() {
    // Toggle global enemy ranges button
    const toggleGlobalEnemyRangesBtn = document.getElementById('toggleGlobalEnemyRangesBtn');
    if (toggleGlobalEnemyRangesBtn) {
        toggleGlobalEnemyRangesBtn.addEventListener('click', () => {
            globalEnemyRangesActive = !globalEnemyRangesActive;
            
            if (globalEnemyRangesActive) {
                console.log('[TOGGLE] Showing global enemy ranges');
                toggleGlobalEnemyRangesBtn.textContent = 'Hide Enemy Threat';
                toggleGlobalEnemyRangesBtn.classList.add('active');
                
                if (typeof showGlobalEnemyRanges !== 'undefined') {
                    showGlobalEnemyRanges();
                    updateTileOverlays();
                    renderMap();
                }
            } else {
                console.log('[TOGGLE] Hiding global enemy ranges');
                toggleGlobalEnemyRangesBtn.textContent = 'Show Enemy Threat';
                toggleGlobalEnemyRangesBtn.classList.remove('active');
                
                if (typeof clearGlobalEnemyRangeOverlay !== 'undefined') {
                    clearGlobalEnemyRangeOverlay();
                    updateTileOverlays();
                    renderMap();
                }
            }
        });
    }
    
    // End turn button
    const endTurnBtn = document.getElementById('endTurnBtn');
    if (endTurnBtn) {
        endTurnBtn.addEventListener('click', () => {
            if (getCurrentPhase() === PHASES.PLAYER) {
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry('Player phase ended', 'info');
                }
                endPlayerPhase();
            }
        });
    }
    
    // Attack button
    const attackBtn = document.getElementById('attackBtn');
    if (attackBtn) {
        attackBtn.addEventListener('click', () => {
            console.log('[ATTACK_BTN] Attack button clicked');
            const selectedUnit = getSelectedUnit();
            if (!selectedUnit || selectedUnit.acted) {
                console.log('[ATTACK_BTN] No unit selected or unit has acted');
                return;
            }
            
            // Toggle attack mode
            const isAttackMode = selectedUnit.attackMode || false;
            selectedUnit.attackMode = !isAttackMode;
            
            if (selectedUnit.attackMode) {
                console.log('[ATTACK_BTN] Entering attack mode for:', selectedUnit.name);
                // Log attack mode activation
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} enters attack mode`, 'player-action');
                }
                // Transition to ATTACK_MODE state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.ATTACK_MODE, { unit: selectedUnit });
                }
                // Clear movement range and show attack range ONLY from current position
                clearMovementRange();
                clearAttackRange();
                showAttackRangeFromCurrentPosition(selectedUnit);
                attackBtn.classList.add('active');
            } else {
                console.log('[ATTACK_BTN] Exiting attack mode for:', selectedUnit.name);
                // Log attack mode deactivation
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} exits attack mode`, 'player-action');
                }
                // Transition back to UNIT_SELECTED state
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition) {
                    gameStateMachine.transition(GAME_STATES.UNIT_SELECTED, { unit: selectedUnit });
                }
                // Show movement range again
                clearAttackRange();
                if (typeof showMovementRange !== 'undefined') {
                    showMovementRange(selectedUnit);
                }
                attackBtn.classList.remove('active');
            }
            renderMap();
        });
    }
    
    // Item button
    const itemBtn = document.getElementById('itemBtn');
    if (itemBtn) {
        itemBtn.addEventListener('click', () => {
            const selectedUnit = getSelectedUnit();
            if (!selectedUnit || selectedUnit.acted) return;
            
            // Show item selection (for now, just show inventory)
            // Could expand to show a dropdown/modal for item selection
            if (selectedUnit.inventory && selectedUnit.inventory.length > 0) {
                const consumables = selectedUnit.inventory.filter(item => item.type === ITEM_TYPES.CONSUMABLE);
                if (consumables.length > 0) {
                    // Auto-use first consumable (could be improved with a selection UI)
                    const firstConsumable = selectedUnit.inventory.findIndex(item => item.type === ITEM_TYPES.CONSUMABLE);
                    if (typeof handleItemUse !== 'undefined') {
                        handleItemUse(selectedUnit, firstConsumable);
                        updateInventory();
                        updateUI();
                    }
                } else {
                    addLogEntry('No usable items in inventory', 'info');
                }
            }
        });
    }
    
    // Wait button
    const waitBtn = document.getElementById('waitBtn');
    if (waitBtn) {
        waitBtn.addEventListener('click', () => {
            const selectedUnit = getSelectedUnit();
            console.log('[WAIT] Wait button clicked. Selected unit:', selectedUnit?.name, 'acted:', selectedUnit?.acted);
            if (selectedUnit && !selectedUnit.acted) {
                // Log wait action
                if (typeof addLogEntry !== 'undefined') {
                    addLogEntry(`${selectedUnit.name} waits...`, 'player-action');
                }
                
                // Mark unit as acted (turn ended)
                console.log('[WAIT] Marking unit as acted');
                selectedUnit.acted = true;
                
                // Clear hovered unit reference
                console.log('[WAIT] Clearing hoveredUnit');
                hoveredUnit = null;
                
                // Clear all ranges and overlays
                console.log('[WAIT] Clearing overlays');
                clearOverlays();
                clearMovementRange();
                clearAttackRange();
                
                // Deselect unit (this will also clear state machine)
                console.log('[WAIT] Calling deselectUnit()');
                deselectUnit();
                
                // Transition state machine to IDLE (neutral state) - deselectUnit might have done this already
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.transition && !gameStateMachine.isState(GAME_STATES.IDLE)) {
                    console.log('[WAIT] Transitioning to IDLE state');
                    gameStateMachine.transition(GAME_STATES.IDLE);
                }
                
                // Double-check state machine is cleared
                if (typeof gameStateMachine !== 'undefined' && gameStateMachine.getSelectedUnit) {
                    const smUnit = gameStateMachine.getSelectedUnit();
                    console.log('[WAIT] State machine selectedUnit after deselect:', smUnit?.name || 'null');
                    if (smUnit) {
                        console.log('[WAIT] WARNING: State machine still has unit selected! Clearing manually.');
                        gameStateMachine.selectedUnit = null;
                    }
                }
                
                // Update UI and hide action panel
                updateUI();
                
                // Re-render map to clear visual indicators
                console.log('[WAIT] Re-rendering map');
                renderMap();
                
                // Force clear any remaining overlays after render
                console.log('[WAIT] Force clearing overlays after render');
                clearOverlays();
                clearMovementRange();
                clearAttackRange();
                if (typeof updateTileOverlays !== 'undefined') {
                    updateTileOverlays();
                }
                
                showActionPanel(null);
                console.log('[WAIT] Wait complete. Selected unit:', getSelectedUnit());
                
                // Check if all player units have acted
                if (typeof checkPlayerPhaseComplete !== 'undefined') {
                    if (checkPlayerPhaseComplete()) {
                        // All units have acted, end player phase
                        endPlayerPhase();
                    }
                } else if (typeof allPlayerUnitsActed !== 'undefined') {
                    // Fallback: use allPlayerUnitsActed directly
                    if (allPlayerUnitsActed()) {
                        endPlayerPhase();
                    }
                }
                // Otherwise, state machine is in IDLE and user can manually select next unit
            }
        });
    }
    
    // Confirm attack button
    const confirmAttackBtn = document.getElementById('confirmAttackBtn');
    if (confirmAttackBtn) {
        confirmAttackBtn.addEventListener('click', async () => {
            console.log('[ATTACK_MODAL] confirmAttackBtn clicked, pendingBattle:', pendingBattle, 'state:', gameStateMachine.getState());
            if (pendingBattle && pendingBattle.attacker && pendingBattle.defender) {
                // Save references before clearing pendingBattle
                const attacker = pendingBattle.attacker;
                const defender = pendingBattle.defender;
                
                console.log('[ATTACK_MODAL] Starting battle:', attacker.name, 'vs', defender.name);
                
                // Ensure we're in the right state for battle
                if (!gameStateMachine.isState(GAME_STATES.ATTACKING) && !gameStateMachine.isState(GAME_STATES.BATTLE)) {
                    gameStateMachine.transition(GAME_STATES.ATTACKING);
                }
                gameStateMachine.transition(GAME_STATES.BATTLE);
                
                // Hide modal and clear pendingBattle
                hideBattleForecastModal();
                
                // Execute battle (skip forecast since we already showed the modal)
                console.log('[ATTACK_MODAL] Calling triggerBattle...');
                await triggerBattle(attacker, defender, true, true);
                console.log('[ATTACK_MODAL] Battle complete');
                
                // Mark attacker as acted
                attacker.acted = true;
                
                // Clear attack mode
                attacker.attackMode = false;
                
                gameStateMachine.transition(GAME_STATES.IDLE);
                hoveredUnit = null; // Clear hovered unit
                clearOverlays(); // This clears all ranges
                clearMovementRange();
                clearAttackRange();
                deselectUnit();
                updateUI();
                renderMap();
                showActionPanel(null);
                
                // Check if all player units have acted
                if (typeof checkPlayerPhaseComplete !== 'undefined') {
                    if (checkPlayerPhaseComplete()) {
                        // All units have acted, end player phase
                        endPlayerPhase();
                    }
                } else if (typeof allPlayerUnitsActed !== 'undefined') {
                    // Fallback: use allPlayerUnitsActed directly
                    if (allPlayerUnitsActed()) {
                        endPlayerPhase();
                    }
                }
                // Otherwise, state machine is in IDLE and user can manually select next unit
            } else {
                console.warn('[ATTACK_MODAL] confirmAttackBtn clicked but no pendingBattle or invalid battle data');
            }
        });
    }
    
    // Cancel attack button
    const cancelAttackBtn = document.getElementById('cancelAttackBtn');
    if (cancelAttackBtn) {
        cancelAttackBtn.addEventListener('click', () => {
            hideBattleForecastModal();
            clearOverlays();
            renderMap();
        });
    }
    
    // Restart button
    const restartBtn = document.getElementById('restartBtn');
    if (restartBtn) {
        restartBtn.addEventListener('click', () => {
            location.reload();
        });
    }
}

// Flag to track if unit is currently moving (prevents range updates during movement)
let isUnitMoving = false;

// Store current path preview for line rendering
let currentPathPreview = null;

// Animate unit movement along a path
async function animateUnitMovement(unit, path) {
    if (!path || path.length < 2) {
        // No path or already at destination
        if (path && path.length > 0) {
            const finalTile = path[path.length - 1];
            moveUnit(unit, finalTile.x, finalTile.y);
        }
        return Promise.resolve();
    }
    
    // Set flag to prevent range updates during movement
    isUnitMoving = true;
    
    // Get the unit element from the starting position
    const startTile = path[0];
    let currentTileElement = document.querySelector(`[data-x="${startTile.x}"][data-y="${startTile.y}"]`);
    
    if (!currentTileElement) {
        // If unit not at start position, move it there first
        moveUnit(unit, startTile.x, startTile.y);
        renderMap();
        currentTileElement = document.querySelector(`[data-x="${startTile.x}"][data-y="${startTile.y}"]`);
    }
    
    // Animate through each step of the path
    for (let i = 1; i < path.length; i++) {
        const currentTile = path[i - 1];
        const nextTile = path[i];
        
        // Get current and next tile elements
        currentTileElement = document.querySelector(`[data-x="${currentTile.x}"][data-y="${currentTile.y}"]`);
        const nextTileElement = document.querySelector(`[data-x="${nextTile.x}"][data-y="${nextTile.y}"]`);
        
        if (!currentTileElement || !nextTileElement) {
            // Fallback: just move instantly
            moveUnit(unit, nextTile.x, nextTile.y);
            continue;
        }
        
        // Get unit container from current tile
        let unitContainer = currentTileElement.querySelector('.unit-container');
        if (!unitContainer) {
            // Unit not found, just update position
            moveUnit(unit, nextTile.x, nextTile.y);
            renderMap();
            continue;
        }
        
        // Get unit element from container
        let unitElement = unitContainer.querySelector('.unit-on-tile');
        if (!unitElement) {
            // Unit element not found, just update position
            moveUnit(unit, nextTile.x, nextTile.y);
            renderMap();
            continue;
        }
        
        // Calculate positions relative to map grid
        const mapGrid = document.getElementById('mapGrid');
        if (!mapGrid) {
            moveUnit(unit, nextTile.x, nextTile.y);
            continue;
        }
        
        const currentRect = currentTileElement.getBoundingClientRect();
        const nextRect = nextTileElement.getBoundingClientRect();
        const gridRect = mapGrid.getBoundingClientRect();
        
        // Create animated unit container (clone entire container with HP bar)
        const animatedUnit = unitContainer.cloneNode(true);
        animatedUnit.style.position = 'fixed';
        // Set explicit dimensions to match tile size for proper HP bar positioning
        animatedUnit.style.width = currentRect.width + 'px';
        animatedUnit.style.height = currentRect.height + 'px';
        animatedUnit.style.left = (currentRect.left + currentRect.width / 2) + 'px';
        animatedUnit.style.top = (currentRect.top + currentRect.height / 2) + 'px';
        animatedUnit.style.transform = 'translate(-50%, -50%)';
        animatedUnit.style.transition = 'left 0.15s ease, top 0.15s ease';
        animatedUnit.style.zIndex = '1000';
        animatedUnit.style.pointerEvents = 'none';
        // Ensure container maintains relative positioning for HP bar
        animatedUnit.style.display = 'flex';
        animatedUnit.style.flexDirection = 'column';
        animatedUnit.style.alignItems = 'center';
        animatedUnit.style.justifyContent = 'center';
        // Hide original unit container temporarily
        unitContainer.style.opacity = '0';
        
        // Add to body for fixed positioning
        document.body.appendChild(animatedUnit);
        
        // Update unit position in data
        moveUnit(unit, nextTile.x, nextTile.y);
        
        // Force reflow
        void animatedUnit.offsetWidth;
        
        // Animate to next position
        await new Promise(resolve => {
            // Only animate position, not dimensions (to prevent HP bar snapping)
            animatedUnit.style.left = (nextRect.left + nextRect.width / 2) + 'px';
            animatedUnit.style.top = (nextRect.top + nextRect.height / 2) + 'px';
            
            animatedUnit.addEventListener('transitionend', () => {
                animatedUnit.remove();
                // Show unit in new position after render
                setTimeout(() => {
                    renderMap();
                    const newUnitContainer = document.querySelector(`[data-x="${nextTile.x}"][data-y="${nextTile.y}"] .unit-container`);
                    if (newUnitContainer) {
                        newUnitContainer.style.opacity = '1';
                    }
                    resolve();
                }, 10);
            }, { once: true });
        });
        
        // Small delay between steps for smoother animation
        if (i < path.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 25));
        }
    }
    
    // Final render to ensure unit is in correct position
    renderMap();
    
    // Clear movement flag - movement complete
    isUnitMoving = false;
}

// Start game when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Initialize state machine phase
    if (typeof gameStateMachine !== 'undefined') {
        gameStateMachine.setPhase(PHASE_STATES.PLAYER_PHASE);
        gameStateMachine.transition(GAME_STATES.IDLE);
    }
    
    initializeEventListeners();
    initializeGame();
});
