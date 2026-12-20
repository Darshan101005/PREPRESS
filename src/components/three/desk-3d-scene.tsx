"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { RotateCw } from "lucide-react";
import * as THREE from "three";
import { AnalyzedPage } from "@/lib/preflight-engine";
import {
  BOOK_COVER_COLORS,
  formatDimsPair,
  getBindingSpec,
  PrintSettings,
} from "@/lib/print-standards";
import { StudioZoomBar } from "../studio-zoom-bar";
import { Slider } from "../ui/slider";

const MM = 0.01;
const DRAG_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export type DeskPropId = "ruler" | "pen" | "card" | "phone";

const PROP_LABELS: Record<DeskPropId, string> = {
  ruler: "30 cm Ruler",
  pen: "Studio Pen",
  card: "EMV Card",
  phone: "Smartphone",
};

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function InteractiveDeskProp({
  id,
  pos,
  rotDeg,
  handleOffset,
  selected,
  onSelect,
  onMove,
  onRotateDeg,
  onInteractChange,
  children,
}: {
  id: DeskPropId;
  pos: [number, number, number];
  rotDeg: number;
  handleOffset: [number, number, number];
  selected: boolean;
  onSelect: (id: DeskPropId) => void;
  onMove: (id: DeskPropId, nextPos: [number, number, number]) => void;
  onRotateDeg: (id: DeskPropId, deg: number) => void;
  onInteractChange: (active: boolean) => void;
  children: React.ReactNode;
}) {
  const [mode, setMode] = useState<"idle" | "move" | "rotate">("idle");
  const [hovered, setHovered] = useState(false);
  const grabOffsetRef = useRef<THREE.Vector3>(new THREE.Vector3());

  useEffect(() => {
    if (mode === "move") {
      document.body.style.cursor = "grabbing";
    } else if (mode === "rotate") {
      document.body.style.cursor = "crosshair";
    } else if (hovered) {
      document.body.style.cursor = "grab";
    } else {
      document.body.style.cursor = "auto";
    }
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered, mode]);

  const handleBodyDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect(id);
    const hit = new THREE.Vector3();
    if (e.ray.intersectPlane(DRAG_PLANE, hit)) {
      grabOffsetRef.current.set(pos[0] - hit.x, 0, pos[2] - hit.z);
    }
    setMode("move");
    onInteractChange(true);
    (e.target as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
  };

  const handleRotateDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect(id);
    setMode("rotate");
    onInteractChange(true);
    (e.target as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (mode === "idle") return;
    e.stopPropagation();
    const hit = new THREE.Vector3();
    if (!e.ray.intersectPlane(DRAG_PLANE, hit)) return;

    if (mode === "move") {
      const nx = Math.max(-3.6, Math.min(3.6, hit.x + grabOffsetRef.current.x));
      const nz = Math.max(-2.8, Math.min(2.8, hit.z + grabOffsetRef.current.z));
      onMove(id, [nx, 0, nz]);
    } else if (mode === "rotate") {
      const dx = hit.x - pos[0];
      const dz = hit.z - pos[2];
      const baseAngle = Math.atan2(handleOffset[0], handleOffset[2]);
      const cursorAngle = Math.atan2(dx, dz);
      let deg = Math.round(((cursorAngle - baseAngle) * 180) / Math.PI);
      deg = ((deg % 360) + 360) % 360;
      onRotateDeg(id, deg);
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (mode === "idle") return;
    e.stopPropagation();
    setMode("idle");
    onInteractChange(false);
  };

  const rotRad = (rotDeg * Math.PI) / 180;
  const stemLen = Math.hypot(handleOffset[0], handleOffset[2]);
  const stemMidX = handleOffset[0] * 0.5;
  const stemMidZ = handleOffset[2] * 0.5;
  const stemAngle = Math.atan2(handleOffset[0], handleOffset[2]);

  return (
    <group
      position={[pos[0], mode !== "idle" ? 0.048 : 0.026, pos[2]]}
      rotation={[0, rotRad, 0]}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <group
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
        onPointerDown={handleBodyDown}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onSelect(id);
          const snapped = Math.abs((rotDeg % 180) - 90) < 25 ? 0 : 90;
          onRotateDeg(id, snapped);
        }}
      >
        {children}
      </group>

      {selected && (
        <group position={[0, 0.032, 0]}>
          <mesh position={[stemMidX, 0, stemMidZ]} rotation={[0, stemAngle, 0]}>
            <boxGeometry args={[0.012, 0.004, stemLen]} />
            <meshBasicMaterial color="#ea580c" transparent opacity={0.65} />
          </mesh>
          <group
            position={[handleOffset[0], 0.004, handleOffset[2]]}
            onPointerDown={handleRotateDown}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "crosshair";
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "auto";
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.068, 0.1, 28]} />
              <meshBasicMaterial color="#ea580c" side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
              <circleGeometry args={[0.068, 28]} />
              <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
              <circleGeometry args={[0.028, 20]} />
              <meshBasicMaterial color="#ea580c" side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

function StudioArchitectRuler() {
  const rulerTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#f8fafc");
    grad.addColorStop(0.5, "#e2e8f0");
    grad.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 256);

    ctx.strokeStyle = "rgba(15, 23, 42, 0.035)";
    for (let y = 0; y < 256; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(2048, y);
      ctx.stroke();
    }

    ctx.fillStyle = "#ea580c";
    ctx.fillRect(28, 125, 1992, 6);

    const padX = 44;
    const usableW = 2048 - padX * 2;
    const pxPerMm = usableW / 300;

    ctx.strokeStyle = "#1e293b";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px ui-monospace, monospace";
    ctx.textAlign = "center";

    for (let mm = 0; mm <= 300; mm++) {
      const x = padX + mm * pxPerMm;
      const isCm = mm % 10 === 0;
      const isHalf = mm % 5 === 0 && !isCm;
      const tickH = isCm ? 56 : isHalf ? 38 : 22;
      ctx.lineWidth = isCm ? 3 : 1.8;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, tickH);
      ctx.stroke();
      if (isCm) ctx.fillText(String(mm / 10), x, 86);
    }

    const pxPerEighth = (usableW / 300) * (25.4 / 8);
    ctx.font = "600 20px ui-monospace, monospace";
    ctx.fillStyle = "#475569";
    for (let e = 0; e <= 94; e++) {
      const x = padX + e * pxPerEighth;
      if (x > 2048 - padX) break;
      const isIn = e % 8 === 0;
      const isHalfIn = e % 4 === 0 && !isIn;
      const tickH = isIn ? 48 : isHalfIn ? 32 : 18;
      ctx.lineWidth = isIn ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x, 256 - tickH);
      ctx.stroke();
      if (isIn && e > 0) ctx.fillText(`${e / 8}"`, x, 200);
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("PREPRESS · 30 CM / 300 MM", 2004, 162);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => rulerTexture.dispose(), [rulerTexture]);

  return (
    <group>
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <boxGeometry args={[300 * MM, 0.022, 30 * MM]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[299 * MM, 29.4 * MM]} />
        <meshBasicMaterial map={rulerTexture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function StudioMinimalPen() {
  const { bodyGeo, nibGeo, capFinialGeo } = useMemo(() => {
    const bodyPts = [
      new THREE.Vector2(0.001, -0.58),
      new THREE.Vector2(0.032, -0.575),
      new THREE.Vector2(0.041, -0.53),
      new THREE.Vector2(0.042, 0.36),
      new THREE.Vector2(0.038, 0.45),
      new THREE.Vector2(0.001, 0.45),
    ];
    const nibPts = [
      new THREE.Vector2(0.038, 0.45),
      new THREE.Vector2(0.024, 0.58),
      new THREE.Vector2(0.011, 0.67),
      new THREE.Vector2(0.004, 0.71),
      new THREE.Vector2(0.001, 0.715),
    ];
    const finialPts = [
      new THREE.Vector2(0.001, -0.66),
      new THREE.Vector2(0.024, -0.655),
      new THREE.Vector2(0.029, -0.63),
      new THREE.Vector2(0.029, -0.575),
    ];
    const b = new THREE.LatheGeometry(bodyPts, 36);
    const n = new THREE.LatheGeometry(nibPts, 32);
    const f = new THREE.LatheGeometry(finialPts, 28);
    b.rotateZ(-Math.PI / 2);
    n.rotateZ(-Math.PI / 2);
    f.rotateZ(-Math.PI / 2);
    return { bodyGeo: b, nibGeo: n, capFinialGeo: f };
  }, []);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      nibGeo.dispose();
      capFinialGeo.dispose();
    };
  }, [bodyGeo, nibGeo, capFinialGeo]);

  return (
    <group position={[0, 0.042, 0]}>
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#2d3b34"
          roughness={0.34}
          metalness={0.14}
          clearcoat={0.28}
          clearcoatRoughness={0.22}
        />
      </mesh>
      <mesh geometry={nibGeo} castShadow>
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
      </mesh>
      <mesh geometry={capFinialGeo} castShadow>
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
      </mesh>
      <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0395, 0.0395, 0.022, 32]} />
        <meshStandardMaterial color="#ea580c" roughness={0.28} metalness={0.25} />
      </mesh>
      <mesh position={[-0.28, 0.046, 0]} castShadow>
        <boxGeometry args={[0.42, 0.007, 0.018]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
      </mesh>
      <mesh position={[-0.49, 0.034, 0]}>
        <boxGeometry args={[0.012, 0.024, 0.018]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
      </mesh>
    </group>
  );
}

function StudioEMVCard() {
  const cardGeo = useMemo(() => {
    const shape = createRoundedRectShape(85.6 * MM, 53.98 * MM, 3.2 * MM);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 3,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const cardTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 324;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 512, 324);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.55, "#f1f8f3");
    grad.addColorStop(1, "#e2f0e6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 324);

    ctx.strokeStyle = "#16a34a";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 304);

    const chipGrad = ctx.createLinearGradient(56, 118, 128, 174);
    chipGrad.addColorStop(0, "#fde68a");
    chipGrad.addColorStop(0.5, "#f59e0b");
    chipGrad.addColorStop(1, "#d97706");
    ctx.fillStyle = chipGrad;
    ctx.fillRect(56, 118, 74, 56);
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 118, 74, 56);

    ctx.fillStyle = "#ea580c";
    ctx.fillRect(360, 40, 110, 10);

    ctx.fillStyle = "#1d352a";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.fillText("ISO ID-1 SCALE", 56, 62);
    ctx.fillStyle = "#52685d";
    ctx.font = "600 20px ui-monospace, monospace";
    ctx.fillText("85.60 × 53.98 mm", 56, 268);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      cardGeo.dispose();
      cardTex.dispose();
    };
  }, [cardGeo, cardTex]);

  return (
    <group>
      <mesh geometry={cardGeo} position={[0, 0.002, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f8faf8" roughness={0.28} metalness={0.08} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0.017, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[83 * MM, 51.4 * MM]} />
        <meshBasicMaterial map={cardTex} toneMapped={false} />
      </mesh>
    </group>
  );
}

function StudioSmartphone() {
  const bodyGeo = useMemo(() => {
    const shape = createRoundedRectShape(74 * MM, 154 * MM, 10 * MM);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.072,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 4,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const screenTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 660;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 320, 660);
    grad.addColorStop(0, "#f1f5f9");
    grad.addColorStop(0.45, "#e2efe8");
    grad.addColorStop(1, "#ffedd5");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 320, 660);

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(114, 24, 92, 22, 11);
    ctx.fill();

    ctx.fillStyle = "#1d352a";
    ctx.font = "bold 62px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("09:41", 160, 152);
    ctx.fillStyle = "#52685d";
    ctx.font = "600 18px ui-monospace, monospace";
    ctx.fillText("74 × 154 mm", 160, 192);

    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.roundRect(102, 628, 116, 6, 3);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      bodyGeo.dispose();
      screenTex.dispose();
    };
  }, [bodyGeo, screenTex]);

  return (
    <group>
      <mesh geometry={bodyGeo} position={[0, 0.006, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[67 * MM, 145 * MM]} />
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
    </group>
  );
}

function PrintedSheet3D({
  page,
  settings,
  showA4Outline,
  onClearSelect,
}: {
  page: AnalyzedPage;
  settings: PrintSettings;
  showA4Outline: boolean;
  onClearSelect: () => void;
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      if (settings.colorMode === "bw" || settings.grayscalePreview) {
        ctx.filter = "grayscale(100%)";
      }
      ctx.drawImage(img, 0, 0);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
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
  }, [page.previewDataUrl, settings.colorMode, settings.grayscalePreview]);

  const w = page.widthMm * MM;
  const h = page.heightMm * MM;
  const binding = getBindingSpec(settings.bindingId);
  const coverColor =
    BOOK_COVER_COLORS.find((c) => c.id === settings.bookCoverColorId) ?? BOOK_COVER_COLORS[0];

  const spiralCoils = useMemo(() => {
    const count = 14;
    return Array.from({ length: count }, (_, i) => -h / 2 + 0.16 + (i * (h - 0.32)) / (count - 1));
  }, [h]);

  return (
    <group position={[0, 0.011, 0]} onClick={onClearSelect}>
      {showA4Outline && (
        <mesh position={[0, -0.006, 0]} receiveShadow>
          <boxGeometry args={[210 * MM + 0.05, 0.004, 297 * MM + 0.05]} />
          <meshStandardMaterial color="#86efac" transparent opacity={0.4} />
        </mesh>
      )}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, 0.02, h]} />
        <meshStandardMaterial color="#f8faf6" roughness={0.85} metalness={0.0} />
      </mesh>
      <mesh
        key={texture ? `tex-${page.pageNumber}-${settings.colorMode}-${page.previewDataUrl.length}` : "blank"}
        position={[0, 0.014, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[w * 0.996, h * 0.996]} />
        {texture ? (
          <meshBasicMaterial map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial color="#ffffff" />
        )}
      </mesh>
      {settings.mode === "document" && binding.visualType === "spiral" && (
        <group position={[-w / 2, 0.02, 0]}>
          {spiralCoils.map((zPos, i) => (
            <mesh key={i} position={[0, 0.022, zPos]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[0.048, 0.01, 12, 24]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
            </mesh>
          ))}
        </group>
      )}
      {settings.mode === "document" &&
        (binding.visualType === "hardbind" || binding.visualType === "softbind") && (
          <mesh position={[-w / 2 + 0.035, 0.022, 0]} castShadow>
            <boxGeometry
              args={[binding.visualType === "hardbind" ? 0.09 : 0.055, 0.04, h + 0.02]}
            />
            <meshStandardMaterial color={coverColor.hex} roughness={0.5} metalness={0.08} />
          </mesh>
        )}
    </group>
  );
}

function DeskCameraController({
  zoomCommand,
  onZoomPercentChange,
  controlsRef,
}: {
  zoomCommand: { id: number; type: "in" | "out" | "reset" } | null;
  onZoomPercentChange: (pct: number) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  controlsRef: React.MutableRefObject<any>;
}) {
  const { camera } = useThree();
  const baseDist = 4.6;
  const lastPctRef = useRef(100);

  useEffect(() => {
    if (!zoomCommand || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    if (zoomCommand.type === "reset") {
      camera.position.set(0.15, 3.6, 2.85);
      ctrl.target.set(0, 0, 0);
      ctrl.update();
      return;
    }
    const dir = new THREE.Vector3().subVectors(camera.position, ctrl.target);
    const curDist = dir.length();
    const factor = zoomCommand.type === "in" ? 0.8 : 1.25;
    const nextDist = Math.max(1.6, Math.min(7.8, curDist * factor));
    dir.normalize().multiplyScalar(nextDist);
    camera.position.copy(ctrl.target).add(dir);
    ctrl.update();
  }, [zoomCommand, camera, controlsRef]);

  useFrame(() => {
    if (!controlsRef.current) return;
    const dist = camera.position.distanceTo(controlsRef.current.target);
    const pct = Math.round((baseDist / Math.max(0.5, dist)) * 100);
    if (Math.abs(pct - lastPctRef.current) >= 2) {
      lastPctRef.current = pct;
      onZoomPercentChange(pct);
    }
  });

  return null;
}

export function Desk3DScene({
  page,
  settings,
  showPen,
  showCard,
  showPhone,
  showRuler,
  showA4Outline,
  resetPropsSignal,
}: {
  page: AnalyzedPage;
  settings: PrintSettings;
  showPen: boolean;
  showCard: boolean;
  showPhone: boolean;
  showRuler: boolean;
  showA4Outline: boolean;
  resetPropsSignal: number;
}) {
  const halfW = (page.widthMm * MM) / 2;
  const halfH = (page.heightMm * MM) / 2;

  const getDefaultTransforms = useCallback(
    (): Record<DeskPropId, { pos: [number, number, number]; rotDeg: number }> => ({
      ruler: { pos: [0, 0, halfH + 0.34], rotDeg: 0 },
      pen: { pos: [halfW + 0.34, 0, -0.15], rotDeg: 90 },
      card: { pos: [halfW + 0.65, 0, 0.72], rotDeg: 0 },
      phone: { pos: [-halfW - 0.62, 0, 0.2], rotDeg: 0 },
    }),
    [halfH, halfW]
  );

  const [transforms, setTransforms] = useState(getDefaultTransforms);
  const [selectedProp, setSelectedProp] = useState<DeskPropId | null>(null);
  const [interactingProp, setInteractingProp] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [zoomCommand, setZoomCommand] = useState<{
    id: number;
    type: "in" | "out" | "reset";
  } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    setTransforms(getDefaultTransforms());
    setSelectedProp(null);
  }, [resetPropsSignal, getDefaultTransforms]);

  useEffect(() => {
    if (
      (selectedProp === "ruler" && !showRuler) ||
      (selectedProp === "pen" && !showPen) ||
      (selectedProp === "card" && !showCard) ||
      (selectedProp === "phone" && !showPhone)
    ) {
      setSelectedProp(null);
    }
  }, [selectedProp, showRuler, showPen, showCard, showPhone]);

  const handleMoveProp = useCallback((id: DeskPropId, pos: [number, number, number]) => {
    setTransforms((prev) => ({ ...prev, [id]: { ...prev[id], pos } }));
  }, []);

  const handleRotateProp = useCallback((id: DeskPropId, rotDeg: number) => {
    setTransforms((prev) => ({ ...prev, [id]: { ...prev[id], rotDeg } }));
  }, []);

  const issueZoom = useCallback((type: "in" | "out" | "reset") => {
    setZoomCommand({ id: Date.now() + Math.random(), type });
  }, []);

  const anyPropActive = showPen || showCard || showPhone || showRuler;
  const activeRotDeg = selectedProp ? transforms[selectedProp].rotDeg : 0;

  return (
    <div className="rounded-xl overflow-hidden border border-[#cde0ca] bg-[#eaf2e7]">
      {selectedProp && (
        <div className="px-3.5 py-2 border-b border-[#d6e4d3] bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#ea580c]">{PROP_LABELS[selectedProp]}</span>
            <span className="font-measure text-[11px] text-[#52685d]">
              {activeRotDeg}°
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-[#f1f5f9] p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() =>
                  handleRotateProp(selectedProp, selectedProp === "phone" ? 90 : 0)
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                  (selectedProp === "phone" ? activeRotDeg === 90 : activeRotDeg === 0)
                    ? "bg-[#ea580c] text-white"
                    : "text-[#475569] hover:text-[#1d352a]"
                }`}
              >
                Sleep (Horizontal)
              </button>
              <button
                type="button"
                onClick={() =>
                  handleRotateProp(selectedProp, selectedProp === "phone" ? 0 : 90)
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                  (selectedProp === "phone" ? activeRotDeg === 0 : activeRotDeg === 90)
                    ? "bg-[#ea580c] text-white"
                    : "text-[#475569] hover:text-[#1d352a]"
                }`}
              >
                Stand (Vertical)
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleRotateProp(selectedProp, (activeRotDeg + 45) % 360)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#d6e4d3] hover:border-[#ea580c] hover:text-[#ea580c] text-[11px] font-bold text-[#3d5448] cursor-pointer"
            >
              <RotateCw className="size-3" />
              <span>+45°</span>
            </button>

            <div className="w-28 sm:w-36">
              <Slider
                aria-label={`Rotate ${PROP_LABELS[selectedProp]}`}
                min={0}
                max={359}
                step={1}
                value={[activeRotDeg]}
                onValueChange={(v) =>
                  handleRotateProp(selectedProp, Array.isArray(v) ? v[0] : v)
                }
              />
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full h-[470px]">
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ position: [0.15, 3.6, 2.85], fov: 38 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onPointerMissed={() => setSelectedProp(null)}
        >
          <color attach="background" args={["#edf4eb"]} />
          <ambientLight intensity={0.9} />
          <directionalLight position={[3, 6, 3]} intensity={1.65} castShadow />
          <directionalLight position={[-4, 4, -2]} intensity={0.7} color="#fff7ed" />

          <Environment resolution={256}>
            <Lightformer
              form="rect"
              intensity={2.1}
              position={[3, 5, 4]}
              scale={[6, 6, 1]}
              color="#ffffff"
            />
            <Lightformer
              form="rect"
              intensity={1.3}
              position={[-4, 3, -3]}
              scale={[5, 4, 1]}
              color="#fef3c7"
            />
          </Environment>

          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.005, 0]}
            receiveShadow
            onClick={() => setSelectedProp(null)}
          >
            <planeGeometry args={[14, 12]} />
            <meshStandardMaterial color="#e7efe5" roughness={0.92} metalness={0.02} />
          </mesh>

          <PrintedSheet3D
            page={page}
            settings={settings}
            showA4Outline={showA4Outline}
            onClearSelect={() => setSelectedProp(null)}
          />

          {showRuler && (
            <InteractiveDeskProp
              id="ruler"
              pos={transforms.ruler.pos}
              rotDeg={transforms.ruler.rotDeg}
              handleOffset={[1.72, 0, 0]}
              selected={selectedProp === "ruler"}
              onSelect={setSelectedProp}
              onMove={handleMoveProp}
              onRotateDeg={handleRotateProp}
              onInteractChange={setInteractingProp}
            >
              <StudioArchitectRuler />
            </InteractiveDeskProp>
          )}

          {showPen && (
            <InteractiveDeskProp
              id="pen"
              pos={transforms.pen.pos}
              rotDeg={transforms.pen.rotDeg}
              handleOffset={[0.96, 0, 0]}
              selected={selectedProp === "pen"}
              onSelect={setSelectedProp}
              onMove={handleMoveProp}
              onRotateDeg={handleRotateProp}
              onInteractChange={setInteractingProp}
            >
              <StudioMinimalPen />
            </InteractiveDeskProp>
          )}

          {showCard && (
            <InteractiveDeskProp
              id="card"
              pos={transforms.card.pos}
              rotDeg={transforms.card.rotDeg}
              handleOffset={[0.66, 0, 0]}
              selected={selectedProp === "card"}
              onSelect={setSelectedProp}
              onMove={handleMoveProp}
              onRotateDeg={handleRotateProp}
              onInteractChange={setInteractingProp}
            >
              <StudioEMVCard />
            </InteractiveDeskProp>
          )}

          {showPhone && (
            <InteractiveDeskProp
              id="phone"
              pos={transforms.phone.pos}
              rotDeg={transforms.phone.rotDeg}
              handleOffset={[0, 0, -1.0]}
              selected={selectedProp === "phone"}
              onSelect={setSelectedProp}
              onMove={handleMoveProp}
              onRotateDeg={handleRotateProp}
              onInteractChange={setInteractingProp}
            >
              <StudioSmartphone />
            </InteractiveDeskProp>
          )}

          <ContactShadows position={[0, 0.001, 0]} opacity={0.28} scale={10} blur={2.2} far={2} />
          <OrbitControls
            ref={controlsRef}
            makeDefault
            enabled={!interactingProp}
            zoomToCursor
            minPolarAngle={0.08}
            maxPolarAngle={Math.PI / 2.2}
            minDistance={1.6}
            maxDistance={7.8}
          />
          <DeskCameraController
            zoomCommand={zoomCommand}
            onZoomPercentChange={setZoomPct}
            controlsRef={controlsRef}
          />
        </Canvas>

        <div className="absolute top-3 right-3 pointer-events-none">
          <span className="font-measure text-[11px] bg-white/92 text-[#c2410c] border border-[#fed7aa] backdrop-blur-md px-3 py-1 rounded-full shadow-xs">
            Sheet: {formatDimsPair(page.widthMm, page.heightMm, settings.measurementUnit)}
          </span>
        </div>
      </div>

      <StudioZoomBar
        percent={zoomPct}
        onZoomOut={() => issueZoom("out")}
        onZoomIn={() => issueZoom("in")}
        onReset={() => issueZoom("reset")}
        hint={
          anyPropActive
            ? "Click any object to grab its orange rotation dot or Sleep/Stand · Drag to move · Scroll to zoom"
            : "Toggle Ruler, Pen, Card, or Phone above to measure real scale · Scroll to zoom"
        }
      />
    </div>
  );
}
