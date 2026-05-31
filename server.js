const express = require('express');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const PORT = 3001;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database(path.join(__dirname, 'silkroad.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dynasty TEXT NOT NULL,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    goods TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    buy_price REAL NOT NULL,
    sell_price REAL NOT NULL,
    profit REAL NOT NULL,
    risk_event TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS route_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dynasty TEXT NOT NULL,
    city_prosperity TEXT NOT NULL,
    market_prices TEXT NOT NULL,
    caravans TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS game_states (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dynasty TEXT NOT NULL,
    gold REAL NOT NULL,
    reputation REAL NOT NULL,
    turn INTEGER NOT NULL,
    city_states TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS historical_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dynasty TEXT NOT NULL,
    event_type TEXT NOT NULL,
    event_name TEXT NOT NULL,
    affected_cities TEXT,
    risk_multiplier REAL NOT NULL,
    turn INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const insertTrade = db.prepare(`
  INSERT INTO trades (dynasty, origin, destination, goods, quantity, buy_price, sell_price, profit, risk_event)
  VALUES (@dynasty, @origin, @destination, @goods, @quantity, @buyPrice, @sellPrice, @profit, @riskEvent)
`);

const insertSnapshot = db.prepare(`
  INSERT INTO route_snapshots (dynasty, city_prosperity, market_prices, caravans)
  VALUES (@dynasty, @cityProsperity, @marketPrices, @caravans)
`);

const insertGameState = db.prepare(`
  INSERT INTO game_states (dynasty, gold, reputation, turn, city_states)
  VALUES (@dynasty, @gold, @reputation, @turn, @cityStates)
`);

const insertHistoricalEvent = db.prepare(`
  INSERT INTO historical_events (dynasty, event_type, event_name, affected_cities, risk_multiplier, turn)
  VALUES (@dynasty, @eventType, @eventName, @affectedCities, @riskMultiplier, @turn)
`);

app.post('/api/trade', (req, res) => {
  try {
    const { dynasty, origin, destination, goods, quantity, buyPrice, sellPrice, profit, riskEvent } = req.body;
    const result = insertTrade.run({ dynasty, origin, destination, goods, quantity, buyPrice, sellPrice, profit, riskEvent: riskEvent || null });
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/trades', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const trades = db.prepare('SELECT * FROM trades ORDER BY created_at DESC LIMIT ?').all(limit);
  res.json(trades);
});

app.get('/api/trades/stats', (req, res) => {
  const stats = db.prepare(`
    SELECT dynasty, goods,
      COUNT(*) as total_trades,
      SUM(profit) as total_profit,
      AVG(profit) as avg_profit,
      SUM(quantity) as total_quantity
    FROM trades GROUP BY dynasty, goods
  `).all();
  res.json(stats);
});

app.post('/api/snapshot', (req, res) => {
  try {
    const { dynasty, cityProsperity, marketPrices, caravans } = req.body;
    const result = insertSnapshot.run({
      dynasty,
      cityProsperity: JSON.stringify(cityProsperity),
      marketPrices: JSON.stringify(marketPrices),
      caravans: JSON.stringify(caravans)
    });
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/snapshots', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const snapshots = db.prepare('SELECT * FROM route_snapshots ORDER BY created_at DESC LIMIT ?').all(limit);
  snapshots.forEach(s => {
    s.city_prosperity = JSON.parse(s.city_prosperity);
    s.market_prices = JSON.parse(s.market_prices);
    s.caravans = JSON.parse(s.caravans);
  });
  res.json(snapshots);
});

app.post('/api/gamestate', (req, res) => {
  try {
    const { dynasty, gold, reputation, turn, cityStates } = req.body;
    const result = insertGameState.run({
      dynasty, gold, reputation, turn,
      cityStates: JSON.stringify(cityStates)
    });
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/gamestate/latest', (req, res) => {
  const state = db.prepare('SELECT * FROM game_states ORDER BY created_at DESC LIMIT 1').get();
  if (state) {
    state.city_states = JSON.parse(state.city_states);
  }
  res.json(state || null);
});

app.delete('/api/trades', (req, res) => {
  db.prepare('DELETE FROM trades').run();
  res.json({ success: true });
});

app.delete('/api/gamestate', (req, res) => {
  db.prepare('DELETE FROM game_states').run();
  db.prepare('DELETE FROM route_snapshots').run();
  db.prepare('DELETE FROM historical_events').run();
  res.json({ success: true });
});

app.post('/api/event', (req, res) => {
  try {
    const { dynasty, eventType, eventName, affectedCities, riskMultiplier, turn } = req.body;
    const result = insertHistoricalEvent.run({
      dynasty, eventType, eventName,
      affectedCities: JSON.stringify(affectedCities || []),
      riskMultiplier, turn
    });
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/events', (req, res) => {
  const dynasty = req.query.dynasty;
  let query = 'SELECT * FROM historical_events';
  let params = [];
  if (dynasty) {
    query += ' WHERE dynasty = ?';
    params.push(dynasty);
  }
  query += ' ORDER BY created_at DESC LIMIT 50';
  const events = db.prepare(query).all(...params);
  events.forEach(e => {
    e.affected_cities = JSON.parse(e.affected_cities);
  });
  res.json(events);
});

app.get('/api/trades/flow', (req, res) => {
  const goods = req.query.goods;
  let query = `
    SELECT origin, destination, goods,
      COUNT(*) as trade_count,
      SUM(quantity) as total_quantity,
      SUM(profit) as total_profit,
      AVG(sell_price / buy_price) as avg_price_ratio
    FROM trades
  `;
  let params = [];
  if (goods) {
    query += ' WHERE goods = ?';
    params.push(goods);
  }
  query += ' GROUP BY origin, destination, goods ORDER BY trade_count DESC';
  const flows = db.prepare(query).all(...params);
  res.json(flows);
});

app.get('/api/analysis/risk', (req, res) => {
  const data = db.prepare(`
    SELECT 
      e.event_name,
      e.risk_multiplier,
      COUNT(t.id) as affected_trades,
      AVG(t.profit) as avg_profit
    FROM historical_events e
    LEFT JOIN trades t ON e.dynasty = t.dynasty 
      AND t.created_at >= e.created_at
      AND t.created_at < DATETIME(e.created_at, '+1 day')
    GROUP BY e.id
    ORDER BY e.created_at DESC
    LIMIT 20
  `).all();
  res.json(data);
});

app.get('/api/analysis/dynasty-compare', (req, res) => {
  const data = db.prepare(`
    SELECT 
      dynasty,
      COUNT(*) as total_trades,
      SUM(profit) as total_profit,
      AVG(profit) as avg_profit,
      SUM(quantity) as total_quantity,
      COUNT(DISTINCT goods) as goods_types
    FROM trades
    GROUP BY dynasty
    ORDER BY total_profit DESC
  `).all();
  res.json(data);
});

app.get('/api/analysis/goods-trend', (req, res) => {
  const goods = req.query.goods;
  let query = `
    SELECT 
      goods,
      DATE(created_at) as trade_date,
      COUNT(*) as trade_count,
      SUM(quantity) as total_quantity,
      SUM(profit) as total_profit,
      AVG(buy_price) as avg_buy_price,
      AVG(sell_price) as avg_sell_price
    FROM trades
  `;
  let params = [];
  if (goods) {
    query += ' WHERE goods = ?';
    params.push(goods);
  }
  query += ' GROUP BY goods, trade_date ORDER BY trade_date DESC, trade_count DESC LIMIT 100';
  const data = db.prepare(query).all(...params);
  res.json(data);
});

app.get('/api/analysis/city-ranking', (req, res) => {
  const type = req.query.type || 'profit';
  const limit = parseInt(req.query.limit) || 10;
  
  let orderBy = 'total_profit DESC';
  if (type === 'volume') orderBy = 'total_quantity DESC';
  if (type === 'count') orderBy = 'trade_count DESC';
  
  const originData = db.prepare(`
    SELECT origin as city, 'origin' as type,
      COUNT(*) as trade_count,
      SUM(quantity) as total_quantity,
      SUM(profit) as total_profit
    FROM trades GROUP BY origin
  `).all();
  
  const destData = db.prepare(`
    SELECT destination as city, 'destination' as type,
      COUNT(*) as trade_count,
      SUM(quantity) as total_quantity,
      SUM(profit) as total_profit
    FROM trades GROUP BY destination
  `).all();
  
  const combined = {};
  [...originData, ...destData].forEach(d => {
    if (!combined[d.city]) {
      combined[d.city] = { city: d.city, trade_count: 0, total_quantity: 0, total_profit: 0 };
    }
    combined[d.city].trade_count += d.trade_count;
    combined[d.city].total_quantity += d.total_quantity;
    combined[d.city].total_profit += d.total_profit;
  });
  
  const sorted = Object.values(combined).sort((a, b) => {
    if (type === 'volume') return b.total_quantity - a.total_quantity;
    if (type === 'count') return b.trade_count - a.trade_count;
    return b.total_profit - a.total_profit;
  });
  
  res.json(sorted.slice(0, limit));
});

app.get('/api/analysis/summary', (req, res) => {
  const summary = db.prepare(`
    SELECT 
      COUNT(*) as total_trades,
      SUM(profit) as total_profit,
      AVG(profit) as avg_profit,
      SUM(quantity) as total_quantity,
      COUNT(DISTINCT dynasty) as dynasties,
      COUNT(DISTINCT goods) as goods_types,
      COUNT(DISTINCT origin) as cities_used
    FROM trades
  `).get();
  
  const recentTrades = db.prepare(`
    SELECT * FROM trades ORDER BY created_at DESC LIMIT 5
  `).all();
  
  const topGoods = db.prepare(`
    SELECT goods, SUM(profit) as total_profit, COUNT(*) as count
    FROM trades GROUP BY goods ORDER BY total_profit DESC LIMIT 5
  `).all();
  
  res.json({
    overview: summary,
    recentTrades,
    topGoods
  });
});

app.get('/api/historical-events/dynasty/:dynasty', (req, res) => {
  const { dynasty } = req.params;
  const events = db.prepare(`
    SELECT * FROM historical_events 
    WHERE dynasty = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).all(dynasty);
  events.forEach(e => {
    e.affected_cities = JSON.parse(e.affected_cities);
  });
  res.json(events);
});

app.listen(PORT, () => {
  console.log(`丝绸之路贸易模拟服务器运行于 http://localhost:${PORT}`);
});
