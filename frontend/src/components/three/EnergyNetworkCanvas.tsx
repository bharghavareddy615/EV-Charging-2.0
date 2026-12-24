import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { StationForecastPoint, StationSummaryItem } from '../../types/api'
import { KAVALI_STATION_GEO } from '../../data/kavaliGeo'

const CAMERA_PRESETS: Record<'mobile' | 'tablet' | 'desktop', [number, number, number]> = {
  mobile: [20.5, 15.2, 21.0],
  tablet: [17.8, 13.6, 18.6],
  desktop: [16.2, 12.6, 17.2],
}
const DEFAULT_TARGET = new THREE.Vector3(0, 0.2, 0.2)

/** Radial anti-collision label offsets per station so floating markers never overlap */
const LABEL_OFFSETS: Record<string, [number, number, number]> = {
  'KVL-01': [0, 2.45, 0.4],
  'KVL-02': [0, 2.65, -0.45],
  'KVL-03': [-0.55, 2.45, -0.3],
  'KVL-04': [0.55, 2.45, 0.2],
}

function CameraRig({
  resetSignal,
  viewportTier,
}: {
  resetSignal: number
  viewportTier: 'mobile' | 'tablet' | 'desktop'
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()

  useEffect(() => {
    if (resetSignal === 0) return
    const [x, y, z] = CAMERA_PRESETS[viewportTier]
    camera.position.set(x, y, z)
    if (controlsRef.current) {
      controlsRef.current.target.copy(DEFAULT_TARGET)
      controlsRef.current.update()
    }
  }, [resetSignal, camera, viewportTier])

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      minDistance={9.5}
      maxDistance={28}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.35}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      target={[0, 0.25, 0.4]}
    />
  )
}

/** Seamless muted-charcoal NH16 divided highway, sage median, shoulder lines, slip-ramps & town roads */
function KavaliGeographicPlaza() {
  // NH16 corridor angle: NNW (-8.8, -9.2) -> SSE (-5.1, 9.2), center (-6.95, 0), rotY = atan2(3.7, 18.4)
  const nh16Angle = Math.atan2(3.7, 18.4)
  const nh16Length = 19.5
  const dashOffsets = [-8.1, -6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3, 8.1]

  return (
    <group>
      {/* Main raised limestone diorama slab */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[23.5, 0.3, 20.5]} />
        <meshStandardMaterial color="#DFD6C5" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.005, 0]} receiveShadow>
        <boxGeometry args={[23.0, 0.02, 20.0]} />
        <meshStandardMaterial color="#ECE5D7" roughness={0.84} />
      </mesh>

      {/* Subtle terraced terrain contours */}
      <mesh position={[-9.4, 0.017, 6.2]} receiveShadow>
        <boxGeometry args={[2.4, 0.022, 4.4]} />
        <meshStandardMaterial color="#E2DACB" roughness={0.9} />
      </mesh>
      <mesh position={[8.6, 0.017, 5.8]} receiveShadow>
        <boxGeometry args={[3.6, 0.022, 4.6]} />
        <meshStandardMaterial color="#E2DACB" roughness={0.9} />
      </mesh>

      {/* Restrained sage-green lawn patches */}
      {[
        [-10.0, -6.9, 2.0, 3.2],
        [-9.4, 5.9, 2.0, 3.6],
        [8.6, 5.7, 3.0, 3.8],
        [8.9, -6.9, 2.8, 3.0],
      ].map(([lx, lz, w, d], i) => (
        <mesh key={i} position={[lx, 0.022, lz]} receiveShadow>
          <boxGeometry args={[w, 0.018, d]} />
          <meshStandardMaterial color="#C8D7BE" roughness={0.94} />
        </mesh>
      ))}

      {/* Seamless NH16 4-Lane Divided Highway */}
      <group position={[-6.95, 0.022, 0]} rotation={[0, nh16Angle, 0]}>
        {/* Main asphalt carriageway */}
        <mesh receiveShadow>
          <boxGeometry args={[1.9, 0.02, nh16Length]} />
          <meshStandardMaterial color="#585651" roughness={0.9} metalness={0.04} />
        </mesh>
        {/* Outer shoulder edge lines */}
        <mesh position={[-0.86, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.045, nh16Length - 0.2]} />
          <meshBasicMaterial color="#EFEAE0" transparent opacity={0.7} />
        </mesh>
        <mesh position={[0.86, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.045, nh16Length - 0.2]} />
          <meshBasicMaterial color="#EFEAE0" transparent opacity={0.7} />
        </mesh>
        {/* Raised sage-green highway median */}
        <mesh position={[0, 0.014, 0]} receiveShadow>
          <boxGeometry args={[0.2, 0.024, nh16Length]} />
          <meshStandardMaterial color="#8FA887" roughness={0.88} />
        </mesh>
        {/* Dashed lane dividers on both carriageways */}
        {dashOffsets.map((dz, i) => (
          <group key={i}>
            <mesh position={[-0.48, 0.013, dz]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.05, 0.72]} />
              <meshBasicMaterial color="#EFEAE0" transparent opacity={0.78} />
            </mesh>
            <mesh position={[0.48, 0.013, dz]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.05, 0.72]} />
              <meshBasicMaterial color="#EFEAE0" transparent opacity={0.78} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Slip-ramp / service driveway from NH16 to KVL-03 (-5.6, -3.6) */}
      <mesh position={[-6.8, 0.019, -3.6]} receiveShadow>
        <boxGeometry args={[1.8, 0.014, 0.92]} />
        <meshStandardMaterial color="#62605B" roughness={0.9} />
      </mesh>

      {/* Slip-ramp / service driveway from NH16 to KVL-01 (-3.2, 5.7) */}
      <mesh position={[-4.6, 0.019, 5.7]} receiveShadow>
        <boxGeometry args={[2.4, 0.014, 0.92]} />
        <meshStandardMaterial color="#62605B" roughness={0.9} />
      </mesh>

      {/* Town-side arterial road branching East from NH16 into Kavali Town (clear of Hub & Station pads) */}
      <mesh position={[-0.15, 0.019, -1.25]} receiveShadow>
        <boxGeometry args={[14.0, 0.014, 0.88]} />
        <meshStandardMaterial color="#64625D" roughness={0.9} />
      </mesh>
      {/* Driveway spurs to KVL-02 (2.2, -4.0) & KVL-04 (6.4, -3.4) */}
      <mesh position={[2.2, 0.019, -1.95]} receiveShadow>
        <boxGeometry args={[0.92, 0.014, 1.4]} />
        <meshStandardMaterial color="#64625D" roughness={0.9} />
      </mesh>
      <mesh position={[6.4, 0.019, -1.65]} receiveShadow>
        <boxGeometry args={[0.92, 0.014, 0.9]} />
        <meshStandardMaterial color="#64625D" roughness={0.9} />
      </mesh>

      {/* Town arterial dashed centerlines */}
      {[-5.2, -3.0, -0.8, 1.4, 3.6, 5.8].map((lx, i) => (
        <mesh key={i} position={[lx, 0.028, -1.25]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[0.048, 0.65]} />
          <meshBasicMaterial color="#EFEAE0" transparent opacity={0.65} />
        </mesh>
      ))}

      {/* Subtle Corridor & North Markers */}
      <Html position={[-7.0, 0.16, 1.1]} center distanceFactor={16} zIndexRange={[5, 0]}>
        <div className="pointer-events-none select-none rounded-md border border-[#C8D7BE]/70 bg-[#585651]/92 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#F5F1E8] shadow-sm backdrop-blur-sm">
          NH16 CORRIDOR
        </div>
      </Html>
      <Html position={[9.4, 0.14, -8.3]} center distanceFactor={16} zIndexRange={[5, 0]}>
        <div className="pointer-events-none select-none rounded-md border border-[#C8D7BE] bg-white/85 px-2 py-0.5 font-mono text-[9px] font-bold text-[#315C46] backdrop-blur-sm">
          N &uarr;
        </div>
      </Html>
    </group>
  )
}

function ManicuredTrees() {
  const trees: Array<[number, number, number]> = useMemo(
    () => [
      [-9.3, 0, -7.2],
      [-8.0, 0, -7.9],
      [-8.8, 0, 5.5],
      [-7.7, 0, 6.9],
      [8.9, 0, 5.3],
      [7.9, 0, 6.7],
      [9.1, 0, -7.2],
    ],
    []
  )

  return (
    <group>
      {trees.map(([tx, ty, tz], idx) => (
        <group key={idx} position={[tx, ty, tz]}>
          <mesh position={[0, 0.32, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.11, 0.64, 8]} />
            <meshStandardMaterial color="#8A6445" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.84, 0]} castShadow>
            <icosahedronGeometry args={[0.42, 1]} />
            <meshStandardMaterial color="#4D7358" roughness={0.86} />
          </mesh>
          <mesh position={[0.19, 0.72, 0.13]} castShadow>
            <icosahedronGeometry args={[0.26, 1]} />
            <meshStandardMaterial color="#5E876A" roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Central Grid Hub scaled down ~15% (0.85) so the four charging stations remain the focal stars */
function CentralGridHub({ totalCapacityKw }: { totalCapacityKw: number }) {
  return (
    <group position={[0, 0, 0.65]} scale={0.85}>
      <RoundedBox args={[4.2, 0.12, 3.6]} radius={0.04} smoothness={2} position={[0, 0.06, 0]} receiveShadow>
        <meshStandardMaterial color="#DDE7D8" roughness={0.78} />
      </RoundedBox>
      <RoundedBox args={[3.5, 0.1, 3.0]} radius={0.04} smoothness={2} position={[0, 0.17, 0]} receiveShadow>
        <meshStandardMaterial color="#F2EDE3" roughness={0.68} />
      </RoundedBox>
      <RoundedBox args={[2.6, 1.4, 2.2]} radius={0.05} smoothness={2} position={[0, 0.92, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#F7F4EC" roughness={0.45} metalness={0.05} />
      </RoundedBox>
      <mesh position={[0, 0.94, 1.11]}>
        <boxGeometry args={[2.1, 0.88, 0.03]} />
        <meshStandardMaterial color="#274737" roughness={0.14} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0.94, -1.11]}>
        <boxGeometry args={[2.1, 0.88, 0.03]} />
        <meshStandardMaterial color="#274737" roughness={0.14} metalness={0.72} />
      </mesh>
      {[-0.85, -0.28, 0.28, 0.85].map((x, idx) => (
        <group key={idx}>
          <mesh position={[x, 0.94, 1.14]} castShadow>
            <boxGeometry args={[0.08, 1.08, 0.06]} />
            <meshStandardMaterial color="#315C46" roughness={0.4} metalness={0.22} />
          </mesh>
          <mesh position={[x, 0.94, -1.14]} castShadow>
            <boxGeometry args={[0.08, 1.08, 0.06]} />
            <meshStandardMaterial color="#315C46" roughness={0.4} metalness={0.22} />
          </mesh>
        </group>
      ))}
      {[-0.6, 0, 0.6].map((z, idx) => (
        <group key={idx}>
          <mesh position={[-1.36, 0.78, z]} castShadow>
            <boxGeometry args={[0.14, 0.82, 0.22]} />
            <meshStandardMaterial color="#A77B55" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[1.36, 0.78, z]} castShadow>
            <boxGeometry args={[0.14, 0.82, 0.22]} />
            <meshStandardMaterial color="#A77B55" roughness={0.45} metalness={0.3} />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[2.95, 0.11, 2.5]} radius={0.03} smoothness={2} position={[0, 1.66, 0]} castShadow>
        <meshStandardMaterial color="#A77B55" roughness={0.55} />
      </RoundedBox>
      {[-0.58, 0.58].map((sx, idx) => (
        <group key={idx} position={[sx, 1.84, 0.05]} rotation={[-0.14, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.05, 0.04, 1.6]} />
            <meshStandardMaterial color="#C8D7BE" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[0.96, 0.02, 1.5]} />
            <meshStandardMaterial color="#1E352B" roughness={0.18} metalness={0.65} />
          </mesh>
        </group>
      ))}

      <Html position={[0, 2.55, 0]} center distanceFactor={15} zIndexRange={[10, 0]}>
        <div className="pointer-events-none select-none whitespace-nowrap rounded-lg border border-[#C8D7BE]/90 bg-white/80 px-2.5 py-1 text-center shadow-sm backdrop-blur-md">
          <div className="text-[9px] font-bold tracking-wider text-[#315C46]">CONCEPTUAL GRID HUB</div>
          <div className="font-mono text-[9px] font-semibold text-[#1E1915]">
            {totalCapacityKw.toFixed(0)} kW Network
          </div>
        </div>
      </Html>
    </group>
  )
}

function EnergyConduit({
  targetPos,
  active,
  intensity,
  reducedMotion,
}: {
  targetPos: [number, number, number]
  active: boolean
  intensity: number
  reducedMotion: boolean
}) {
  const pulseA = useRef<THREE.Mesh>(null)
  const pulseB = useRef<THREE.Mesh>(null)
  const start = useMemo(() => new THREE.Vector3(0, 0.06, 0.65), [])
  const end = useMemo(() => new THREE.Vector3(targetPos[0], 0.06, targetPos[2]), [targetPos])
  const mid = useMemo(() => start.clone().lerp(end, 0.5), [start, end])
  const length = useMemo(() => start.distanceTo(end), [start, end])
  const angle = useMemo(() => Math.atan2(end.x - start.x, end.z - start.z), [start, end])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const speed = 0.28 + Math.min(1.1, intensity * 0.75)
    const elapsed = clock.getElapsedTime() * speed
    if (pulseA.current) pulseA.current.position.lerpVectors(start, end, elapsed % 1)
    if (pulseB.current) pulseB.current.position.lerpVectors(start, end, (elapsed + 0.5) % 1)
  })

  return (
    <group>
      <mesh position={[mid.x, 0.032, mid.z]} rotation={[0, angle, 0]}>
        <boxGeometry args={[0.18, 0.02, length]} />
        <meshStandardMaterial color="#C8D7BE" roughness={0.75} />
      </mesh>
      <mesh position={[mid.x, 0.048, mid.z]} rotation={[0, angle, 0]}>
        <boxGeometry args={[0.07, 0.02, length]} />
        <meshStandardMaterial
          color={active ? '#315C46' : '#588164'}
          emissive={active ? '#315C46' : '#588164'}
          emissiveIntensity={active ? 0.55 : 0.2}
        />
      </mesh>
      {!reducedMotion && (
        <>
          <mesh ref={pulseA} position={[mid.x, 0.09, mid.z]}>
            <sphereGeometry args={[active ? 0.115 : 0.075, 10, 10]} />
            <meshBasicMaterial color={active ? '#D5A52D' : '#315C46'} />
          </mesh>
          {active && (
            <mesh ref={pulseB} position={[mid.x, 0.09, mid.z]}>
              <sphereGeometry args={[0.09, 10, 10]} />
              <meshBasicMaterial color="#315C46" />
            </mesh>
          )}
        </>
      )}
    </group>
  )
}

function ChargingCable({
  start,
  end,
  accent,
}: {
  start: [number, number, number]
  end: [number, number, number]
  accent: string
}) {
  const geometry = useMemo(() => {
    const p0 = new THREE.Vector3(...start)
    const p2 = new THREE.Vector3(...end)
    const p1 = new THREE.Vector3((p0.x + p2.x) / 2 + 0.08, Math.min(p0.y, p2.y) - 0.15, (p0.z + p2.z) / 2)
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2])
    return new THREE.TubeGeometry(curve, 14, 0.022, 6, false)
  }, [start, end])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={accent} roughness={0.42} />
    </mesh>
  )
}

function SculptedEv({
  position,
  bodyColor,
  accent,
}: {
  position: [number, number, number]
  bodyColor: string
  accent: string
}) {
  return (
    <group position={position}>
      <RoundedBox args={[0.68, 0.2, 1.38]} radius={0.07} smoothness={3} position={[0, 0.21, 0]} castShadow>
        <meshStandardMaterial color={bodyColor} roughness={0.22} metalness={0.48} />
      </RoundedBox>
      <RoundedBox args={[0.55, 0.15, 0.74]} radius={0.06} smoothness={3} position={[0, 0.36, -0.07]} castShadow>
        <meshStandardMaterial color="#202529" roughness={0.12} metalness={0.78} />
      </RoundedBox>
      {[
        [-0.33, 0.1, 0.42],
        [0.33, 0.1, 0.42],
        [-0.33, 0.1, -0.42],
        [0.33, 0.1, -0.42],
      ].map(([wx, wy, wz], idx) => (
        <group key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 16]} />
            <meshStandardMaterial color="#1B1917" roughness={0.85} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.06, 0.06, 0.085, 12]} />
            <meshStandardMaterial color="#D6D2C9" roughness={0.28} metalness={0.75} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.22, 0.695]}>
        <boxGeometry args={[0.5, 0.028, 0.02]} />
        <meshBasicMaterial color="#FFFBEB" />
      </mesh>
      <mesh position={[0, 0.23, -0.695]}>
        <boxGeometry args={[0.48, 0.026, 0.02]} />
        <meshBasicMaterial color="#B91C1C" />
      </mesh>
      <mesh position={[0.345, 0.23, -0.34]}>
        <boxGeometry args={[0.02, 0.05, 0.05]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  )
}

function ChargingStationNode({
  station,
  position,
  isSelected,
  isVerified,
  onSelect,
  avgHourlyKwh,
  allocatedKw,
  reducedMotion,
}: {
  station: StationSummaryItem
  position: [number, number, number]
  isSelected: boolean
  isVerified: boolean
  onSelect: () => void
  avgHourlyKwh: number
  allocatedKw?: number
  reducedMotion: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)

  const accent = isSelected ? '#315C46' : '#A77B55'
  const statusLed = isVerified ? '#315C46' : '#D5A52D'
  const numBays = Math.min(2, Math.max(1, station.num_chargers))
  const labelPos = LABEL_OFFSETS[station.station_id] ?? [0, 2.5, 0]

  useFrame(() => {
    if (!groupRef.current) return
    const targetScale = isSelected ? 1.055 : hovered ? 1.03 : 1.0
    if (reducedMotion) {
      groupRef.current.scale.setScalar(targetScale)
    } else {
      const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.14)
      groupRef.current.scale.setScalar(s)
    }
  })

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Prominent selection halo ring */}
      {isSelected && (
        <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.15, 2.32, 40]} />
          <meshBasicMaterial color="#315C46" transparent opacity={0.85} />
        </mesh>
      )}

      <RoundedBox args={[3.4, 0.12, 2.9]} radius={0.04} smoothness={2} position={[0, 0.06, 0]} receiveShadow>
        <meshStandardMaterial color={isSelected ? '#DDE7D8' : '#E7E0D2'} roughness={0.75} />
      </RoundedBox>

      {[-0.72, 0.72].slice(0, numBays).map((bx, i) => (
        <group key={i} position={[bx, 0.125, 0.26]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.08, 1.64]} />
            <meshStandardMaterial color="#55534E" roughness={0.88} />
          </mesh>
          <mesh position={[-0.52, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.032, 1.6]} />
            <meshBasicMaterial color="#F5F1E8" />
          </mesh>
          <mesh position={[0.52, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.032, 1.6]} />
            <meshBasicMaterial color="#F5F1E8" />
          </mesh>
          <RoundedBox args={[0.72, 0.05, 0.08]} radius={0.015} position={[0, 0.025, -0.62]}>
            <meshStandardMaterial color="#D5C9B6" roughness={0.8} />
          </RoundedBox>
        </group>
      ))}

      {[-0.95, 0.95].map((cx, idx) => (
        <mesh key={idx} position={[cx, 0.8, -0.84]} castShadow>
          <boxGeometry args={[0.12, 1.32, 0.12]} />
          <meshStandardMaterial color="#315C46" roughness={0.4} metalness={0.25} />
        </mesh>
      ))}
      <mesh position={[0, 1.36, -0.84]}>
        <boxGeometry args={[2.02, 0.075, 0.11]} />
        <meshStandardMaterial color="#315C46" roughness={0.42} />
      </mesh>
      <RoundedBox args={[2.65, 0.085, 1.4]} radius={0.03} smoothness={2} position={[0, 1.44, -0.42]} castShadow>
        <meshStandardMaterial color="#A77B55" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 1.5, -0.42]}>
        <boxGeometry args={[2.45, 0.032, 1.22]} />
        <meshStandardMaterial color="#1E352B" roughness={0.2} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.44, 0.29]}>
        <boxGeometry args={[2.66, 0.04, 0.022]} />
        <meshBasicMaterial color={statusLed} />
      </mesh>

      {[-0.72, 0.72].slice(0, numBays).map((bx, idx) => (
        <group key={idx}>
          <RoundedBox args={[0.24, 0.9, 0.2]} radius={0.03} smoothness={2} position={[bx + 0.38, 0.57, -0.65]} castShadow>
            <meshStandardMaterial color="#FFFFFF" roughness={0.28} metalness={0.1} />
          </RoundedBox>
          <mesh position={[bx + 0.38, 0.72, -0.545]}>
            <boxGeometry args={[0.15, 0.22, 0.02]} />
            <meshBasicMaterial color="#1E1915" />
          </mesh>
          <mesh position={[bx + 0.38, 0.95, -0.545]}>
            <boxGeometry args={[0.18, 0.04, 0.02]} />
            <meshBasicMaterial color={statusLed} />
          </mesh>

          <SculptedEv
            position={[bx, 0.125, 0.28]}
            bodyColor={idx === 0 ? '#F7F4EC' : '#94A893'}
            accent={statusLed}
          />

          <ChargingCable
            start={[bx + 0.38, 0.62, -0.55]}
            end={[bx + 0.345, 0.355, -0.05]}
            accent={accent}
          />
        </group>
      ))}

      {/* Collision-avoiding Floating Glass-Style Marker */}
      <Html position={labelPos} center distanceFactor={14} zIndexRange={[20, 0]}>
        <button
          type="button"
          onClick={onSelect}
          className={`w-32 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-left backdrop-blur-md transition-all duration-200 ${
            isSelected
              ? 'scale-105 border-[#315C46] bg-white/95 text-[#1E1915] shadow-lg ring-2 ring-[#315C46]/30'
              : hovered
              ? 'scale-105 border-[#315C46]/60 bg-white/90 text-[#1E1915] shadow-md'
              : 'border-[#C8D7BE]/90 bg-white/80 text-[#1E1915] shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-[11px] font-bold text-[#315C46]">{station.station_id}</span>
            <span
              className={`rounded px-1 py-0.5 text-[8px] font-bold uppercase ${
                isVerified ? 'bg-[#DDE7D8] text-[#315C46]' : 'bg-[#F5EBD6] text-[#8F6510]'
              }`}
            >
              {isVerified ? 'Verified' : 'Synthetic'}
            </span>
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-semibold text-[#1E1915]">
            Cap: {station.rated_power_kw.toFixed(0)} kW
          </div>
          <div className="font-mono text-[10px] text-[#5A5045]">
            {isSelected && allocatedKw !== undefined
              ? `Alloc: ${allocatedKw.toFixed(1)} kW`
              : `Pred: ${avgHourlyKwh.toFixed(1)} kWh/h`}
          </div>
        </button>
      </Html>
    </group>
  )
}

export interface EnergyNetworkCanvasProps {
  stations: StationSummaryItem[]
  selectedStationId: string
  onSelectStation: (stationId: string) => void
  stationForecasts?: StationForecastPoint[]
  allocatedKw?: number
  resetSignal: number
  reducedMotion: boolean
  viewportTier?: 'mobile' | 'tablet' | 'desktop'
}

export default function EnergyNetworkCanvas({
  stations,
  selectedStationId,
  onSelectStation,
  stationForecasts = [],
  allocatedKw,
  resetSignal,
  reducedMotion,
  viewportTier = 'desktop',
}: EnergyNetworkCanvasProps) {
  const totalRatedKw = stations.reduce((acc, s) => acc + s.rated_power_kw, 0)
  const isMobile = viewportTier === 'mobile'

  return (
    <Canvas
      shadows={isMobile ? false : 'percentage'}
      dpr={isMobile ? [1, 1.25] : [1, 1.5]}
      camera={{ position: CAMERA_PRESETS[viewportTier], fov: 32, near: 0.1, far: 100 }}
      gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#F5F1E8']} />
      <fog attach="fog" args={['#F5F1E8', 26, 48]} />

      <hemisphereLight args={['#FFFDF8', '#C8D7BE', 0.78]} />
      <ambientLight intensity={0.38} />
      <directionalLight position={[13, 19, 11]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />

      <KavaliGeographicPlaza />
      <ManicuredTrees />
      <CentralGridHub totalCapacityKw={totalRatedKw} />

      {!isMobile && (
        <ContactShadows
          position={[0, 0.022, 0]}
          opacity={0.26}
          scale={25}
          blur={2.2}
          far={4}
          color="#2A241E"
        />
      )}

      {stations.slice(0, 4).map((station) => {
        const geo = KAVALI_STATION_GEO[station.station_id]
        const pos = geo ? geo.scenePos : ([0, 0, 0] as [number, number, number])
        const isSel = station.station_id === selectedStationId
        const isVerified = geo?.verification === 'verified_station'
        const fc = stationForecasts.find((f) => f.station_id === station.station_id)
        const avgHourly = fc
          ? fc.hourly_kwh.reduce((a, b) => a + b, 0) / Math.max(fc.hourly_kwh.length, 1)
          : station.avg_daily_kwh / 24

        const flowIntensity =
          isSel && allocatedKw !== undefined
            ? Math.min(1, allocatedKw / Math.max(station.rated_power_kw, 1))
            : Math.min(1, avgHourly / Math.max(station.rated_power_kw, 1))

        return (
          <group key={station.station_id}>
            <EnergyConduit
              targetPos={pos}
              active={isSel}
              intensity={flowIntensity}
              reducedMotion={reducedMotion}
            />
            <ChargingStationNode
              station={station}
              position={pos}
              isSelected={isSel}
              isVerified={isVerified}
              onSelect={() => onSelectStation(station.station_id)}
              avgHourlyKwh={avgHourly}
              allocatedKw={isSel ? allocatedKw : undefined}
              reducedMotion={reducedMotion}
            />
          </group>
        )
      })}

      <CameraRig resetSignal={resetSignal} viewportTier={viewportTier} />
    </Canvas>
  )
}
