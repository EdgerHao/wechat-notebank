import http from 'http';
import { URL } from 'url';
import { archiveArticle } from './commands/fetch';
import { readConfig } from './lib/config';

interface RequestBody {
  url: string;
  outputPath?: string;
}

async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.writeHead(405);
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let body = '';
  req.on('data', (chunk) => {
    body += chunk.toString();
  });

  req.on('end', async () => {
    try {
      const data: RequestBody = JSON.parse(body);
      
      if (!data.url) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '缺少 url 参数' }));
        return;
      }

      try {
        new URL(data.url);
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '无效的 URL' }));
        return;
      }

      const config = await readConfig();
      const archivePath = data.outputPath || config?.archivePath;

      if (!archivePath) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '未找到配置文件，请先运行 wechat-notebank init，或指定 outputPath' }));
        return;
      }

      console.log(`📥 收到请求: ${data.url}`);
      const { filePath, meta } = await archiveArticle(data.url, archivePath);

      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        filePath,
        meta: {
          title: meta.title,
          author: meta.author,
          pubDate: meta.pubDate,
          wechatName: meta.wechatName,
          sourceUrl: meta.sourceUrl
        }
      }));

      console.log(`✅ 文章已保存: ${filePath}`);
    } catch (error) {
      console.error(`❌ 处理失败: ${error instanceof Error ? error.message : '未知错误'}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      }));
    }
  });
}

export function startServer(port: number = 3000) {
  const server = http.createServer(handleRequest);
  
  server.listen(port, () => {
    console.log(`🚀 wechat-notebank API 服务已启动`);
    console.log(`📍 服务地址: http://localhost:${port}`);
    console.log(`📡 接口: POST http://localhost:${port}/archive`);
    console.log(`\n示例请求:`);
    console.log(`curl -X POST http://localhost:${port}/archive \\`);
    console.log(`  -H "Content-Type: application/json" \\`);
    console.log(`  -d '{"url": "https://mp.weixin.qq.com/s/xxxxx"}'`);
  });

  return server;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const port = args[0] ? parseInt(args[0], 10) : 3000;
  startServer(port);
}