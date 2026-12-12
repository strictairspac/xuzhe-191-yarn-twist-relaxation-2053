/**
 * 仅用于 node --test：Node 原生 TypeScript 加载器不补全扩展名，
 * 这里把相对路径的无扩展名导入解析到 .ts 文件；业务代码仍按 Vite 风格书写。
 * 用法：node --test --import ./scripts/ts-loader-hook.mjs scripts/verify.test.mts
 */
import { register } from 'node:module'

register('./ts-resolver.mjs', import.meta.url)
