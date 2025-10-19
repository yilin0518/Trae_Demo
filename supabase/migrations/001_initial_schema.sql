-- 创建用户表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建车辆表
CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    brand VARCHAR(50) NOT NULL,
    model VARCHAR(100) NOT NULL,
    battery_capacity FLOAT NOT NULL, -- 电池容量(Ah)
    voltage FLOAT NOT NULL, -- 额定电压(V)
    power_consumption FLOAT DEFAULT 15.0, -- 功率消耗(Wh/km)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建行程记录表
CREATE TABLE IF NOT EXISTS trip_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES vehicles(id) ON DELETE CASCADE,
    start_lat FLOAT NOT NULL,
    start_lng FLOAT NOT NULL,
    end_lat FLOAT NOT NULL,
    end_lng FLOAT NOT NULL,
    distance FLOAT NOT NULL, -- 距离(km)
    initial_battery FLOAT NOT NULL, -- 初始电量(%)
    final_battery FLOAT NOT NULL, -- 最终电量(%)
    energy_consumed FLOAT NOT NULL, -- 消耗电量(Wh)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建充电站表
CREATE TABLE IF NOT EXISTS charging_stations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    latitude FLOAT NOT NULL,
    longitude FLOAT NOT NULL,
    address VARCHAR(255),
    station_type VARCHAR(50) DEFAULT 'public',
    is_available BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_records_user_id ON trip_records(user_id);
CREATE INDEX IF NOT EXISTS idx_trip_records_created_at ON trip_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_charging_stations_location ON charging_stations(latitude, longitude);

-- 插入上海地区示例充电站数据
INSERT INTO charging_stations (name, latitude, longitude, address, station_type) VALUES
('人民广场充电站', 31.2304, 121.4737, '上海市黄浦区人民广场', 'public'),
('陆家嘴充电站', 31.2397, 121.4999, '上海市浦东新区陆家嘴', 'public'),
('虹桥机场充电站', 31.1979, 121.3364, '上海市闵行区虹桥机场', 'public'),
('外滩充电站', 31.2396, 121.4906, '上海市黄浦区外滩', 'public'),
('静安寺充电站', 31.2249, 121.4484, '上海市静安区静安寺', 'public'),
('徐家汇充电站', 31.1946, 121.4365, '上海市徐汇区徐家汇', 'public'),
('五角场充电站', 31.2990, 121.5129, '上海市杨浦区五角场', 'public'),
('中山公园充电站', 31.2231, 121.4226, '上海市长宁区中山公园', 'public'),
('世纪公园充电站', 31.2198, 121.5537, '上海市浦东新区世纪公园', 'public'),
('豫园充电站', 31.2276, 121.4920, '上海市黄浦区豫园', 'public')
ON CONFLICT DO NOTHING;

-- 为匿名用户授予基本读取权限
GRANT SELECT ON charging_stations TO anon;

-- 为认证用户授予完整权限
GRANT ALL PRIVILEGES ON users TO authenticated;
GRANT ALL PRIVILEGES ON vehicles TO authenticated;
GRANT ALL PRIVILEGES ON trip_records TO authenticated;
GRANT ALL PRIVILEGES ON charging_stations TO authenticated;