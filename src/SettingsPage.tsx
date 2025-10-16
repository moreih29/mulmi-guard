import { useState, useEffect } from "react";
import { emit } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { getVersion } from "@tauri-apps/api/app";
import { Settings, Palette, Maximize2, Info, Check, X, Move, RotateCcw, Save, Trash2, BookmarkPlus } from "lucide-react";
import { OverlaySettings, Position, defaultSettings, SETTINGS_KEY, Preset, PRESETS_KEY, MAX_PRESETS } from "./types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OverlayPreview } from "@/components/OverlayPreview";

function SettingsPage() {
  const [color, setColor] = useState(defaultSettings.color);
  const [opacity, setOpacity] = useState(defaultSettings.opacity);
  const [cornerSize, setCornerSize] = useState(defaultSettings.cornerSize);
  const [centerLength, setCenterLength] = useState(defaultSettings.centerLength);
  const [lineThickness, setLineThickness] = useState(defaultSettings.lineThickness);
  const [positions, setPositions] = useState(defaultSettings.positions);
  const [isSaved, setIsSaved] = useState(true);
  const [initialValues, setInitialValues] = useState({
    color: defaultSettings.color,
    opacity: defaultSettings.opacity,
    cornerSize: defaultSettings.cornerSize,
    centerLength: defaultSettings.centerLength,
    lineThickness: defaultSettings.lineThickness,
    positions: defaultSettings.positions
  });
  const [presets, setPresets] = useState<Preset[]>([]);
  const [newPresetName, setNewPresetName] = useState("");
  const [appVersion, setAppVersion] = useState("0.0.0");

  // 컴포넌트 마운트 시 저장된 설정 로드
  useEffect(() => {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      const settings: OverlaySettings = JSON.parse(saved);
      setColor(settings.color);
      setOpacity(settings.opacity ?? 0);
      setCornerSize(settings.cornerSize);
      setCenterLength(settings.centerLength);
      setLineThickness(settings.lineThickness);
      setPositions(settings.positions ?? defaultSettings.positions);
      setInitialValues({
        color: settings.color,
        opacity: settings.opacity ?? 0,
        cornerSize: settings.cornerSize,
        centerLength: settings.centerLength,
        lineThickness: settings.lineThickness,
        positions: settings.positions ?? defaultSettings.positions
      });
      setIsSaved(true);
    }

    // 프리셋 로드
    const savedPresets = localStorage.getItem(PRESETS_KEY);
    if (savedPresets) {
      setPresets(JSON.parse(savedPresets));
    }

    // 앱 버전 로드
    getVersion().then(version => {
      setAppVersion(version);
    });
  }, []);

  // 윈도우 닫기 이벤트 처리 (X 버튼)
  useEffect(() => {
    const currentWindow = getCurrentWebviewWindow();
    let hasRolledBack = false;

    const unlisten = currentWindow.onCloseRequested(async (event) => {
      // 변경사항이 있고 아직 롤백하지 않았으면 롤백 후 다시 닫기
      if (!isSaved && !hasRolledBack) {
        event.preventDefault();
        hasRolledBack = true;

        // 이전 설정으로 롤백
        setColor(initialValues.color);
        setOpacity(initialValues.opacity);
        setCornerSize(initialValues.cornerSize);
        setCenterLength(initialValues.centerLength);
        setLineThickness(initialValues.lineThickness);
        setPositions(initialValues.positions);

        // 메인 윈도우에 이전 설정 전송
        await emit("settings-preview", initialValues);

        // 잠시 대기 후 창 닫기
        await new Promise(resolve => setTimeout(resolve, 50));
        await currentWindow.close();
      }
      // isSaved가 true이거나 이미 롤백했으면 아무것도 하지 않음 -> 창이 닫힘
    });

    return () => {
      unlisten.then(fn => fn());
    };
  }, [isSaved, initialValues]);

  // 값이 변경되면 저장되지 않음 상태로 표시하고 미리보기 전송
  useEffect(() => {
    const positionsChanged = JSON.stringify(positions) !== JSON.stringify(initialValues.positions);
    const hasChanges = color !== initialValues.color ||
      opacity !== initialValues.opacity ||
      cornerSize !== initialValues.cornerSize ||
      centerLength !== initialValues.centerLength ||
      lineThickness !== initialValues.lineThickness ||
      positionsChanged;
    setIsSaved(!hasChanges);

    // 실시간 미리보기: 값이 변경되면 즉시 메인 윈도우에 전송 (저장 안 함)
    if (hasChanges) {
      const previewSettings: OverlaySettings = {
        color,
        opacity,
        cornerSize,
        centerLength,
        lineThickness,
        positions,
      };
      emit("settings-preview", previewSettings);
    }
  }, [color, opacity, cornerSize, centerLength, lineThickness, positions, initialValues]);

  const handleApply = async () => {
    const settings: OverlaySettings = {
      color,
      opacity,
      cornerSize,
      centerLength,
      lineThickness,
      positions,
    };

    // localStorage에 저장
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

    // 메인 윈도우에 이벤트 전송 (확정 저장)
    await emit("settings-updated", settings);

    setInitialValues({ color, opacity, cornerSize, centerLength, lineThickness, positions });
    setIsSaved(true);
  };

  const handleCancel = () => {
    // 이전 설정으로 롤백 (state와 메인 윈도우 모두)
    setColor(initialValues.color);
    setOpacity(initialValues.opacity);
    setCornerSize(initialValues.cornerSize);
    setCenterLength(initialValues.centerLength);
    setLineThickness(initialValues.lineThickness);
    setPositions(initialValues.positions);

    // 메인 윈도우에 이전 설정 전송 (즉시 실행)
    emit("settings-preview", initialValues);

    setIsSaved(true);
  };

  const handlePositionChange = (key: string, position: Position) => {
    setPositions(prev => {
      const updated = {
        ...prev,
        [key]: position
      };

      // 네 모서리 중 하나가 변경되면 중앙을 자동으로 재계산
      if (key !== 'center') {
        const centerX = (updated.topLeft.x + updated.topRight.x + updated.bottomLeft.x + updated.bottomRight.x) / 4;
        const centerY = (updated.topLeft.y + updated.topRight.y + updated.bottomLeft.y + updated.bottomRight.y) / 4;
        updated.center = { x: centerX, y: centerY };
      }

      return updated;
    });
  };

  const handleResetPositions = () => {
    setPositions(defaultSettings.positions);

    // 메인 윈도우에 즉시 반영
    const previewSettings: OverlaySettings = {
      color,
      opacity,
      cornerSize,
      centerLength,
      lineThickness,
      positions: defaultSettings.positions,
    };
    emit("settings-preview", previewSettings);
  };

  const handleClose = async () => {
    const currentWindow = getCurrentWebviewWindow();
    await currentWindow.close();
  };

  const handleCancelAndClose = async () => {
    // 취소 후 닫기
    handleCancel();
    // state 업데이트와 이벤트 emit이 완료될 시간을 주기 위해 약간 대기
    await new Promise(resolve => setTimeout(resolve, 50));
    await handleClose();
  };

  const handleSavePreset = async () => {
    if (!newPresetName.trim()) return;
    if (presets.length >= MAX_PRESETS) {
      alert(`최대 ${MAX_PRESETS}개의 프리셋만 저장할 수 있습니다.`);
      return;
    }

    const newPreset: Preset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      settings: {
        color,
        opacity,
        cornerSize,
        centerLength,
        lineThickness,
        positions,
      },
    };

    const updatedPresets = [...presets, newPreset];
    setPresets(updatedPresets);
    localStorage.setItem(PRESETS_KEY, JSON.stringify(updatedPresets));
    setNewPresetName("");

    // Rust 백엔드에 트레이 메뉴 업데이트 요청
    await emit("presets-updated", updatedPresets);
  };

  const handleApplyPreset = (preset: Preset) => {
    const settings = preset.settings;
    setColor(settings.color);
    setOpacity(settings.opacity);
    setCornerSize(settings.cornerSize);
    setCenterLength(settings.centerLength);
    setLineThickness(settings.lineThickness);

    // 중앙 위치를 네 모서리의 중심으로 재계산
    const updatedPositions = {
      ...settings.positions,
      center: {
        x: (settings.positions.topLeft.x + settings.positions.topRight.x +
          settings.positions.bottomLeft.x + settings.positions.bottomRight.x) / 4,
        y: (settings.positions.topLeft.y + settings.positions.topRight.y +
          settings.positions.bottomLeft.y + settings.positions.bottomRight.y) / 4
      }
    };
    setPositions(updatedPositions);

    // 메인 윈도우에 즉시 반영 (재계산된 중앙 위치로)
    emit("settings-preview", { ...settings, positions: updatedPositions });

    // initialValues는 업데이트하지 않음 (적용 버튼을 눌러야 저장됨)
  };

  const handleDeletePreset = async (id: string) => {
    const updatedPresets = presets.filter(p => p.id !== id);
    setPresets(updatedPresets);
    localStorage.setItem(PRESETS_KEY, JSON.stringify(updatedPresets));

    // Rust 백엔드에 트레이 메뉴 업데이트 요청
    await emit("presets-updated", updatedPresets);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Settings className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">설정</h1>
            </div>
          </div>
        </div>

        {/* 색상 설정 */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              <CardTitle>오버레이 색상</CardTitle>
            </div>
            <CardDescription>
              화면에 표시될 오버레이의 색상을 선택하세요
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <Label htmlFor="color" className="min-w-[100px]">색상 선택</Label>
              <div className="flex items-center gap-3 flex-1">
                <input
                  type="color"
                  id="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-12 w-20 rounded-md border border-input cursor-pointer"
                />
                <div className="flex items-center gap-2">
                  <code className="text-sm font-mono bg-muted px-3 py-1.5 rounded-md">
                    {color.toUpperCase()}
                  </code>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="opacity">투명도</Label>
                <span className="text-sm font-medium tabular-nums">
                  {opacity}%
                </span>
              </div>
              <Slider
                id="opacity"
                min={0}
                max={100}
                value={[opacity]}
                onValueChange={(value) => setOpacity(value[0])}
              />
              <p className="text-xs text-muted-foreground">
                오버레이의 투명도를 조절합니다 (0: 불투명, 100: 완전 투명)
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 크기 설정 */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Maximize2 className="h-5 w-5 text-primary" />
              <CardTitle>오버레이 크기</CardTitle>
            </div>
            <CardDescription>
              오버레이 요소의 크기와 두께를 조정하세요
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="cornerSize">모서리 크기</Label>
                <span className="text-sm font-medium tabular-nums">
                  {cornerSize}px
                </span>
              </div>
              <Slider
                id="cornerSize"
                min={10}
                max={500}
                value={[cornerSize]}
                onValueChange={(value) => setCornerSize(value[0])}
              />
              <p className="text-xs text-muted-foreground">
                네 모서리 표시의 크기를 조절합니다 (10-500px)
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="centerLength">중앙 크기</Label>
                <span className="text-sm font-medium tabular-nums">
                  {centerLength}px
                </span>
              </div>
              <Slider
                id="centerLength"
                min={10}
                max={500}
                value={[centerLength]}
                onValueChange={(value) => setCenterLength(value[0])}
              />
              <p className="text-xs text-muted-foreground">
                중앙 십자 표시의 크기를 조절합니다 (10-500px)
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="lineThickness">선 두께</Label>
                <span className="text-sm font-medium tabular-nums">
                  {lineThickness}px
                </span>
              </div>
              <Slider
                id="lineThickness"
                min={1}
                max={100}
                value={[lineThickness]}
                onValueChange={(value) => setLineThickness(value[0])}
              />
              <p className="text-xs text-muted-foreground">
                모든 선의 두께를 조절합니다 (1-100px)
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 위치 설정 */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Move className="h-5 w-5 text-primary" />
                <CardTitle>오버레이 위치</CardTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetPositions}
                className="gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                기본 위치로 리셋
              </Button>
            </div>
            <CardDescription>
              오버레이 요소의 위치를 드래그하여 조정하세요
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <OverlayPreview
              color={color}
              opacity={opacity}
              cornerSize={cornerSize}
              centerLength={centerLength}
              lineThickness={lineThickness}
              positions={positions}
              onPositionChange={handlePositionChange}
            />
          </CardContent>
        </Card>

        {/* 프리셋 관리 */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BookmarkPlus className="h-5 w-5 text-primary" />
              <CardTitle>프리셋 관리</CardTitle>
            </div>
            <CardDescription>
              자주 사용하는 설정을 프리셋으로 저장하세요 (최대 {MAX_PRESETS}개)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 프리셋 목록 */}
            {presets.length > 0 && (
              <div className="space-y-2">
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center gap-2 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <span className="flex-1 font-medium">{preset.name}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleApplyPreset(preset)}
                      className="gap-2"
                    >
                      <Check className="h-4 w-4" />
                      적용
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeletePreset(preset.id)}
                      className="gap-2 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* 새 프리셋 저장 */}
            <div className="space-y-3 pt-2 border-t">
              <Label htmlFor="presetName">새 프리셋 저장</Label>
              <div className="flex gap-2">
                <Input
                  id="presetName"
                  placeholder="프리셋 이름 입력"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleSavePreset();
                    }
                  }}
                  disabled={presets.length >= MAX_PRESETS}
                />
                <Button
                  onClick={handleSavePreset}
                  disabled={!newPresetName.trim() || presets.length >= MAX_PRESETS}
                  className="gap-2"
                >
                  <Save className="h-4 w-4" />
                  저장
                </Button>
              </div>
              {presets.length >= MAX_PRESETS && (
                <p className="text-xs text-destructive">
                  최대 {MAX_PRESETS}개의 프리셋을 저장할 수 있습니다. 기존 프리셋을 삭제 후 추가해주세요.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 정보 */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5 text-primary" />
              <CardTitle>정보</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">버전:</span> {appVersion}
            </p>
          </CardContent>
        </Card>

        {/* 액션 버튼 */}
        <div className="flex gap-3 pt-2">
          <Button
            onClick={handleApply}
            disabled={isSaved}
            className="flex-1"
            size="lg"
          >
            {isSaved ? (
              <>
                <Check className="h-4 w-4" />
                적용됨
              </>
            ) : (
              "적용"
            )}
          </Button>
          <Button
            onClick={handleCancel}
            disabled={isSaved}
            variant="outline"
            size="lg"
            className="flex-1"
          >
            <X className="h-4 w-4" />
            취소
          </Button>
          <Button
            onClick={handleCancelAndClose}
            variant="secondary"
            size="lg"
            className="px-8"
          >
            닫기
          </Button>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
