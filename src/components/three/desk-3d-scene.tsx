"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { AnalyzedPage } from "@/lib/preflight-engine";
import { getBindingSpec, PrintSettings } from "@/lib/print-standards";

const MM = 0.01;

function PBRBallpointPen({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0, 0.14, 0]}>
      {/* Glossy Signal-Orange Barrel (105 mm) */}
      <mesh position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.048, 0.052, 1.05, 28]} />
        <meshStandardMaterial color="#f97316" metalness={0.4} roughness={0.22} />
      </mesh>
      {/* Brushed Chrome Grip Band */}
      <mesh position={[0, 0.055, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.049, 0.042, 0.12, 24]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
      </mesh>
      {/* Tapered Metallic Nose Cone */}
      <mesh position={[0, 0.055, 0.67]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.042, 0.012, 0.14, 24]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.16} />
      </mesh>
      {/* Brass Ball Tip */}
      <mesh position={[0, 0.055, 0.745]}>
        <sphereGeometry args={[0.013, 16, 16]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.95} roughness={0.14} />
      </mesh>
      {/* Chrome Click Plunger */}
      <mesh position={[0, 0.055, -0.57]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.042, 0.11, 20]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Pocket Clip */}
      <mesh position={[0, 0.11, -0.22]} castShadow>
        <boxGeometry args={[0.022, 0.016, 0.44]} />
        <meshStandardMaterial color="#f1f5f9" metalness={0.94} roughness={0.16} />
      </mesh>
    </group>
  );
}

function PBRCreditCard({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0, -0.09, 0]}>
      {/* Bright Emerald Satin ISO ID-1 Card (85.6 x 53.98 mm) */}
      <mesh position={[0, 0.009, 0]} castShadow receiveShadow>
        <boxGeometry args={[85.6 * MM, 0.016, 53.98 * MM]} />
        <meshPhysicalMaterial
          color="#16a34a"
          metalness={0.45}
          roughness={0.26}
          clearcoat={0.75}
          clearcoatRoughness={0.15}
        />
      </mesh>
      {/* Gold Embossed EMV Chip */}
      <mesh position={[-0.22, 0.019, -0.02]}>
        <boxGeometry args={[0.13, 0.005, 0.1]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.16} />
      </mesh>
      {/* Warm Orange Stripe Accent */}
      <mesh position={[0.18, 0.019, 0.16]}>
        <boxGeometry args={[0.32, 0.003, 0.038]} />
        <meshStandardMaterial color="#fb923c" metalness={0.5} roughness={0.25} />
      </mesh>
    </group>
  );
}

function PBRSmartphone({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0, 0.06, 0]}>
      {/* Brushed Silver-Aluminum Chassis (74 x 154 mm) */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <boxGeometry args={[74 * MM, 0.085, 154 * MM]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Soft Slate Glass Display (Not harsh jet-black) */}
      <mesh position={[0, 0.089, 0]}>
        <boxGeometry args={[68 * MM, 0.005, 146 * MM]} />
        <meshPhysicalMaterial
          color="#334155"
          metalness={0.15}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>
      {/* Subtle Green Status Indicator */}
      <mesh position={[0, 0.093, -0.58]}>
        <boxGeometry args={[0.18, 0.003, 0.035]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

function PrintedSheet3D({
  page,
  settings,
  showA4Outline,
}: {
  page: AnalyzedPage;
  settings: PrintSettings;
  showA4Outline: boolean;
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  // Decode dataURL into HTMLImageElement -> THREE.Texture synchronously on load for reliable rendering!
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      setTexture((prev) => {
        prev?.dispose();
        return tex;
      });
    };
    img.src = page.previewDataUrl;
    return () => {
      active = false;
    };
  }, [page.previewDataUrl]);

  const w = page.widthMm * MM;
  const h = page.heightMm * MM;
  const binding = getBindingSpec(settings.bindingId);

  const spiralCoils = useMemo(() => {
    const count = 14;
    return Array.from({ length: count }, (_, i) => -h / 2 + 0.16 + (i * (h - 0.32)) / (count - 1));
  }, [h]);

  return (
    <group position={[0, 0.012, 0]}>
      {/* Soft Mint ISO A4 Reference Mat Underneath */}
      {showA4Outline && (
        <mesh position={[0, -0.006, 0]} receiveShadow>
          <boxGeometry args={[210 * MM + 0.05, 0.004, 297 * MM + 0.05]} />
          <meshStandardMaterial color="#86efac" transparent opacity={0.42} />
        </mesh>
      )}

      {/* Physical Paper Stack Base */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, 0.022, h]} />
        <meshStandardMaterial color="#f8faf6" roughness={0.85} metalness={0.0} />
      </mesh>

      {/* Printed Top Face (key forces clean shader recompile once texture mounts; elevated cleanly above box!) */}
      <mesh
        key={texture ? `tex-${page.pageNumber}-${page.previewDataUrl.length}` : "blank"}
        position={[0, 0.016, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[w * 0.996, h * 0.996]} />
        {texture ? (
          <meshBasicMaterial
            map={texture}
            toneMapped={false}
            color={settings.colorMode === "bw" ? "#e2e2e2" : "#ffffff"}
          />
        ) : (
          <meshBasicMaterial color="#ffffff" />
        )}
      </mesh>

      {/* 3D Brushed Silver Spiral Coils */}
      {settings.mode === "document" && binding.visualType === "spiral" && (
        <group position={[-w / 2, 0.022, 0]}>
          {spiralCoils.map((zPos, i) => (
            <mesh key={i} position={[0, 0.024, zPos]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[0.052, 0.011, 12, 24]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
        </group>
      )}

      {/* Soft-Bind / Hard-Bind Emerald Spine */}
      {settings.mode === "document" &&
        (binding.visualType === "hardbind" || binding.visualType === "softbind") && (
          <mesh position={[-w / 2 + 0.04, 0.025, 0]} castShadow>
            <boxGeometry
              args={[binding.visualType === "hardbind" ? 0.1 : 0.06, 0.045, h + 0.02]}
            />
            <meshStandardMaterial
              color={binding.visualType === "hardbind" ? "#15803d" : "#22c55e"}
              roughness={0.5}
              metalness={0.08}
            />
          </mesh>
        )}
    </group>
  );
}

export function Desk3DScene({
  page,
  settings,
  showPen,
  showCard,
  showPhone,
  showA4Outline,
}: {
  page: AnalyzedPage;
  settings: PrintSettings;
  showPen: boolean;
  showCard: boolean;
  showPhone: boolean;
  showA4Outline: boolean;
}) {
  const halfW = (page.widthMm * MM) / 2;

  return (
    <div className="relative w-full h-[460px] rounded-xl overflow-hidden bg-[#eaf2e7] border border-[#cde0ca]">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0.3, 3.6, 3.2], fov: 38 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        {/* Bright Daylight Studio Background (Zero Dark Black!) */}
        <color attach="background" args={["#edf4eb"]} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[3, 6, 3]} intensity={1.7} castShadow />
        <directionalLight position={[-4, 4, -2]} intensity={0.75} color="#fff7ed" />

        <Environment resolution={256}>
          <Lightformer
            form="rect"
            intensity={2.2}
            position={[3, 5, 4]}
            scale={[6, 6, 1]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            position={[-4, 3, -3]}
            scale={[5, 4, 1]}
            color="#fef3c7"
          />
        </Environment>

        {/* Sunlit Light Birch / Warm Linen Architectural Desk Surface */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
          <planeGeometry args={[12, 10]} />
          <meshStandardMaterial color="#e5ece2" roughness={0.92} metalness={0.02} />
        </mesh>

        <PrintedSheet3D page={page} settings={settings} showA4Outline={showA4Outline} />

        {showPhone && <PBRSmartphone position={[-halfW - 0.62, 0, 0.35]} />}
        {showPen && <PBRBallpointPen position={[halfW + 0.36, 0, -0.25]} />}
        {showCard && <PBRCreditCard position={[halfW + 0.66, 0, 0.85]} />}

        <ContactShadows position={[0, 0.001, 0]} opacity={0.32} scale={9} blur={2.1} far={2} />
        <OrbitControls
          makeDefault
          minPolarAngle={0.18}
          maxPolarAngle={Math.PI / 2.2}
          minDistance={2.2}
          maxDistance={7.5}
        />
      </Canvas>

      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <span className="font-measure text-[11px] bg-white/90 text-[#15803d] border border-[#cde5d0] backdrop-blur-md px-3 py-1 rounded-full shadow-xs">
          WebGL 1:1 Scale · Drag to orbit · Scroll to zoom
        </span>
        <span className="font-measure text-[11px] bg-white/90 text-[#c2410c] border border-[#fed7aa] backdrop-blur-md px-3 py-1 rounded-full shadow-xs">
          Sheet: {page.widthMm} × {page.heightMm} mm
        </span>
      </div>
    </div>
  );
}
