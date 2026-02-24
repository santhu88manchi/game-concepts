// Game Configuration
const config = {
    gravity: 0.5,
    playerSpeed: 8,
    spawnRate: 60, // frames
};

// State
let gameState = {
    isRunning: false,
    score: 1000, // Followers (Starts high, decays)
    cash: 0,
    gems: 0,
    isBlurred: false
};

// Elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const ageGate = document.getElementById('age-gate');
const gameContainer = document.getElementById('game-container');

// Initialization
function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Age Gate Logic
    document.getElementById('btn-enter').addEventListener('click', () => {
        ageGate.classList.remove('active');
        gameContainer.classList.remove('blurred'); // Initial clear view
        startGame();
    });

    document.getElementById('btn-exit').addEventListener('click', () => {
        alert("Good choice. Stay innocent.");
        window.location.href = "https://www.google.com";
    });
}

function resizeCanvas() {
    canvas.width = gameContainer.clientWidth;
    canvas.height = gameContainer.clientHeight;
}

// --- Game Logic ---

// Player Entity
const player = {
    x: 0,
    y: 0,
    width: 60,
    height: 80,
    speed: config.playerSpeed,
    color: '#bd00ff', // Neon Purple

    // Movement Flags
    moveLeft: false,
    moveRight: false,

    init: function () {
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - this.height - 20; // Just above floor
    },

    update: function () {
        if (this.moveLeft) this.x -= this.speed;
        if (this.moveRight) this.x += this.speed;

        // Boundary Checks
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;
    },

    draw: function (ctx) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;

        ctx.fillStyle = this.color;
        // Simple "Cup" shape for catching
        ctx.fillRect(this.x, this.y + 40, this.width, 40); // Base
        ctx.fillRect(this.x, this.y, 10, 80); // Left wall
        ctx.fillRect(this.x + this.width - 10, this.y, 10, 80); // Right wall

        ctx.shadowBlur = 0; // Reset
    }
};

// Item Entity
class Item {
    constructor() {
        this.width = 30;
        this.height = 30;
        this.x = Math.random() * (canvas.width - this.width);
        this.y = -this.height;
        this.speed = Math.random() * 3 + 2; // Random speed 2-5
        this.type = Math.random() > 0.3 ? 'good' : 'bad'; // 70% Good items

        // Define Visuals based on type
        if (this.type === 'good') {
            const subtypes = [
                { id: 'cash', val: 50, color: '#00ff00', label: '$' },
                { id: 'heart', val: 10, color: '#ff0055', label: '♥' }
            ];
            this.data = subtypes[Math.floor(Math.random() * subtypes.length)];
        } else {
            const subtypes = [
                { id: 'hater', val: -100, color: '#ff0000', label: '🤬' },
                { id: 'bill', val: -50, color: '#aaaaaa', label: '🧾' }
            ];
            this.data = subtypes[Math.floor(Math.random() * subtypes.length)];
        }

        this.active = true;
    }

    update() {
        this.y += this.speed + (config.gravity * 0.1);

        // Deactivate if off screen
        if (this.y > canvas.height) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.data.color;
        ctx.font = "24px Arial";
        ctx.fillText(this.data.label, this.x, this.y + 20);
    }
}

let items = [];
let spawnTimer = 0;

// Input Handling
window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') player.moveLeft = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') player.moveRight = true;
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') player.moveLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') player.moveRight = false;
});

// Touch/Mouse Controls (Drag to move)
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    player.x = mouseX - player.width / 2;
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault(); // Prevent scrolling
    const rect = canvas.getBoundingClientRect();
    const touchX = e.touches[0].clientX - rect.left;
    player.x = touchX - player.width / 2;
}, { passive: false });


// --- Main Loop Integation ---

function startGame() {
    if (gameState.isRunning) return;
    gameState.isRunning = true;
    player.init();
    requestAnimationFrame(gameLoop);
}

function update() {
    // 1. Player
    player.update();

    // 2. Spawning
    spawnTimer++;
    if (spawnTimer > config.spawnRate) {
        items.push(new Item());
        spawnTimer = 0;
        // Increase difficulty slightly
        if (config.spawnRate > 20) config.spawnRate -= 0.1;
    }

    // 3. Items & Collision
    items.forEach(item => {
        item.update();

        // Simple AABB Collision
        if (
            item.x < player.x + player.width &&
            item.x + item.width > player.x &&
            item.y < player.y + player.height &&
            item.y + item.height > player.y
        ) {
            // Collision!
            handleCatch(item);
            item.active = false;
        }
    });

    // Cleanup inactive items
    items = items.filter(i => i.active);

    // 4. Subscription "Decay"
    // Every frame, lose a tiny bit of "Followers" (Score)
    if (gameState.score > 0) {
        gameState.score -= 0.1;
    } else {
        triggerGameOver();
        return;
    }

    // 5. The Blur Paywall Logic
    handleBlur();

    // 6. Progression & FX
    checkProgression();
    updateParticles();

    updateUI();
}

// --- Progression & FX ---
const tiers = [
    { name: "Street Corner", threshold: 0, bg: "#1a0b1a" },
    { name: "Cam Studio", threshold: 500, bg: "#2a0b2a" },
    { name: "Influencer House", threshold: 2000, bg: "#3a0b3a" },
    { name: "Private Jet", threshold: 10000, bg: "#4a0b4a" }
];
let currentTier = tiers[0];
let particles = [];

function checkProgression() {
    for (let i = tiers.length - 1; i >= 0; i--) {
        if (gameState.cash >= tiers[i].threshold) {
            if (currentTier !== tiers[i]) {
                currentTier = tiers[i];
                createParticles(player.x, player.y, '#ffd700', 20);
            }
            break;
        }
    }
}

function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1.0, color: color
        });
    }
}

function updateParticles() {
    particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        p.vy += 0.5; p.life -= 0.05;
    });
    particles = particles.filter(p => p.life > 0);
}

function drawParticles(ctx) {
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
        ctx.globalAlpha = 1.0;
    });
}

// --- Freemium Mechanics ---
let blurLevel = 0;
const MAX_BLUR = 20;

function handleBlur() {
    // Blur increases slowly over time
    if (blurLevel < MAX_BLUR) {
        blurLevel += 0.02; // Slow creep
    } else {
        // If fully blurred, force Paywall
        if (!gameState.isBlurred) {
            triggerPaywall();
        }
    }

    // Apply CSS filter to canvas
    // We update the style directly for smooth transition
    canvas.style.filter = `blur(${Math.floor(blurLevel)}px)`;
}

function triggerPaywall() {
    gameState.isBlurred = true;
    gameState.isRunning = false; // Pause game logic
    document.getElementById('paywall-overlay').classList.remove('hidden');
    document.getElementById('paywall-overlay').classList.add('active');
}

function resolvePaywall(cost) {
    if (cost > 0) {
        if (gameState.gems >= cost) {
            gameState.gems -= cost;
        } else {
            alert("INSUFFICIENT GEMS! (Just kidding, it's free)");
            gameState.gems += 500; // Pity gems
            return;
        }
    }

    // Reset Blur
    blurLevel = 0;
    gameState.isBlurred = false;
    canvas.style.filter = 'none';

    // Hide Overlay
    document.getElementById('paywall-overlay').classList.remove('active');
    document.getElementById('paywall-overlay').classList.add('hidden');

    // Resume
    gameState.isRunning = true;
    requestAnimationFrame(gameLoop);
}

function triggerGameOver() {
    gameState.isRunning = false;
    alert("DEMONETIZED! You lost all your followers. Refresh to restart.");
    location.reload();
}

// --- UI Listeners for Paywall ---
document.querySelector('.btn-premium').addEventListener('click', () => {
    resolvePaywall(100);
});

document.querySelector('.btn-ad').addEventListener('click', () => {
    alert("Simulating 30s Ad... (Imagine a cringey mobile game ad here)");
    resolvePaywall(0);
});

// --- Progression System ---
const tiers = [
    { name: "Street Corner", threshold: 0, bg: "#1a0b1a" },
    { name: "Cam Studio", threshold: 500, bg: "#2a0b2a" },
    { name: "Influencer House", threshold: 2000, bg: "#3a0b3a" },
    { name: "Private Jet", threshold: 10000, bg: "#4a0b4a" }
];
let currentTier = tiers[0];

function checkProgression() {
    for (let i = tiers.length - 1; i >= 0; i--) {
        if (gameState.cash >= tiers[i].threshold) {
            if (currentTier !== tiers[i]) {
                currentTier = tiers[i];
                // Visual notification could go here
                createParticles(player.x, player.y, '#ffd700', 20); // Gold celebration
            }
            break;
        }
    }
}

// --- Particle System ---
let particles = [];
function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1.0,
            color: color
        });
    }
}

function updateParticles() {
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.5; // Gravity
        p.life -= 0.05;
    });
    particles = particles.filter(p => p.life > 0);
}

function drawParticles(ctx) {
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
        ctx.globalAlpha = 1.0;
    });
}

function handleCatch(item) {
    if (item.type === 'good') {
        gameState.score += 50; // Follower boost
        if (item.data.id === 'cash') gameState.cash += item.data.val;
        createParticles(item.x, item.y, '#00ff00', 5); // Green sparkles
        // Occasional Gem drop simulation
        if (Math.random() > 0.9) gameState.gems += 1;
    } else {
        gameState.score -= 100; // Big hit to followers
        blurLevel += 5; // Punishment: Vision gets worse
        createParticles(item.x, item.y, '#ff0000', 10); // Red explosion
    }
}

function updateUI() {
    document.getElementById('score-display').innerText = Math.floor(gameState.score);
    document.getElementById('cash-display').innerText = '$' + gameState.cash;
    document.getElementById('gem-display').innerText = gameState.gems + ' 💎';
}

function draw() {
    // Clear Screen
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Background (Tier based)
    // We could change the CSS background, but let's just draw text for now
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.font = "bold 40px Arial";
    ctx.textAlign = "center";
    ctx.fillText(currentTier.name.toUpperCase(), canvas.width / 2, canvas.height / 2);
    ctx.textAlign = "start"; // Reset

    // Draw Player
    player.draw(ctx);

    // Draw Items
    items.forEach(item => item.draw(ctx));

    // Draw Particles
    drawParticles(ctx);

    // Floor (Visual)
    ctx.fillStyle = '#222';
    ctx.fillRect(0, canvas.height - 10, canvas.width, 10);
    // Neon line
    ctx.fillStyle = '#bd00ff';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#bd00ff';
    ctx.fillRect(0, canvas.height - 12, canvas.width, 2);
    ctx.shadowBlur = 0;
}

// Run
init();
