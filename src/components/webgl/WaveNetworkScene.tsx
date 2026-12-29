import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import HeroVisualFallback from './HeroVisualFallback'

type WaveNetworkSceneProps = {
  onReady?: () => void
}

function WaveField({ active }: { active: boolean }) {
  const groupRef = useRef<THREE.Group>(null)
  const pointsRef = useRef<THREE.Points>(null)
  const linesRef = useRef<THREE.LineSegments>(null)
  const pointerRef = useRef({ x: 0, y: 0 })

  const cols = 44
  const rows = 26

  const { pointGeo, lineGeo, dotTexture, baseXZ, pointCount, linePairs } = useMemo(() => {
    const count = cols * rows
    const dotCanvas = document.createElement('canvas')
    dotCanvas.width = 64
    dotCanvas.height = 64
    const ctx = dotCanvas.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.45, 'rgba(255,255,255,0.8)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
    }
    const texture = new THREE.CanvasTexture(dotCanvas)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const xz = new Float32Array(count * 2)

    const spacingX = 0.27
    const spacingZ = 0.29
    const sky = new THREE.Color('#38bdf8')
    const ice = new THREE.Color('#e0f2fe')
    const deep = new THREE.Color('#091529')

    let i = 0
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = (c - (cols - 1) / 2) * spacingX
        const z = (r - (rows - 1) / 2) * spacingZ
        const dist = Math.hypot(x / ((cols * spacingX) * 0.52), z / ((rows * spacingZ) * 0.52))
        const fade = Math.max(0, 1 - Math.pow(dist, 1.65))
        const y = 0

        positions[i * 3] = x
        positions[i * 3 + 1] = y
        positions[i * 3 + 2] = z
        xz[i * 2] = x
        xz[i * 2 + 1] = z

        const col = deep.clone().lerp(sky, fade * 0.92).lerp(ice, Math.pow(fade, 3) * 0.55)
        colors[i * 3] = col.r
        colors[i * 3 + 1] = col.g
        colors[i * 3 + 2] = col.b
        i += 1
      }
    }

    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    // Wireframe latitude filaments every 2nd row for sleek topographic depth
    const pairs: number[] = []
    for (let r = 0; r < rows; r += 2) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = r * cols + c
        const b = a + 1
        pairs.push(a, b)
      }
    }
    const linePos = new Float32Array(pairs.length * 3)
    const lineColors = new Float32Array(pairs.length * 3)
    for (let k = 0; k < pairs.length; k += 1) {
      const idx = pairs[k]
      linePos[k * 3] = positions[idx * 3]
      linePos[k * 3 + 1] = positions[idx * 3 + 1]
      linePos[k * 3 + 2] = positions[idx * 3 + 2]
      lineColors[k * 3] = colors[idx * 3]
      lineColors[k * 3 + 1] = colors[idx * 3 + 1]
      lineColors[k * 3 + 2] = colors[idx * 3 + 2]
    }
    const lGeo = new THREE.BufferGeometry()
    lGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3))
    lGeo.setAttribute('color', new THREE.BufferAttribute(lineColors, 3))

    return { pointGeo: pGeo, lineGeo: lGeo, dotTexture: texture, baseXZ: xz, pointCount: count, linePairs: pairs }
  }, [])

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      pointerRef.current.x = (e.clientX / window.innerWidth - 0.5) * 0.45
      pointerRef.current.y = (e.clientY / window.innerHeight - 0.5) * 0.25
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      pointGeo.dispose()
      lineGeo.dispose()
      dotTexture.dispose()
    }
  }, [pointGeo, lineGeo, dotTexture])

  useFrame((state) => {
    if (!active) return
    const t = state.clock.elapsedTime

    if (pointsRef.current && linesRef.current) {
      const pAttr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute
      const lAttr = linesRef.current.geometry.getAttribute('position') as THREE.BufferAttribute

      for (let i = 0; i < pointCount; i += 1) {
        const x = baseXZ[i * 2]
        const z = baseXZ[i * 2 + 1]
        const wave =
          Math.sin(x * 0.85 + t * 0.65) * 0.48 +
          Math.cos(z * 0.9 - t * 0.48) * 0.34 +
          Math.sin((x + z) * 0.48 + t * 0.35) * 0.22
        pAttr.setY(i, wave)
      }
      pAttr.needsUpdate = true

      for (let k = 0; k < linePairs.length; k += 1) {
        const idx = linePairs[k]
        lAttr.setY(k, pAttr.getY(idx))
      }
      lAttr.needsUpdate = true
    }

    if (groupRef.current) {
      const targetY = -0.32 + pointerRef.current.x * 0.38
      const targetX = 0.28 + pointerRef.current.y * 0.16
      groupRef.current.rotation.y += (targetY - groupRef.current.rotation.y) * 0.04
      groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.04
    }
  })

  return (
    <group ref={groupRef} position={[0.4, -0.35, 0]} rotation={[0.28, -0.32, -0.06]}>
      <lineSegments ref={linesRef} geometry={lineGeo}>
        <lineBasicMaterial vertexColors transparent opacity={0.32} depthWrite={false} />
      </lineSegments>
      <points ref={pointsRef} geometry={pointGeo}>
        <pointsMaterial
          vertexColors
          map={dotTexture}
          alphaTest={0.02}
          size={0.125}
          transparent
          opacity={0.95}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}

export default function WaveNetworkScene({ onReady }: WaveNetworkSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [contextLost, setContextLost] = useState(false)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => setIsVisible(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    )
    observer.observe(el)

    function onVisChange() {
      setIsVisible(!document.hidden)
    }
    document.addEventListener('visibilitychange', onVisChange)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisChange)
    }
  }, [])

  if (contextLost) {
    return <HeroVisualFallback />
  }

  return (
    <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 2.25, 6.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          onReady?.()
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            setContextLost(true)
          })
        }}
      >
        <WaveField active={isVisible} />
      </Canvas>
    </div>
  )
}
