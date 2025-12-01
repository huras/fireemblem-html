import { CONFIG, debugLog } from '../config.js';

// Simple seeded random number generator
class SeededRandom {
    constructor(seed) {
        this.seed = seed;
    }
    
    next() {
        this.seed = (this.seed * 9301 + 49297) % 233280;
        return this.seed / 233280;
    }
}

export class BiomeGenerator {
    constructor(seed) {
        this.seed = seed;
        this.random = new SeededRandom(seed);
        debugLog('BiomeGenerator initialized with seed:', seed);
    }
    
    getBiome(boardX, boardY) {
        // Use board coordinates to generate deterministic biome
        const hash = this.hashCoords(boardX, boardY);
        const value = hash % 100;
        
        if (value < 40) return 'plains';
        if (value < 60) return 'high-vegetation';
        if (value < 75) return 'mountains';
        if (value < 90) return 'sea-or-lake';
        return 'plains'; // Removed fort as a biome type
    }
    
    getTileType(biome, worldX, worldY) {
        // Within a biome, add some variation
        const hash = this.hashCoords(worldX, worldY);
        const value = hash % 100;
        
        // First check if this should be a fort (rare, individual tiles)
        // Use a more specific hash to make forts appear as single tiles
        const fortHash = this.hashCoords(worldX * 17, worldY * 23);
        const fortValue = fortHash % 1000; // Use 1000 for rarer occurrence
        // Only place forts on walkable terrain (plains or high-vegetation)
        if (fortValue < 15 && (biome === 'plains' || biome === 'high-vegetation')) {
            return 'fort';
        }
        
        switch (biome) {
            case 'plains':
                if (value < 10) return 'high-vegetation';
                return 'plains';
                
            case 'high-vegetation':
                if (value < 5) return 'plains';
                return 'high-vegetation';
                
            case 'mountains':
                if (value < 10) return 'plains';
                return 'mountains';
                
            case 'sea-or-lake':
                if (value < 5) return 'plains'; // Coast
                return 'sea-or-lake';
                
            default:
                return 'plains';
        }
    }
    
    hashCoords(x, y) {
        // Simple hash function for deterministic results
        return Math.abs((x * 73856093) ^ (y * 19349663)) % 2147483647;
    }
}

