import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { Public } from './resources/auth/decorators/index.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @Public()
  getHealth(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
