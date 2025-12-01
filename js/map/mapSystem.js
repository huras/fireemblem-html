import { CONFIG, debugLog } from '../config.js';
import { BiomeGenerator } from './biomeGenerator.js';
import { TileRenderer } from './tileRenderer.js';

export class MapSystem {
    constructor(scene) {
        this.scene = scene;
        this.biomeGenerator = new BiomeGenerator(CONFIG.BIOME_SEED);
        this.tileRenderer = new TileRenderer(scene);
        
        // Board tiles cache: key = "x,y"
        this.boardTiles = new Map();
        
        debugLog('MapSystem initialized');
    }
    
    generateInitialBoard() {
        debugLog('Generating initial board tiles...');
        
        // Generate a 3x3 grid of board tiles around origin
        for (let bx = -1; bx <= 1; bx++) {
            for (let by = -1; by <= 1; by++) {
                this.getOrCreateBoardTile(bx, by);
            }
        }
        
        debugLog('Initial board generated');
    }
    
    getOrCreateBoardTile(boardX, boardY) {
        const key = `${boardX},${boardY}`;
        
        if (this.boardTiles.has(key)) {
            return this.boardTiles.get(key);
        }
        
        debugLog(`Creating board tile at (${boardX}, ${boardY})`);
        
        const boardTile = {
            x: boardX,
            y: boardY,
            chunks: [],
            biome: this.biomeGenerator.getBiome(boardX, boardY),
        };
        
        // Generate chunks for this board tile
        for (let cx = 0; cx < CONFIG.CHUNKS_PER_BOARD_TILE; cx++) {
            for (let cy = 0; cy < CONFIG.CHUNKS_PER_BOARD_TILE; cy++) {
                const chunk = this.generateChunk(boardTile, cx, cy);
                boardTile.chunks.push(chunk);
            }
        }
        
        this.boardTiles.set(key, boardTile);
        this.tileRenderer.renderBoardTile(boardTile);
        
        return boardTile;
    }
    
    generateChunk(boardTile, chunkX, chunkY) {
        const chunk = {
            x: chunkX,
            y: chunkY,
            tiles: [],
        };
        
        // Generate tiles for this chunk
        for (let tx = 0; tx < CONFIG.TILES_PER_CHUNK; tx++) {
            for (let ty = 0; ty < CONFIG.TILES_PER_CHUNK; ty++) {
                const tile = this.generateTile(boardTile, chunkX, chunkY, tx, ty);
                chunk.tiles.push(tile);
            }
        }
        
        return chunk;
    }
    
    generateTile(boardTile, chunkX, chunkY, tileX, tileY) {
        // Calculate world tile coordinates
        const worldTileX = boardTile.x * CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK + 
                          chunkX * CONFIG.TILES_PER_CHUNK + tileX;
        const worldTileY = boardTile.y * CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK + 
                          chunkY * CONFIG.TILES_PER_CHUNK + tileY;
        
        // Get tile type based on biome
        const tileType = this.biomeGenerator.getTileType(boardTile.biome, worldTileX, worldTileY);
        
        return {
            x: tileX,
            y: tileY,
            worldX: worldTileX,
            worldY: worldTileY,
            type: tileType,
            walkable: this.isWalkable(tileType),
            attackable: this.isAttackable(tileType),
        };
    }
    
    isWalkable(tileType) {
        // Mountains and sea are not walkable
        return tileType !== 'mountains' && tileType !== 'sea-or-lake';
    }
    
    isAttackable(tileType) {
        // All tiles are attackable except sea
        return tileType !== 'sea-or-lake';
    }
    
    getTileAt(worldX, worldY) {
        // Calculate board tile coordinates
        const boardX = Math.floor(worldX / (CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK));
        const boardY = Math.floor(worldY / (CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK));
        
        const boardTile = this.getOrCreateBoardTile(boardX, boardY);
        
        // Calculate chunk coordinates
        const localTileX = worldX - (boardX * CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK);
        const localTileY = worldY - (boardY * CONFIG.CHUNKS_PER_BOARD_TILE * CONFIG.TILES_PER_CHUNK);
        
        const chunkX = Math.floor(localTileX / CONFIG.TILES_PER_CHUNK);
        const chunkY = Math.floor(localTileY / CONFIG.TILES_PER_CHUNK);
        
        if (chunkX < 0 || chunkX >= CONFIG.CHUNKS_PER_BOARD_TILE ||
            chunkY < 0 || chunkY >= CONFIG.CHUNKS_PER_BOARD_TILE) {
            return null;
        }
        
        const chunk = boardTile.chunks[chunkY * CONFIG.CHUNKS_PER_BOARD_TILE + chunkX];
        
        // Calculate tile coordinates within chunk
        const tileX = localTileX % CONFIG.TILES_PER_CHUNK;
        const tileY = localTileY % CONFIG.TILES_PER_CHUNK;
        
        return chunk.tiles[tileY * CONFIG.TILES_PER_CHUNK + tileX];
    }
}

