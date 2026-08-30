import express from 'express';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3000;
const CONFIG_PATH = path.join(process.cwd(), 'config.env');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(process.cwd(), 'public')));

function parseEnvFile(contents) {
  const lines = contents.split(/\r?\n/);
  const obj = {};
  for (const line of lines) {
    if (!line || line.trim().startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    obj[key] = value;
  }
  return obj;
}

function serializeEnv(obj) {
  const keys = ['VENUE_ID','DATE','EARLIEST','LATEST','PARTY_SIZE','PAYMENT_ID','AUTH_TOKEN'];
  let out = '';
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, k)) {
      out += `${k}=${obj[k]}\n`;
    }
  }
  return out;
}

app.get('/config', (req, res) => {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return res.json({});
    }
    const contents = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = parseEnvFile(contents);
    res.json(parsed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'failed to read config' });
  }
});

app.post('/config', (req, res) => {
  try {
    const body = req.body || {};
    const env = {
      VENUE_ID: body.VENUE_ID || '',
      DATE: body.DATE || '',
      EARLIEST: body.EARLIEST || '',
      LATEST: body.LATEST || '',
      PARTY_SIZE: body.PARTY_SIZE || '',
      PAYMENT_ID: body.PAYMENT_ID || '',
      AUTH_TOKEN: body.AUTH_TOKEN || '',
    };
    const serialized = serializeEnv(env);
    fs.writeFileSync(CONFIG_PATH, serialized, 'utf8');
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'failed to write config' });
  }
});

app.listen(PORT, () => {
  console.log(`Config UI running on http://localhost:${PORT}`);
});
