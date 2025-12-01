import { CONFIG, debugLog } from './config.js';
import { GameScene } from './scenes/GameScene.js';

debugLog('Initializing Fire Emblem game...');

const config = {
    type: Phaser.AUTO,
    width: CONFIG.GAME_WIDTH,
    height: CONFIG.GAME_HEIGHT,
    parent: 'game-container',
    pixelArt: true,
    scene: GameScene,
    physics: {
        default: 'arcade',
        arcade: {
            debug: CONFIG.DEBUG,
        },
    },
};

const game = new Phaser.Game(config);
debugLog('Phaser game created');



