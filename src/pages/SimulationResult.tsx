import { useState, useEffect } from 'react'
import { 
  BarChart3, 
  Battery, 
  MapPin, 
  Clock, 
  Zap, 
  AlertTriangle, 
  CheckCircle, 
  TrendingDown,
  Navigation,
  Fuel,
  Info
} from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { toast } from 'sonner'

// 注册Chart.js组件
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

interface RouteData {
  distance: number
  duration: number
  startPoint: { lat: number, lng: number }
  endPoint: { lat: number, lng: number }
  powerConsumption: {
    powerNeeded: number
    availableEnergy: number
    energyAfterTrip: number
    batteryAfterTrip: number
    canComplete: boolean
  }
}

interface VehicleData {
  brand: string
  model: string
  batteryCapacity: number
  voltage: number
  powerConsumption: number
}

interface SimulationData {
  batteryData: number[]
  timeData: number[]
  distanceData: number[]
  chargingRecommendations: Array<{
    distance: number
    batteryLevel: number
    recommendation: string
  }>
  finalBattery: number
  canComplete: boolean
  warnings: string[]
  recommendations: string[]
}

const SimulationResult = () => {
  const [routeData, setRouteData] = useState<RouteData | null>(null)
  const [vehicleData, setVehicleData] = useState<VehicleData | null>(null)
  const [currentBattery, setCurrentBattery] = useState(80)
  const [simulationData, setSimulationData] = useState<SimulationData | null>(null)

  useEffect(() => {
    // 加载数据
    loadData()
  }, [])

  const loadData = () => {
    try {
      // 加载路线数据
      const savedRoute = localStorage.getItem('currentRoute')
      if (savedRoute) {
        setRouteData(JSON.parse(savedRoute))
      }

      // 加载车辆数据
      const savedVehicle = localStorage.getItem('currentVehicle')
      if (savedVehicle) {
        setVehicleData(JSON.parse(savedVehicle))
      }

      // 加载当前电量
      const savedBattery = localStorage.getItem('currentBatteryLevel')
      if (savedBattery) {
        setCurrentBattery(Number(savedBattery))
      }

      // 生成模拟数据
      if (savedRoute && savedVehicle) {
        generateSimulationData(JSON.parse(savedRoute), JSON.parse(savedVehicle), Number(savedBattery || '80'))
      }
    } catch (error) {
      console.error('加载数据失败:', error)
      toast.error('加载数据失败')
    }
  }

  const generateSimulationData = (route: RouteData, vehicle: VehicleData, battery: number) => {
    const totalDistance = route.distance
    const totalTime = route.duration
    const powerConsumptionRate = vehicle.powerConsumption // Wh/km
    const totalEnergy = vehicle.batteryCapacity * vehicle.voltage
    const initialEnergy = totalEnergy * (battery / 100)

    // 生成路程中的电量变化数据点
    const dataPoints = []
    const timePoints = []
    const distancePoints = []
    const segments = 20 // 分成20个数据点

    for (let i = 0; i <= segments; i++) {
      const progress = i / segments
      const currentDistance = totalDistance * progress
      const currentTime = totalTime * progress
      
      // 计算消耗的电量（考虑路况变化）
      let consumedEnergy = currentDistance * powerConsumptionRate
      
      // 模拟不同路况的功率消耗变化
      const roadConditionFactor = 1 + 0.2 * Math.sin(progress * Math.PI * 3) // 模拟起伏路况
      consumedEnergy *= roadConditionFactor
      
      const remainingEnergy = Math.max(0, initialEnergy - consumedEnergy)
      const remainingBattery = (remainingEnergy / totalEnergy) * 100

      dataPoints.push(remainingBattery)
      timePoints.push(currentTime)
      distancePoints.push(currentDistance)
    }

    // 生成充电建议
    const chargingRecommendations = generateChargingRecommendations(dataPoints, distancePoints)
    
    // 生成警告信息
    const warnings = []
    const recommendations = []
    
    const finalBattery = dataPoints[dataPoints.length - 1]
    const canComplete = finalBattery > 0
    
    // 检查电量状态并生成相应的警告和建议
    if (finalBattery <= 0) {
      warnings.push('电量不足，无法完成整个行程')
      recommendations.push('建议在出发前充满电或选择更短的路线')
    } else if (finalBattery < 20) {
      warnings.push('行程结束时电量较低，存在风险')
      recommendations.push('建议携带充电器或规划沿途充电站')
    }
    
    // 检查是否有低电量点
    const lowBatteryPoints = dataPoints.filter(battery => battery < 30 && battery > 0)
    if (lowBatteryPoints.length > 0) {
      warnings.push('行程中会出现电量较低的情况')
      recommendations.push('建议提前规划充电点或降低行驶速度以节省电量')
    }
    
    // 根据路程距离给出建议
    if (route.distance > 40) {
      recommendations.push('长距离行程建议分段进行，中途安排休息和充电')
    }
    
    // 根据电量消耗率给出建议
    const consumptionRate = route.powerConsumption.powerNeeded / route.distance
    if (consumptionRate > vehicle.powerConsumption * 1.2) {
      warnings.push('实际电量消耗高于预期，可能受路况影响')
      recommendations.push('建议选择平坦路线或降低行驶速度')
    }

    setSimulationData({
      batteryData: dataPoints,
      timeData: timePoints,
      distanceData: distancePoints,
      chargingRecommendations,
      finalBattery,
      canComplete,
      warnings,
      recommendations
    })
  }

  const generateChargingRecommendations = (batteryData: number[], distanceData: number[]) => {
    const recommendations = []
    
    for (let i = 0; i < batteryData.length; i++) {
      if (batteryData[i] < 20 && batteryData[i] > 0) {
        recommendations.push({
          distance: distanceData[i],
          battery: batteryData[i],
          message: `在 ${distanceData[i].toFixed(1)}km 处电量降至 ${batteryData[i].toFixed(1)}%，建议寻找充电站`
        })
        break // 只显示第一个低电量警告
      }
    }

    if (batteryData[batteryData.length - 1] <= 0) {
      const depletionIndex = batteryData.findIndex(battery => battery <= 0)
      if (depletionIndex > 0) {
        recommendations.push({
          distance: distanceData[depletionIndex],
          battery: 0,
          message: `预计在 ${distanceData[depletionIndex].toFixed(1)}km 处电量耗尽，无法完成行程`
        })
      }
    }

    return recommendations
  }

  // Chart.js配置
  const chartData = {
    labels: simulationData?.distanceData.map((d: number) => `${d.toFixed(1)}km`) || [],
    datasets: [
      {
        label: '电量百分比',
        data: simulationData?.batteryData || [],
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: 'rgb(59, 130, 246)',
        pointBorderColor: 'white',
        pointBorderWidth: 2,
        pointRadius: 4,
      }
    ]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: true,
        text: '行程电量消耗曲线',
        font: {
          size: 16,
          weight: 'bold' as const
        }
      },
      tooltip: {
        callbacks: {
          label: function(context: any) {
            return `电量: ${context.parsed.y.toFixed(1)}%`
          }
        }
      }
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: '行程距离 (km)'
        }
      },
      y: {
        display: true,
        title: {
          display: true,
          text: '电量百分比 (%)'
        },
        min: 0,
        max: 100,
        ticks: {
          callback: function(value: any) {
            return value + '%'
          }
        }
      }
    },
    elements: {
      point: {
        hoverRadius: 8
      }
    }
  }

  if (!routeData || !vehicleData || !simulationData) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <div className="text-center">
            <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              暂无模拟数据
            </h2>
            <p className="text-gray-600 mb-4">
              请先完成车辆设置和路线规划
            </p>
            <div className="space-x-4">
              <button
                onClick={() => window.location.href = '/vehicle-setup'}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                车辆设置
              </button>
              <button
                onClick={() => window.location.href = '/map-planning'}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                地图规划
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6">
      <div className="bg-white rounded-lg shadow-sm border p-4 sm:p-6">
        <div className="flex items-center mb-4 sm:mb-6">
          <BarChart3 className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 mr-2" />
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">模拟结果</h1>
        </div>

        {/* 概览卡片 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div className="bg-blue-50 p-3 sm:p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-blue-600 font-medium">总距离</p>
                <p className="text-lg sm:text-2xl font-bold text-blue-900">
                  {routeData.distance.toFixed(1)} km
                </p>
              </div>
              <Navigation className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
            </div>
          </div>

          <div className="bg-green-50 p-3 sm:p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-green-600 font-medium">预计时间</p>
                <p className="text-lg sm:text-2xl font-bold text-green-900">
                  {Math.round(routeData.duration)} 分钟
                </p>
              </div>
              <Clock className="h-6 w-6 sm:h-8 sm:w-8 text-green-600" />
            </div>
          </div>

          <div className="bg-purple-50 p-3 sm:p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm text-purple-600 font-medium">电量消耗</p>
                <p className="text-lg sm:text-2xl font-bold text-purple-900">
                  {routeData.powerConsumption.powerNeeded.toFixed(1)} Wh
                </p>
              </div>
              <Zap className="h-6 w-6 sm:h-8 sm:w-8 text-purple-600" />
            </div>
          </div>

          <div className={`p-3 sm:p-4 rounded-lg ${simulationData.canComplete ? 'bg-green-50' : 'bg-red-50'}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs sm:text-sm font-medium ${simulationData.canComplete ? 'text-green-600' : 'text-red-600'}`}>
                  剩余电量
                </p>
                <p className={`text-lg sm:text-2xl font-bold ${simulationData.canComplete ? 'text-green-900' : 'text-red-900'}`}>
                  {simulationData.finalBattery.toFixed(1)}%
                </p>
              </div>
              <Battery className={`h-6 w-6 sm:h-8 sm:w-8 ${simulationData.canComplete ? 'text-green-600' : 'text-red-600'}`} />
            </div>
          </div>
        </div>

        {/* 电量消耗曲线图 */}
        <div className="mb-6 sm:mb-8">
          <div className="bg-white border rounded-lg p-4 sm:p-6">
            <div className="h-64 sm:h-80">
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          {/* 详细分析 */}
          <div>
            <div className="bg-white border rounded-lg p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">详细分析</h3>
              
              <div className="space-y-3 sm:space-y-4">
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">车辆型号</span>
                  <span className="font-medium">{vehicleData.brand} {vehicleData.model}</span>
                </div>
                
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">电池容量</span>
                  <span className="font-medium">{vehicleData.batteryCapacity} Ah</span>
                </div>
                
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">电池电压</span>
                  <span className="font-medium">{vehicleData.voltage} V</span>
                </div>
                
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">功率消耗</span>
                  <span className="font-medium">{vehicleData.powerConsumption} Wh/km</span>
                </div>
                
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">总能量</span>
                  <span className="font-medium">{(vehicleData.batteryCapacity * vehicleData.voltage).toFixed(0)} Wh</span>
                </div>
                
                <div className="flex justify-between items-center py-2 border-b text-sm sm:text-base">
                  <span className="text-gray-600">理论续航</span>
                  <span className="font-medium">{((vehicleData.batteryCapacity * vehicleData.voltage) / vehicleData.powerConsumption).toFixed(1)} km</span>
                </div>
                
                <div className="flex justify-between items-center py-2 text-sm sm:text-base">
                  <span className="text-gray-600">能耗效率</span>
                  <span className="font-medium">{(routeData.powerConsumption.powerNeeded / routeData.distance).toFixed(1)} Wh/km</span>
                </div>
              </div>
            </div>
          </div>

          {/* 警告和建议 */}
          <div>
            <div className="bg-white border rounded-lg p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">警告和建议</h3>
              
              <div className="space-y-3 sm:space-y-4">
                {simulationData?.warnings?.map((warning, index) => (
                  <div key={index} className="flex items-start p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-600 mr-2 sm:mr-3 mt-0.5 flex-shrink-0" />
                    <p className="text-yellow-800 text-xs sm:text-sm">{warning}</p>
                  </div>
                ))}
                
                {simulationData?.recommendations?.map((recommendation, index) => (
                  <div key={index} className="flex items-start p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <Info className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 mr-2 sm:mr-3 mt-0.5 flex-shrink-0" />
                    <p className="text-blue-800 text-xs sm:text-sm">{recommendation}</p>
                  </div>
                ))}
                
                {(!simulationData?.warnings?.length && !simulationData?.recommendations?.length) && (
                  <div className="flex items-center justify-center p-6 text-gray-500">
                    <CheckCircle className="h-5 w-5 mr-2" />
                    <span className="text-sm">暂无警告或建议</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SimulationResult