const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = 800; canvas.height = 500;

// --- SISTEMA DE PARTÍCULAS (DRIFT) ---
let driftParticles = [];
function criarParticulaDrift(x, y) {
    driftParticles.push({
        x: x, y: y, alpha: 0.6, size: Math.random() * 5 + 3,
        vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
    });
}
function atualizarParticulasDrift() {
    for (let i = driftParticles.length - 1; i >= 0; i--) {
        const p = driftParticles[i];
        p.x += p.vx; p.y += p.vy; p.alpha -= 0.015; p.size *= 0.96;
        if (p.alpha <= 0 || p.size <= 0.5) driftParticles.splice(i, 1);
    }
}

// --- ATIVOS ---
const carImg = new Image();
carImg.src = "https://uploads.onecompiler.io/449z576zc/44aadqxkz/pixil-frame-0%20(5).png";
const lifeImg = new Image();
lifeImg.src = "https://uploads.onecompiler.io/449z576zc/44aadqxkz/pixil-frame-0%20(6).png";

// --- ESTADO DO JOGO ---
let conta = JSON.parse(localStorage.getItem("perfil_jogador"));
let leaderboard = JSON.parse(localStorage.getItem("parkit_leaderboard")) || [];
let cones = [], powerup = null, pneus = [], manchasOleo = [];
let gameState = "MENU", score = 0, level = 1, lives = 3, timer = 20, flash = 0, parkingTimer = 0;
const keys = {};

const car = { x: 400, y: 400, w: 90, h: 45, angle: 0, speed: 0, accel: 0.15, friction: 0.96, turn: 0.05 };
const spot = { x: 200, y: 200, angle: 0, w: 110, h: 65 };

// --- INTERFACE E CONTA ---
function atualizarUIConta() {
    let dadosSalvos = localStorage.getItem("perfil_jogador");
    if (!dadosSalvos) {
        let n = prompt("Nome do Piloto:");
        let idAleatorio = Math.floor(1000 + Math.random() * 9000);
        conta = { nome: n || "Piloto", tag: "#" + idAleatorio, recorde: 0, pontosTotais: 0, cor: '0deg' };
        localStorage.setItem("perfil_jogador", JSON.stringify(conta));
    } else {
        conta = JSON.parse(dadosSalvos);
    }
    
    const boasVindas = document.getElementById("boasVindas");
    if(boasVindas) boasVindas.innerHTML = `${conta.nome}<br><span style="font-size:14px;color:#f1c40f">${conta.tag}</span>`;
    desenharLeaderboard();
}

function desenharLeaderboard() {
    const list = document.getElementById("leaderboardList");
    if(!list) return;
    list.innerHTML = "";
    leaderboard.sort((a,b) => b.pontos - a.pontos).slice(0,3).forEach((run, i) => {
        let cor = (i === 0) ? "#f1c40f" : "white";
        list.innerHTML += `<div class="entry"><span style="color:${cor}">${i+1}. ${run.nome}</span><span style="color:${cor}">${run.pontos} pts</span></div>`;
    });
}

function setCarColor(val) { conta.cor = val; localStorage.setItem("perfil_jogador", JSON.stringify(conta)); }
function toggleShop(open) { 
    document.getElementById("main-menu").style.display = open ? "none" : "flex"; 
    document.getElementById("shop").style.display = open ? "flex" : "none"; 
}

// --- MECÂNICAS ---
function createCones() {
    cones = []; pneus = []; manchasOleo = [];
    for(let i=0; i < 2+level; i++) {
        let c = { x: Math.random()*700+50, y: Math.random()*400+50 };
        if (Math.sqrt((c.x-spot.x)**2 + (c.y-spot.y)**2) > 140) cones.push(c);
        else i--;
    }
    for(let i=0; i < 2; i++) pneus.push({ x: Math.random()*700+50, y: Math.random()*400+50 });
    if(level > 1) manchasOleo.push({ x: Math.random()*700+50, y: Math.random()*400+50 });
    powerup = (Math.random() > 0.7) ? { x: Math.random()*700+50, y: Math.random()*400+50 } : null;
}

function startGame() {
    gameState = "PLAY"; score = 0; level = 1; lives = 3; timer = 20;
    car.x = 400; car.y = 400; car.speed = 0; car.angle = 0;
    document.getElementById("menu").style.display = "none";
    createCones();
}

// --- ONDE O JOGO TERMINA (FINALIZAR) ---
function finalizar() {
    if (conta) {
        let indexExistente = leaderboard.findIndex(item => item.tag === conta.tag);
        if (indexExistente !== -1) {
            if (score > leaderboard[indexExistente].pontos) {
                leaderboard[indexExistente].pontos = score;
                leaderboard[indexExistente].nome = conta.nome;
            }
        } else {
            leaderboard.push({ nome: conta.nome, tag: conta.tag, pontos: score });
        }

        // Limpeza de duplicados por segurança
        leaderboard = leaderboard.filter((item, index, self) =>
            index === self.findIndex((t) => t.tag === item.tag)
        );

        conta.pontosTotais = (conta.pontosTotais || 0) + score;
        localStorage.setItem("perfil_jogador", JSON.stringify(conta));
        localStorage.setItem("parkit_leaderboard", JSON.stringify(leaderboard.sort((a,b)=>b.pontos-a.pontos).slice(0,10)));
    }

    gameState = "MENU";
    const menu = document.getElementById("menu");
    if (menu) {
        menu.style.display = "flex";
        document.getElementById("main-menu").style.display = "flex";
        document.getElementById("shop").style.display = "none";
    }
    atualizarUIConta();
}

function bater() { 
    lives--; flash = 1; car.speed = -1.5; 
    if(lives <= 0) { lives = 0; finalizar(); } 
}

// --- CONTROLES E FÍSICA ---
window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
    if(e.key.toLowerCase() === 'r' && gameState === "PLAY") { timer -= 2; createCones(); flash = 0.3; }
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

function update() {
    if (gameState !== "PLAY") return;
    timer -= 0.016; if (timer <= 0) { timer = 0; finalizar(); }
    if (flash > 0) flash -= 0.1;

    if (keys["w"]) car.speed += car.accel;
    if (keys["s"]) car.speed -= car.accel;
    
    let sobreOleo = manchasOleo.some(m => Math.sqrt((car.x-m.x)**2 + (car.y-m.y)**2) < 40);
    car.friction = sobreOleo ? 0.998 : 0.96; 
    car.speed *= car.friction;

    const turningInput = (keys["a"] ? -car.turn : 0) + (keys["d"] ? car.turn : 0);
    if (Math.abs(car.speed) > 0.1) {
        car.angle += turningInput * (car.speed > 0 ? 1 : -1);
    }

    car.x += Math.cos(car.angle) * car.speed;
    car.y += Math.sin(car.angle) * car.speed;

    pneus.forEach(p => {
        if(Math.sqrt((car.x-p.x)**2 + (car.y-p.y)**2) < 32) {
            car.speed *= -1.1; car.x += Math.cos(car.angle) * car.speed; flash = 0.2;
        }
    });

    if (Math.abs(car.speed) > 1.2 && Math.abs(turningInput) > 0) {
        const rx = car.x - Math.cos(car.angle) * 30;
        const ry = car.y - Math.sin(car.angle) * 30;
        criarParticulaDrift(rx, ry);
    }
    atualizarParticulasDrift();

    if(car.x<15 || car.x>canvas.width-15 || car.y<15 || car.y>canvas.height-15) bater();
    cones.forEach((c, i) => { if(Math.sqrt((car.x-c.x)**2 + (car.y-c.y)**2) < 35) { bater(); cones.splice(i,1); } });
    if (powerup && Math.sqrt((car.x-powerup.x)**2 + (car.y-powerup.y)**2) < 40) { if (lives < 5) lives++; powerup = null; }

    if(Math.sqrt((car.x-spot.x)**2 + (car.y-spot.y)**2) < 35 && Math.abs(car.speed) < 0.2) {
        if(parkingTimer++ > 60) {
            score++; parkingTimer = 0; if(score%5 === 0) level++;
            timer = Math.max(6, 20 - (level*1.2));
            spot.x = Math.random()*600+100; spot.y = Math.random()*300+100; createCones();
        }
    } else { parkingTimer = 0; }
}

// --- RENDERIZAÇÃO ---
function desenharHUD() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const centerX = canvas.width / 2;
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(centerX - 150, 10, 300, 85);
    ctx.textAlign = "center"; 
    ctx.fillStyle = "white"; ctx.font = "bold 12px Arial";
    ctx.fillText(conta.nome.toUpperCase(), centerX, 30);
    ctx.fillStyle = "#f1c40f"; ctx.font = "bold 22px Arial";
    ctx.fillText(`${score} PONTOS`, centerX, 55);
    ctx.fillText("❤️".repeat(lives), centerX, 78);
    const barW = 260;
    ctx.fillStyle = "#333"; ctx.fillRect(centerX - barW/2, 88, barW, 6);
    ctx.fillStyle = timer < 5 ? "#e74c3c" : "#3498db";
    ctx.fillRect(centerX - barW/2, 88, (timer/20) * barW, 6);
    ctx.textAlign = "left";
}

function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Asfalto
    ctx.fillStyle = "#2c3e50"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Vaga
    ctx.save(); ctx.translate(spot.x, spot.y); ctx.rotate(spot.angle);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)"; ctx.setLineDash([10, 5]); ctx.strokeRect(-spot.w/2, -spot.h/2, spot.w, spot.h);
    if (parkingTimer > 0) {
        ctx.setLineDash([]); ctx.strokeStyle = "#2ecc71"; ctx.lineWidth = 6; ctx.beginPath();
        ctx.arc(0, 0, 40, -Math.PI/2, -Math.PI/2 + (parkingTimer/60) * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Objetos
    manchasOleo.forEach(m => { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.ellipse(m.x, m.y, 25, 15, 0, 0, Math.PI * 2); ctx.fill(); });
    cones.forEach(c => { ctx.fillStyle = "#e74c3c"; ctx.beginPath(); ctx.moveTo(c.x, c.y-15); ctx.lineTo(c.x+12, c.y+12); ctx.lineTo(c.x-12, c.y+12); ctx.fill(); });
    pneus.forEach(p => { ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#333"; ctx.stroke(); });
    if(powerup) { ctx.fillStyle = "#f39c12"; ctx.beginPath(); ctx.arc(powerup.x, powerup.y, 12, 0, Math.PI * 2); ctx.fill(); }
    driftParticles.forEach(p => { ctx.fillStyle = `rgba(200, 200, 200, ${p.alpha})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); });

    // Carro
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
    let carFilter = (conta && conta.cor) ? `hue-rotate(${conta.cor})` : "";
    let damage = (lives === 2) ? "brightness(0.7)" : (lives === 1 ? "brightness(0.4) grayscale(0.5)" : "");
    ctx.filter = `${carFilter} ${damage} saturate(1.4)`;
    if(carImg.complete) ctx.drawImage(carImg, -car.w/2, -car.h/2, car.w, car.h);
    ctx.restore();

    if(gameState === "PLAY") desenharHUD();
}

function loop() { update(); draw(); requestAnimationFrame(loop); }
carImg.onload = () => { atualizarUIConta(); loop(); };
