import { useState, useEffect } from "react";
import { emit } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Settings, Palette, Maximize2, Info, Check, X, Move, RotateCcw } from "lucide-react";
import { OverlaySettings, Position, defaultSettings, SETTINGS_KEY } from "./types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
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
  }, []);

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
    setPositions(prev => ({
      ...prev,
      [key]: position
    }));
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
              <span className="font-medium">버전:</span> 0.1.0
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
