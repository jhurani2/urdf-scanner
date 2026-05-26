import { useEffect, useMemo, useState } from 'react'
import init, { get_joint_names, compute_fk_points } from 'wasm-engine'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Line, Sphere } from '@react-three/drei'

const DEFAULT_URDF = `<robot name="two_link_arm">
  <link name="base_link" />
  <link name="link_1" />
  <link name="link_2" />

  <joint name="shoulder" type="revolute">
    <parent link="base_link" />
    <child link="link_1" />
    <origin xyz="0 0 0" rpy="0 0 0" />
    <axis xyz="0 0 1" />
    <limit lower="-3.14" upper="3.14" effort="10" velocity="1" />
  </joint>

  <joint name="elbow" type="revolute">
    <parent link="link_1" />
    <child link="link_2" />
    <origin xyz="1 0 0" rpy="0 0 0" />
    <axis xyz="0 0 1" />
    <limit lower="-3.14" upper="3.14" effort="10" velocity="1" />
  </joint>
</robot>`

const parseJointNameResult = (result) => {
  if (result.startsWith('Error:') || result.startsWith('No joints')) {
    throw new Error(result)
  }

  return result
    .split(',')
    .map((jointName) => jointName.trim())
    .filter(Boolean)
}

const RobotCanvas = ({ points }) => {
  if (points.length < 9) return null

  const base = [points[0], points[1], points[2]]
  const elbow = [points[3], points[4], points[5]]
  const ee = [points[6], points[7], points[8]]

  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 50 }} style={{ width: '100%', height: '100%' }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
      <OrbitControls />

      <Sphere position={base} args={[0.1]}>
        <meshStandardMaterial color="#38bdf8" />
      </Sphere>
      <Sphere position={elbow} args={[0.1]}>
        <meshStandardMaterial color="#22c55e" />
      </Sphere>
      <Sphere position={ee} args={[0.1]}>
        <meshStandardMaterial color="#f97316" />
      </Sphere>

      <Line points={[base, elbow]} color="white" lineWidth={5} />
      <Line points={[elbow, ee]} color="white" lineWidth={5} />

      <gridHelper args={[10, 10]} rotation={[Math.PI / 2, 0, 0]} />
    </Canvas>
  )
}

function App() {
  const [urdfText, setUrdfText] = useState(DEFAULT_URDF)
  const [joints, setJoints] = useState([])
  const [angles, setAngles] = useState({})
  const [status, setStatus] = useState('Loading WASM...')

  const robotPoints = useMemo(() => {
    if (joints.length === 0) return []

    const angleArray = joints.map((jointName) => angles[jointName] ?? 0)
    return Array.from(compute_fk_points(new Float64Array(angleArray)))
  }, [angles, joints])

  useEffect(() => {
    let isActive = true

    init()
      .then(() => {
        if (!isActive) return

        const nextJoints = parseJointNameResult(get_joint_names(urdfText))
        setJoints(nextJoints)
        setAngles((currentAngles) =>
          Object.fromEntries(
            nextJoints.map((jointName) => [jointName, Number(currentAngles[jointName] ?? 0)]),
          ),
        )
        setStatus('')
      })
      .catch((error) => {
        if (!isActive) return
        setJoints([])
        setAngles({})
        setStatus(error.message)
      })

    return () => {
      isActive = false
    }
  }, [urdfText])

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    file
      .text()
      .then((text) => setUrdfText(text))
      .catch((error) => setStatus(error.message))
  }

  const handleSliderChange = (jointName, value) => {
    setAngles((currentAngles) => ({
      ...currentAngles,
      [jointName]: Number(value),
    }))
  }

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      <div style={{ width: '350px', padding: '20px', backgroundColor: '#f4f4f4', overflowY: 'auto' }}>
        <h2>urdf-scanner</h2>

        <div style={{ marginBottom: '20px' }}>
          <label>Upload URDF:</label>
          <input type="file" accept=".urdf,.xml" onChange={handleFileUpload} />
        </div>

        {status && <p style={{ color: '#b91c1c', marginBottom: '16px' }}>{status}</p>}

        {joints.map((jointName) => (
          <div key={jointName} style={{ marginBottom: '15px' }}>
            <label>
              <strong>{jointName}</strong>: {(angles[jointName] ?? 0).toFixed(2)} rad
            </label>
            <input
              type="range"
              min="-3.14"
              max="3.14"
              step="0.01"
              value={angles[jointName] ?? 0}
              onChange={(event) => handleSliderChange(jointName, event.target.value)}
              style={{ width: '100%' }}
            />
          </div>
        ))}
      </div>

      <div style={{ flex: 1, minWidth: 0, backgroundColor: '#111' }}>
        <RobotCanvas points={robotPoints} />
      </div>
    </div>
  )
}

export default App
