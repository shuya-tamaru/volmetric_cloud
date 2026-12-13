import { chromium } from 'playwright'

export const launch = () =>
  chromium.launch({
    args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  })
