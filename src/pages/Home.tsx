import { useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  Battery, 
  Settings, 
  Calculator, 
  Map, 
  BarChart3, 
  Zap, 
  MapPin, 
  Shield,
  ArrowRight,
  Play
} from 'lucide-react'

const Home = () => {
  const [isStarted, setIsStarted] = useState(false)

  const features = [
    {
      icon: Settings,
      title: '车辆设置',
      description: '配置您的电动自行车品牌、型号、电池参数等基础信息',
      link: '/vehicle-setup',
      color: 'bg-blue-500'
    },
    {
      icon: Calculator,
      title: '电量计算',
      description: '实时监控当前电量，计算可用电量和预估续航里程',
      link: '/battery-calculator',
      color: 'bg-green-500'
    },
    {
      icon: Map,
      title: '地图规划',
      description: '基于高德地图的上海地区路线规划和实际距离计算',
      link: '/map-planning',
      color: 'bg-purple-500'
    },
    {
      icon: BarChart3,
      title: '模拟结果',
      description: '查看电量消耗分析、预警提示和充电建议',
      link: '/simulation-result',
      color: 'bg-orange-500'
    }
  ]

  const highlights = [
    {
      icon: Zap,
      title: '精准计算',
      description: '基于真实电池参数和功率消耗进行精确计算'
    },
    {
      icon: MapPin,
      title: '实际路况',
      description: '集成高德地图API，基于真实道路距离规划'
    },
    {
      icon: Shield,
      title: '智能预警',
      description: '低电量预警和充电站推荐，确保出行安全'
    }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12 sm:pb-16">
        <div className="text-center mb-12 sm:mb-16">
          <div className="flex justify-center mb-4 sm:mb-6">
            <div className="relative">
              <Battery className="h-12 w-12 sm:h-16 sm:w-16 text-blue-600" />
              <Zap className="h-4 w-4 sm:h-6 sm:w-6 text-yellow-500 absolute -top-1 -right-1" />
            </div>
          </div>
          
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6 px-4">
            电动自行车
            <span className="text-blue-600 block sm:inline">电量测量</span>
            模拟器
          </h1>
          
          <p className="text-base sm:text-lg lg:text-xl text-gray-600 mb-6 sm:mb-8 max-w-3xl mx-auto px-4 leading-relaxed">
            专为上海地区设计的智能电动自行车电量管理系统，提供精准的电量计算、路线规划和充电站推荐服务
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4">
            <Link
              to="/vehicle-setup"
              className="inline-flex items-center justify-center px-6 sm:px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-lg text-sm sm:text-base"
              onClick={() => setIsStarted(true)}
            >
              <Play className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
              开始使用
            </Link>
            
            <button
              onClick={() => {
                document.getElementById('features')?.scrollIntoView({ 
                  behavior: 'smooth' 
                })
              }}
              className="inline-flex items-center justify-center px-6 sm:px-8 py-3 border-2 border-blue-600 text-blue-600 font-medium rounded-lg hover:bg-blue-50 transition-colors text-sm sm:text-base"
            >
              了解功能
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5 ml-2" />
            </button>
          </div>
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {highlights.map((highlight, index) => (
            <div key={index} className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-white rounded-full shadow-md">
                  <highlight.icon className="h-8 w-8 text-blue-600" />
                </div>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {highlight.title}
              </h3>
              <p className="text-gray-600">
                {highlight.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Features Section */}
      <div id="features" className="bg-white py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              核心功能
            </h2>
            <p className="text-lg text-gray-600">
              全方位的电动自行车电量管理解决方案
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Link
                key={index}
                to={feature.link}
                className="group bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-center mb-4">
                  <div className={`p-3 ${feature.color} rounded-lg`}>
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
                
                <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                  {feature.title}
                </h3>
                
                <p className="text-gray-600 text-sm leading-relaxed">
                  {feature.description}
                </p>
                
                <div className="flex items-center mt-4 text-blue-600 text-sm font-medium">
                  <span>了解更多</span>
                  <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Start Guide */}
      <div className="bg-gray-50 py-16">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              快速开始
            </h2>
            <p className="text-lg text-gray-600">
              只需四个简单步骤，即可开始使用电量测量模拟器
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: '设置车辆',
                description: '输入您的电动自行车基本信息和电池参数'
              },
              {
                step: '02',
                title: '检查电量',
                description: '设置当前电量百分比，查看可用电量分析'
              },
              {
                step: '03',
                title: '规划路线',
                description: '在地图上选择起点和终点，获取最优路线'
              },
              {
                step: '04',
                title: '查看结果',
                description: '分析电量消耗，获取充电建议和预警提示'
              }
            ].map((step, index) => (
              <div key={index} className="text-center">
                <div className="flex justify-center mb-4">
                  <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    {step.step}
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-gray-600 text-sm">
                  {step.description}
                </p>
              </div>
            ))}
          </div>

          <div className="text-center mt-12">
            <Link
              to="/vehicle-setup"
              className="inline-flex items-center px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-lg"
            >
              <Settings className="h-5 w-5 mr-2" />
              开始设置车辆
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-gray-900 text-white py-8">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <div className="flex justify-center items-center mb-4">
            <Battery className="h-6 w-6 text-blue-400 mr-2" />
            <span className="text-lg font-semibold">电动自行车电量测量模拟器</span>
          </div>
          <p className="text-gray-400 text-sm">
            专为上海地区电动自行车用户设计的智能电量管理系统
          </p>
        </div>
      </div>
    </div>
  )
}

export default Home