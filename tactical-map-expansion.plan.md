# Fire Emblem Tactical Map System Expansion

## Overview
Transform the current 1v1 battle system into a full tactical grid-based map system with movement, range visualization, items, and FE13 (Awakening) battle formulas.

## Current System
- Simple 1v1 battle interface
- Basic damage calculation
- Turn-based combat
- Character stats display

## New Features Required

### 1. Tactical Map System (`map.js` + `map.css`)
- Grid-based map: **20 columns × 25 rows** (500 tiles total)
- Terrain types: Plains, Forest, Mountain, Water, Fort
- Each tile has:
  - Terrain type
  - Movement cost
  - Defensive bonuses
  - Visual representation

### 2. Movement System (`movement.js`)
- Character movement points (MOV stat, default 5-6)
- Pathfinding algorithm (BFS/Dijkstra) to find valid movement tiles
- Visual feedback:
  - Highlight movement range when character selected (blue)
  - Show path preview when hovering
  - Smooth character movement animation
- Movement restriction: Cannot move through other units
- After movement, show action menu (Attack, Item, Wait, End Turn)

### 3. Range Visualization (`range.js`)
- Attack range display when selecting attack action
- Show which enemies are in range (red highlight)
- Range based on weapon:
  - Melee weapons: 1 tile (Sword, Axe, Lance)
  - Bows: 2+ tiles (future expansion)
- Visual overlay with semi-transparent colored tiles

### 4. Unit Placement System
- Units have map coordinates (x, y)
- **Multiple player units** on map + enemy units
- Unit sprites/icons on map tiles
- Click to select unit, click empty tile to move, click enemy to attack
- Player units take turns individually during Player Phase

### 5. Items System (`items.js`)
- Character inventory (max 5 items)
- Item types:
  - Weapons (equipped, affects battle)
  - Healing items (Vulnerary, Elixir)
  - Stat boosters (optional)
- Item menu accessible during turn
- Use item action (heal self, swap weapon, etc.)

### 6. FE13 Battle Formulas Update (`battle-fe13.js`)
Based on Fire Emblem Awakening formulas from https://fireemblem.fandom.com/wiki/Battle_Formulas:

#### Hit Rate Formula:
```
Hit Rate = (Skill × 2) + (Luck / 2) + Weapon Hit + Support Bonus - Enemy Avoid
Avoid = (Speed × 2) + (Luck / 2) + Terrain Bonus + Support Bonus
Final Hit = Hit Rate (capped between 0-100)
```

#### Critical Rate Formula:
```
Critical Rate = (Skill / 2) + Weapon Critical + Support Bonus - Enemy Luck
Final Critical = Critical Rate (capped between 0-100)
```

#### Damage Formula:
```
Attack = (Strength or Magic) + Weapon Might + Weapon Triangle Bonus
Damage = Attack - Enemy (Defense or Resistance)
Weapon Triangle: Advantage +1 ATK, Disadvantage -1 ATK
```

#### Attack Speed (for doubles):
```
Attack Speed = Speed - (Weapon Weight - Constitution)
Double Attack: If AS ≥ 5 more than opponent
```

#### Combat Flow:
1. Check hit (roll vs Hit Rate)
2. If hit, check critical (roll vs Critical Rate)
3. Calculate damage
4. Apply damage
5. Counter-attack if attacker in enemy range
6. Second attack if speed advantage

### 7. Battle Trigger System
- Battle triggers when attacking adjacent enemy
- Replace current battle UI with map overlay battle preview
- Show battle forecast (damage, hit rate, crit rate)
- Execute battle with animations
- Return to map after battle
- Remove defeated units from map

### 8. Turn System (`turn-system.js`)
- Phase-based turns:
  1. Player Phase (all player units move individually)
  2. Enemy Phase (all enemy units move automatically with AI presets)
- Current unit indicator
- Turn counter display
- "End Turn" button to pass control

### 8.1. Enemy AI System (`ai.js`)
- AI preset behaviors:
  - **Wait**: Enemy stays in place, only attacks if player unit in range
  - **Advance**: Enemy moves toward nearest player unit, attacks if in range
  - **Aggressive**: Enemy prioritizes moving into attack range
  - **Defensive**: Enemy stays near starting position, only attacks when threatened
  - **Guard**: Enemy holds position and blocks player advance
- Each enemy unit assigned an AI preset
- Simple pathfinding for enemy movement

### 9. Enhanced UI Components

#### Map View (`index.html` updates):
- Map grid container (main viewport)
- Side panel with:
  - Selected unit stats
  - Inventory display
  - Action buttons (context-sensitive)
- Minimap (optional)

#### Visual Indicators:
- Movement range overlay
- Attack range overlay
- Selected unit highlight
- Hover effects
- Terrain tooltips

### 10. New Files Structure

**New Files:**
- `map.js` - Map data, terrain, tile management
- `movement.js` - Movement calculations, pathfinding
- `range.js` - Range visualization
- `items.js` - Item system and inventory
- `battle-fe13.js` - FE13 battle formulas
- `turn-system.js` - Turn and phase management
- `units.js` - Unit management on map
- `ai.js` - Enemy AI presets and behavior

**Modified Files:**
- `index.html` - Replace battle arena with map grid + side panel
- `styles.css` - Add map styles, grid tiles, overlays
- `characters.js` - Add MOV stat, SKL stat, inventory
- `battle.js` - Update to use FE13 formulas, integrate with map
- `ui.js` - Update for map-based UI interactions

## Implementation Order

1. **Phase 1: Map Foundation**
   - Create grid map system
   - Terrain types and visuals
   - Basic tile rendering

2. **Phase 2: Unit System**
   - Unit placement on map
   - Unit selection
   - Unit sprites/representations

3. **Phase 3: Movement**
   - Movement range calculation
   - Pathfinding
   - Visual movement range
   - Movement execution

4. **Phase 4: Range & Combat**
   - Attack range visualization
   - Battle trigger on attack
   - FE13 battle formulas
   - Battle UI overlay

5. **Phase 5: Items & Polish**
   - Inventory system
   - Item usage
   - Turn system
   - UI refinements

## Technical Details

### Map Grid
- Use CSS Grid or absolute positioning for tiles
- Each tile: 32-40px square (adjustable for 20×25 grid to fit screen)
- Map dimensions: **20 columns × 25 rows** (500 tiles)
- Scrollable viewport if map exceeds screen size

### Pathfinding Algorithm
- Breadth-First Search (BFS) for movement range
- Consider terrain movement costs
- Block impassable terrain (mountains, water without specific unit types)

### Data Structures
```javascript
// Tile
{
  x: number,
  y: number,
  terrain: 'plains' | 'forest' | 'mountain' | 'water' | 'fort',
  movementCost: number,
  defensiveBonus: number,
  unit: Unit | null
}

// Unit (extend character)
{
  ...characterProperties,
  x: number,
  y: number,
  mov: number,
  skl: number,
  con: number,
  inventory: Item[],
  moved: boolean,
  acted: boolean
}
```

### FE13 Stat Additions
- Skill (SKL) - affects Hit Rate and Critical Rate
- Constitution (CON) - affects weapon weight penalty
- Movement (MOV) - movement range
- Magic/Resistance (if adding mages later)

## Visual Design Notes
- Modern grid-based tactical look
- Clear terrain differentiation (colors/patterns)
- Smooth animations for movement
- Clear range overlays (semi-transparent)
- Unit icons/sprites distinguishable
- Responsive to different screen sizes

