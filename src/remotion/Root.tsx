import React from 'react';
import { Composition } from 'remotion';
import { ReelComposition } from './ReelComposition';
import { ProductDemoReel } from './ProductDemoReel';
import { CartaQrWalkthrough, FidelizaWalkthrough } from './ProductWalkthroughs';
import { Marketing1Estrategia, Marketing2Creacion, Marketing3RadarAds } from './MarketingWalkthroughs';
import '../app/globals.css';

// Definimos el tipo de los parámetros de entrada que Remotion recibirá del backend
export interface ReelProps {
  compositionId: string;
  scenes: {
    id: string;
    duration: number; // en segundos
    title: string;
    subtitle: string;
    highlightWords: string[];
    gradientBg: string;
    textColor: string;
    accentColor: string;
    imagePrompt?: string;
    bgImageUrl?: string;
    bgVideoUrl?: string;
  }[];
  bgVideoUrl?: string;
  audioUrl?: string;
  wordTimestamps?: { word: string; start: number; end: number }[];
  totalDurationInFrames: number;
  showWatermark?: boolean;
  logoUrl?: string;
  businessName?: string;
  showSubtitles?: boolean;
}

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Marketing1Estrategia"
        component={Marketing1Estrategia}
        durationInFrames={660}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="Marketing2Creacion"
        component={Marketing2Creacion}
        durationInFrames={630}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="Marketing3RadarAds"
        component={Marketing3RadarAds}
        durationInFrames={630}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CartaQrWalkthrough"
        component={CartaQrWalkthrough}
        durationInFrames={680}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="FidelizaWalkthrough"
        component={FidelizaWalkthrough}
        durationInFrames={640}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="ProductDemoReel"
        component={ProductDemoReel as any}
        durationInFrames={690}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          productName: "CARTA QR",
          accentColor: "#f97316",
          secondaryColor: "#f59e0b",
          audioFile: "voice-carta-qr.mp3",
          ctaTitle: "Activa tu Carta Digital QR hoy",
          ctaUrl: "tenvika.cl/menu",
          slides: [],
        }}
      />
      <Composition
        id="SantisoftReel"
        component={ReelComposition as any}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={({ props }) => {
          const rawFrames = props?.totalDurationInFrames || 300;
          const durationInFrames = Math.min(900, Math.max(90, rawFrames));
          return {
            durationInFrames,
          };
        }}
        defaultProps={{
          compositionId: "default",
          totalDurationInFrames: 300,
          scenes: [
            {
              id: "scene_1",
              duration: 10,
              title: "GENERANDO VIDEO...",
              subtitle: "Por favor espere",
              highlightWords: ["VIDEO"],
              gradientBg: "from-slate-950 via-purple-950 to-indigo-950",
              textColor: "#FFFFFF",
              accentColor: "#F59E0B",
            }
          ]
        }}
      />
    </>
  );
};
