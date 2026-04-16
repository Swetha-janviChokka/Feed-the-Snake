import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Trophy, Gamepad2, Music } from 'lucide-react';

const TRACKS = [
  {
    id: 1,
    title: "Cybernetic Horizon",
    artist: "AI_Synth_01",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    color: "from-emerald-500 to-cyan-500"
  },
  {
    id: 2,
    title: "Neon Grid Runner",
    artist: "AI_Dark_02",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    color: "from-fuchsia-500 to-purple-500"
  },
  {
    id: 3,
    title: "Digital Eternity",
    artist: "AI_Chill_03",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    color: "from-blue-500 to-indigo-500"
  }
];

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;
const INITIAL_SNAKE = [{ x: 10, y: 10 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };

const DIFFICULTIES = {
  EASY: { id: 'EASY', label: 'EASY', speed: 180, speedIncrease: 1, scoreMultiplier: 1, color: 'text-emerald-400', border: 'border-emerald-500/50', bg: 'bg-emerald-500/10' },
  MEDIUM: { id: 'MEDIUM', label: 'MEDIUM', speed: 120, speedIncrease: 1.5, scoreMultiplier: 2, color: 'text-amber-400', border: 'border-amber-500/50', bg: 'bg-amber-500/10' },
  HARD: { id: 'HARD', label: 'HARD', speed: 70, speedIncrease: 2, scoreMultiplier: 3, color: 'text-rose-500', border: 'border-rose-500/50', bg: 'bg-rose-500/10' },
} as const;

type DifficultyKey = keyof typeof DIFFICULTIES;

export default function App() {
  // Game State
  const [snake, setSnake] = useState(INITIAL_SNAKE);
  const [direction, setDirection] = useState(INITIAL_DIRECTION);
  const [food, setFood] = useState({ x: 15, y: 5 });
  const foodRef = useRef({ x: 15, y: 5 });
  const [score, setScore] = useState(0);
  const [foodEaten, setFoodEaten] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isPlayingGame, setIsPlayingGame] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('MEDIUM');
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const lastUpdateTimeRef = useRef<number>(0);
  const directionRef = useRef(INITIAL_DIRECTION);

  // Audio State
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  // SFX Audio Context
  const audioCtxRef = useRef<AudioContext | null>(null);
  const isMutedRef = useRef(isMuted);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const initAudio = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  }, []);

  const playToneAt = useCallback((freq: number, type: OscillatorType, duration: number, vol: number, startTime: number) => {
    if (!audioCtxRef.current || isMutedRef.current) return;
    const osc = audioCtxRef.current.createOscillator();
    const gain = audioCtxRef.current.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
    
    osc.connect(gain);
    gain.connect(audioCtxRef.current.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }, []);

  const playEatSound = useCallback(() => {
    if (!audioCtxRef.current || isMutedRef.current) return;
    const t = audioCtxRef.current.currentTime;
    playToneAt(600, 'square', 0.1, 0.05, t);
    playToneAt(800, 'square', 0.15, 0.05, t + 0.05);
  }, [playToneAt]);

  const playCrashSound = useCallback(() => {
    if (!audioCtxRef.current || isMutedRef.current) return;
    const t = audioCtxRef.current.currentTime;
    playToneAt(150, 'sawtooth', 0.3, 0.1, t);
    playToneAt(100, 'sawtooth', 0.4, 0.1, t + 0.15);
  }, [playToneAt]);

  useEffect(() => {
    if (gameOver) {
      playCrashSound();
    }
  }, [gameOver, playCrashSound]);

  useEffect(() => {
    if (foodEaten > 0) {
      playEatSound();
    }
  }, [foodEaten, playEatSound]);

  // --- Audio Logic ---
  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlayingMusic) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(console.error);
      }
      setIsPlayingMusic(!isPlayingMusic);
    }
  };

  const nextTrack = () => {
    setCurrentTrack((prev) => (prev + 1) % TRACKS.length);
    setIsPlayingMusic(true);
  };

  const prevTrack = () => {
    setCurrentTrack((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlayingMusic(true);
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setAudioProgress(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setAudioDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (audioRef.current) {
      const bounds = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - bounds.left;
      const percentage = x / bounds.width;
      const newTime = percentage * audioDuration;
      audioRef.current.currentTime = newTime;
      setAudioProgress(newTime);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (isPlayingMusic && audioRef.current) {
      audioRef.current.play().catch(console.error);
    }
  }, [currentTrack, isPlayingMusic]);

  // --- Game Logic ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      
      if (e.key === ' ' && !isPlayingGame && !gameOver) {
        startGame();
        return;
      }
      
      if (e.key === ' ' && gameOver) {
        resetGame();
        return;
      }

      if (!isPlayingGame) return;

      const { x, y } = directionRef.current;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (y === 0) directionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (y === 0) directionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (x === 0) directionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (x === 0) directionRef.current = { x: 1, y: 0 };
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlayingGame, gameOver]);

  const updateGame = useCallback((time: number) => {
    if (!isPlayingGame || gameOver) return;

    const currentDiff = DIFFICULTIES[difficulty];
    const currentSpeed = Math.max(currentDiff.speed - foodEaten * currentDiff.speedIncrease, 40);

    if (time - lastUpdateTimeRef.current > currentSpeed) {
      setSnake((prevSnake) => {
        const head = prevSnake[0];
        if (!head) return prevSnake;

        const newHead = {
          x: head.x + directionRef.current.x,
          y: head.y + directionRef.current.y,
        };

        // Wall collision
        if (
          newHead.x < 0 ||
          newHead.x >= GRID_SIZE ||
          newHead.y < 0 ||
          newHead.y >= GRID_SIZE
        ) {
          handleGameOver();
          return prevSnake;
        }

        // Self collision
        if (prevSnake.some((segment) => segment.x === newHead.x && segment.y === newHead.y)) {
          handleGameOver();
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        // Food collision
        if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
          setScore((s) => s + 10 * currentDiff.scoreMultiplier);
          setFoodEaten((f) => f + 1);
          let newFoodPos;
          while (true) {
            newFoodPos = {
              x: Math.floor(Math.random() * GRID_SIZE),
              y: Math.floor(Math.random() * GRID_SIZE),
            };
            if (!newSnake.some((segment) => segment.x === newFoodPos.x && segment.y === newFoodPos.y)) {
              break;
            }
          }
          foodRef.current = newFoodPos;
          setFood(newFoodPos);
        } else {
          newSnake.pop();
        }

        return newSnake;
      });

      lastUpdateTimeRef.current = time;
    }

    requestRef.current = requestAnimationFrame(updateGame);
  }, [isPlayingGame, gameOver, difficulty, foodEaten]);

  useEffect(() => {
    if (isPlayingGame) {
      requestRef.current = requestAnimationFrame(updateGame);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlayingGame, updateGame]);

  const handleGameOver = () => {
    setGameOver(true);
    setIsPlayingGame(false);
    setHighScore((prev) => Math.max(prev, score));
  };

  const startGame = () => {
    initAudio();
    setSnake(INITIAL_SNAKE);
    directionRef.current = INITIAL_DIRECTION;
    setScore(0);
    setFoodEaten(0);
    setGameOver(false);
    setIsPlayingGame(true);
    lastUpdateTimeRef.current = performance.now();
    
    const initialFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    setFood(initialFood);
    foodRef.current = initialFood;
  };

  const resetGame = () => {
    startGame();
  };

  // Draw Game
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#09090b'; // zinc-950
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Grid
    ctx.strokeStyle = '#18181b'; // zinc-900
    ctx.lineWidth = 1;
    for (let i = 0; i <= CANVAS_SIZE; i += CELL_SIZE) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(CANVAS_SIZE, i);
      ctx.stroke();
    }

    // Food
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#f43f5e';
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(
      food.x * CELL_SIZE + CELL_SIZE / 2,
      food.y * CELL_SIZE + CELL_SIZE / 2,
      CELL_SIZE / 2 - 2,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Snake
    snake.forEach((segment, index) => {
      ctx.shadowBlur = index === 0 ? 15 : 0;
      ctx.shadowColor = '#34d399';
      ctx.fillStyle = index === 0 ? '#34d399' : '#059669';
      
      ctx.fillRect(
        segment.x * CELL_SIZE + 1,
        segment.y * CELL_SIZE + 1,
        CELL_SIZE - 2,
        CELL_SIZE - 2
      );
    });
    
    ctx.shadowBlur = 0;
  }, [snake, food]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30 flex flex-col">
      {/* Header */}
      <header className="p-6 border-b border-zinc-800/50 flex items-center justify-between bg-zinc-950/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <Gamepad2 className="w-8 h-8 text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
          <h1 className="text-2xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.4)]">
            NEON//SNAKE
          </h1>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span className="font-mono text-xl text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]">{highScore}</span>
          </div>
          <div className="flex items-center gap-2 bg-zinc-900 px-4 py-2 rounded-full border border-zinc-800">
            <span className="text-sm text-zinc-400 uppercase tracking-widest">Score</span>
            <span className="font-mono text-xl text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]">{score}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center p-6 gap-12 relative overflow-hidden">
        {/* Background Glows */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
        
        {/* Game Container */}
        <div className="relative group z-10">
          <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
          <div className="relative bg-zinc-950 rounded-xl border border-zinc-800/50 p-4 shadow-2xl">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              className="bg-zinc-950 rounded-lg shadow-inner"
            />
            {gameOver && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm rounded-xl">
                <h2 className="text-4xl font-black text-rose-500 mb-2 drop-shadow-[0_0_15px_rgba(244,63,94,0.6)]">SYSTEM FAILURE</h2>
                <p className="text-zinc-400 mb-6 font-mono">FINAL SCORE: {score}</p>
                <button 
                  onClick={resetGame}
                  className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-full transition-all shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:shadow-[0_0_30px_rgba(16,185,129,0.6)] uppercase tracking-widest text-sm"
                >
                  Reboot Sequence
                </button>
              </div>
            )}
            {!isPlayingGame && !gameOver && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm rounded-xl p-6">
                <h2 className="text-2xl font-black text-white mb-6 tracking-widest">SELECT DIFFICULTY</h2>
                <div className="flex gap-3 mb-8">
                  {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((key) => {
                    const diff = DIFFICULTIES[key];
                    const isSelected = difficulty === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setDifficulty(key)}
                        className={`px-4 py-2 rounded-lg border-2 font-bold tracking-wider transition-all text-sm ${
                          isSelected 
                            ? `${diff.border} ${diff.bg} ${diff.color} scale-105 shadow-[0_0_15px_currentColor]` 
                            : 'border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
                        }`}
                      >
                        {diff.label}
                      </button>
                    );
                  })}
                </div>
                <button 
                  onClick={startGame}
                  className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black rounded-full transition-all shadow-[0_0_20px_rgba(16,185,129,0.4)] hover:shadow-[0_0_30px_rgba(16,185,129,0.6)] uppercase tracking-widest text-lg"
                >
                  Initialize
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Music Player Panel */}
        <div className="w-80 bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6 shadow-2xl relative overflow-hidden z-10">
          <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${TRACKS[currentTrack].color}`} />
          
          <div className="flex items-center gap-3 mb-8">
            <Music className="w-5 h-5 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-widest">Audio Subsystem</h3>
          </div>

          <div className="mb-8">
            <div className={`w-full aspect-square rounded-xl bg-gradient-to-br ${TRACKS[currentTrack].color} mb-6 shadow-lg relative overflow-hidden flex items-center justify-center`}>
              <div className="absolute inset-0 bg-black/20" />
              {/* Audio visualizer dummy bars */}
              <div className="flex items-end justify-center gap-1.5 h-16 w-full px-8 z-10">
                {[...Array(8)].map((_, i) => (
                  <div 
                    key={i} 
                    className={`w-3 bg-white/90 rounded-t-sm transition-all duration-150 ${isPlayingMusic ? 'animate-eq' : ''}`}
                    style={{ 
                      height: isPlayingMusic ? '15%' : '10%',
                      animationDelay: `${i * 0.1}s`
                    }}
                  />
                ))}
              </div>
            </div>
            <h4 className="text-xl font-bold text-zinc-100 truncate">{TRACKS[currentTrack].title}</h4>
            <p className="text-zinc-400 text-sm font-mono mt-1">{TRACKS[currentTrack].artist}</p>
          </div>

          {/* Progress */}
          <div className="mb-6">
            <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden cursor-pointer" onClick={handleSeek}>
              <div 
                className={`h-full bg-gradient-to-r ${TRACKS[currentTrack].color} transition-all duration-100`}
                style={{ width: `${(audioProgress / audioDuration) * 100 || 0}%` }}
              />
            </div>
            <div className="flex justify-between mt-2 text-xs font-mono text-zinc-500">
              <span>{formatTime(audioProgress)}</span>
              <span>{formatTime(audioDuration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <button className="text-zinc-400 hover:text-zinc-100 transition-colors" onClick={toggleMute}>
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            
            <div className="flex items-center gap-4">
              <button 
                className="p-2 text-zinc-400 hover:text-zinc-100 transition-colors"
                onClick={prevTrack}
              >
                <SkipBack className="w-6 h-6" />
              </button>
              <button 
                className="w-12 h-12 flex items-center justify-center bg-zinc-100 text-zinc-900 rounded-full hover:scale-105 transition-transform shadow-[0_0_15px_rgba(255,255,255,0.2)]"
                onClick={togglePlay}
              >
                {isPlayingMusic ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
              </button>
              <button 
                className="p-2 text-zinc-400 hover:text-zinc-100 transition-colors"
                onClick={nextTrack}
              >
                <SkipForward className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </main>
      
      <audio 
        ref={audioRef} 
        src={TRACKS[currentTrack].url} 
        onTimeUpdate={handleTimeUpdate}
        onEnded={nextTrack}
        onLoadedMetadata={handleLoadedMetadata}
      />
    </div>
  );
}
