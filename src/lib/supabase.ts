import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// 数据库类型定义
export interface Vehicle {
  id: string
  user_id?: string
  brand: string
  model: string
  battery_capacity: number // 电池容量(Ah)
  voltage: number // 额定电压(V)
  power_consumption: number // 功率消耗(Wh/km)
  created_at: string
}

export interface TripRecord {
  id: string
  user_id?: string
  vehicle_id: string
  start_lat: number
  start_lng: number
  end_lat: number
  end_lng: number
  distance: number // 距离(km)
  initial_battery: number // 初始电量(%)
  final_battery: number // 最终电量(%)
  energy_consumed: number // 消耗电量(Wh)
  created_at: string
}

export interface ChargingStation {
  id: string
  name: string
  latitude: number
  longitude: number
  address: string
  station_type: string
  is_available: boolean
  created_at: string
}