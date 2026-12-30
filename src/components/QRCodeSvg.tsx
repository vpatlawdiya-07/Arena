import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import QRCode from 'qrcode';

export function QRCodeSvg({
  value,
  size = 180,
  color = '#090D12',
  bgColor = '#FFFFFF',
}: {
  value: string;
  size?: number;
  color?: string;
  bgColor?: string;
}) {
  const modules = useMemo(() => {
    try {
      const qr = QRCode.create(value || 'ARENA', { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const cells: Array<{ x: number; y: number }> = [];
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.modules.get(r, c)) {
            cells.push({ x: c, y: r });
          }
        }
      }
      return { count, cells };
    } catch {
      return { count: 1, cells: [] };
    }
  }, [value]);

  const quietZone = 2;
  const totalUnits = modules.count + quietZone * 2;
  const cellSize = size / totalUnits;

  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${totalUnits} ${totalUnits}`}>
        <Rect x={0} y={0} width={totalUnits} height={totalUnits} fill={bgColor} />
        {modules.cells.map((cell) => (
          <Rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quietZone}
            y={cell.y + quietZone}
            width={1.03}
            height={1.03}
            fill={color}
          />
        ))}
      </Svg>
    </View>
  );
}
