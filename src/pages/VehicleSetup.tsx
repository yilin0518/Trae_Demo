import { useState, useEffect } from 'react'
import { Car, Save, Search, Settings } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, Vehicle } from '../lib/supabase'

// 预设的电动自行车品牌和型号数据
const vehicleDatabase = [
  { brand: '雅迪', model: 'G5', batteryCapacity: 48, voltage: 48, powerConsumption: 15 },
  { brand: '雅迪', model: 'DE2', batteryCapacity: 60, voltage: 48, powerConsumption: 18 },
  { brand: '爱玛', model: 'A500', batteryCapacity: 48, voltage: 48, powerConsumption: 16 },
  { brand: '爱玛', model: 'IN麦', batteryCapacity: 60, voltage: 60, powerConsumption: 20 },
  { brand: '台铃', model: 'N9', batteryCapacity: 48, voltage: 48, powerConsumption: 14 },
  { brand: '台铃', model: 'N8', batteryCapacity: 60, voltage: 48, powerConsumption: 17 },
  { brand: '小牛', model: 'NGT', batteryCapacity: 35, voltage: 48, powerConsumption: 12 },
  { brand: '小牛', model: 'NQi', batteryCapacity: 42, voltage: 60, powerConsumption: 15 },
  { brand: '九号', model: 'C40', batteryCapacity: 48, voltage: 48, powerConsumption: 16 },
  { brand: '九号', model: 'E125', batteryCapacity: 60, voltage: 60, powerConsumption: 19 },
]

const VehicleSetup = () => {
  const [formData, setFormData] = useState({
    brand: '',
    model: '',
    batteryCapacity: 48,
    voltage: 48,
    powerConsumption: 15,
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [filteredVehicles, setFilteredVehicles] = useState(vehicleDatabase)
  const [savedVehicles, setSavedVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadSavedVehicles()
  }, [])

  useEffect(() => {
    const filtered = vehicleDatabase.filter(
      vehicle =>
        vehicle.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        vehicle.model.toLowerCase().includes(searchTerm.toLowerCase())
    )
    setFilteredVehicles(filtered)
  }, [searchTerm])

  const loadSavedVehicles = async () => {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setSavedVehicles(data || [])
    } catch (error) {
      console.error('加载车辆数据失败:', error)
    }
  }

  const handleVehicleSelect = (vehicle: typeof vehicleDatabase[0]) => {
    setFormData({
      brand: vehicle.brand,
      model: vehicle.model,
      batteryCapacity: vehicle.batteryCapacity,
      voltage: vehicle.voltage,
      powerConsumption: vehicle.powerConsumption,
    })
    toast.success(`已选择 ${vehicle.brand} ${vehicle.model}`)
  }

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handleSave = async () => {
    if (!formData.brand || !formData.model) {
      toast.error('请填写品牌和型号')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase
        .from('vehicles')
        .insert([{
          brand: formData.brand,
          model: formData.model,
          battery_capacity: formData.batteryCapacity,
          voltage: formData.voltage,
          power_consumption: formData.powerConsumption,
        }])

      if (error) throw error

      toast.success('车辆信息保存成功！')
      loadSavedVehicles()
      
      // 保存到本地存储供其他页面使用
      localStorage.setItem('currentVehicle', JSON.stringify(formData))
    } catch (error) {
      console.error('保存失败:', error)
      toast.error('保存失败，请重试')
    } finally {
      setLoading(false)
    }
  }

  const loadVehicle = (vehicle: Vehicle) => {
    setFormData({
      brand: vehicle.brand,
      model: vehicle.model,
      batteryCapacity: vehicle.battery_capacity,
      voltage: vehicle.voltage,
      powerConsumption: vehicle.power_consumption,
    })
    localStorage.setItem('currentVehicle', JSON.stringify({
      brand: vehicle.brand,
      model: vehicle.model,
      batteryCapacity: vehicle.battery_capacity,
      voltage: vehicle.voltage,
      powerConsumption: vehicle.power_consumption,
    }))
    toast.success('车辆信息已加载')
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <div className="bg-white rounded-lg shadow-sm border p-4 sm:p-6">
        <div className="flex items-center mb-4 sm:mb-6">
          <Settings className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 mr-2" />
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">车辆设置</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* 预设车型选择 */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">选择预设车型</h2>
            
            {/* 搜索框 */}
            <div className="mb-3 sm:mb-4">
              <input
                type="text"
                placeholder="搜索品牌或型号..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 sm:px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredVehicles.map((vehicle, index) => (
                <div
                  key={index}
                  onClick={() => handleVehicleSelect(vehicle)}
                  className="p-3 border border-gray-200 rounded-md hover:bg-blue-50 hover:border-blue-300 cursor-pointer transition-colors"
                >
                  <div className="font-medium text-gray-900">
                    {vehicle.brand} {vehicle.model}
                  </div>
                  <div className="text-sm text-gray-600">
                    {vehicle.batteryCapacity}Ah / {vehicle.voltage}V / {vehicle.powerConsumption}Wh/km
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 车辆参数配置 */}
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">车辆参数</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  品牌
                </label>
                <input
                  type="text"
                  value={formData.brand}
                  onChange={(e) => handleInputChange('brand', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="请输入品牌"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  型号
                </label>
                <input
                  type="text"
                  value={formData.model}
                  onChange={(e) => handleInputChange('model', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="请输入型号"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  电池容量 (Ah)
                </label>
                <input
                  type="number"
                  value={formData.batteryCapacity}
                  onChange={(e) => handleInputChange('batteryCapacity', Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="1"
                  max="200"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  额定电压 (V)
                </label>
                <input
                  type="number"
                  value={formData.voltage}
                  onChange={(e) => handleInputChange('voltage', Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="1"
                  max="100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  功率消耗 (Wh/km)
                </label>
                <input
                  type="number"
                  value={formData.powerConsumption}
                  onChange={(e) => handleInputChange('powerConsumption', Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  min="1"
                  max="50"
                />
              </div>

              <button
                onClick={handleSave}
                disabled={loading}
                className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Save className="h-4 w-4 mr-2" />
                {loading ? '保存中...' : '保存车辆信息'}
              </button>
            </div>
          </div>
        </div>

        {/* 已保存的车辆 */}
        {savedVehicles.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">已保存的车辆</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedVehicles.map((vehicle) => (
                <div
                  key={vehicle.id}
                  onClick={() => loadVehicle(vehicle)}
                  className="p-4 border border-gray-200 rounded-md hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="font-medium text-gray-900">
                    {vehicle.brand} {vehicle.model}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    {vehicle.battery_capacity}Ah / {vehicle.voltage}V
                  </div>
                  <div className="text-sm text-gray-600">
                    {vehicle.power_consumption}Wh/km
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default VehicleSetup