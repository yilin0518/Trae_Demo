import { useState, useEffect, useRef } from 'react'
import { Map, Navigation, MapPin, Route, Clock, Zap, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'

interface RouteInfo {
  distance: number
  duration: number
  polyline: string
  steps: Array<{
    instruction: string
    distance: number
    duration: number
  }>
  // 新增电量相关信息
  powerConsumption: number // 预计电量消耗 (kWh)
  batteryAfterTrip: number // 行程后剩余电量百分比
  isLowBattery: boolean // 是否电量不足
  recommendedChargingStations: Array<{
    name: string
    distance: number
    lat: number
    lng: number
  }>
}

interface ChargingStation {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  distance?: number
}

interface LocationOption {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  type: string
  distance?: number
}

// 电动自行车参数配置
const EBIKE_CONFIG = {
  batteryCapacity: 48, // 电池容量 (V)
  batteryAh: 20, // 电池安时数 (Ah)
  totalCapacity: 48 * 20 / 1000, // 总电池容量 (kWh) = 0.96kWh
  averageConsumption: 15, // 平均电耗 (Wh/km)
  maxRange: 60, // 最大续航里程 (km)
  currentBatteryLevel: 80 // 当前电量百分比
}

// 计算电量消耗
const calculatePowerConsumption = (distance: number, terrain: 'flat' | 'hilly' | 'mixed' = 'mixed'): {
  powerConsumption: number
  batteryAfterTrip: number
  isLowBattery: boolean
} => {
  // 根据地形调整电耗系数
  const terrainMultiplier = {
    flat: 1.0,      // 平地
    hilly: 1.4,     // 丘陵地形
    mixed: 1.2      // 混合地形
  }
  
  // 计算实际电耗 (Wh/km)
  const actualConsumption = EBIKE_CONFIG.averageConsumption * terrainMultiplier[terrain]
  
  // 计算总电量消耗 (Wh)
  const totalConsumption = distance * actualConsumption
  
  // 转换为kWh
  const powerConsumption = totalConsumption / 1000
  
  // 计算消耗的电量百分比
  const consumptionPercentage = (totalConsumption / (EBIKE_CONFIG.totalCapacity * 1000)) * 100
  
  // 计算行程后剩余电量
  const batteryAfterTrip = Math.max(0, EBIKE_CONFIG.currentBatteryLevel - consumptionPercentage)
  
  // 判断是否电量不足 (剩余电量低于20%或无法完成行程)
  const isLowBattery = batteryAfterTrip < 20 || consumptionPercentage > EBIKE_CONFIG.currentBatteryLevel
  
  return {
    powerConsumption,
    batteryAfterTrip,
    isLowBattery
  }
}

const MapPlanning = () => {
  const mapRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<any>(null)
  const [startPoint, setStartPoint] = useState<{lat: number, lng: number} | null>(null)
  const [endPoint, setEndPoint] = useState<{lat: number, lng: number} | null>(null)
  const [startPointName, setStartPointName] = useState<string>('')
  const [endPointName, setEndPointName] = useState<string>('')
  const [showPointIcons, setShowPointIcons] = useState<boolean>(true)
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null)
  const [chargingStations, setChargingStations] = useState<ChargingStation[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [currentBattery, setCurrentBattery] = useState(80)
  const [vehicleData, setVehicleData] = useState<any>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const [showLocationSelector, setShowLocationSelector] = useState(false)
  const [locationOptions, setLocationOptions] = useState<LocationOption[]>([])
  const [pendingLocation, setPendingLocation] = useState<{lat: number, lng: number, type: 'start' | 'end'} | null>(null)
  const [startMarker, setStartMarker] = useState<any>(null)
  const [endMarker, setEndMarker] = useState<any>(null)
  const [routePolyline, setRoutePolyline] = useState<any>(null) // 添加路线多边形状态

  // 使用 useRef 来存储最新的状态值，避免闭包问题
  const startPointRef = useRef<{lat: number, lng: number} | null>(null)
  const endPointRef = useRef<{lat: number, lng: number} | null>(null)

  // 同步状态到 ref
  useEffect(() => {
    startPointRef.current = startPoint
  }, [startPoint])

  useEffect(() => {
    endPointRef.current = endPoint
  }, [endPoint])

  // 上海地区充电站数据（模拟）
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

  useEffect(() => {
    // 加载车辆数据和当前电量
    const savedVehicle = localStorage.getItem('currentVehicle')
    const savedBattery = localStorage.getItem('currentBatteryLevel')
    
    if (savedVehicle) {
      setVehicleData(JSON.parse(savedVehicle))
    }
    if (savedBattery) {
      setCurrentBattery(Number(savedBattery))
    }

    // 初始化地图
    initMap()
  }, [])

  const initMap = () => {
    // 检查是否有高德地图API密钥
    const amapKey = import.meta.env.VITE_AMAP_WEB_API_KEY
    if (!amapKey || amapKey === 'your_amap_api_key_here') {
      setMapError('请配置高德地图API密钥')
      toast.error('请在环境变量中配置高德地图API密钥 (VITE_AMAP_WEB_API_KEY)')
      return
    }

    // 动态加载高德地图API
    if (!(window as any).AMap) {
      const script = document.createElement('script')
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${amapKey}&plugin=AMap.Driving,AMap.Geocoder`
      script.onload = () => {
        // 确保AMap对象完全加载后再创建地图
        setTimeout(() => {
          if ((window as any).AMap) {
            createMap()
          } else {
            toast.error('高德地图API加载失败，请检查API密钥是否正确')
          }
        }, 100)
      }
      script.onerror = () => {
        toast.error('高德地图API加载失败，请检查网络连接和API密钥')
      }
      document.head.appendChild(script)
    } else {
      createMap()
    }
  }

  const createMap = () => {
    if (!mapRef.current) return

    const AMap = (window as any).AMap
    
    // 检查AMap对象是否存在且包含Map构造函数
    if (!AMap || !AMap.Map) {
      toast.error('高德地图API未正确加载，请刷新页面重试')
      return
    }

    try {
      const mapInstance = new AMap.Map(mapRef.current, {
        zoom: 11,
        center: [121.4737, 31.2304], // 上海市中心
        mapStyle: 'amap://styles/normal'
      })

      // 添加地图点击事件
      mapInstance.on('click', async (e: any) => {
        const { lng, lat } = e.lnglat
        const isCtrlPressed = e.originEvent?.ctrlKey || e.originEvent?.metaKey
        
        // 使用 ref 获取最新的状态值
        const currentStartPoint = startPointRef.current
        const currentEndPoint = endPointRef.current
        
        // 添加调试日志
        console.log('地图点击事件:', {
          currentStartPoint,
          currentEndPoint,
          isCtrlPressed,
          clickPosition: { lat, lng }
        })
        
        // 确定当前应该设置什么点
        let targetType: 'start' | 'end' | 'none' = 'none'
        
        if (!currentStartPoint) {
          targetType = 'start'
          console.log('设置类型: start (没有起点)')
        } else if (!currentEndPoint) {
          targetType = 'end'
          console.log('设置类型: end (有起点，没有终点)')
        } else if (isCtrlPressed) {
          // 按住Ctrl键时，重新设置起点
          targetType = 'start'
          console.log('设置类型: start (Ctrl键重新设置起点)')
          toast.info('按住Ctrl键，将重新设置起点')
        } else {
          // 起点和终点都已设置，且没有按Ctrl键
          console.log('设置类型: none (起点和终点都已设置)')
          toast.info('起点和终点已设置。按住Ctrl键点击可重新设置起点，或点击"重置地图"按钮')
          return
        }
        
        // 设置待处理的位置
        setPendingLocation({ lat, lng, type: targetType })
        toast.loading('正在搜索附近地点...')
        
        try {
          const locations = await getLocationInfo(lat, lng)
          if (locations && locations.length > 0) {
            setLocationOptions(locations)
            setShowLocationSelector(true)
            toast.dismiss()
          } else {
            // 没有找到地点信息，直接设置坐标点
            toast.dismiss()
            await handleDirectLocationSet(mapInstance, { lat, lng }, targetType)
          }
        } catch (error) {
          console.error('获取地点信息失败:', error)
          toast.dismiss()
          // 降级处理：直接设置坐标点
          await handleDirectLocationSet(mapInstance, { lat, lng }, targetType)
        }
      })

      // 添加充电站标记
      shanghaiChargingStations.forEach(station => {
        addChargingStationMarker(mapInstance, station)
      })

      setMap(mapInstance)
    } catch (error) {
      console.error('创建地图失败:', error)
      toast.error('地图初始化失败，请检查API密钥配置')
    }
  }

  const createMarkerIcon = (color: string) => {
    const colorMap: { [key: string]: string } = {
      'green': '#10b981',
      'red': '#ef4444',
      'blue': '#3b82f6',
      'purple': '#8b5cf6'
    }
    
    const fillColor = colorMap[color] || '#6b7280'
    
    return 'data:image/svg+xml;base64,' + btoa(`
      <svg xmlns="http://www.w3.org/2000/svg" width="25" height="34" viewBox="0 0 25 34" fill="none">
        <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 21.9 12.5 34 12.5 34S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="${fillColor}"/>
        <circle cx="12.5" cy="12.5" r="6" fill="white"/>
        <circle cx="12.5" cy="12.5" r="3" fill="${fillColor}"/>
      </svg>
    `)
  }

  const addMarker = (mapInstance: any, position: {lat: number, lng: number}, title: string, color: string) => {
    const AMap = (window as any).AMap
    const marker = new AMap.Marker({
      position: [position.lng, position.lat],
      title,
      icon: new AMap.Icon({
        size: new AMap.Size(25, 34),
        image: createMarkerIcon(color),
        imageOffset: new AMap.Pixel(-12, -34)
      })
    })
    
    mapInstance.add(marker)
    return marker
  }

  const addChargingStationMarker = (mapInstance: any, station: ChargingStation) => {
    const AMap = (window as any).AMap
    const marker = new AMap.Marker({
      position: [station.lng, station.lat],
      title: station.name,
      icon: new AMap.Icon({
        size: new AMap.Size(20, 20),
        image: 'data:image/svg+xml;base64,' + btoa(`
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect width="7" height="12" x="2" y="6" rx="1"/>
            <path d="m12 6 4 6v6a1 1 0 0 1-1 1h-2"/>
            <circle cx="12" cy="10" r="3"/>
            <path d="m5 16 1.5-1.5"/>
            <path d="m11.5 12.5 1.5-1.5"/>
          </svg>
        `)
      })
    })

    // 添加信息窗口
    const infoWindow = new AMap.InfoWindow({
      content: `
        <div class="p-2">
          <h3 class="font-semibold text-sm">${station.name}</h3>
          <p class="text-xs text-gray-600">${station.address}</p>
        </div>
      `
    })

    marker.on('click', () => {
      infoWindow.open(mapInstance, marker.getPosition())
    })

    mapInstance.add(marker)
  }

  // 使用Web服务API进行逆地理编码和POI搜索
  const getLocationInfo = async (lat: number, lng: number): Promise<LocationOption[]> => {
    const webServiceKey = import.meta.env.VITE_AMAP_WEB_SERVICE_API_KEY
    if (!webServiceKey) {
      console.warn('Web服务API密钥未配置，使用前端API进行搜索')
      return await getLocationInfoFallback(lat, lng)
    }

    try {
      const locations: LocationOption[] = []
      
      // 1. 逆地理编码获取地址信息
      const regeoUrl = `https://restapi.amap.com/v3/geocode/regeo?key=${webServiceKey}&location=${lng},${lat}&radius=1000&extensions=all&batch=false&roadlevel=0`
      
      const regeoResponse = await fetch(regeoUrl)
      const regeoData = await regeoResponse.json()
      
      if (regeoData.status === '1' && regeoData.regeocode) {
        const regeocode = regeoData.regeocode
        
        // 添加格式化地址
        if (regeocode.formatted_address) {
          locations.push({
            id: 'formatted_address',
            name: '当前位置',
            address: regeocode.formatted_address,
            lat,
            lng,
            type: '地址',
            distance: 0
          })
        }
        
        // 添加附近的POI
        if (regeocode.pois && regeocode.pois.length > 0) {
          regeocode.pois.slice(0, 8).forEach((poi: any, index: number) => {
            const poiLocation = poi.location ? poi.location.split(',') : [lng, lat]
            locations.push({
              id: `poi_${index}`,
              name: poi.name,
              address: poi.address || regeocode.formatted_address,
              lat: parseFloat(poiLocation[1]),
              lng: parseFloat(poiLocation[0]),
              type: poi.type || 'POI',
              distance: poi.distance || 0
            })
          })
        }
      }
      
      // 2. 周边搜索获取更多POI
      const searchUrl = `https://restapi.amap.com/v3/place/around?key=${webServiceKey}&location=${lng},${lat}&radius=1000&types=&sortrule=distance&offset=10&page=1&extensions=all`
      
      const searchResponse = await fetch(searchUrl)
      const searchData = await searchResponse.json()
      
      if (searchData.status === '1' && searchData.pois) {
        searchData.pois.forEach((poi: any, index: number) => {
          // 避免重复添加
          const exists = locations.some(loc => loc.name === poi.name)
          if (!exists && index < 5) {
            const poiLocation = poi.location ? poi.location.split(',') : [lng, lat]
            locations.push({
              id: `search_poi_${index}`,
              name: poi.name,
              address: poi.address,
              lat: parseFloat(poiLocation[1]),
              lng: parseFloat(poiLocation[0]),
              type: poi.type || 'POI',
              distance: poi.distance || 0
            })
          }
        })
      }
      
      return locations
    } catch (error) {
      console.error('Web服务API搜索失败，使用前端API:', error)
      return await getLocationInfoFallback(lat, lng)
    }
  }

  // 前端API搜索（降级方案）
  const getLocationInfoFallback = async (lat: number, lng: number): Promise<LocationOption[]> => {
    const AMap = (window as any).AMap
    if (!AMap) return []

    return new Promise<LocationOption[]>((resolve) => {
      AMap.plugin('AMap.Geocoder', () => {
        const geocoder = new AMap.Geocoder({
          radius: 1000,
          extensions: 'all'
        })
        
        geocoder.getAddress([lng, lat], (status: string, result: any) => {
          if (status === 'complete' && result.regeocode) {
            const locations: LocationOption[] = []
            const regeocode = result.regeocode
            
            // 添加格式化地址
            if (regeocode.formattedAddress) {
              locations.push({
                id: 'formatted_address',
                name: '当前位置',
                address: regeocode.formattedAddress,
                lat,
                lng,
                type: '地址',
                distance: 0
              })
            }
            
            // 添加附近的POI
            if (regeocode.pois && regeocode.pois.length > 0) {
              regeocode.pois.slice(0, 8).forEach((poi: any, index: number) => {
                locations.push({
                  id: `poi_${index}`,
                  name: poi.name,
                  address: poi.address || regeocode.formattedAddress,
                  lat: poi.location ? poi.location.lat : lat,
                  lng: poi.location ? poi.location.lng : lng,
                  type: poi.type || 'POI',
                  distance: poi.distance || 0
                })
              })
            }
            
            resolve(locations)
          } else {
            resolve([])
          }
        })
      })
    })
  }

  // 直接设置位置（不通过地点选择器）
  const handleDirectLocationSet = async (mapInstance: any, position: {lat: number, lng: number}, type: 'start' | 'end') => {
    console.log('handleDirectLocationSet 调用:', { type, position })
    
    if (type === 'start') {
      console.log('设置起点:', position)
      // 清除之前的起点标记
      if (startMarker) {
        mapInstance.remove(startMarker)
      }
      
      setStartPoint(position)
      setStartPointName('坐标位置')
      
      if (mapInstance && showPointIcons) {
        const marker = addMarker(mapInstance, position, '起点', 'green')
        setStartMarker(marker)
      }
      
      // 如果重新设置起点，清除终点和路线
      if (endPointRef.current) {
        if (endMarker) {
          mapInstance.remove(endMarker)
          setEndMarker(null)
        }
        setEndPoint(null)
        setEndPointName('')
        setRouteInfo(null)
        mapInstance.clearMap()
        
        // 重新添加起点标记（如果显示图标）
        if (showPointIcons) {
          const marker = addMarker(mapInstance, position, '起点', 'green')
          setStartMarker(marker)
        }
        
        // 重新添加充电站标记
        shanghaiChargingStations.forEach(station => {
          addChargingStationMarker(mapInstance, station)
        })
      }
      
      toast.success('已设置起点')
    } else if (type === 'end') {
      console.log('设置终点:', position)
      // 清除之前的终点标记
      if (endMarker) {
        mapInstance.remove(endMarker)
      }
      
      setEndPoint(position)
      setEndPointName('坐标位置')
      
      if (mapInstance && showPointIcons) {
        const marker = addMarker(mapInstance, position, '终点', 'red')
        setEndMarker(marker)
      }
      
      // 使用 ref 中的最新起点值
      const currentStartPoint = startPointRef.current
      if (currentStartPoint) {
        console.log('开始规划路线，起点:', currentStartPoint, '终点:', position)
        toast.success('已设置终点，开始规划路线...')
        planRoute(currentStartPoint, position)
      } else {
        console.log('警告：设置终点时没有起点')
        toast.warning('请先设置起点')
      }
    }
    
    setPendingLocation(null)
  }

  // 处理地点选择
  const handleLocationSelect = (location: LocationOption) => {
    if (!pendingLocation) return
    
    const { type } = pendingLocation
    console.log('handleLocationSelect 调用:', { type, location })
    
    if (type === 'start') {
      console.log('通过选择器设置起点:', location.name)
      // 清除之前的起点标记
      if (startMarker) {
        map.remove(startMarker)
      }
      
      setStartPoint({ lat: location.lat, lng: location.lng })
      setStartPointName(location.name)
      
      // 如果重新设置起点，清除终点和路线
      if (endPointRef.current) {
        if (endMarker) {
          map.remove(endMarker)
          setEndMarker(null)
        }
        setEndPoint(null)
        setEndPointName('')
        setRouteInfo(null)
        map.clearMap()
        
        // 重新添加起点标记（如果显示图标）
        if (showPointIcons) {
          const marker = addMarker(map, { lat: location.lat, lng: location.lng }, location.name, 'green')
          setStartMarker(marker)
        }
        
        // 重新添加充电站标记
        shanghaiChargingStations.forEach(station => {
          addChargingStationMarker(map, station)
        })
      } else if (showPointIcons) {
        const marker = addMarker(map, { lat: location.lat, lng: location.lng }, location.name, 'green')
        setStartMarker(marker)
      }
      
      toast.success(`已设置起点：${location.name}`)
    } else if (type === 'end') {
      console.log('通过选择器设置终点:', location.name)
      // 清除之前的终点标记
      if (endMarker) {
        map.remove(endMarker)
      }
      
      setEndPoint({ lat: location.lat, lng: location.lng })
      setEndPointName(location.name)
      
      if (showPointIcons) {
        const marker = addMarker(map, { lat: location.lat, lng: location.lng }, location.name, 'red')
        setEndMarker(marker)
      }
      
      // 使用 ref 中的最新起点值
      const currentStartPoint = startPointRef.current
      if (currentStartPoint) {
        console.log('开始规划路线，起点:', currentStartPoint, '终点:', location)
        toast.success(`已设置终点：${location.name}，开始规划路线...`)
        planRoute(currentStartPoint, { lat: location.lat, lng: location.lng })
      } else {
        console.log('警告：设置终点时没有起点')
        toast.warning('请先设置起点')
      }
    }
    
    setShowLocationSelector(false)
    setPendingLocation(null)
    setLocationOptions([])
  }

  // 路线规划
  const planRoute = async (start: {lat: number, lng: number}, end: {lat: number, lng: number}) => {
    const webServiceKey = import.meta.env.VITE_AMAP_WEB_SERVICE_API_KEY
    const securityKey = import.meta.env.VITE_AMAP_WEB_SECURITY_API_KEY // 获取安全密钥
    
    if (!webServiceKey) {
      setMapError('Web服务API密钥未配置，请在.env文件中设置VITE_AMAP_WEB_SERVICE_API_KEY')
      return
    }

    setIsLoading(true)
    console.log('开始路线规划:', { start, end })

    try {
      // 构建请求URL，包含安全密钥
      let requestUrl = `https://restapi.amap.com/v3/direction/driving?` +
        `origin=${start.lng},${start.lat}&` +
        `destination=${end.lng},${end.lat}&` +
        `key=${webServiceKey}&` +
        `output=json&` +
        `extensions=all&` +
        `strategy=10` // 使用躲避拥堵，路程较短策略
      
      // 如果有安全密钥，添加到请求中
      if (securityKey) {
        requestUrl += `&jscode=${securityKey}`
      }
      
      const response = await fetch(requestUrl)
      const data = await response.json()
      console.log('Web服务API响应:', data)
      
      if (data.status === '1' && data.route && data.route.paths && data.route.paths.length > 0) {
        const path = data.route.paths[0]
        const distance = parseFloat(path.distance) / 1000 // 转换为公里
        const duration = parseFloat(path.duration) / 60 // 转换为分钟
        
        // 计算电量消耗
        const powerAnalysis = calculatePowerConsumption(distance, 'mixed')
        
        // 获取推荐充电站（如果电量不足）
        let recommendedChargingStations: Array<{name: string, distance: number, lat: number, lng: number}> = []
        if (powerAnalysis.isLowBattery) {
          // 计算路线中点，寻找附近充电站
          const midLat = (start.lat + end.lat) / 2
          const midLng = (start.lng + end.lng) / 2
          
          // 这里可以调用充电站搜索API，暂时使用模拟数据
          recommendedChargingStations = chargingStations
            .map(station => ({
              name: station.name,
              distance: calculateDistance(midLat, midLng, station.lat, station.lng),
              lat: station.lat,
              lng: station.lng
            }))
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 3) // 取最近的3个充电站
        }
        
        const routeData: RouteInfo = {
          distance,
          duration,
          polyline: path.polyline || '',
          steps: path.steps?.map((step: any) => ({
            instruction: step.instruction || '',
            distance: parseFloat(step.distance) || 0,
            duration: parseFloat(step.duration) || 0
          })) || [],
          powerConsumption: powerAnalysis.powerConsumption,
          batteryAfterTrip: powerAnalysis.batteryAfterTrip,
          isLowBattery: powerAnalysis.isLowBattery,
          recommendedChargingStations
        }
        
        setRouteInfo(routeData)
        
        // 绘制路线
        if (path.polyline) {
          drawPolylineRoute(path.polyline)
        }
        
        // 计算沿途充电站
        calculateNearbyChargingStations(start, end)
        
        // 显示成功消息，包含电量信息
        if (powerAnalysis.isLowBattery) {
          toast.warning(
            `⚠️ 电量警告！\n` +
            `路线：${distance.toFixed(1)}km，预计${Math.round(duration)}分钟\n` +
            `预计电耗：${(powerAnalysis.powerConsumption * 1000).toFixed(0)}Wh\n` +
            `行程后剩余电量：${powerAnalysis.batteryAfterTrip.toFixed(1)}%\n` +
            `建议先充电或选择沿途充电站！`,
            { duration: 8000 }
          )
        } else {
          toast.success(
            `✅ 路线规划完成！\n` +
            `距离：${distance.toFixed(1)}km，预计时间：${Math.round(duration)}分钟\n` +
            `预计电耗：${(powerAnalysis.powerConsumption * 1000).toFixed(0)}Wh\n` +
            `行程后剩余电量：${powerAnalysis.batteryAfterTrip.toFixed(1)}%`,
            { duration: 5000 }
          )
        }
      } else {
        console.error('Web服务API路线规划失败:', data)
        if (data.info && data.info.includes('INVALID_USER_SCODE')) {
          toast.error(
            '❌ API权限错误！\n' +
            '请确保您的Web服务API密钥已开通"路线规划"服务权限。\n' +
            '访问高德开放平台控制台进行配置。',
            { duration: 8000 }
          )
        } else {
          toast.error(`路线规划失败：${data.info || '未知错误'}`)
        }
      }
    } catch (error) {
      console.error('路线规划请求失败:', error)
      toast.error('路线规划请求失败，请检查网络连接')
    } finally {
      setIsLoading(false)
    }
  }

  // 处理API权限错误
  const handleApiPermissionError = () => {
    console.error('API权限错误: INVALID_USER_SCODE')
    toast.error(
      '路线规划服务未开通！请按以下步骤配置：\n' +
      '1. 访问高德开放平台控制台\n' +
      '2. 在应用管理中找到您的应用\n' +
      '3. 开通"路线规划"服务权限\n' +
      '4. 刷新页面重试',
      { duration: 8000 }
    )
    
    // 尝试使用Web服务API备用方案
     const start = { lat: startPoint?.lat || 0, lng: startPoint?.lng || 0 }
     const end = { lat: endPoint?.lat || 0, lng: endPoint?.lng || 0 }
    if (start.lat && start.lng && end.lat && end.lng) {
      setTimeout(() => {
        tryWebServiceRouting(start, end)
      }, 2000)
    }
  }

  // Web服务API备用路线规划方案
  const tryWebServiceRouting = async (start: {lat: number, lng: number}, end: {lat: number, lng: number}) => {
    const webServiceKey = import.meta.env.VITE_AMAP_WEB_SERVICE_API_KEY
    
    if (!webServiceKey) {
      console.error('Web服务API密钥未配置')
      return
    }
    
    try {
      console.log('尝试使用Web服务API进行路线规划...')
      setIsLoading(true)
      
      const response = await fetch(
        `https://restapi.amap.com/v3/direction/driving?` +
        `origin=${start.lng},${start.lat}&` +
        `destination=${end.lng},${end.lat}&` +
        `key=${webServiceKey}&` +
        `output=json&` +
        `extensions=all`
      )
      
      const data = await response.json()
      console.log('Web服务API响应:', data)
      
      if (data.status === '1' && data.route && data.route.paths && data.route.paths.length > 0) {
        const path = data.route.paths[0]
        
        // 计算电量消耗
        const distance = parseFloat(path.distance) / 1000 // 转换为公里
        const powerCalc = calculatePowerConsumption(distance)
        
        // 获取推荐充电站
        const recommendedStations = powerCalc.isLowBattery ? 
          shanghaiChargingStations.slice(0, 3).map(station => ({
            name: station.name,
            distance: calculateDistance(start.lat, start.lng, station.lat, station.lng),
            lat: station.lat,
            lng: station.lng
          })) : []

        const routeData: RouteInfo = {
          distance: distance,
          duration: parseFloat(path.duration) / 60, // 转换为分钟
          polyline: path.polyline || '',
          steps: path.steps?.map((step: any) => ({
            instruction: step.instruction || '',
            distance: parseFloat(step.distance) || 0,
            duration: parseFloat(step.duration) || 0
          })) || [],
          powerConsumption: powerCalc.powerConsumption,
          batteryAfterTrip: powerCalc.batteryAfterTrip,
          isLowBattery: powerCalc.isLowBattery,
          recommendedChargingStations: recommendedStations
        }
        
        setRouteInfo(routeData)
        
        // 绘制路线（使用polyline数据）
        if (path.polyline) {
          drawPolylineRoute(path.polyline)
        }
        
        // 计算沿途充电站
        calculateNearbyChargingStations(start, end)
        
        toast.success(
          `备用路线规划成功！距离：${routeData.distance.toFixed(1)}公里，预计时间：${Math.round(routeData.duration)}分钟\n` +
          '（使用Web服务API）',
          { duration: 5000 }
        )
      } else {
        console.error('Web服务API路线规划失败:', data)
        toast.error(`备用路线规划失败：${data.info || '未知错误'}`)
      }
    } catch (error) {
      console.error('Web服务API请求失败:', error)
      toast.error('备用路线规划请求失败，请检查网络连接')
    } finally {
      setIsLoading(false)
    }
  }

  // 绘制polyline格式的路线
  const drawPolylineRoute = (polylineStr: string) => {
    if (!map || !polylineStr) return
    
    const AMap = (window as any).AMap
    if (!AMap) return
    
    try {
      // 清除之前的路线
      if (routePolyline) {
        map.remove(routePolyline)
      }
      
      // 解码polyline字符串为坐标数组
      const path = AMap.GeometryUtil.decodePolyline(polylineStr)
      
      // 创建路线多边形
      const polyline = new AMap.Polyline({
        path: path,
        strokeColor: '#3b82f6', // 蓝色
        strokeWeight: 6,
        strokeOpacity: 0.8,
        strokeStyle: 'solid',
        strokeDasharray: [0, 0],
        lineJoin: 'round',
        lineCap: 'round',
        zIndex: 50
      })
      
      // 添加到地图
      map.add(polyline)
      setRoutePolyline(polyline)
      
      // 调整地图视野以包含整个路线
      map.setFitView([polyline], false, [20, 20, 20, 20])
      
      console.log('路线绘制成功')
    } catch (error) {
      console.error('绘制路线失败:', error)
    }
  }

  const calculateNearbyChargingStations = (start: {lat: number, lng: number}, end: {lat: number, lng: number}) => {
    // 计算路线中点
    const midLat = (start.lat + end.lat) / 2
    const midLng = (start.lng + end.lng) / 2
    
    // 计算每个充电站到路线的距离
    const stationsWithDistance = shanghaiChargingStations.map(station => {
      const distance = calculateDistance(midLat, midLng, station.lat, station.lng)
      return { ...station, distance }
    })
    
    // 按距离排序，取最近的5个
    const nearbyStations = stationsWithDistance
      .sort((a, b) => a.distance! - b.distance!)
      .slice(0, 5)
    
    setChargingStations(nearbyStations)
  }

  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371 // 地球半径（公里）
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLng = (lng2 - lng1) * Math.PI / 180
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
    return R * c
  }

  // 计算电量消耗（使用车辆数据）
  const calculateVehiclePowerConsumption = () => {
    if (!routeInfo || !vehicleData) return null
    
    const powerNeeded = routeInfo.distance * vehicleData.powerConsumption
    const totalEnergy = vehicleData.batteryCapacity * vehicleData.voltage
    const availableEnergy = totalEnergy * (currentBattery / 100)
    const energyAfterTrip = availableEnergy - powerNeeded
    const batteryAfterTrip = (energyAfterTrip / totalEnergy) * 100
    
    return {
      powerNeeded,
      availableEnergy,
      energyAfterTrip,
      batteryAfterTrip,
      canComplete: energyAfterTrip > 0
    }
  }

  const resetMap = () => {
    setStartPoint(null)
    setEndPoint(null)
    setStartPointName('')
    setEndPointName('')
    setRouteInfo(null)
    setChargingStations([])
    setStartMarker(null)
    setEndMarker(null)
    setRoutePolyline(null) // 清除路线多边形状态
    
    if (map) {
      map.clearMap()
      // 重新添加充电站标记
      shanghaiChargingStations.forEach(station => {
        addChargingStationMarker(map, station)
      })
    }
    
    toast.success('地图已重置')
  }

  // 切换图标显示
  const togglePointIcons = () => {
    const newShowState = !showPointIcons
    setShowPointIcons(newShowState)
    
    if (!map) return
    
    if (newShowState) {
      // 显示图标
      if (startPoint && !startMarker) {
        const marker = addMarker(map, startPoint, startPointName || '起点', 'green')
        setStartMarker(marker)
      }
      if (endPoint && !endMarker) {
        const marker = addMarker(map, endPoint, endPointName || '终点', 'red')
        setEndMarker(marker)
      }
      toast.success('已显示起点终点图标')
    } else {
      // 隐藏图标
      if (startMarker) {
        map.remove(startMarker)
        setStartMarker(null)
      }
      if (endMarker) {
        map.remove(endMarker)
        setEndMarker(null)
      }
      toast.success('已隐藏起点终点图标')
    }
  }

  const powerConsumption = calculateVehiclePowerConsumption()

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6">
      <div className="bg-white rounded-lg shadow-sm border p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 gap-3 sm:gap-0">
          <div className="flex items-center">
            <Map className="h-5 w-5 sm:h-6 sm:w-6 text-blue-600 mr-2" />
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">地图规划</h1>
          </div>
          <button
            onClick={resetMap}
            className="px-3 sm:px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors text-sm sm:text-base"
          >
            重置地图
          </button>
        </div>

        {/* 起点和终点信息显示区域 */}
        {(startPoint || endPoint) && (
          <div className="mb-4 sm:mb-6 bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-900 flex items-center">
                <Navigation className="h-5 w-5 text-blue-600 mr-2" />
                路线信息
              </h3>
              {/* 图标显示切换开关 */}
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">显示图标</span>
                <button
                  onClick={togglePointIcons}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    showPointIcons ? 'bg-blue-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      showPointIcons ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* 起点信息 */}
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">起</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900">
                    {startPoint ? (startPointName || '起点已设置') : '未设置起点'}
                  </div>
                  {startPoint && (
                    <>
                      {startPointName && startPointName !== '坐标位置' && (
                        <div className="text-xs text-gray-800 mt-1 font-medium">
                          {startPointName}
                        </div>
                      )}
                      <div className="text-xs text-gray-600 mt-1">
                        坐标: {startPoint.lat.toFixed(6)}, {startPoint.lng.toFixed(6)}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 终点信息 */}
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">终</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900">
                    {endPoint ? (endPointName || '终点已设置') : '未设置终点'}
                  </div>
                  {endPoint && (
                    <>
                      {endPointName && endPointName !== '坐标位置' && (
                        <div className="text-xs text-gray-800 mt-1 font-medium">
                          {endPointName}
                        </div>
                      )}
                      <div className="text-xs text-gray-600 mt-1">
                        坐标: {endPoint.lat.toFixed(6)}, {endPoint.lng.toFixed(6)}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
            
            {/* 手动路线规划按钮 */}
            {startPoint && endPoint && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    console.log('手动触发路线规划')
                    planRoute(startPoint, endPoint)
                  }}
                  disabled={isLoading}
                  className={`w-full px-4 py-2 rounded-md font-medium transition-colors ${
                    isLoading
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      正在规划路线...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <Route className="h-4 w-4 mr-2" />
                      开始路线规划
                    </div>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
          {/* 地图区域 */}
          <div className="xl:col-span-2">
            <div className="bg-gray-100 rounded-lg overflow-hidden" style={{ height: '400px', minHeight: '300px' }}>
              <div ref={mapRef} className="w-full h-full">
                {/* 地图错误或加载提示 */}
                {mapError ? (
                  <div className="flex items-center justify-center h-full bg-red-50">
                    <div className="text-center p-6">
                      <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-red-800 mb-2">地图配置错误</h3>
                      <p className="text-sm text-red-600 mb-4">{mapError}</p>
                      <div className="bg-red-100 border border-red-200 rounded-lg p-4 text-left">
                        <h4 className="font-semibold text-red-800 mb-2">配置步骤：</h4>
                        <ol className="text-sm text-red-700 space-y-1">
                          <li>1. 访问 <a href="https://lbs.amap.com/" target="_blank" rel="noopener noreferrer" className="underline">高德开放平台</a></li>
                          <li>2. 注册账号并创建应用</li>
                          <li>3. 申请 Web服务API 密钥</li>
                          <li>4. 在 .env 文件中设置 VITE_AMAP_WEB_API_KEY</li>
                          <li>5. 重启开发服务器</li>
                        </ol>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full bg-gray-100">
                    <div className="text-center p-4">
                      <Map className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400 mx-auto mb-3 sm:mb-4" />
                      <p className="text-sm sm:text-base text-gray-600 mb-2">正在加载高德地图...</p>
                      <p className="text-xs sm:text-sm text-gray-500">
                        请稍候，地图正在初始化
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-blue-900 mb-2 text-sm sm:text-base">操作指南</h3>
              <ul className="text-xs sm:text-sm text-blue-800 space-y-1">
                {!startPoint && <li>• 🟢 点击地图任意位置设置起点</li>}
                {startPoint && !endPoint && <li>• 🔴 再次点击地图设置终点</li>}
                {startPoint && endPoint && (
                  <>
                    <li>• ✅ 路线已规划完成</li>
                    <li>• 🔄 按住Ctrl键点击可重新设置起点</li>
                  </>
                )}
                <li>• 📍 点击地图时会搜索附近地点供选择</li>
                <li>• ⚡ 蓝色图标表示充电站位置</li>
                <li>• 🔄 点击"重置地图"可清除所有设置</li>
              </ul>
            </div>

            {/* API配置指南 */}
            <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <h3 className="font-semibold text-amber-900 mb-2 text-sm sm:text-base flex items-center">
                <AlertTriangle className="h-4 w-4 mr-2" />
                路线规划服务配置
              </h3>
              <div className="text-xs sm:text-sm text-amber-800 space-y-2">
                <p className="font-medium">如果遇到"INVALID_USER_SCODE"错误，请按以下步骤配置：</p>
                <ol className="space-y-1 ml-4">
                  <li>1. 访问 <a href="https://console.amap.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline hover:text-blue-800">高德开放平台控制台</a></li>
                  <li>2. 在"应用管理"中找到您的应用</li>
                  <li>3. 点击"服务平台"选项卡</li>
                  <li>4. 开通"Web服务API"下的"路线规划"服务</li>
                  <li>5. 确保API密钥有足够的调用配额</li>
                  <li>6. 刷新页面重试</li>
                </ol>
                <div className="mt-2 p-2 bg-amber-100 rounded border border-amber-300">
                  <p className="text-xs font-medium text-amber-900">💡 提示：</p>
                  <p className="text-xs text-amber-800">
                    系统会自动尝试使用Web服务API作为备用方案。
                    备用路线将以绿色显示。
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 信息面板 */}
          <div className="space-y-6">
            {/* 路线信息 */}
            {routeInfo && (
              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <Route className="h-5 w-5 text-blue-600 mr-2" />
                  路线信息
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">总距离:</span>
                    <span className="font-medium">{routeInfo.distance.toFixed(1)} km</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">预计时间:</span>
                    <span className="font-medium">{Math.round(routeInfo.duration)} 分钟</span>
                  </div>
                </div>
              </div>
            )}

            {/* 电量消耗分析 */}
            {routeInfo && (
              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <Zap className="h-5 w-5 text-green-600 mr-2" />
                  电量分析
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">当前电量:</span>
                    <span className="font-medium">{EBIKE_CONFIG.currentBatteryLevel}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">预计电耗:</span>
                    <span className="font-medium">{(routeInfo.powerConsumption * 1000).toFixed(0)} Wh</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">行程后电量:</span>
                    <span className={`font-medium ${routeInfo.batteryAfterTrip >= 20 ? 'text-green-600' : 'text-red-600'}`}>
                      {routeInfo.batteryAfterTrip.toFixed(1)}%
                    </span>
                  </div>
                </div>
                
                {routeInfo.isLowBattery && (
                  <div className="mt-3 p-2 bg-red-50 rounded border border-red-200">
                    <div className="flex items-center text-red-700 text-sm">
                      <AlertTriangle className="h-4 w-4 mr-1" />
                      <span>电量不足，建议途中充电</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 推荐充电站（电量不足时显示） */}
            {routeInfo && routeInfo.isLowBattery && routeInfo.recommendedChargingStations.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h3 className="font-semibold text-red-900 mb-3 flex items-center">
                  <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
                  推荐充电站
                </h3>
                <div className="space-y-3">
                  {routeInfo.recommendedChargingStations.map((station, index) => (
                    <div key={index} className="border-b border-red-100 pb-2 last:border-b-0">
                      <div className="font-medium text-sm text-red-900">{station.name}</div>
                      <div className="text-xs text-red-700 mt-1">
                        距离起点约 {station.distance.toFixed(1)} km
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 附近充电站 */}
            {chargingStations.length > 0 && (
              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <MapPin className="h-5 w-5 text-purple-600 mr-2" />
                  附近充电站
                </h3>
                <div className="space-y-3">
                  {chargingStations.map(station => (
                    <div key={station.id} className="border-b border-gray-100 pb-2 last:border-b-0">
                      <div className="font-medium text-sm">{station.name}</div>
                      <div className="text-xs text-gray-600">{station.address}</div>
                      {station.distance && (
                        <div className="text-xs text-blue-600 mt-1">
                          距离路线约 {station.distance.toFixed(1)} km
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 操作按钮 */}
            {routeInfo && (
              <div className="space-y-3">
                <button
                  onClick={() => {
                    // 保存路线信息到本地存储
                    const routeData = {
                      ...routeInfo,
                      startPoint,
                      endPoint,
                      powerConsumption: {
                        powerNeeded: routeInfo.powerConsumption * 1000, // 转换为Wh
                        availableEnergy: EBIKE_CONFIG.totalCapacity * 1000 * (EBIKE_CONFIG.currentBatteryLevel / 100),
                        energyAfterTrip: EBIKE_CONFIG.totalCapacity * 1000 * (routeInfo.batteryAfterTrip / 100),
                        batteryAfterTrip: routeInfo.batteryAfterTrip,
                        canComplete: !routeInfo.isLowBattery
                      }
                    }
                    localStorage.setItem('currentRoute', JSON.stringify(routeData))
                    toast.success('路线信息已保存')
                    // 跳转到模拟结果页面
                    window.location.href = '/simulation-result'
                  }}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  查看模拟结果
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 地点选择器 */}
        {showLocationSelector && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-md w-full max-h-96 overflow-hidden">
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">
                    选择{pendingLocation?.type === 'start' ? '起点' : '终点'}位置
                  </h3>
                  <button
                    onClick={() => {
                      setShowLocationSelector(false)
                      setPendingLocation(null)
                      setLocationOptions([])
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  请选择一个具体的地点作为{pendingLocation?.type === 'start' ? '起点' : '终点'}
                </p>
              </div>
              
              <div className="max-h-80 overflow-y-auto">
                {locationOptions.length > 0 ? (
                  <div className="divide-y divide-gray-100">
                    {locationOptions.map((location) => (
                      <button
                        key={location.id}
                        onClick={() => handleLocationSelect(location)}
                        className="w-full p-4 text-left hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start">
                          <MapPin className="h-5 w-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-gray-900 truncate">
                              {location.name}
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              {location.address}
                            </div>
                            <div className="flex items-center mt-2 text-xs text-gray-500">
                              <span className="bg-gray-100 px-2 py-1 rounded">
                                {location.type}
                              </span>
                              {location.distance !== undefined && location.distance > 0 && (
                                <span className="ml-2">
                                  距离 {location.distance}m
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-gray-500">
                    <MapPin className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <p className="mb-2">未找到附近的地点信息</p>
                    <p className="text-xs text-gray-400 mb-4">
                      您可以直接使用点击的坐标位置
                    </p>
                    {pendingLocation && (
                      <div className="mb-4 p-3 bg-gray-100 rounded-lg text-left">
                        <div className="text-sm font-medium text-gray-700 mb-1">坐标位置</div>
                        <div className="text-xs text-gray-600">
                          纬度: {pendingLocation.lat.toFixed(6)}
                        </div>
                        <div className="text-xs text-gray-600">
                          经度: {pendingLocation.lng.toFixed(6)}
                        </div>
                      </div>
                    )}
                    <div className="flex space-x-2">
                      <button
                        onClick={() => {
                          setShowLocationSelector(false)
                          setPendingLocation(null)
                          setLocationOptions([])
                        }}
                        className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
                      >
                        取消
                      </button>
                      <button
                        onClick={() => {
                          if (pendingLocation) {
                            const { lat, lng, type } = pendingLocation
                            if (type === 'start') {
                              setStartPoint({ lat, lng })
                              if (map) {
                                // 清除之前的标记，重新添加
                                map.clearMap()
                                addMarker(map, { lat, lng }, '起点', 'green')
                                // 重新添加充电站标记
                                shanghaiChargingStations.forEach(station => {
                                  addChargingStationMarker(map, station)
                                })
                              }
                              toast.success('已设置起点')
                            } else {
                              setEndPoint({ lat, lng })
                              if (map && startPoint) {
                                addMarker(map, { lat, lng }, '终点', 'red')
                                toast.success('已设置终点，开始规划路线...')
                                planRoute(startPoint, { lat, lng })
                              }
                            }
                          }
                          setShowLocationSelector(false)
                          setPendingLocation(null)
                          setLocationOptions([])
                        }}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                      >
                        使用此位置
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 flex items-center">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mr-3"></div>
              <span>正在规划路线...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default MapPlanning