import type { Icon } from '@phosphor-icons/react';
import { AirplaneTilt, Circuitry, GameController, House, MagnifyingGlass, Package, Wrench } from '@phosphor-icons/react';

export interface ModuleNavItem {
  key: string;
  label: string;
  path: string;
  icon: Icon;
  description: string;
  group: 'training';
}

export const homeNavItem: ModuleNavItem = {
  key: 'home',
  label: '实训中心',
  path: '/',
  icon: House,
  description: '选择模块并开始训练。',
  group: 'training',
};

export const scenarioNavItem: ModuleNavItem = {
  key: 'scenarios',
  label: '场景模拟',
  path: '/scenarios',
  icon: GameController,
  description: '进入植保、测绘与无人机足球场景。',
  group: 'training',
};

export const moduleNavItems: ModuleNavItem[] = [
  {
    key: 'structure',
    label: '结构认知',
    path: '/structure',
    icon: Package,
    description: '拆解无人机系统层级和核心部件。',
    group: 'training',
  },
  {
    key: 'circuit',
    label: '电路连接',
    path: '/circuit',
    icon: Circuitry,
    description: '完成供电、信号与安全链路检查。',
    group: 'training',
  },
  {
    key: 'assembly',
    label: '装配实训',
    path: '/assembly',
    icon: Wrench,
    description: '按工艺顺序完成安装与质检。',
    group: 'training',
  },
  {
    key: 'fault',
    label: '故障诊断',
    path: '/fault',
    icon: MagnifyingGlass,
    description: '基于症状和测量值定位问题。',
    group: 'training',
  },
  {
    key: 'flight',
    label: '飞行仿真',
    path: '/flight',
    icon: AirplaneTilt,
    description: '进行解锁、悬停和姿态训练。',
    group: 'training',
  },
];

export const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/': { title: '实训中心', subtitle: '选择模块并进入三维仿真实训' },
  '/structure': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/components': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/circuit': { title: '电路连接', subtitle: '供电链路与信号路径' },
  '/assembly': { title: '装配实训', subtitle: '标准流程与工艺检查' },
  '/fault': { title: '故障诊断', subtitle: '症状分析与排故验证' },
  '/flight': { title: '飞行仿真', subtitle: '姿态、动力与任务控制' },
  '/scenarios': { title: '场景模拟', subtitle: '进入应用场景并开始体验' },
  '/scenarios/crop-protection': { title: '植保模拟', subtitle: '农田喷洒与覆盖作业' },
  '/scenarios/surveying': { title: '无人机测绘', subtitle: '倾斜摄影、激光雷达与像控精度' },
  '/scenarios/drone-football': { title: '无人机足球', subtitle: 'FIDA D-40 三维网笼对抗' },
  '/exam': { title: '考证题库', subtitle: 'CAAC 执照理论与全真模考' },
};

export function getRouteMeta(pathname: string) {
  return routeTitles[pathname];
}

const trainingRoutePaths = new Set([
  '/structure',
  '/components',
  '/circuit',
  '/assembly',
  '/fault',
  '/flight',
  '/scenarios',
  '/scenarios/crop-protection',
  '/scenarios/surveying',
  '/scenarios/drone-football',
]);

const fullBleedLabPaths = new Set([
  '/structure',
  '/components',
  '/circuit',
  '/assembly',
  '/flight',
  '/scenarios/crop-protection',
  '/scenarios/surveying',
  '/scenarios/drone-football',
]);

const darkLabCanvasPaths = new Set([
  '/',
  '/scenarios',
  '/structure',
  '/components',
  '/circuit',
  '/assembly',
  '/flight',
  '/scenarios/crop-protection',
  '/scenarios/surveying',
  '/scenarios/drone-football',
]);

export const isTrainingRoute = (pathname: string) => trainingRoutePaths.has(pathname);

export const isFullBleedLabRoute = (pathname: string) => fullBleedLabPaths.has(pathname);

export const isDarkLabCanvasRoute = (pathname: string) => darkLabCanvasPaths.has(pathname);
