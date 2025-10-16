import { useState, useEffect } from "react";
import { listen, emit } from "@tauri-apps/api/event";
import { OverlaySettings, defaultSettings, SETTINGS_KEY, PRESETS_KEY, Preset } from "./types";

function App() {
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [settings, setSettings] = useState<OverlaySettings>(() => {
    // localStorage에서 설정 로드
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : defaultSettings;
  });

  // 앱 시작 시 트레이 메뉴에 프리셋 로드
  useEffect(() => {
    const savedPresets = localStorage.getItem(PRESETS_KEY);
    if (savedPresets) {
      const presets: Preset[] = JSON.parse(savedPresets);
      emit("presets-updated", presets);
    }
  }, []);

  useEffect(() => {
    const updateWindowSize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };

    // 윈도우 크기 변경 이벤트 리스너 등록
    window.addEventListener("resize", updateWindowSize);

    // Tauri 이벤트 리스너 설정
    let unlistenPreviewFn: (() => void) | null = null;
    let unlistenUpdateFn: (() => void) | null = null;
    let unlistenPresetFn: (() => void) | null = null;

    // 미리보기 이벤트: 실시간 반영 (저장 안 함)
    listen<OverlaySettings>("settings-preview", (event) => {
      setSettings(event.payload);
    }).then((fn) => {
      unlistenPreviewFn = fn;
    });

    // 업데이트 이벤트: 확정 저장
    listen<OverlaySettings>("settings-updated", (event) => {
      setSettings(event.payload);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(event.payload));
    }).then((fn) => {
      unlistenUpdateFn = fn;
    });

    // 트레이에서 프리셋 적용 이벤트
    listen<string>("apply-preset-by-id", (event) => {
      const presetId = event.payload;
      const savedPresets = localStorage.getItem(PRESETS_KEY);
      if (savedPresets) {
        const presets: Preset[] = JSON.parse(savedPresets);
        const preset = presets.find(p => p.id === presetId);
        if (preset) {
          setSettings(preset.settings);
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(preset.settings));
        }
      }
    }).then((fn) => {
      unlistenPresetFn = fn;
    });

    // cleanup 함수: 컴포넌트 언마운트 시 이벤트 리스너 제거
    return () => {
      window.removeEventListener("resize", updateWindowSize);
      if (unlistenPreviewFn) {
        unlistenPreviewFn();
      }
      if (unlistenUpdateFn) {
        unlistenUpdateFn();
      }
      if (unlistenPresetFn) {
        unlistenPresetFn();
      }
    };
  }, []);

  const { color, opacity, cornerSize, centerLength, lineThickness, positions } = settings;
  const centerThickness = lineThickness; // 중앙 선 두께도 lineThickness 사용
  const strokeOpacity = 1 - (opacity / 100); // 0-100을 1.0-0.0으로 변환

  // 백분율을 픽셀로 변환 (positions가 없으면 defaultSettings 사용)
  const pos = positions ?? defaultSettings.positions;
  const topLeftX = (pos.topLeft.x / 100) * windowSize.width;
  const topLeftY = (pos.topLeft.y / 100) * windowSize.height;
  const topRightX = (pos.topRight.x / 100) * windowSize.width;
  const topRightY = (pos.topRight.y / 100) * windowSize.height;
  const bottomLeftX = (pos.bottomLeft.x / 100) * windowSize.width;
  const bottomLeftY = (pos.bottomLeft.y / 100) * windowSize.height;
  const bottomRightX = (pos.bottomRight.x / 100) * windowSize.width;
  const bottomRightY = (pos.bottomRight.y / 100) * windowSize.height;
  const centerX = (pos.center.x / 100) * windowSize.width;
  const centerY = (pos.center.y / 100) * windowSize.height;

  return (
    <div>
      <svg
        width="100%"
        height="100%"
        style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
      >
        {/* 좌상단 (ㄴ 상하반전) */}
        <path
          d={`M ${topLeftX} ${topLeftY + cornerSize} L ${topLeftX} ${topLeftY} L ${topLeftX + cornerSize} ${topLeftY}`}
          stroke={color}
          strokeWidth={lineThickness}
          strokeOpacity={strokeOpacity}
          fill="none"
        />

        {/* 우상단 (ㄱ) */}
        <path
          d={`M ${topRightX - cornerSize} ${topRightY} L ${topRightX} ${topRightY} L ${topRightX} ${topRightY + cornerSize}`}
          stroke={color}
          strokeWidth={lineThickness}
          strokeOpacity={strokeOpacity}
          fill="none"
        />

        {/* 좌하단 (ㄴ) */}
        <path
          d={`M ${bottomLeftX} ${bottomLeftY - cornerSize} L ${bottomLeftX} ${bottomLeftY} L ${bottomLeftX + cornerSize} ${bottomLeftY}`}
          stroke={color}
          strokeWidth={lineThickness}
          strokeOpacity={strokeOpacity}
          fill="none"
        />

        {/* 우하단 (ㄱ 상하반전) */}
        <path
          d={`M ${bottomRightX} ${bottomRightY - cornerSize} L ${bottomRightX} ${bottomRightY} L ${bottomRightX - cornerSize} ${bottomRightY}`}
          stroke={color}
          strokeWidth={lineThickness}
          strokeOpacity={strokeOpacity}
          fill="none"
        />

        {/* 중앙 + 표시 (하나의 path로 통합하여 투명도 겹침 방지) */}
        <path
          d={`M ${centerX - centerLength} ${centerY} L ${centerX + centerLength} ${centerY} M ${centerX} ${centerY - centerLength} L ${centerX} ${centerY + centerLength}`}
          stroke={color}
          strokeWidth={centerThickness}
          strokeOpacity={strokeOpacity}
          fill="none"
        />
      </svg>
    </div>
  );
}

export default App;
