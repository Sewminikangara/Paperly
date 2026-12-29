import { Body, Controller, Get, Global, Module, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  publicSettingsSchema,
  settingsSchema,
  type SettingsUpdateInput,
  settingsUpdateSchema,
} from '@paperly/shared';
import { Endpoint } from '../../common/endpoint.js';
import { Ctx, type RequestContext } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { SettingsService } from './settings.service.js';

@ApiTags('Settings')
@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('settings/public')
  @Endpoint({
    summary: 'Settings that affect every visitor',
    access: 'public',
    response: publicSettingsSchema,
  })
  async publicSettings() {
    return { data: publicSettingsSchema.parse(await this.settings.get()) };
  }

  @Get('admin/settings')
  @Endpoint({ summary: 'Read settings', access: ['settings.manage'], response: settingsSchema })
  async read() {
    return { data: await this.settings.get() };
  }

  @Patch('admin/settings')
  @Endpoint({
    summary: 'Change settings',
    access: ['settings.manage'],
    body: settingsUpdateSchema,
    response: settingsSchema,
  })
  async update(
    @Body(zod(settingsUpdateSchema)) body: SettingsUpdateInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.settings.update(body, ctx) };
  }
}

@Global()
@Module({
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
