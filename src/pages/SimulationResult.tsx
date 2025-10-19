import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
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
  Info,
  Route,
  ExternalLink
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

interface ChargingStation {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  distance?: number
}

interface ChargingStationRoute {
  station: ChargingStation
  distance: number
  duration: number
  powerConsumption: number
  isRecommended: boolean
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
  needsCharging: boolean
  recommendedChargingStations: ChargingStationRoute[]
}

// 上海地区充电站数据（与MapPlanning.tsx保持一致）
const shanghaiChargingStations: ChargingStation[] = [
  { id: '1', name: '人民广场充电站', address: '黄浦区人民大道200号', lat: 31.2304, lng: 121.4737 },
  { id: '2', name: '陆家嘴充电站', address: '浦东新区陆家嘴环路1000号', lat: 31.2397, lng: 121.4999 },
  { id: '3', name: '徐家汇充电站', address: '徐汇区徐家汇路1号', lat: 31.1956, lng: 121.4370 },
  { id: '4', name: '静安寺充电站', address: '静安区南京西路1686号', lat: 31.2252, lng: 121.4481 },
  { id: '5', name: '虹桥枢纽充电站', address: '闵行区申虹路280号', lat: 31.1979, lng: 121.3209 },
  { id: '6', name: '五角场充电站', address: '杨浦区淞沪路2005号', lat: 31.2965, lng: 121.5115 },
  { id: '7', name: '中山公园充电站', address: '长宁区长宁路1027号', lat: 31.2204, lng: 121.4226 },
  { id: '8', name: '世纪公园充电站', address: '浦东新区锦绣路1001号', lat: 31.2231, lng: 121.5559 },
]

const SimulationResult = () => {
  const navigate = useNavigate()
  const [routeData, setRouteData] = useState<RouteData | null>(null)
  const [vehicleData, setVehicleData] = useState<VehicleData | null>(null)
  const [currentBattery, setCurrentBattery] = useState(80)
  const [simulationData, setSimulationData] = useState<SimulationData | null>(null)
  const [chargingStationRoutes, setChargingStationRoutes] = useState<ChargingStationRoute[]>([])
  const [isCalculatingRoutes, setIsCalculatingRoutes] = useState(false)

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
      
      // 计算消耗的电量（基础消耗）
      const baseConsumedEnergy = currentDistance * powerConsumptionRate
      
      // 模拟不同路况的功率消耗变化（确保只增加消耗，不减少）
      const roadConditionFactor = 1 + 0.05 * Math.abs(Math.sin(progress * Math.PI * 2)) // 只增加消耗，不减少
      const consumedEnergy = baseConsumedEnergy * roadConditionFactor
      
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

    // 判断是否需要充电（电量不足或低于20%）
    const needsCharging = !canComplete || finalBattery < 20 || dataPoints.some(battery => battery < 20)
    
    // 如果需要充电，计算推荐充电站
    let recommendedChargingStations: ChargingStationRoute[] = []
    if (needsCharging && route.startPoint) {
      recommendedChargingStations = calculateRecommendedChargingStations(route.startPoint, vehicle)
    }



    setSimulationData({
      batteryData: dataPoints,
      timeData: timePoints,
      distanceData: distancePoints,
      chargingRecommendations,
      finalBattery,
      canComplete,
      warnings,
      recommendations,
      needsCharging,
      recommendedChargingStations
    })
  }

  // 计算两点间距离（简化版本）
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371 // 地球半径（公里）
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLng = (lng2 - lng1) * Math.PI / 180
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
    return R * c
  }

  // 计算推荐充电站
  const calculateRecommendedChargingStations = (startPoint: {lat: number, lng: number}, vehicle: VehicleData): ChargingStationRoute[] => {
    return shanghaiChargingStations
      .map(station => {
        const distance = calculateDistance(startPoint.lat, startPoint.lng, station.lat, station.lng)
        const duration = distance / 20 * 60 // 假设平均速度20km/h，转换为分钟
        const powerConsumption = distance * vehicle.powerConsumption // Wh
        const isRecommended = distance <= 15 // 15公里内的充电站推荐
        
        return {
          station,
          distance,
          duration,
          powerConsumption,
          isRecommended
        }
      })
      .sort((a, b) => a.distance - b.distance) // 按距离排序
      .slice(0, 5) // 取最近的5个
  }

  // 规划到充电站的路线
  const planRouteToChargingStation = async (station: ChargingStation) => {
    if (!routeData?.startPoint) {
      toast.error('无法获取起点信息')
      return
    }

    setIsCalculatingRoutes(true)
    
    try {
      const webServiceKey = import.meta.env.VITE_AMAP_WEB_SERVICE_API_KEY
      
      if (!webServiceKey) {
        toast.error('API密钥未配置，无法规划路线')
        return
      }

      const response = await fetch(
        `https://restapi.amap.com/v3/direction/driving?` +
        `origin=${routeData.startPoint.lng},${routeData.startPoint.lat}&` +
        `destination=${station.lng},${station.lat}&` +
        `key=${webServiceKey}&` +
        `output=json&` +
        `extensions=all`
      )

      const data = await response.json()
      
      if (data.status === '1' && data.route && data.route.paths && data.route.paths.length > 0) {
        const path = data.route.paths[0]
        const distance = parseFloat(path.distance) / 1000 // 转换为公里
        const duration = parseFloat(path.duration) / 60 // 转换为分钟
        const powerConsumption = distance * (vehicleData?.powerConsumption || 15) // Wh

        // 保存路线信息到localStorage，以便在地图页面使用
        const chargingRouteInfo = {
          startPoint: routeData.startPoint,
          endPoint: { lat: station.lat, lng: station.lng },
          endPointName: station.name,
          distance,
          duration,
          powerConsumption: {
            powerNeeded: powerConsumption,
            availableEnergy: (vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20) * (currentBattery / 100),
            energyAfterTrip: Math.max(0, (vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20) * (currentBattery / 100) - powerConsumption),
            batteryAfterTrip: Math.max(0, currentBattery - (powerConsumption / ((vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20)) * 100)),
            canComplete: powerConsumption <= (vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20) * (currentBattery / 100)
          }
        }

        localStorage.setItem('chargingStationRoute', JSON.stringify(chargingRouteInfo))

        toast.success(
          `✅ 路线规划完成！\n` +
          `到${station.name}：${distance.toFixed(1)}km\n` +
          `预计时间：${Math.round(duration)}分钟\n` +
          `电量消耗：${powerConsumption.toFixed(0)}Wh`,
          { duration: 5000 }
        )

        // 询问用户是否要跳转到地图页面
        if (confirm(`路线已规划完成！是否跳转到地图页面查看详细路线？`)) {
          navigate('/map-planning')
        }
      } else {
        toast.error(`路线规划失败：${data.info || '未知错误'}`)
      }
    } catch (error) {
      console.error('路线规划失败:', error)
      toast.error('路线规划失败，请检查网络连接')
    } finally {
      setIsCalculatingRoutes(false)
    }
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
                onClick={() => navigate('/vehicle-setup')}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                车辆设置
              </button>
              <button
                onClick={() => navigate('/map-planning')}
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

        {/* 智能充电提醒和推荐充电站 */}
        {simulationData?.needsCharging && (
          <div className="mt-6 sm:mt-8">
            <div className="bg-gradient-to-r from-red-50 to-orange-50 border-2 border-red-200 rounded-lg p-4 sm:p-6">
              <div className="flex items-center mb-4">
                <AlertTriangle className="h-6 w-6 text-red-600 mr-3" />
                <h3 className="text-lg sm:text-xl font-bold text-red-900">⚠️ 电量不足警告</h3>
              </div>
              
              <div className="mb-4 p-4 bg-red-100 rounded-lg border border-red-300">
                <p className="text-red-800 font-medium mb-2">
                  {!simulationData.canComplete 
                    ? '🔋 电量不足，无法完成整个行程！' 
                    : '🔋 电量较低，建议及时充电！'
                  }
                </p>
                <p className="text-red-700 text-sm">
                  当前电量：{currentBattery}% | 行程后预计电量：{simulationData.finalBattery.toFixed(1)}%
                </p>
              </div>

              <div className="mb-4">
                <h4 className="text-base sm:text-lg font-semibold text-red-900 mb-3 flex items-center">
                  <MapPin className="h-5 w-5 mr-2" />
                  推荐充电站（按距离排序）
                </h4>
                
                {simulationData.recommendedChargingStations.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                    {simulationData.recommendedChargingStations.map((stationRoute, index) => (
                      <div key={stationRoute.station.id} className="bg-white border border-red-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <h5 className="font-semibold text-gray-900 text-sm sm:text-base">
                              {index + 1}. {stationRoute.station.name}
                            </h5>
                            <p className="text-xs sm:text-sm text-gray-600 mt-1">
                              {stationRoute.station.address}
                            </p>
                          </div>
                          {stationRoute.isRecommended && (
                            <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full ml-2">
                              推荐
                            </span>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm text-gray-600 mb-3">
                          <div className="flex items-center">
                            <Navigation className="h-3 w-3 mr-1" />
                            <span>{stationRoute.distance.toFixed(1)} km</span>
                          </div>
                          <div className="flex items-center">
                            <Clock className="h-3 w-3 mr-1" />
                            <span>{Math.round(stationRoute.duration)} 分钟</span>
                          </div>
                          <div className="flex items-center">
                            <Zap className="h-3 w-3 mr-1" />
                            <span>{stationRoute.powerConsumption.toFixed(0)} Wh</span>
                          </div>
                          <div className="flex items-center">
                            <Battery className="h-3 w-3 mr-1" />
                            <span className={`${currentBattery - (stationRoute.powerConsumption / ((vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20)) * 100) >= 20 ? 'text-green-600' : 'text-red-600'}`}>
                              剩余 {Math.max(0, currentBattery - (stationRoute.powerConsumption / ((vehicleData?.batteryCapacity || 48) * (vehicleData?.voltage || 20)) * 100)).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        
                        <button
                          onClick={() => planRouteToChargingStation(stationRoute.station)}
                          disabled={isCalculatingRoutes}
                          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center"
                        >
                          {isCalculatingRoutes ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                              规划中...
                            </>
                          ) : (
                            <>
                              <Route className="h-4 w-4 mr-2" />
                              规划路线
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-white border border-red-200 rounded-lg p-4 text-center">
                    <MapPin className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600 text-sm">暂无附近充电站信息</p>
                  </div>
                )}
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-2 flex items-center">
                  <Info className="h-4 w-4 mr-2" />
                  充电建议
                </h4>
                <ul className="text-blue-800 text-sm space-y-1">
                  <li>• 建议选择距离较近且电量消耗较少的充电站</li>
                  <li>• 充电前请确认充电站的营业时间和充电桩类型</li>
                  <li>• 建议充电至80%以上再继续行程</li>
                  <li>• 如需帮助，可联系充电站客服或使用导航应用</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SimulationResult