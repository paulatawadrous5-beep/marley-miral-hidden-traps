// ==================================================
// MARLEY & MIRAL: HIDDEN TRAPS
// Title -> Character Select -> 20 Levels
// Characters are drawn directly in code (no image files needed)
// Works with keyboard arrows AND on-screen touch D-pad
// (mobile / tablet / laptop)
// ==================================================

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game',
    backgroundColor: '#0d0d0d',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    input: {
        activePointers: 3 // allow multiple simultaneous touches (e.g. two buttons at once)
    },
    physics: {
        default: 'arcade',
        arcade: { gravity: { y: 0 }, debug: false }
    },
    scene: [] // filled in below
};

// ==================================================
// SOUND (all generated with Web Audio - no external files)
// ==================================================
let audioCtx = null;
let audioUnlocked = false;
let lastStepSound = 0;

function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playTone(freq, duration, type, vol) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    gain.gain.value = vol || 0.12;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
}

function stepSound() {
    const now = Date.now();
    if (now - lastStepSound < 160) return;
    lastStepSound = now;
    playTone(180 + Math.random() * 40, 0.06, 'square', 0.05);
}

function trapSound() {
    playTone(300, 0.12, 'sawtooth', 0.18);
    setTimeout(() => playTone(140, 0.25, 'sawtooth', 0.16), 90);
}

function winSound() {
    [440, 554, 659, 880].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.18, 'triangle', 0.15), i * 110);
    });
}

function clickSound() {
    playTone(500, 0.08, 'square', 0.1);
}

const taunts = [
    'Gotcha!',
    'Nice try!',
    'So close... yet so far!',
    'Did you really think that was safe?',
    'Better luck next time!',
    'That one was a classic!'
];

// ==================================================
// SHARED STATE
// ==================================================
let selectedCharacter = 'miral';
let currentLevel = 0;
const TOTAL_LEVELS = 20;

function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

// leaves the bottom strip of the screen clear for the on-screen D-pad
function generateLevel(levelNum) {
    const rand = seededRandom(levelNum * 977 + 13);
    const visibleCount = Math.min(2 + levelNum, 14);
    const hiddenCount = Math.min(2 + Math.floor(levelNum * 1.1), 16);
    const movingCount = Math.min(1 + Math.floor(levelNum * 0.7), 10);

    const minX = 160, maxX = 690, minY = 70, maxY = 420;
    const usedPositions = [];

    function randPos() {
        let pos, tries = 0;
        do {
            pos = [
                Math.floor(minX + rand() * (maxX - minX)),
                Math.floor(minY + rand() * (maxY - minY))
            ];
            tries++;
        } while (
            usedPositions.some(p => Phaser.Math.Distance.Between(p[0], p[1], pos[0], pos[1]) < 55) &&
            tries < 30
        );
        usedPositions.push(pos);
        return pos;
    }

    const visible = [];
    for (let i = 0; i < visibleCount; i++) visible.push(randPos());

    const hidden = [];
    for (let i = 0; i < hiddenCount; i++) hidden.push(randPos());

    const moving = [];
    for (let i = 0; i < movingCount; i++) {
        const pos = randPos();
        moving.push({
            x: pos[0],
            y: pos[1],
            axis: rand() > 0.5 ? 'x' : 'y',
            distance: 60 + rand() * 90,
            speed: 60 + rand() * 60 + levelNum * 5
        });
    }

    return { visible, hidden, moving };
}

// ==================================================
// Draw a simple stick-figure character straight from code.
// No image files needed at all.
// ==================================================
function createCharacterTexture(scene, key, color) {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(color, 1);
    g.fillCircle(50, 28, 20);
    g.fillRoundedRect(25, 48, 50, 68, 12);
    g.fillRoundedRect(9, 53, 15, 50, 6);
    g.fillRoundedRect(76, 53, 15, 50, 6);
    g.fillRoundedRect(29, 116, 17, 40, 6);
    g.fillRoundedRect(54, 116, 17, 40, 6);
    g.fillStyle(0x0d0d0d, 1);
    g.fillCircle(43, 26, 3);
    g.fillCircle(57, 26, 3);
    g.generateTexture(key, 100, 160);
    g.destroy();
}

// ==================================================
// Reusable on-screen D-pad (touch AND mouse work the same way)
// Returns an object { left, right, up, down } that stays updated
// ==================================================
function createTouchDpad(scene) {
    const state = { left: false, right: false, up: false, down: false };
    const btnStyle = {
        fontSize: '30px',
        fill: '#ffffff',
        backgroundColor: '#1f1f1f',
        padding: { x: 16, y: 10 }
    };

    const baseX = 90;
    const baseY = 500;

    const btnUp = scene.add.text(baseX, baseY - 55, '▲', btnStyle).setOrigin(0.5).setInteractive({ useHandCursor: true }).setAlpha(0.85);
    const btnDown = scene.add.text(baseX, baseY + 55, '▼', btnStyle).setOrigin(0.5).setInteractive({ useHandCursor: true }).setAlpha(0.85);
    const btnLeft = scene.add.text(baseX - 60, baseY, '◀', btnStyle).setOrigin(0.5).setInteractive({ useHandCursor: true }).setAlpha(0.85);
    const btnRight = scene.add.text(baseX + 60, baseY, '▶', btnStyle).setOrigin(0.5).setInteractive({ useHandCursor: true }).setAlpha(0.85);

    const bind = (btn, dir) => {
        btn.on('pointerdown', () => { state[dir] = true; unlockAudio(); btn.setAlpha(1); });
        btn.on('pointerup', () => { state[dir] = false; btn.setAlpha(0.85); });
        btn.on('pointerout', () => { state[dir] = false; btn.setAlpha(0.85); });
        btn.on('pointerupoutside', () => { state[dir] = false; btn.setAlpha(0.85); });
    };

    bind(btnUp, 'up');
    bind(btnDown, 'down');
    bind(btnLeft, 'left');
    bind(btnRight, 'right');

    return state;
}

// ==================================================
// TITLE SCENE
// ==================================================
class TitleScene extends Phaser.Scene {
    constructor() { super('TitleScene'); }

    create() {
        createCharacterTexture(this, 'marley', 0xff3c3c);
        createCharacterTexture(this, 'miral', 0x3ca0ff);

        this.add.rectangle(400, 300, 800, 600, 0x0d0d0d);
        this.add.grid(400, 300, 800, 600, 40, 40, 0x0d0d0d, 1, 0x1a1a1a, 0.6);

        this.add.text(400, 200, 'MARLEY & MIRAL', {
            fontSize: '46px', fill: '#ff3b3b', fontStyle: 'bold'
        }).setOrigin(0.5);

        this.add.text(400, 250, 'HIDDEN TRAPS', {
            fontSize: '32px', fill: '#ffffff', fontStyle: 'bold', letterSpacing: 4
        }).setOrigin(0.5);

        this.add.text(400, 300, '20 LEVELS OF PURE TRICKERY', {
            fontSize: '16px', fill: '#888888'
        }).setOrigin(0.5);

        const startBtn = this.add.text(400, 400, '> PRESS START <', {
            fontSize: '28px', fill: '#00ff88', backgroundColor: '#111111',
            padding: { x: 24, y: 12 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        this.tweens.add({ targets: startBtn, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

        const goNext = () => {
            unlockAudio();
            clickSound();
            this.scene.start('CharacterSelectScene');
        };

        startBtn.on('pointerdown', goNext);
        this.input.keyboard.once('keydown-SPACE', goNext);
        this.input.keyboard.once('keydown-ENTER', goNext);

        this.add.text(400, 560, 'Works with keyboard arrows or on-screen buttons', {
            fontSize: '13px', fill: '#666666'
        }).setOrigin(0.5);

        const fsBtn = this.add.text(770, 20, '[ ]', {
            fontSize: '20px', fill: '#ffffff', backgroundColor: '#222222', padding: { x: 8, y: 4 }
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });

        fsBtn.on('pointerdown', () => {
            if (this.scale.isFullscreen) this.scale.stopFullscreen();
            else this.scale.startFullscreen();
        });
    }
}

// ==================================================
// CHARACTER SELECT SCENE
// ==================================================
class CharacterSelectScene extends Phaser.Scene {
    constructor() { super('CharacterSelectScene'); }

    create() {
        this.add.rectangle(400, 300, 800, 600, 0x0d0d0d);

        this.add.text(400, 60, 'CHOOSE YOUR CHARACTER', {
            fontSize: '26px', fill: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);

        let chosen = null;

        const marleyCard = this.add.rectangle(280, 300, 220, 340, 0x1a1a1a)
            .setStrokeStyle(3, 0x444444).setInteractive({ useHandCursor: true });
        this.add.image(280, 260, 'marley').setScale(1.1);
        this.add.text(280, 440, 'MARLEY', { fontSize: '22px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);

        const miralCard = this.add.rectangle(520, 300, 220, 340, 0x1a1a1a)
            .setStrokeStyle(3, 0x444444).setInteractive({ useHandCursor: true });
        this.add.image(520, 260, 'miral').setScale(1.1);
        this.add.text(520, 440, 'MIRAL', { fontSize: '22px', fill: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);

        const startBtn = this.add.text(400, 530, 'START', {
            fontSize: '26px', fill: '#000000', backgroundColor: '#00ff88', padding: { x: 34, y: 10 }
        }).setOrigin(0.5).setAlpha(0.35).setInteractive({ useHandCursor: true });

        const selectCard = (card, other, name) => {
            card.setStrokeStyle(4, 0x00ff88);
            other.setStrokeStyle(3, 0x444444);
            chosen = name;
            selectedCharacter = name;
            startBtn.setAlpha(1);
            clickSound();
        };

        marleyCard.on('pointerdown', () => selectCard(marleyCard, miralCard, 'marley'));
        miralCard.on('pointerdown', () => selectCard(miralCard, marleyCard, 'miral'));

        startBtn.on('pointerdown', () => {
            if (!chosen) return;
            currentLevel = 0;
            this.scene.start('GameScene');
        });
    }
}

// ==================================================
// GAME SCENE (main gameplay, 20 levels)
// ==================================================
class GameScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

    create() {
        this.gameOver = false;
        this.levelCleared = false;
        this.staticTraps = [];
        this.hiddenTraps = [];
        this.movingTraps = [];

        this.add.rectangle(400, 300, 800, 600, 0x0d0d0d);
        this.add.grid(400, 300, 800, 600, 40, 40, 0x0d0d0d, 1, 0x1a1a1a, 0.7);

        // subtle divider showing where the play field ends and the D-pad zone begins
        this.add.rectangle(400, 455, 800, 2, 0x333333);

        this.add.text(30, 270, 'START', { fontSize: '16px', fill: '#666666' });

        this.door = this.physics.add.staticSprite(750, 300, null);
        this.door.body.setSize(50, 90);
        this.add.rectangle(750, 300, 50, 90, 0x4b0000);
        this.add.rectangle(750, 300, 42, 82, 0x8b0000);
        this.add.text(727, 258, 'EXIT', { fontSize: '16px', fill: '#ffffff' });

        this.player = this.physics.add.sprite(50, 300, selectedCharacter);
        this.player.setScale(0.42);
        this.player.setCollideWorldBounds(true);
        this.player.body.setSize(this.player.width * 0.6, this.player.height * 0.85);
        this.player.clearTint();

        const levelConfig = generateLevel(currentLevel);

        levelConfig.visible.forEach(pos => {
            let trap = this.physics.add.staticSprite(pos[0], pos[1], null);
            trap.body.setSize(32, 32);
            this.add.text(pos[0] - 16, pos[1] - 16, '/\\', { fontSize: '22px', fill: '#ff3b3b', fontStyle: 'bold' });
            this.staticTraps.push(trap);
        });

        levelConfig.hidden.forEach(pos => {
            let trap = this.physics.add.staticSprite(pos[0], pos[1], null);
            trap.body.setSize(28, 28);
            let icon = this.add.text(pos[0] - 10, pos[1] - 10, '!', {
                fontSize: '20px', fill: '#ff3b3b', fontStyle: 'bold'
            }).setAlpha(0);
            this.hiddenTraps.push({ sprite: trap, icon: icon, revealed: false });
        });

        levelConfig.moving.forEach(cfg => {
            let trap = this.physics.add.sprite(cfg.x, cfg.y, null);
            trap.body.setSize(30, 30);
            trap.body.setAllowGravity(false);
            trap.startX = cfg.x;
            trap.startY = cfg.y;
            trap.axis = cfg.axis;
            trap.distance = cfg.distance;
            trap.dir = 1;
            trap.moveSpeed = cfg.speed;
            trap.icon = this.add.text(cfg.x - 12, cfg.y - 12, 'X', {
                fontSize: '20px', fill: '#ffaa00', fontStyle: 'bold'
            });
            this.movingTraps.push(trap);
        });

        this.cursors = this.input.keyboard.createCursorKeys();
        this.touchControls = createTouchDpad(this);

        this.levelText = this.add.text(20, 20, `LEVEL ${currentLevel + 1} / ${TOTAL_LEVELS}`, {
            fontSize: '20px', fill: '#ff3b3b', fontStyle: 'bold'
        });

        this.statusText = this.add.text(20, 50, 'Reach the EXIT. Watch out for traps...', {
            fontSize: '15px', fill: '#cccccc'
        });

        this.physics.add.overlap(this.player, this.door, () => this.winLevel(), null, this);
        this.staticTraps.forEach(trap => this.physics.add.overlap(this.player, trap, () => this.hitTrap(), null, this));
        this.hiddenTraps.forEach(h => this.physics.add.overlap(this.player, h.sprite, () => this.hitTrap(), null, this));
        this.movingTraps.forEach(trap => this.physics.add.overlap(this.player, trap, () => this.hitTrap(), null, this));

        this.input.keyboard.on('keydown', unlockAudio);
        this.input.once('pointerdown', unlockAudio);

        const fsBtn = this.add.text(770, 20, '[ ]', {
            fontSize: '18px', fill: '#ffffff', backgroundColor: '#222222', padding: { x: 6, y: 4 }
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
        fsBtn.on('pointerdown', () => {
            if (this.scale.isFullscreen) this.scale.stopFullscreen();
            else this.scale.startFullscreen();
        });
    }

    update(time, delta) {
        if (this.gameOver || this.levelCleared) return;

        const speed = 220;
        this.player.setVelocity(0);
        let moving = false;

        const left = this.cursors.left.isDown || this.touchControls.left;
        const right = this.cursors.right.isDown || this.touchControls.right;
        const up = this.cursors.up.isDown || this.touchControls.up;
        const down = this.cursors.down.isDown || this.touchControls.down;

        if (left) {
            this.player.setVelocityX(-speed);
            this.player.setFlipX(true);
            moving = true;
        } else if (right) {
            this.player.setVelocityX(speed);
            this.player.setFlipX(false);
            moving = true;
        }

        if (up) {
            this.player.setVelocityY(-speed);
            moving = true;
        } else if (down) {
            this.player.setVelocityY(speed);
            moving = true;
        }

        if (moving) {
            stepSound();
            this.player.setScale(0.42, 0.42 + Math.sin(time / 90) * 0.015);
        }

        this.hiddenTraps.forEach(h => {
            const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, h.sprite.x, h.sprite.y);
            if (dist < 55 && !h.revealed) {
                h.revealed = true;
                this.tweens.add({ targets: h.icon, alpha: 1, scale: { from: 0.5, to: 1 }, duration: 250 });
            }
        });

        const dt = (delta || 16) / 1000;
        this.movingTraps.forEach(trap => {
            if (trap.axis === 'x') {
                trap.x += trap.moveSpeed * trap.dir * dt;
                if (trap.x > trap.startX + trap.distance || trap.x < trap.startX - trap.distance) trap.dir *= -1;
            } else {
                trap.y += trap.moveSpeed * trap.dir * dt;
                if (trap.y > trap.startY + trap.distance || trap.y < trap.startY - trap.distance) trap.dir *= -1;
            }
            trap.body.updateFromGameObject();
            trap.icon.x = trap.x - 12;
            trap.icon.y = trap.y - 12;
        });
    }

    hitTrap() {
        if (this.gameOver || this.levelCleared) return;
        this.gameOver = true;
        trapSound();
        this.cameras.main.shake(200, 0.01);
        const taunt = taunts[Phaser.Math.Between(0, taunts.length - 1)];
        this.statusText.setText(`${taunt}  -  Press R or tap to try again`);
        this.player.setTint(0xff3333);
        const retry = () => this.scene.restart();
        this.input.keyboard.once('keydown-R', retry);
        this.time.delayedCall(400, () => {
            this.input.once('pointerdown', retry);
        });
    }

    winLevel() {
        if (this.gameOver || this.levelCleared) return;
        this.levelCleared = true;
        winSound();

        if (currentLevel + 1 >= TOTAL_LEVELS) {
            this.statusText.setText('YOU BEAT ALL 20 LEVELS! Press R or tap to play again');
            this.levelText.setText('GAME COMPLETE!');
            const restart = () => {
                currentLevel = 0;
                this.scene.start('CharacterSelectScene');
            };
            this.input.keyboard.once('keydown-R', restart);
            this.time.delayedCall(400, () => this.input.once('pointerdown', restart));
        } else {
            this.statusText.setText('LEVEL CLEARED! Press SPACE or tap to continue');
            const next = () => {
                currentLevel++;
                this.scene.restart();
            };
            this.input.keyboard.once('keydown-SPACE', next);
            this.time.delayedCall(400, () => this.input.once('pointerdown', next));
        }
    }
}

config.scene = [TitleScene, CharacterSelectScene, GameScene];
const game = new Phaser.Game(config);