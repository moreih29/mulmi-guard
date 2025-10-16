import { useState, useRef } from "react";
import { Position } from "@/types";
import { cn } from "@/lib/utils";

interface OverlayPreviewProps {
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
  onPositionChange: (key: string, position: Position) => void;
}

type DraggableKey = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'center';

export function OverlayPreview({
  color,
  opacity,
  cornerSize,
  centerLength,
  lineThickness,
  positions,
  onPositionChange,
}: OverlayPreviewProps) {
  const [dragging, setDragging] = useState<DraggableKey | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const strokeOpacity = 1 - (opacity / 100);
  const previewWidth = 400;
  const previewHeight = 300;
  const padding = 20; // 핸들이 잘리지 않도록 패딩
  const scale = 0.3; // 미리보기 크기 스케일

  const handleMouseDown = (key: DraggableKey) => (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(key);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left - padding) / previewWidth) * 100;
    const y = ((e.clientY - rect.top - padding) / previewHeight) * 100;

    // 경계 제한
    const clampedX = Math.max(0, Math.min(100, x));
    const clampedY = Math.max(0, Math.min(100, y));

    // 네 모서리: 창 크기 조절 방식으로 드래그
    // 한 모서리를 드래그하면 대각선 반대쪽은 고정, 인접한 모서리는 함께 이동
    if (dragging === 'topLeft') {
      // bottomRight는 고정
      onPositionChange('topLeft', { x: clampedX, y: clampedY });
      onPositionChange('topRight', { x: positions.topRight.x, y: clampedY });
      onPositionChange('bottomLeft', { x: clampedX, y: positions.bottomLeft.y });
    } else if (dragging === 'topRight') {
      // bottomLeft는 고정
      onPositionChange('topRight', { x: clampedX, y: clampedY });
      onPositionChange('topLeft', { x: positions.topLeft.x, y: clampedY });
      onPositionChange('bottomRight', { x: clampedX, y: positions.bottomRight.y });
    } else if (dragging === 'bottomLeft') {
      // topRight는 고정
      onPositionChange('bottomLeft', { x: clampedX, y: clampedY });
      onPositionChange('topLeft', { x: clampedX, y: positions.topLeft.y });
      onPositionChange('bottomRight', { x: positions.bottomRight.x, y: clampedY });
    } else if (dragging === 'bottomRight') {
      // topLeft는 고정
      onPositionChange('bottomRight', { x: clampedX, y: clampedY });
      onPositionChange('topRight', { x: clampedX, y: positions.topRight.y });
      onPositionChange('bottomLeft', { x: positions.bottomLeft.x, y: clampedY });
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
  };

  // 백분율을 픽셀로 변환
  const toPixel = (percent: number, dimension: number) => (percent / 100) * dimension;

  const renderCorner = (key: DraggableKey, pos: Position, pathD: string) => {
    const x = toPixel(pos.x, previewWidth);
    const y = toPixel(pos.y, previewHeight);

    return (
      <g key={key}>
        <path
          d={pathD}
          stroke={color}
          strokeWidth={lineThickness * scale}
          strokeOpacity={strokeOpacity}
          fill="none"
        />
        <circle
          cx={x}
          cy={y}
          r={12}
          fill="white"
          stroke={dragging === key ? "#3b82f6" : "#94a3b8"}
          strokeWidth={3}
          className="cursor-move hover:stroke-blue-500 transition-colors"
          onMouseDown={handleMouseDown(key)}
        />
      </g>
    );
  };

  const renderCenter = () => {
    const x = toPixel(positions.center.x, previewWidth);
    const y = toPixel(positions.center.y, previewHeight);
    const scaledCenterLength = centerLength * scale;

    return (
      <g key="center">
        <path
          d={`M ${x - scaledCenterLength} ${y} L ${x + scaledCenterLength} ${y} M ${x} ${y - scaledCenterLength} L ${x} ${y + scaledCenterLength}`}
          stroke={color}
          strokeWidth={lineThickness * scale}
          strokeOpacity={strokeOpacity}
          fill="none"
        />
        <circle
          cx={x}
          cy={y}
          r={12}
          fill="#e5e7eb"
          stroke="#9ca3af"
          strokeWidth={3}
          className="cursor-not-allowed"
        />
      </g>
    );
  };

  const scaledCornerSize = cornerSize * scale;

  const topLeftX = toPixel(positions.topLeft.x, previewWidth);
  const topLeftY = toPixel(positions.topLeft.y, previewHeight);
  const topRightX = toPixel(positions.topRight.x, previewWidth);
  const topRightY = toPixel(positions.topRight.y, previewHeight);
  const bottomLeftX = toPixel(positions.bottomLeft.x, previewWidth);
  const bottomLeftY = toPixel(positions.bottomLeft.y, previewHeight);
  const bottomRightX = toPixel(positions.bottomRight.x, previewWidth);
  const bottomRightY = toPixel(positions.bottomRight.y, previewHeight);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative bg-gray-900 rounded-lg border-2 border-border",
        dragging && "cursor-move"
      )}
      style={{
        width: previewWidth + padding * 2,
        height: previewHeight + padding * 2,
        padding: `${padding}px`
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <svg
        width={previewWidth}
        height={previewHeight}
      >
        {renderCorner(
          'topLeft',
          positions.topLeft,
          `M ${topLeftX} ${topLeftY + scaledCornerSize} L ${topLeftX} ${topLeftY} L ${topLeftX + scaledCornerSize} ${topLeftY}`
        )}
        {renderCorner(
          'topRight',
          positions.topRight,
          `M ${topRightX - scaledCornerSize} ${topRightY} L ${topRightX} ${topRightY} L ${topRightX} ${topRightY + scaledCornerSize}`
        )}
        {renderCorner(
          'bottomLeft',
          positions.bottomLeft,
          `M ${bottomLeftX} ${bottomLeftY - scaledCornerSize} L ${bottomLeftX} ${bottomLeftY} L ${bottomLeftX + scaledCornerSize} ${bottomLeftY}`
        )}
        {renderCorner(
          'bottomRight',
          positions.bottomRight,
          `M ${bottomRightX} ${bottomRightY - scaledCornerSize} L ${bottomRightX} ${bottomRightY} L ${bottomRightX - scaledCornerSize} ${bottomRightY}`
        )}
        {renderCenter()}
      </svg>
    </div>
  );
}

