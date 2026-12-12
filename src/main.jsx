import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const WIDTH = 900;
const HEIGHT = 520;

function App() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const keysRef = useRef({ left: false, right: false });
  const [status, setStatus] = useState("ready");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, setBest] = useState(() => Number(localStorage.getItem("neon-gate-best") || 0));

  const startGame = useCallback(() => {
    gameRef.current = {
      player: { x: WIDTH / 2, y: HEIGHT - 68, radius: 17 },
      hazards: [],
      sparks: [],
      stars: Array.from({ length: 75 }, () => ({
        x: Math.random() * WIDTH, y: Math.random() * HEIGHT,
        size: Math.random() * 1.8 + .3, speed: Math.random() * 25 + 12
      })),
      score: 0, lives: 3, elapsed: 0, hazardClock: 0, sparkClock: 0,
      lastTime: 0, invulnerable: 0
    };
    setScore(0);
    setLives(3);
    setStatus("playing");
  }, []);

  useEffect(() => {
    const down = (event) => {
      if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "].includes(event.key)) event.preventDefault();
      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keysRef.current.left = true;
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keysRef.current.right = true;
      if (event.key === " " && status !== "playing") startGame();
    };
    const up = (event) => {
      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keysRef.current.left = false;
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keysRef.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [status, startGame]);

  useEffect(() => {
    if (status !== "playing") return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let frame;
    const game = gameRef.current;

    const circle = (x, y, radius, color, glow = 0) => {
      ctx.save();
      ctx.shadowBlur = glow;
      ctx.shadowColor = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = (time) => {
      const dt = Math.min((time - (game.lastTime || time)) / 1000, .035);
      game.lastTime = time;
      game.elapsed += dt;
      game.hazardClock += dt;
      game.sparkClock += dt;
      game.invulnerable = Math.max(0, game.invulnerable - dt);

      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      bg.addColorStop(0, "#101a2c");
      bg.addColorStop(1, "#080d19");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      game.stars.forEach(star => {
        star.y += star.speed * dt;
        if (star.y > HEIGHT) { star.y = 0; star.x = Math.random() * WIDTH; }
        circle(star.x, star.y, star.size, "#9bb9d9", .5);
      });

      ctx.strokeStyle = "rgba(84, 229, 255, .08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= WIDTH; x += 60) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(84, 229, 255, .12)";
      ctx.beginPath(); ctx.moveTo(0, HEIGHT - 30); ctx.lineTo(WIDTH, HEIGHT - 30); ctx.stroke();

      const player = game.player;
      const direction = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
      player.x = Math.max(25, Math.min(WIDTH - 25, player.x + direction * 390 * dt));

      if (game.hazardClock > Math.max(.34, .88 - game.elapsed * .008)) {
        game.hazardClock = 0;
        const radius = 13 + Math.random() * 13;
        game.hazards.push({ x: 25 + Math.random() * (WIDTH - 50), y: -30, radius, speed: 170 + Math.min(game.elapsed * 3, 190) });
      }
      if (game.sparkClock > 1.05) {
        game.sparkClock = 0;
        game.sparks.push({ x: 30 + Math.random() * (WIDTH - 60), y: -20, radius: 8, speed: 145 + Math.min(game.elapsed * 2, 120) });
      }

      game.hazards.forEach(item => {
        item.y += item.speed * dt;
        circle(item.x, item.y, item.radius, "#ff5d75", 18);
        circle(item.x - item.radius * .25, item.y - item.radius * .25, item.radius * .28, "#ffd0d7", 2);
      });
      game.sparks.forEach(item => {
        item.y += item.speed * dt;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(time / 500);
        ctx.shadowBlur = 18; ctx.shadowColor = "#ffe68a"; ctx.fillStyle = "#ffe68a";
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const radius = i % 2 ? 3 : 9;
          const angle = i * Math.PI / 5;
          ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      });

      game.hazards = game.hazards.filter(item => item.y < HEIGHT + 40);
      game.sparks = game.sparks.filter(item => item.y < HEIGHT + 30);

      if (game.invulnerable <= 0) {
        const hit = game.hazards.findIndex(item => Math.hypot(item.x - player.x, item.y - player.y) < item.radius + player.radius * .72);
        if (hit !== -1) {
          game.hazards.splice(hit, 1);
          game.lives -= 1;
          game.invulnerable = 1.25;
          setLives(game.lives);
          if (game.lives <= 0) {
            setStatus("over");
            const finalScore = Math.floor(game.score);
            setScore(finalScore);
            setBest(previous => {
              const next = Math.max(previous, finalScore);
              localStorage.setItem("neon-gate-best", String(next));
              return next;
            });
            return;
          }
        }
      }

      game.sparks = game.sparks.filter(item => {
        if (Math.hypot(item.x - player.x, item.y - player.y) < item.radius + player.radius) {
          game.score += 10;
          return false;
        }
        return true;
      });
      game.score += dt * 2;
      if (Math.floor(game.score) !== Math.floor(gameRef.current.scoreShown || 0)) {
        gameRef.current.scoreShown = Math.floor(game.score);
        setScore(gameRef.current.scoreShown);
      }

      if (game.invulnerable <= 0 || Math.floor(time / 100) % 2 === 0) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.shadowBlur = 24; ctx.shadowColor = "#63e9ff";
        ctx.fillStyle = "#72efff";
        ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(18, 17); ctx.lineTo(0, 10); ctx.lineTo(-18, 17); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.font = "12px Inter, sans-serif";
      ctx.fillText("DODGE THE METEORS  •  COLLECT THE STARS", 22, 28);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [status]);

  const hold = (direction, pressed) => { keysRef.current[direction] = pressed; };
  const moveToPointer = (event) => {
    if (status !== "playing" || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    gameRef.current.player.x = Math.max(25, Math.min(WIDTH - 25, (event.clientX - rect.left) * scaleX));
  };

  return (
    <main className="page">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-icon">✦</span> GATE<span className="brand-light">RUNNER</span></a>
        <span className="top-note">A MINI ARCADE GAME</span>
      </header>
      <section className="intro">
        <div className="eyebrow"><span className="pulse" /> READY PLAYER ONE</div>
        <h1>Find your way<br /><span>through the gate.</span></h1>
        <p>Steer through the meteor field, collect golden stars and see how long you can survive.</p>
      </section>
      <section className="game-shell" aria-label="Gate Runner game">
        <div className="hud">
          <div><small>SCORE</small><strong>{score.toString().padStart(4, "0")}</strong></div>
          <div><small>BEST</small><strong>{best.toString().padStart(4, "0")}</strong></div>
          <div className="lives"><small>SHIELDS</small><strong>{"♥".repeat(lives)}<span>{"♡".repeat(3 - lives)}</span></strong></div>
        </div>
        <div className="canvas-wrap">
          <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} onPointerDown={moveToPointer} onPointerMove={event => { if (event.buttons) moveToPointer(event); }} />
          {status !== "playing" && (
            <div className="game-overlay">
              <div className="overlay-card">
                <div className="overlay-symbol">{status === "over" ? "✧" : "✦"}</div>
                <p className="eyebrow">{status === "over" ? "RUN COMPLETE" : "THE GATE IS OPEN"}</p>
                <h2>{status === "over" ? "Good run." : "Ready to play?"}</h2>
                <p>{status === "over" ? `You scored ${score} points. Give it another go!` : "Dodge the red meteors. Catch the golden stars. Stay alive!"}</p>
                <button className="play-button" onClick={startGame}>{status === "over" ? "PLAY AGAIN" : "START GAME"} <span>↗</span></button>
              </div>
            </div>
          )}
        </div>
        <div className="game-controls">
          <span>KEYBOARD <b>← →</b> OR <b>A D</b></span>
          <span>MOVE YOUR SHIP TO DODGE</span>
          <div className="touch-controls">
            <button onPointerDown={() => hold("left", true)} onPointerUp={() => hold("left", false)} onPointerLeave={() => hold("left", false)} aria-label="Move left">←</button>
            <button onPointerDown={() => hold("right", true)} onPointerUp={() => hold("right", false)} onPointerLeave={() => hold("right", false)} aria-label="Move right">→</button>
          </div>
        </div>
      </section>
      <footer><span>GATE RUNNER <i>•</i> BUILT FOR THE WEB</span><span>COLLECT STARS. DODGE METEORS. KEEP GOING.</span></footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
