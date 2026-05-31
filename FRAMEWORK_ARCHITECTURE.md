# 古代丝绸之路贸易模拟 - 历史模拟框架

## 🏛️ 架构设计

### 整体架构采用**模块化插件式架构**，将贸易、政治、地形三大系统统一到统一的历史模拟框架中。

```
┌─────────────────────────────────────────────────────────────────┐
│                    SilkRoadGame (Facade)                    │
├─────────────────────────────────────────────────────────┤
│  - Facade Pattern - 统一对外API                          │
└─────────────────────────────────────────────────────────┘
                           │
┌─────────────────────────────────────────────────────────────────┐
│              HistoricalFramework (Core)                  │
├─────────────────────────────────────────────────────────┤
│  EventBus     - 事件总线                              │
│  ModuleMgr  - 模块管理器                          │
│  GameState  - 全局状态管理                        │
└─────────────────────────────────────────────────────────┘
           │              │              │              │
    ┌──────┘      ┌──────┘      ┌──────┘      ┌──────┘
    ▼               ▼               ▼               ▼
┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
│ Trade   │   │Political│   │ Terrain │   │ Events  │
│ System  │   │ System  │   │ System  │   │ Engine  │
├─────────┤   ├─────────┤   ├─────────┤   ├─────────┤
│ 供需模型 │   │ 朝代系统│   │ 沙漠地形 │   │ 事件触发│
│ 定价引擎│   │ 战乱系统│   │ 水消耗 │   │ 效果应用│
│ 商队管理│   │ 外交关系│   │ 移动耗损│   │ 历史事件│
└─────────┘   └─────────┘   └─────────┘   └─────────┘
           │              │              │
           └──────────────┬───────────────┘
                          ▼
                  ┌──────────────────┐
                  │ Persistence  │
                  │   System   │
                  │ 数据持久化│
                  └──────────┘
```

## 📦 目录结构

```
framework/
├── core.js              # 核心框架
│   ├── EventBus         # 发布-订阅事件系统
│   ├── Module           # 模块基类
│   └── HistoricalFramework  # 框架主类
├── data.js              # 游戏数据定义
│   ├── DYNASTIES       # 朝代数据
│   ├── GOODS           # 商品数据
│   ├── CITIES          # 城市数据
│   ├── TERRAIN_ZONES   # 地形区域
│   ├── HISTORICAL_EVENTS # 历史事件
│   └── TRADE_ROUTES    # 贸易路线
├── systems/
│   ├── trade.js        # 贸易系统
│   ├── political.js    # 政治系统
│   ├── terrain.js      # 地形系统
│   ├── events.js       # 事件引擎
│   └── persistence.js # 持久化系统
└── index.js           # 框架入口 & Facade
```

## 🎯 核心框架 (Core)

### EventBus - 事件总线

采用**发布-订阅模式**，实现模块间解耦通信：

```javascript
// 订阅事件
game.on('trade:complete', (data) => {
  console.log('交易完成:', data.profit);
});

// 发布事件
game.emit('trade:complete', { profit: 1000 });
```

**核心事件列表**：

| 事件 | 说明 | 数据 |
|------|------|------|
| `framework:init:before` | 框架初始化前 | {} |
| `framework:init:after` | 框架初始化后 | {} |
| `framework:start` | 框架启动 | {} |
| `framework:stop` | 框架停止 | {} |
| `world:turn` | 回合结束 | { turn } |
| `market:updated` | 市场价格更新 | {} |
| `trade:complete` | 交易完成 | { caravan, profit, ... } |
| `caravan:created` | 商队创建 | { caravan } |
| `caravan:arrive` | 商队抵达 | { caravan } |
| `political:event_started` | 政治事件开始 | { event } |
| `political:event_ended` | 政治事件结束 | { event } |
| `event:war:started` | 战争开始 | { event } |
| `event:war:ended` | 战争结束 | { event } |
| `persistence:saved` | 数据保存 | { type, result } |

### Module - 模块基类

所有系统模块继承自 `Module` 基类：

```javascript
class MySystem extends Module {
  constructor(framework) {
    super('mySystem', framework);
  }
  
  init() { /* 初始化 */ }
  update(deltaTime) { /* 每帧更新 */ }
  dispose() { /* 清理资源 */ }
}
```

## 💰 贸易系统 (TradeSystem)

### 核心功能：

1. **供需定价引擎**
   - 产地价格 = 基础价 × 0.6（产地折扣）
   - 需求地价格 = 基础价 × 需求系数（1.5~2.0）
   - 繁荣度影响：繁荣度越高，价格越低

2. **朝代加成**
   - 每个朝代有特定商品加成
   - 例：唐朝 → 丝绸×1.1，香料×1.2，茶叶×1.3

3. **商队管理**
   - 贝塞尔曲线平滑移动
   - 实时位置计算

**API**：

```javascript
// 计算利润
game.calculateProfit('changan', 'rome', 'silk', 10);
// 返回: { buyPrice, sellPrice, waterCost, cost, revenue, profit }

// 派出商队
game.sendCaravan('changan', 'rome', 'silk', 10);
```

## 🏛️ 政治系统 (PoliticalSystem)

**核心功能**：

1. **朝代系统**
   - 5个历史朝代
   - 路线安全系数
   - 商品贸易加成

2. **战乱系统**
   - 10个历史事件
   - 风险乘数 ×1.4~2.2
   - 影响城市繁荣度

3. **事件调度**
   - 按回合随机触发
   - 持续2-5回合
   - 自动结束

**API**：

```javascript
// 选择朝代
game.selectDynasty('tang');

// 获取风险系数
game.political.getRiskModifier('changan', 'rome');

// 获取活跃战争
game.political.getActiveWars();
```

**历史事件模板**：

```javascript
{
  id: 'an_shi_rebellion',
name: '安史之乱',
type: 'war',
  dynasty: 'tang',
trigger: { turnInterval: [2, 5], probability: 0.8 },
effects: {
    riskMultiplier: 2.2,
    affectedCities: ['changan', 'luoyang', 'dunhuang'],
    prosperityMod: -15
  },
  duration: { min: 3, max: 5 }
}
```

## 🏜️ 地形系统 (TerrainSystem)

**核心功能**：

1. **沙漠区域**
   - 塔克拉玛干沙漠、中亚沙漠、波斯沙漠
   - 水消耗计算

2. **山地**
   - 天山山脉
   - 移动减速

3. **绿洲城市**
   - 敦煌绿洲城市减半

**水消耗算法**：

```javascript
水消耗 = Σ(途经沙漠点数) × 商品数量 × 2
```

**API**：

```javascript
// 计算水消耗
game.terrain.calculateWaterCost('changan', 'rome', 10);

// 获取地形信息
game.terrain.getTerrainInfo('dunhuang');

// 判断路线类型
game.terrain.getRouteType('changan', 'rome');
```

## ⚔️ 事件引擎 (EventEngine)

**核心功能**：

1. **事件队列**
   - 事件队列管理
   - 历史记录

2. **条件触发**
   - 概率触发
   - 条件触发

3. **效果应用**
   - 繁荣度增减
   - 声望增减
   - 金币奖励

## 💾 持久化系统 (PersistenceSystem)

**核心功能**：

1. **自动保存**
   - 交易数据
   - 快照
   - 游戏状态
   - 历史事件

2. **API接口**
   - 商品流向分析
   - 风险分析
   - 统计

**数据库表**：

| 表名 | 说明 |
|------|------|
| trades | 交易记录 |
| route_snapshots | 路线快照 |
| game_states | 游戏状态 |
| historical_events | 历史事件 |

**API**：

```javascript
// 商品流向
game.persistence.getTradeFlow();

// 风险分析
game.persistence.getRiskAnalysis();

// 交易统计
game.persistence.getTradeStats();
```

## 🎮 使用示例

```javascript
// 创建游戏实例
const game = new SilkRoadGame();

// 初始化
await game.init();

// 启动
game.start();

// 选择朝代
game.selectDynasty('tang');

// 计算利润
const profit = game.calculateProfit('changan', 'rome', 'silk', 10);

// 派出商队
game.sendCaravan('changan', 'rome', 'silk', 10);

// 下一回合
game.nextTurn();
```

## 📊 数据流

```
用户操作
    ↓
UI层 → SilkRoadGame (Facade)
    ↓
HistoricalFramework
    ↓
├─ TradeSystem
├─ PoliticalSystem
├─ TerrainSystem
├─ EventEngine
    ↓
EventBus (事件总线)
    ↓
PersistenceSystem → SQLite数据库
```

## 🔧 扩展指南

### 添加新系统：

```javascript
// 1. 继承 Module 基类
class MySystem extends Module {
  constructor(framework) {
    super('mySystem', framework);
  }
  init() { /* ... */ }
}

// 2. 在框架入口注册
class SilkRoadGame {
  constructor() {
    this.framework.registerModule(MySystem);
  }
}
```

### 添加新历史事件

在 `data.js` 的 `HISTORICAL_EVENTS` 中添加：

```javascript
{
  id: 'new_event',
  name: '事件名称',
  dynasty: 'tang',
  type: 'war' | 'diplomatic' | 'cultural',
  trigger: { turnInterval: [3, 7], probability: 0.6 },
  effects: {
    riskMultiplier: 1.5,
    affectedCities: ['city1', 'city2'],
    prosperityMod: -10
  },
  duration: { min: 2, max: 4 }
}
```

## ✅ 已实现功能

- ✅ 统一历史模拟框架
- ✅ 贸易系统
- ✅ 政治系统
- ✅ 地形系统
- ✅ 事件引擎
- ✅ 持久化系统
- ✅ 前后端分离架构
- ✅ 商品流向分析
- ✅ 风险分析API
- ✅ 沙漠水消耗
- ✅ 战乱风险系统
