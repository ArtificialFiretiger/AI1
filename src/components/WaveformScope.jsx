import { useEffect, useRef } from 'react';
import { drumEngine } from '../audio/synthEngine.js';

export default function WaveformScope({ isPlaying }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const data = new Uint8Array(128);
    let rafId;

    const render = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      // Subtle center line
      ctx.strokeStyle = 'rgba(154, 163, 178, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const hasAudio = drumEngine.getTimeDomainData(data);
      if (hasAudio) {
        ctx.strokeStyle = isPlaying ? '#F59E0B' : 'rgba(245, 158, 11, 0.5)';
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        const slice = width / data.length;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          const x = i * slice;
          const y = height / 2 + v * (height * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      width={168}
      height={36}
      aria-label="Live stereo output waveform"
      className="h-9 w-[168px] shrink-0 rounded-md border border-line bg-well"
    />
  );
}
