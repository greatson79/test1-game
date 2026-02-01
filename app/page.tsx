"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// 등급 시스템 정의
const RANK_SYSTEM = [
  { minTime: 0, rank: "F", title: "일반인", color: "#808080" },
  { minTime: 5, rank: "E", title: "견습 해적", color: "#CD7F32" },
  { minTime: 10, rank: "D", title: "신참 해적", color: "#C0C0C0" },
  { minTime: 15, rank: "C", title: "슈퍼루키", color: "#FFD700" },
  { minTime: 20, rank: "B", title: "견문색 입문자", color: "#00CED1" },
  { minTime: 30, rank: "A", title: "견문색 숙련자", color: "#9370DB" },
  { minTime: 40, rank: "S", title: "견문색 달인", color: "#FF6347" },
  { minTime: 50, rank: "SS", title: "미래를 보는 자", color: "#FF1493" },
  { minTime: 60, rank: "SSS", title: "카타쿠리급", color: "#00FF00" },
];

// 장애물 타입
interface Obstacle {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
}

// 게임 상태 타입
type GameState = "ready" | "playing" | "gameover";

// 등급 계산 함수
function getRank(survivalTime: number) {
  for (let i = RANK_SYSTEM.length - 1; i >= 0; i--) {
    if (survivalTime >= RANK_SYSTEM[i].minTime) {
      return RANK_SYSTEM[i];
    }
  }
  return RANK_SYSTEM[0];
}

export default function Game() {
  // 게임 상태
  const [gameState, setGameState] = useState<GameState>("ready");
  const [survivalTime, setSurvivalTime] = useState(0);
  const [playerPos, setPlayerPos] = useState({ x: 180, y: 600 });
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [isMobile, setIsMobile] = useState(false);

  // Refs
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const obstacleIdRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const gameTimeRef = useRef(0);

  // 플레이어 크기
  const PLAYER_WIDTH = 50;
  const PLAYER_HEIGHT = 50;
  const OBSTACLE_WIDTH = 50;
  const OBSTACLE_HEIGHT = 50;

  // 게임 컨테이너 크기
  const CONTAINER_WIDTH = 360;
  const CONTAINER_HEIGHT = 710;

  // 모바일 감지
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // 충돌 감지 함수
  const checkCollision = useCallback(
    (
      px: number,
      py: number,
      obs: Obstacle[]
    ): boolean => {
      const playerLeft = px - PLAYER_WIDTH / 2;
      const playerRight = px + PLAYER_WIDTH / 2;
      const playerTop = py - PLAYER_HEIGHT / 2;
      const playerBottom = py + PLAYER_HEIGHT / 2;

      // 충돌 판정 여유 (히트박스 축소)
      const hitboxMargin = 10;

      for (const obstacle of obs) {
        const obsLeft = obstacle.x - obstacle.width / 2 + hitboxMargin;
        const obsRight = obstacle.x + obstacle.width / 2 - hitboxMargin;
        const obsTop = obstacle.y - obstacle.height / 2 + hitboxMargin;
        const obsBottom = obstacle.y + obstacle.height / 2 - hitboxMargin;

        if (
          playerLeft + hitboxMargin < obsRight &&
          playerRight - hitboxMargin > obsLeft &&
          playerTop + hitboxMargin < obsBottom &&
          playerBottom - hitboxMargin > obsTop
        ) {
          return true;
        }
      }
      return false;
    },
    []
  );

  // 게임 루프
  const gameLoop = useCallback(
    (timestamp: number) => {
      if (lastTimeRef.current === 0) {
        lastTimeRef.current = timestamp;
      }

      const deltaTime = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      // 게임 시간 업데이트
      gameTimeRef.current += deltaTime;
      setSurvivalTime(gameTimeRef.current);

      // 난이도 조절 (시간에 따라 증가)
      const difficultyMultiplier = 1 + gameTimeRef.current * 0.05;
      const baseSpawnInterval = Math.max(0.25, 1.2 - gameTimeRef.current * 0.025);
      const baseSpeed = 150 + gameTimeRef.current * 8;

      // 동시 생성 장애물 개수 (시간에 따라 증가: 1개 -> 최대 5개)
      const spawnCount = Math.min(5, 1 + Math.floor(gameTimeRef.current / 10));

      // 장애물 생성
      spawnTimerRef.current += deltaTime;
      if (spawnTimerRef.current >= baseSpawnInterval) {
        spawnTimerRef.current = 0;

        const newObstacles: Obstacle[] = [];
        for (let i = 0; i < spawnCount; i++) {
          newObstacles.push({
            id: obstacleIdRef.current++,
            x: Math.random() * (CONTAINER_WIDTH - OBSTACLE_WIDTH) + OBSTACLE_WIDTH / 2,
            y: -OBSTACLE_HEIGHT - (i * 30), // 약간의 높이 차이로 동시 낙하 효과
            width: OBSTACLE_WIDTH,
            height: OBSTACLE_HEIGHT,
            speed: baseSpeed * (0.8 + Math.random() * 0.4),
          });
        }
        setObstacles((prev) => [...prev, ...newObstacles]);
      }

      // 장애물 이동 및 화면 밖 제거
      setObstacles((prev) => {
        const updated = prev
          .map((obs) => ({
            ...obs,
            y: obs.y + obs.speed * deltaTime * difficultyMultiplier,
          }))
          .filter((obs) => obs.y < CONTAINER_HEIGHT + OBSTACLE_HEIGHT);

        // 충돌 감지
        setPlayerPos((currentPos) => {
          if (checkCollision(currentPos.x, currentPos.y, updated)) {
            setGameState("gameover");
          }
          return currentPos;
        });

        return updated;
      });

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    },
    [checkCollision]
  );

  // 게임 시작
  const startGame = useCallback(() => {
    setGameState("playing");
    setSurvivalTime(0);
    setObstacles([]);
    setPlayerPos({ x: CONTAINER_WIDTH / 2, y: CONTAINER_HEIGHT - 100 });
    lastTimeRef.current = 0;
    spawnTimerRef.current = 0;
    gameTimeRef.current = 0;
    obstacleIdRef.current = 0;
  }, []);

  // 게임 루프 시작/중지
  useEffect(() => {
    if (gameState === "playing") {
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    } else {
      cancelAnimationFrame(animationFrameRef.current);
    }
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [gameState, gameLoop]);

  // 입력 처리 - 마우스/터치 좌표를 게임 좌표로 변환
  const handleInput = useCallback(
    (clientX: number, clientY: number) => {
      if (gameState !== "playing" || !gameContainerRef.current) return;

      const rect = gameContainerRef.current.getBoundingClientRect();
      let x = clientX - rect.left;
      let y = clientY - rect.top;

      // 경계 체크
      x = Math.max(PLAYER_WIDTH / 2, Math.min(CONTAINER_WIDTH - PLAYER_WIDTH / 2, x));
      y = Math.max(PLAYER_HEIGHT / 2, Math.min(CONTAINER_HEIGHT - PLAYER_HEIGHT / 2, y));

      setPlayerPos({ x, y });
    },
    [gameState]
  );

  // 마우스 이벤트
  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      handleInput(e.clientX, e.clientY);
    },
    [handleInput]
  );

  // 터치 이벤트
  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        handleInput(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    [handleInput]
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        handleInput(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    [handleInput]
  );

  // 현재 등급
  const currentRank = getRank(survivalTime);

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: isMobile ? "100vw" : CONTAINER_WIDTH,
        height: isMobile ? "100vh" : CONTAINER_HEIGHT,
        maxWidth: isMobile ? "100vw" : CONTAINER_WIDTH,
        maxHeight: isMobile ? "100vh" : CONTAINER_HEIGHT,
        background: "linear-gradient(180deg, #87CEEB 0%, #E0F6FF 100%)",
        borderRadius: isMobile ? 0 : 16,
        boxShadow: isMobile ? "none" : "0 10px 40px rgba(0,0,0,0.3)",
      }}
      ref={gameContainerRef}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchStart}
    >
      {/* 메인 화면 */}
      {gameState === "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-blue-900/90 to-purple-900/90 z-50">
          <h1
            className="text-3xl font-bold text-white mb-2 text-center px-4"
            style={{ textShadow: "2px 2px 4px rgba(0,0,0,0.5)" }}
          >
            견문색 패기 측정기
          </h1>
          <p className="text-white/80 text-sm mb-8 text-center px-4">
            아카이누의 공격을 피해 생존하세요!
          </p>
          <div className="mb-8">
            <img
              src="/luffy.png"
              alt="Luffy"
              className="w-24 h-24 object-contain animate-bounce"
            />
          </div>
          <button
            onClick={startGame}
            className="px-8 py-4 bg-gradient-to-r from-red-500 to-orange-500 text-white font-bold text-xl rounded-full
                       shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200
                       active:scale-95"
            style={{ textShadow: "1px 1px 2px rgba(0,0,0,0.3)" }}
          >
            측정 시작
          </button>
          <p className="text-white/60 text-xs mt-8 text-center px-4">
            {isMobile ? "화면을 터치하여 루피를 조작하세요" : "마우스를 움직여 루피를 조작하세요"}
          </p>
        </div>
      )}

      {/* 게임 오버 화면 */}
      {gameState === "gameover" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-50">
          <h2 className="text-2xl font-bold text-white mb-4">측정 완료!</h2>
          <div className="text-center mb-6">
            <p className="text-white/80 text-lg mb-2">생존 시간</p>
            <p className="text-4xl font-bold text-yellow-400">
              {survivalTime.toFixed(2)}초
            </p>
          </div>
          <div className="text-center mb-8">
            <p className="text-white/80 text-lg mb-2">당신의 견문색 패기 등급</p>
            <p
              className="text-5xl font-bold mb-2"
              style={{ color: currentRank.color, textShadow: `0 0 20px ${currentRank.color}` }}
            >
              {currentRank.rank}
            </p>
            <p
              className="text-2xl font-semibold"
              style={{ color: currentRank.color }}
            >
              「{currentRank.title}」
            </p>
          </div>
          <button
            onClick={startGame}
            className="px-8 py-4 bg-gradient-to-r from-green-500 to-teal-500 text-white font-bold text-xl rounded-full
                       shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200
                       active:scale-95"
          >
            다시 측정
          </button>
        </div>
      )}

      {/* 게임 플레이 UI */}
      {gameState === "playing" && (
        <>
          {/* 타이머 */}
          <div className="absolute top-4 left-4 z-40">
            <div className="bg-black/50 rounded-lg px-4 py-2">
              <p className="text-white text-sm">생존 시간</p>
              <p className="text-yellow-400 text-2xl font-bold">
                {survivalTime.toFixed(1)}초
              </p>
            </div>
          </div>

          {/* 현재 등급 */}
          <div className="absolute top-4 right-4 z-40">
            <div className="bg-black/50 rounded-lg px-4 py-2 text-right">
              <p className="text-white text-sm">현재 등급</p>
              <p
                className="text-2xl font-bold"
                style={{ color: currentRank.color }}
              >
                {currentRank.rank}
              </p>
            </div>
          </div>

          {/* 플레이어 (루피) */}
          <div
            className="absolute z-30 transition-none"
            style={{
              left: playerPos.x - PLAYER_WIDTH / 2,
              top: playerPos.y - PLAYER_HEIGHT / 2,
              width: PLAYER_WIDTH,
              height: PLAYER_HEIGHT,
            }}
          >
            <img
              src="/luffy.png"
              alt="Luffy"
              className="w-full h-full object-contain"
              draggable={false}
            />
          </div>

          {/* 장애물 (아카이누) */}
          {obstacles.map((obstacle) => (
            <div
              key={obstacle.id}
              className="absolute z-20"
              style={{
                left: obstacle.x - obstacle.width / 2,
                top: obstacle.y - obstacle.height / 2,
                width: obstacle.width,
                height: obstacle.height,
              }}
            >
              <img
                src="/akainu.png"
                alt="Akainu"
                className="w-full h-full object-contain"
                draggable={false}
              />
            </div>
          ))}
        </>
      )}
    </div>
  );
}
