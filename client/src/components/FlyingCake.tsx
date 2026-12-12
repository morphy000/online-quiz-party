import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { soundEngine } from '../lib/soundEngine';

interface FlyingCakeProps {
  winnerName: string;
  isCurrentUserWinner: boolean;
}

const MINI_DESSERTS = ['🍰', '🧁', '🎂', '🍩', '🍓', '🍮', '🍪', '✨'];

export const FlyingCake: React.FC<FlyingCakeProps> = ({ winnerName, isCurrentUserWinner }) => {
  const [clicks, setClicks] = useState(0);
  const [popping, setPopping] = useState(false);

  const floatingItems = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        emoji: MINI_DESSERTS[i % MINI_DESSERTS.length],
        left: `${(i * 5.7 + 3) % 94}%`,
        delay: `${(i * 0.42) % 4.5}s`,
        duration: `${4.6 + (i % 5) * 0.7}s`,
        size: i % 3 === 0 ? 'text-3xl' : 'text-2xl'
      })),
    []
  );

  const handleCakeClick = () => {
    setClicks((c) => c + 1);
    setPopping(true);
    soundEngine.playCakePop();
    confetti({
      particleCount: 55,
      spread: 85,
      origin: { y: 0.55 },
      colors: ['#ff5fa2', '#fde047', '#38bdf8', '#4ade80', '#c084fc', '#fb923c']
    });
    window.setTimeout(() => setPopping(false), 380);
  };

  return (
    <>
      {/* Floating celebratory mini-desserts drifting across the viewport */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-20" aria-hidden="true">
        {floatingItems.map((item) => (
          <span
            key={item.id}
            className={`absolute ${item.size} select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]`}
            style={{
              left: item.left,
              bottom: '-60px',
              animation: `dessertFloat ${item.duration} ease-in-out ${item.delay} infinite`
            }}
          >
            {item.emoji}
          </span>
        ))}
      </div>

      {/* Main Flying Hero Cake */}
      <div className="relative flex flex-col items-center justify-center my-2 z-30">
        {/* Soft golden-pink aura behind the cake */}
        <div className="absolute w-56 h-56 rounded-full bg-gradient-to-tr from-pink-500/40 via-amber-300/35 to-fuchsia-500/40 blur-3xl animate-pulse-glow pointer-events-none" />

        <button
          type="button"
          onClick={handleCakeClick}
          title="Нажми на тортик для салюта!"
          className={`group relative cursor-pointer focus:outline-none animate-cake-launch ${
            popping ? 'scale-110 transition-transform duration-150' : ''
          }`}
        >
          <div className="animate-cake-wobble">
            {/* Sparkle badges around cake */}
            <span className="absolute -top-3 -left-5 text-2xl animate-bounce select-none">✨</span>
            <span
              className="absolute -top-2 -right-5 text-2xl animate-bounce select-none"
              style={{ animationDelay: '0.25s' }}
            >
              🌟
            </span>
            <span
              className="absolute bottom-4 -left-7 text-2xl animate-bounce select-none"
              style={{ animationDelay: '0.45s' }}
            >
              🍓
            </span>
            <span
              className="absolute bottom-6 -right-7 text-2xl animate-bounce select-none"
              style={{ animationDelay: '0.6s' }}
            >
              🧁
            </span>

            {/* Custom multi-tier animated SVG celebratory cake */}
            <svg
              viewBox="0 0 240 240"
              className="w-44 h-44 sm:w-52 sm:h-52 drop-shadow-[0_18px_32px_rgba(244,114,182,0.5)] group-hover:scale-105 transition-transform duration-200"
            >
              <defs>
                <linearGradient id="plateGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="50%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
                <linearGradient id="bottomTier" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fbcfe8" />
                  <stop offset="100%" stopColor="#f472b6" />
                </linearGradient>
                <linearGradient id="topTier" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fef3c7" />
                  <stop offset="100%" stopColor="#fcd34d" />
                </linearGradient>
                <linearGradient id="glazeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ff66b2" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
                <linearGradient id="flameGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#f97316" />
                  <stop offset="55%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#fef9c3" />
                </linearGradient>
              </defs>

              {/* Golden dessert plate */}
              <ellipse cx="120" cy="204" rx="92" ry="18" fill="url(#plateGrad)" opacity="0.95" />
              <ellipse cx="120" cy="200" rx="80" ry="12" fill="#fffbeb" opacity="0.7" />

              {/* Bottom cake tier */}
              <rect x="44" y="138" width="152" height="60" rx="16" fill="url(#bottomTier)" />
              {/* Cream middle stripe on bottom tier */}
              <rect x="44" y="164" width="152" height="10" fill="#fff5f8" opacity="0.88" />
              {/* Bottom tier frosting drips */}
              <path
                d="M44 148 Q44 136 58 136 L182 136 Q196 136 196 148 L196 154 Q187 166 178 154 Q169 144 160 158 Q151 170 142 155 Q133 144 124 160 Q114 172 104 156 Q94 144 84 158 Q74 170 64 155 Q54 144 44 154 Z"
                fill="url(#glazeGrad)"
              />

              {/* Top cake tier */}
              <rect x="68" y="88" width="104" height="52" rx="14" fill="url(#topTier)" />
              {/* Top tier berry glaze drips */}
              <path
                d="M68 98 Q68 86 82 86 L158 86 Q172 86 172 98 L172 104 Q163 116 154 104 Q145 94 136 109 Q126 121 116 105 Q106 94 96 110 Q86 120 76 105 Q71 98 68 104 Z"
                fill="#fff1f2"
              />

              {/* Whipped cream puffs around tier seam */}
              {[62, 82, 102, 120, 138, 158, 178].map((cx, i) => (
                <circle key={i} cx={cx} cy="138" r="8" fill="#ffffff" />
              ))}

              {/* Colorful sprinkles */}
              <rect x="84" y="96" width="8" height="3.5" rx="2" fill="#38bdf8" transform="rotate(-20 84 96)" />
              <rect x="112" y="94" width="8" height="3.5" rx="2" fill="#f43f5e" transform="rotate(24 112 94)" />
              <rect x="142" y="96" width="8" height="3.5" rx="2" fill="#a855f7" transform="rotate(-15 142 96)" />
              <rect x="74" y="180" width="9" height="4" rx="2" fill="#fde047" transform="rotate(18 74 180)" />
              <rect x="118" y="182" width="9" height="4" rx="2" fill="#38bdf8" transform="rotate(-22 118 182)" />
              <rect x="156" y="179" width="9" height="4" rx="2" fill="#4ade80" transform="rotate(14 156 179)" />

              {/* Center strawberry on top */}
              <path
                d="M120 70 C109 70 107 82 114 90 C117 94 123 94 126 90 C133 82 131 70 120 70 Z"
                fill="#ef4444"
              />
              <path d="M113 72 Q120 66 127 72 Q120 76 113 72 Z" fill="#22c55e" />
              <circle cx="116" cy="79" r="1.2" fill="#fef08a" />
              <circle cx="123" cy="81" r="1.2" fill="#fef08a" />
              <circle cx="120" cy="86" r="1.2" fill="#fef08a" />

              {/* 3 Festive Candles */}
              {[
                { x: 88, color: '#38bdf8', h: 36, y: 52 },
                { x: 117, color: '#a855f7', h: 42, y: 40 },
                { x: 146, color: '#4ade80', h: 36, y: 52 }
              ].map((c, idx) => (
                <g key={idx}>
                  <rect x={c.x} y={c.y} width="9" height={c.h} rx="4" fill={c.color} />
                  <line
                    x1={c.x + 1}
                    y1={c.y + 10}
                    x2={c.x + 8}
                    y2={c.y + 16}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    opacity="0.8"
                  />
                  <line
                    x1={c.x + 1}
                    y1={c.y + 22}
                    x2={c.x + 8}
                    y2={c.y + 28}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    opacity="0.8"
                  />
                  {/* Candle flame */}
                  <g className="animate-flame">
                    <ellipse cx={c.x + 4.5} cy={c.y - 10} rx="7" ry="11" fill="#fde047" opacity="0.35" />
                    <path
                      d={`M${c.x + 4.5} ${c.y - 20} C${c.x + 10} ${c.y - 11} ${c.x + 9} ${c.y - 2} ${c.x + 4.5} ${c.y - 2} C${c.x} ${c.y - 2} ${c.x - 1} ${c.y - 11} ${c.x + 4.5} ${c.y - 20} Z`}
                      fill="url(#flameGrad)"
                    />
                  </g>
                </g>
              ))}
            </svg>
          </div>
        </button>

        <div className="mt-1 px-4 py-1.5 rounded-full glass-pill text-xs sm:text-sm font-bold text-amber-200 flex items-center gap-2">
          <span>🎂</span>
          <span>
            {isCurrentUserWinner
              ? 'Победный тортик для тебя! Кликни по нему!'
              : `Победный десертик летит к ${winnerName}! Кликни!`}
          </span>
          {clicks > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-pink-500/80 text-white text-xs">
              +{clicks} 🎉
            </span>
          )}
        </div>
      </div>
    </>
  );
};
