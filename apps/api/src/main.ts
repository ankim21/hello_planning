import { config } from './config.js'; // first: checks the environment
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  // Checks request bodies and queries against the Zod schemas declared on
  // each controller method.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  serveWebApp(app);
  await app.listen(config.PORT);
}
/**
 * On a host that runs a single process (WEB_DIST set), the API also serves the
 * built web app: its files, and its one page for every other address that is
 * not /api, so a link like /sites/…/planning still opens after a reload.
 */
function serveWebApp(app: NestExpressApplication) {
  if (!config.WEB_DIST) return;
  const folder = resolve(config.WEB_DIST);
  const page = join(folder, 'index.html');
  if (!existsSync(page)) {
    throw new Error(`WEB_DIST is set but ${page} does not exist: build the web app first`);
  }
  app.useStaticAssets(folder);
  app.use((request: Request, response: Response, next: NextFunction) => {
    const forThePage =
      request.method === 'GET' && request.path !== '/api' && !request.path.startsWith('/api/');
    if (forThePage) response.sendFile(page);
    else next();
  });
}

await bootstrap();
