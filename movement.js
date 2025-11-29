// Movement system with pathfinding

// Find all reachable tiles using BFS with movement cost
function findReachableTiles(startX, startY, movementPoints, ignoreUnits = false) {
    const reachable = new Map();
    const queue = [{ x: startX, y: startY, cost: 0 }];
    const visited = new Set();
    
    visited.add(`${startX},${startY}`);
    reachable.set(`${startX},${startY}`, { x: startX, y: startY, cost: 0 });
    
    const directions = [
        { x: 0, y: -1 }, // North
        { x: 1, y: 0 },  // East
        { x: 0, y: 1 },  // South
        { x: -1, y: 0 }  // West
    ];
    
    while (queue.length > 0) {
        const current = queue.shift();
        
        for (const dir of directions) {
            const newX = current.x + dir.x;
            const newY = current.y + dir.y;
            const key = `${newX},${newY}`;
            
            // Check if valid tile
            if (typeof isValidTile === 'undefined' || !isValidTile(newX, newY)) {
                continue;
            }
            
            // Check if passable
            if (!ignoreUnits && typeof hasUnitAt !== 'undefined' && hasUnitAt(newX, newY)) {
                continue; // Can't move through units
            }
            
            // Get movement cost
            const moveCost = typeof getMovementCost !== 'undefined' 
                ? getMovementCost(newX, newY) 
                : 1;
            
            const totalCost = current.cost + moveCost;
            
            // Check if we have enough movement points
            if (totalCost > movementPoints) {
                continue;
            }
            
            // Check if we've found a better path or haven't visited
            if (!visited.has(key)) {
                visited.add(key);
                reachable.set(key, { x: newX, y: newY, cost: totalCost });
                queue.push({ x: newX, y: newY, cost: totalCost });
            } else {
                // Check if this is a cheaper path
                const existing = reachable.get(key);
                if (existing && totalCost < existing.cost) {
                    reachable.set(key, { x: newX, y: newY, cost: totalCost });
                }
            }
        }
    }
    
    return Array.from(reachable.values());
}

// Heuristic function for A* (Manhattan distance)
function heuristic(x1, y1, x2, y2) {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

// Find path from start to target using A* algorithm
function findPath(startX, startY, targetX, targetY, movementPoints, ignoreUnits = false) {
    // If start and target are the same, return trivial path
    if (startX === targetX && startY === targetY) {
        return [{ x: startX, y: startY }];
    }
    
    // A* data structures
    const openSet = []; // Priority queue (sorted by f-score)
    const closedSet = new Set(); // Visited nodes
    const cameFrom = new Map(); // For path reconstruction
    
    // g-score: actual cost from start to node
    const gScore = new Map();
    // f-score: g-score + heuristic (estimated total cost)
    const fScore = new Map();
    
    const startKey = `${startX},${startY}`;
    const targetKey = `${targetX},${targetY}`;
    
    // Initialize start node
    gScore.set(startKey, 0);
    fScore.set(startKey, heuristic(startX, startY, targetX, targetY));
    openSet.push({
        x: startX,
        y: startY,
        key: startKey,
        f: fScore.get(startKey)
    });
    
    const directions = [
        { x: 0, y: -1 }, // North
        { x: 1, y: 0 },  // East
        { x: 0, y: 1 },  // South
        { x: -1, y: 0 }  // West
    ];
    
    while (openSet.length > 0) {
        // Get node with lowest f-score from open set
        openSet.sort((a, b) => a.f - b.f);
        const current = openSet.shift();
        
        // Check if we reached the target
        if (current.key === targetKey) {
            // Reconstruct path
            const path = [];
            let currentKey = targetKey;
            
            while (currentKey) {
                const [x, y] = currentKey.split(',').map(Number);
                path.unshift({ x, y });
                currentKey = cameFrom.get(currentKey);
            }
            
            return path;
        }
        
        closedSet.add(current.key);
        
        // Explore neighbors
        for (const dir of directions) {
            const newX = current.x + dir.x;
            const newY = current.y + dir.y;
            const neighborKey = `${newX},${newY}`;
            
            // Skip if already evaluated
            if (closedSet.has(neighborKey)) {
                continue;
            }
            
            // Check if valid tile
            if (typeof isValidTile === 'undefined' || !isValidTile(newX, newY)) {
                continue;
            }
            
            // Check if passable
            if (!ignoreUnits && typeof hasUnitAt !== 'undefined' && hasUnitAt(newX, newY)) {
                continue;
            }
            
            // Get movement cost
            const moveCost = typeof getMovementCost !== 'undefined' 
                ? getMovementCost(newX, newY) 
                : 1;
            
            // Calculate tentative g-score
            const tentativeGScore = (gScore.get(current.key) || 0) + moveCost;
            
            // Check if we have enough movement points
            if (tentativeGScore > movementPoints) {
                continue;
            }
            
            // Check if this is a better path to this neighbor
            const currentGScore = gScore.get(neighborKey);
            if (currentGScore === undefined || tentativeGScore < currentGScore) {
                // This path to neighbor is better
                cameFrom.set(neighborKey, current.key);
                gScore.set(neighborKey, tentativeGScore);
                const h = heuristic(newX, newY, targetX, targetY);
                const f = tentativeGScore + h;
                fScore.set(neighborKey, f);
                
                // Add to open set if not already there
                const inOpenSet = openSet.find(node => node.key === neighborKey);
                if (!inOpenSet) {
                    openSet.push({
                        x: newX,
                        y: newY,
                        key: neighborKey,
                        f: f
                    });
                } else {
                    // Update f-score if already in open set
                    inOpenSet.f = f;
                }
            }
        }
    }
    
    // No path found
    return null;
}

// Check if target is reachable
function isReachable(startX, startY, targetX, targetY, movementPoints, ignoreUnits = false) {
    const path = findPath(startX, startY, targetX, targetY, movementPoints, ignoreUnits);
    return path !== null;
}

// Get movement range tiles for visualization
function getMovementRangeTiles(unit) {
    if (!unit || !unit.mov) {
        return [];
    }
    
    return findReachableTiles(unit.x, unit.y, unit.mov, false);
}

// Show movement range overlay
function showMovementRange(unit) {
    if (typeof clearMovementOverlay === 'undefined') return;
    
    clearMovementOverlay();
    
    const reachableTiles = getMovementRangeTiles(unit);
    
    reachableTiles.forEach(tile => {
        if (typeof getTile !== 'undefined') {
            const mapTile = getTile(tile.x, tile.y);
            if (mapTile) {
                mapTile.movementOverlay = true;
            }
        }
    });
    
    return reachableTiles;
}

// Clear movement range overlay
function clearMovementRange() {
    console.log('[CLEAR] clearMovementRange() called');
    if (typeof clearMovementOverlay !== 'undefined') {
        clearMovementOverlay();
    }
}

