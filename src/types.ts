export interface Position {
  x: number; // 백분율 (0-100)
  y: number; // 백분율 (0-100)
}

export interface OverlaySettings {
  color: string;
  opacity: number;
  cornerSize: number;
  centerLength: number;
  lineThickness: number;
  positions: {
    topLeft: Position;
    topRight: Position;
    bottomLeft: Position;
    bottomRight: Position;
    center: Position;
  };
}

export const defaultSettings: OverlaySettings = {
  color: "#00ff00",
  opacity: 10,
  cornerSize: 150,
  centerLength: 100,
  lineThickness: 15,
  positions: {
    topLeft: { x: 0, y: 0 },
    topRight: { x: 100, y: 0 },
    bottomLeft: { x: 0, y: 100 },
    bottomRight: { x: 100, y: 100 },
    center: { x: 50, y: 50 },
  },
};

export const SETTINGS_KEY = "overlay-settings";

export interface Preset {
  id: string;
  name: string;
  settings: OverlaySettings;
}

export const PRESETS_KEY = "overlay-presets";
export const MAX_PRESETS = 5;

