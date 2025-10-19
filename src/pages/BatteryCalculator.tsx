import { useState, useEffect } from 'react'
import { Battery, Zap, AlertTriangle, Info } from 'lucide-react'
import { toast } from 'sonner'

interface VehicleData {
  brand: string
  model: string
  batteryCapacity: number
  voltage: number
  powerConsumption: number
}

const BatteryCalculator = () => {
  const [currentBattery, setCurrentBattery] = useState(80)
  const [vehicleData, setVehicleData] = useState<VehicleData | null>(null)
  const [calculatedData, setCalculatedData] = useState({
    availableEnergy: 0,
    estimatedRange: 0,
    totalEnergy: 0,
  })

  useEffect(() => {
    // 从本地存储加载车辆信息
    const savedVehicle = localStorage.getItem('currentVehicle')
    if (savedVehicle) {
      try {
        const vehicle = JSON.parse(savedVehicle)
        setVehicleData(vehicle)
      } catch (error) {
        console.error('解析车辆数据失败:', error)
      }
    }
  }, [])

  useEffect(() => {
    if (vehicleData) {
      calculateBattery()
    }
  }, [currentBattery, vehicleData])

  const calculateBattery = () => {
    if (!vehicleData) return

    // 计算总电量 (Wh) = 电池容量(Ah) × 电压(V)
    const totalEnergy = vehicleData.batteryCapacity * vehicleData.voltage
    
    // 计算可用电量 (Wh) = 总电量 × 当前电量百分比
    const availableEnergy = totalEnergy * (currentBattery / 100)
    
    // 计算预估续航里程 (km) = 可用电量 ÷ 功率消耗
    const estimatedRange = availableEnergy / vehicleData.powerConsumption

    setCalculatedData({
      totalEnergy,
      availableEnergy,
      estimatedRange,
    })

    // 保存当前电量到本地存储
    localStorage.setItem('currentBatteryLevel', currentBattery.toString())
  }

  const getBatteryColor = (percentage: number) => {
    if (percentage >= 60) return 'text-green-600'
    if (percentage >= 30) return 'text-yellow-600'
    if (percentage >= 20) return 'text-orange-600'
    return 'text-red-600'
  }

  const getBatteryBgColor = (percentage: number) => {
    if (percentage >= 60) return 'bg-green-100'
    if (percentage >= 30) return 'bg-yellow-100'
    if (percentage >= 20) return 'bg-orange-100'
    return 'bg-red-100'
  }

  const getBatteryStatus = (percentage: number) => {
    if (percentage >= 80) return '电量充足'
    if (percentage >= 60) return '电量良好'
    if (percentage >= 30) return '电量适中'
    if (percentage >= 20) return '电量偏低'
    return '电量不足'
  }

  if (!vehicleData) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <div className="text-center">
            <Battery className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              请先设置车辆信息
            </h2>
            <p className="text-gray-600 mb-4">
              需要先在车辆设置页面配置您的电动自行车参数
            </p>
            <button
              onClick={() => window.location.href = '/vehicle-setup'}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              前往车辆设置
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <div className="bg-white rounded-lg shadow-sm border p-4 sm:p-6">
        <div className="flex items-center mb-4 sm:mb-6">
          <Battery className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 mr-2" />
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">电量计算</h1>
        </div>

        {/* 车辆信息显示 */}
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">当前车辆</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-600">品牌型号:</span>
              <div className="font-medium">{vehicleData.brand} {vehicleData.model}</div>
            </div>
            <div>
              <span className="text-gray-600">电池容量:</span>
              <div className="font-medium">{vehicleData.batteryCapacity} Ah</div>
            </div>
            <div>
              <span className="text-gray-600">额定电压:</span>
              <div className="font-medium">{vehicleData.voltage} V</div>
            </div>
            <div>
              <span className="text-gray-600">功率消耗:</span>
              <div className="font-medium">{vehicleData.powerConsumption} Wh/km</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* 电量输入控制 */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">当前电量设置</h2>
            
            {/* 电量滑块 */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium text-gray-700">
                  当前电量百分比
                </label>
                <span className={`text-lg font-bold ${getBatteryColor(currentBattery)}`}>
                  {currentBattery}%
                </span>
              </div>
              
              <input
                type="range"
                min="0"
                max="100"
                value={currentBattery}
                onChange={(e) => setCurrentBattery(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                style={{
                  background: `linear-gradient(to right, #ef4444 0%, #f59e0b 20%, #eab308 30%, #22c55e 60%, #22c55e 100%)`
                }}
              />
              
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>

            {/* 数字输入 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                精确输入电量百分比
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={currentBattery}
                onChange={(e) => setCurrentBattery(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* 电量状态指示器 */}
            <div className={`p-4 rounded-lg ${getBatteryBgColor(currentBattery)}`}>
              <div className="flex items-center">
                <Battery className={`h-5 w-5 mr-2 ${getBatteryColor(currentBattery)}`} />
                <span className={`font-medium ${getBatteryColor(currentBattery)}`}>
                  {getBatteryStatus(currentBattery)}
                </span>
              </div>
              {currentBattery < 20 && (
                <div className="flex items-center mt-2 text-red-600">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  <span className="text-sm">建议尽快充电</span>
                </div>
              )}
            </div>
          </div>

          {/* 计算结果显示 */}
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">电量分析结果</h2>
            
            <div className="space-y-4">
              {/* 总电量 */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Zap className="h-5 w-5 text-blue-600 mr-2" />
                    <span className="font-medium text-gray-900">总电量</span>
                  </div>
                  <span className="text-xl font-bold text-blue-600">
                    {calculatedData.totalEnergy.toFixed(1)} Wh
                  </span>
                </div>
              </div>

              {/* 可用电量 */}
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Battery className="h-5 w-5 text-green-600 mr-2" />
                    <span className="font-medium text-gray-900">可用电量</span>
                  </div>
                  <span className="text-xl font-bold text-green-600">
                    {calculatedData.availableEnergy.toFixed(1)} Wh
                  </span>
                </div>
              </div>

              {/* 预估续航 */}
              <div className="bg-purple-50 p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Info className="h-5 w-5 text-purple-600 mr-2" />
                    <span className="font-medium text-gray-900">预估续航</span>
                  </div>
                  <span className="text-xl font-bold text-purple-600">
                    {calculatedData.estimatedRange.toFixed(1)} km
                  </span>
                </div>
              </div>

              {/* 电量使用建议 */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium text-gray-900 mb-2">使用建议</h3>
                <div className="text-sm text-gray-600 space-y-1">
                  {currentBattery >= 80 && (
                    <p>• 电量充足，可以进行长距离出行</p>
                  )}
                  {currentBattery >= 50 && currentBattery < 80 && (
                    <p>• 电量良好，适合中等距离出行</p>
                  )}
                  {currentBattery >= 20 && currentBattery < 50 && (
                    <>
                      <p>• 电量适中，建议规划较短路线</p>
                      <p>• 可考虑途中充电</p>
                    </>
                  )}
                  {currentBattery < 20 && (
                    <>
                      <p>• 电量不足，建议立即充电</p>
                      <p>• 避免长距离出行</p>
                      <p>• 寻找附近充电站</p>
                    </>
                  )}
                  <p>• 实际续航受路况、载重、天气等因素影响</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BatteryCalculator