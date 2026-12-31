const REPO = 'ilioner/DroneLite';
const FALLBACK_TAG = 'v1.0.1';

const I18N = {
  en: {
    'meta.title': 'DroneLite — 3D Drone Simulation, Wiring, Flight Training & CAAC Exam App',
    'meta.desc':
      'DroneLite is a free cross-platform desktop app for 3D drone structure disassembly, circuit wiring, assembly, fault diagnosis, flight simulation, crop protection, aerial surveying, drone soccer, and CAAC exam preparation (2,655 questions). Available for macOS, Windows, and Linux.',
    'nav.modules': 'Modules',
    'nav.scenarios': 'Scenarios',
    'nav.exam': 'Exam Bank',
    'nav.download': 'Download',
    'hero.lead':
      '3D drone structure, circuit wiring, assembly, fault diagnosis, flight simulation, and CAAC exam prep in one offline desktop app.',
    'hero.cta': 'Download Desktop App',
    'hero.github': 'View on GitHub ↗',
    'modules.title': 'Five Core Training Bays',
    'modules.sub': 'Structured end-to-end lab workflow built with Three.js and React Flow.',
    'bay.flight.title': 'Flight Simulation',
    'bay.flight.desc': 'Arming checks, hover lock, figure-eight course, collision boundaries, and multi-camera flight field.',
    'bay.structure.title': 'Structure',
    'bay.structure.desc': 'Exploded Quad X disassembly across frame, propulsion, control, and power subsystems.',
    'bay.circuit.title': 'Circuit Wiring',
    'bay.circuit.desc': 'Defaults to interactive 3D soldering bench with polarity validation, topology, and digital-twin modes.',
    'bay.assembly.title': 'Assembly',
    'bay.assembly.desc': 'Step-by-step installation order, animated screwdriver fastening, and wire harness routing.',
    'bay.fault.title': 'Fault Diagnosis',
    'bay.fault.desc': 'Measure test points with virtual probes, isolate root causes, and verify repairs.',
    'scenarios.title': 'Industry Scenarios',
    'scenarios.sub': 'Instant field simulations with zero assignment setup.',
    'scn.crop.title': 'Crop Protection',
    'scn.crop.desc': 'Swath spray coverage heatmap, T50 agricultural airframe, and resume-point SOP practice.',
    'scn.survey.title': 'Aerial Surveying',
    'scn.survey.desc': 'Oblique photogrammetry and LiDAR routes, RTK fixed status, GCP markers, and live elevation point cloud.',
    'scn.soccer.title': 'Drone Soccer',
    'scn.soccer.desc': '16×7×4.5m netted arena, 3v3 / 5v5 matches, offside clear rule, penalty timer, and four camera views.',
    'exam.title': 'CAAC Exam Bank & Mock CBT',
    'exam.desc':
      'Built-in offline study roadmap, chapter drills, timed mock exams, mistake notebook, and instant keyword lookup. Cleaned for self-testing; not an official closed bank.',
    'exam.m1': 'Questions',
    'exam.m2': 'Chapters',
    'exam.m3': 'Exam Blueprints',
    'exam.m4': 'Standalone Oral Q&A',
    'dl.title': 'Download DroneLite',
    'dl.sub': 'Built with Rust + Tauri v2. Runs fully offline with no local runtime setup.',
    'dl.col.platform': 'Platform',
    'dl.col.arch': 'Format / Arch',
    'dl.col.size': 'Size',
    'dl.col.file': 'Installer',
    'dl.notes.title': 'First-launch notes for unsigned builds',
    'dl.notes.mac': 'macOS: Right-click the app → Open, or run xattr -cr /Applications/DroneLite.app.',
    'dl.notes.win': 'Windows: If SmartScreen appears, click More info → Run anyway.',
    'dl.notes.linux': 'Linux: Use sudo dpkg -i *.deb, sudo rpm -i *.rpm, or chmod +x *.AppImage.',
    'dl.all': 'All releases on GitHub ↗',
    'footer.license': 'Non-Commercial Educational License © 2026 ilioner',
    'footer.friend': 'Friend: linux.do',
  },
  zh: {
    'meta.title': 'DroneLite — 三维无人机仿真、电路实训、飞行模拟与 CAAC 考证题库',
    'meta.desc':
      'DroneLite 是免费非商用的跨平台桌面端三维无人机实训平台，包含结构拆解、3D 电路接线、装配、排故、飞行仿真、植保/测绘/无人机足球场景及 2,655 题 CAAC 考证模考题库，支持 macOS、Windows 和 Linux。',
    'nav.modules': '实训模块',
    'nav.scenarios': '应用场景',
    'nav.exam': '考证题库',
    'nav.download': '下载安装',
    'hero.lead':
      '集三维结构拆解、3D 电路接线、装配实训、故障诊断、飞行仿真与 CAAC 考证模考于一体的离线桌面端实训平台。',
    'hero.cta': '下载桌面安装包',
    'hero.github': '访问 GitHub ↗',
    'modules.title': '五大核心实训舱',
    'modules.sub': '基于 Three.js 与 React Flow 构建的全流程三维教学闭环。',
    'bay.flight.title': '飞行仿真',
    'bay.flight.desc': '起飞前检查、悬停定高、八字航线、碰撞边界与多机位实操考场。',
    'bay.structure.title': '结构认知',
    'bay.structure.desc': '四轴 Quad X 爆炸拆解，覆盖机架、动力、飞控与供电四大系统。',
    'bay.circuit.title': '电路连接',
    'bay.circuit.desc': '默认进入 3D 电子工作台，支持极性校验、拓扑视图与仿真视图切换。',
    'bay.assembly.title': '装配实训',
    'bay.assembly.desc': '按标准工艺顺序完成紧固动画、线束排布与装调检验。',
    'bay.fault.title': '故障诊断',
    'bay.fault.desc': '使用虚拟表笔探测测点，逐级定位根因并验证修复结果。',
    'scenarios.title': '行业应用场景',
    'scenarios.sub': '开箱即用的三维演练场景，无需任务编排。',
    'scn.crop.title': '植保模拟',
    'scn.crop.desc': 'T50 植保机实时喷幅覆盖热图与断点续喷 SOP 演练。',
    'scn.survey.title': '无人机测绘',
    'scn.survey.desc': '倾斜摄影与激光雷达航线、RTK 固定解、像控点及实时高程点云。',
    'scn.soccer.title': '无人机足球',
    'scn.soccer.desc': '16×7×4.5m 网笼赛场、3v3 / 5v5 对抗、越位解除与四机位切换。',
    'exam.title': 'CAAC 考证题库与 CBT 模考',
    'exam.desc':
      '内置备考地图、分章刷题、限时全真模考、错题本与关键词秒搜。经多源清洗去重，仅供教学与自测，非官方封闭题库。',
    'exam.m1': '总题量',
    'exam.m2': '教材章节',
    'exam.m3': '模考卷型',
    'exam.m4': '独立综合问答',
    'dl.title': '下载 DroneLite 桌面端',
    'dl.sub': '基于 Rust + Tauri v2 构建，安装后双击离线运行。',
    'dl.col.platform': '平台',
    'dl.col.arch': '格式 / 架构',
    'dl.col.size': '体积',
    'dl.col.file': '安装包',
    'dl.notes.title': '未签名构建首次启动说明',
    'dl.notes.mac': 'macOS：右键应用 → 打开，或在终端执行 xattr -cr /Applications/DroneLite.app。',
    'dl.notes.win': 'Windows：如出现 SmartScreen 提示，点击“更多信息”→“仍要运行”。',
    'dl.notes.linux': 'Linux：使用 sudo dpkg -i *.deb、sudo rpm -i *.rpm 或 chmod +x *.AppImage 运行。',
    'dl.all': '查看全部 GitHub Releases ↗',
    'footer.license': '个人学习与非商业许可 © 2026 ilioner',
    'footer.friend': '友链：linux.do',
  },
  ja: {
    'meta.title': 'DroneLite — 3D ドローン仮想シミュレーション・回路配線・飛行実習・試験対策',
    'meta.desc':
      'DroneLite は 3D 機体分解、回路配線、組立、故障診断、飛行シミュレーション、農薬散布・測量・ドローンサッカー、CAAC 学科試験問題集（2,655 問）を備えたオフラインデスクトップアプリです。macOS / Windows / Linux 対応。',
    'nav.modules': '実習モジュール',
    'nav.scenarios': '応用シナリオ',
    'nav.exam': '試験対策',
    'nav.download': 'ダウンロード',
    'hero.lead':
      '3D 機体分解・回路配線・組立・故障診断・飛行シミュ・CAAC 学科試験対策を 1 つにまとめたオフラインデスクトップアプリ。',
    'hero.cta': 'デスクトップ版を入手',
    'hero.github': 'GitHub を開く ↗',
    'modules.title': '5 つのコア実習モジュール',
    'modules.sub': 'Three.js と React Flow による一貫した 3D 教育ワークフロー。',
    'bay.flight.title': '飛行シミュレーション',
    'bay.flight.desc': '離陸前点検、ホバリング維持、8 の字飛行、衝突判定、マルチカメラ試験場。',
    'bay.structure.title': '構造理解',
    'bay.structure.desc': 'Quad X 機体の分解表示でフレーム・動力・制御・電源系統を確認。',
    'bay.circuit.title': '回路配線',
    'bay.circuit.desc': '3D 作業台を標準表示。極性チェック、トポロジー、デジタルツインを切替可能。',
    'bay.assembly.title': '組立実習',
    'bay.assembly.desc': '標準手順に沿った締結アニメーションとハーネス配線・検査。',
    'bay.fault.title': '故障診断',
    'bay.fault.desc': '仮想プローブで各測定点を計測し、原因特定と復旧確認を実施。',
    'scenarios.title': '産業応用シナリオ',
    'scenarios.sub': '課題設定なしですぐに体験できる 3D フィールド演習。',
    'scn.crop.title': '農薬散布',
    'scn.crop.desc': 'T50 機体による散布幅ヒートマップと中断復帰 SOP 演習。',
    'scn.survey.title': 'ドローン測量',
    'scn.survey.desc': '傾斜撮影・LiDAR 経路、RTK 固定解、GCP マーカー、リアルタイム点群。',
    'scn.soccer.title': 'ドローンサッカー',
    'scn.soccer.desc': '16×7×4.5m ケージ、3v3 / 5v5 対戦、オフサイド解除、4 カメラ視点。',
    'exam.title': 'CAAC 試験問題集・CBT 模擬試験',
    'exam.desc':
      '学習マップ、章別演習、制限時間付き模擬試験、間違いノート、キーワード検索を内蔵。教育・自習用の整理問題集です。',
    'exam.m1': '収録問題数',
    'exam.m2': '章数',
    'exam.m3': '試験構成',
    'exam.m4': '口頭・総合問題',
    'dl.title': 'DroneLite をダウンロード',
    'dl.sub': 'Rust + Tauri v2 製。ローカル環境構築不要でオフライン動作。',
    'dl.col.platform': 'OS',
    'dl.col.arch': '形式 / アーキテクチャ',
    'dl.col.size': 'サイズ',
    'dl.col.file': 'インストーラー',
    'dl.notes.title': '未署名ビルド初回起動時の注意',
    'dl.notes.mac': 'macOS：右クリック → 開く、または xattr -cr /Applications/DroneLite.app を実行。',
    'dl.notes.win': 'Windows：SmartScreen 表示時は「詳細情報」→「実行」をクリック。',
    'dl.notes.linux': 'Linux：sudo dpkg -i *.deb、sudo rpm -i *.rpm、または chmod +x *.AppImage。',
    'dl.all': 'GitHub Releases 一覧 ↗',
    'footer.license': '個人学習・非商用ライセンス © 2026 ilioner',
    'footer.friend': 'リンク：linux.do',
  },
};

function makeFallbackAssets(tag) {
  const ver = tag.replace(/^v/, '');
  const base = `https://github.com/${REPO}/releases/download/${tag}`;
  return [
    { platform: 'macOS', arch: 'Apple Silicon (.dmg)', size: '26.1 MB', name: `DroneLite_${ver}_aarch64.dmg`, url: `${base}/DroneLite_${ver}_aarch64.dmg`, key: 'mac-arm' },
    { platform: 'macOS', arch: 'Intel (.dmg)', size: '25.9 MB', name: `DroneLite_${ver}_x64.dmg`, url: `${base}/DroneLite_${ver}_x64.dmg`, key: 'mac-x64' },
    { platform: 'Windows', arch: 'x64 NSIS (.exe)', size: '24.8 MB', name: `DroneLite_${ver}_x64-setup.exe`, url: `${base}/DroneLite_${ver}_x64-setup.exe`, key: 'win-exe' },
    { platform: 'Windows', arch: 'x64 (.msi)', size: '25.7 MB', name: `DroneLite_${ver}_x64_en-US.msi`, url: `${base}/DroneLite_${ver}_x64_en-US.msi`, key: 'win-msi' },
    { platform: 'Linux', arch: 'x64 (.deb)', size: '25.9 MB', name: `DroneLite_${ver}_amd64.deb`, url: `${base}/DroneLite_${ver}_amd64.deb`, key: 'linux-deb' },
    { platform: 'Linux', arch: 'x64 (.rpm)', size: '25.9 MB', name: `DroneLite-${ver}-1.x86_64.rpm`, url: `${base}/DroneLite-${ver}-1.x86_64.rpm`, key: 'linux-rpm' },
    { platform: 'Linux', arch: 'x64 (.AppImage)', size: '100.5 MB', name: `DroneLite_${ver}_amd64.AppImage`, url: `${base}/DroneLite_${ver}_amd64.AppImage`, key: 'linux-appimage' },
  ];
}

function classifyAsset(name) {
  if (name.endsWith('_aarch64.dmg')) return { platform: 'macOS', arch: 'Apple Silicon (.dmg)', key: 'mac-arm', order: 1 };
  if (name.endsWith('_x64.dmg')) return { platform: 'macOS', arch: 'Intel (.dmg)', key: 'mac-x64', order: 2 };
  if (name.endsWith('_x64-setup.exe')) return { platform: 'Windows', arch: 'x64 NSIS (.exe)', key: 'win-exe', order: 3 };
  if (name.endsWith('.msi')) return { platform: 'Windows', arch: 'x64 (.msi)', key: 'win-msi', order: 4 };
  if (name.endsWith('.deb')) return { platform: 'Linux', arch: 'x64 (.deb)', key: 'linux-deb', order: 5 };
  if (name.endsWith('.rpm')) return { platform: 'Linux', arch: 'x64 (.rpm)', key: 'linux-rpm', order: 6 };
  if (name.endsWith('.AppImage')) return { platform: 'Linux', arch: 'x64 (.AppImage)', key: 'linux-appimage', order: 7 };
  return null;
}

function formatBytes(bytes) {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function detectPreferredKey() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('win')) return 'win-exe';
  if (ua.includes('mac')) return 'mac-arm';
  if (ua.includes('linux')) return 'linux-deb';
  return null;
}

let activeTag = FALLBACK_TAG;
let activeAssets = makeFallbackAssets(FALLBACK_TAG);
let activeLang = 'en';

function applyHeroDownload() {
  const btn = document.getElementById('heroDownloadBtn');
  const txt = document.getElementById('heroDownloadText');
  const preferredKey = detectPreferredKey();
  const match = preferredKey ? activeAssets.find((a) => a.key === preferredKey) : null;
  if (match && btn && txt) {
    btn.href = match.url;
    const labels = {
      en: { 'mac-arm': `Download for macOS (${activeTag})`, 'win-exe': `Download for Windows (${activeTag})`, 'linux-deb': `Download for Linux (${activeTag})` },
      zh: { 'mac-arm': `下载 macOS 版 (${activeTag})`, 'win-exe': `下载 Windows 版 (${activeTag})`, 'linux-deb': `下载 Linux 版 (${activeTag})` },
      ja: { 'mac-arm': `macOS 版をダウンロード (${activeTag})`, 'win-exe': `Windows 版をダウンロード (${activeTag})`, 'linux-deb': `Linux 版をダウンロード (${activeTag})` },
    };
    txt.textContent = labels[activeLang]?.[preferredKey] || I18N[activeLang]['hero.cta'];
  } else if (btn && txt) {
    btn.href = '#download';
    txt.textContent = I18N[activeLang]['hero.cta'];
  }
}

function renderReleaseRows() {
  const container = document.getElementById('releaseRows');
  const versionEl = document.getElementById('heroVersion');
  if (versionEl) versionEl.textContent = `${activeTag} · macOS · Windows · Linux`;
  if (!container) return;

  container.innerHTML = '';
  for (const item of activeAssets) {
    const row = document.createElement('div');
    row.className = 'release-row';
    row.setAttribute('role', 'row');

    const platform = document.createElement('span');
    platform.setAttribute('role', 'cell');
    platform.textContent = item.platform;

    const arch = document.createElement('span');
    arch.setAttribute('role', 'cell');
    arch.textContent = item.arch;

    const size = document.createElement('span');
    size.className = 'release-size';
    size.setAttribute('role', 'cell');
    size.textContent = item.size;

    const link = document.createElement('a');
    link.className = 'release-link';
    link.setAttribute('role', 'cell');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${item.name} ↓`;

    row.append(platform, arch, size, link);
    container.appendChild(row);
  }
}

function applyLanguage(lang) {
  if (!I18N[lang]) return;
  activeLang = lang;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  const dict = I18N[lang];

  if (dict['meta.title']) {
    document.title = dict['meta.title'];
  }
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl && dict['meta.desc']) {
    descEl.setAttribute('content', dict['meta.desc']);
  }

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) {
      el.textContent = dict[key];
    }
  });

  document.querySelectorAll('.lang-switch button').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-lang') === lang);
  });

  try {
    localStorage.setItem('dronelite_site_lang', lang);
  } catch {
    // ignore storage errors
  }

  applyHeroDownload();
}

function initLanguage() {
  let initial = 'en';
  try {
    const saved = localStorage.getItem('dronelite_site_lang');
    if (saved && I18N[saved]) {
      initial = saved;
    } else if (navigator.language.toLowerCase().startsWith('zh')) {
      initial = 'zh';
    } else if (navigator.language.toLowerCase().startsWith('ja')) {
      initial = 'ja';
    }
  } catch {
    // keep default
  }

  document.querySelectorAll('.lang-switch button').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.getAttribute('data-lang') || 'en'));
  });

  applyLanguage(initial);
}

function initMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveals = document.querySelectorAll('.reveal');

  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14 }
  );
  reveals.forEach((el) => observer.observe(el));

  const heroMedia = document.getElementById('heroMedia');
  if (heroMedia) {
    let ticking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          const y = Math.min(window.scrollY, 700);
          heroMedia.style.transform = `translate3d(0, ${y * 0.16}px, 0) scale(${1.02 + y * 0.00012})`;
          ticking = false;
        });
      },
      { passive: true }
    );
  }
}

async function hydrateLatestRelease() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.tag_name || !Array.isArray(data.assets)) return;

    const mapped = data.assets
      .map((asset) => {
        const meta = classifyAsset(asset.name);
        if (!meta) return null;
        return {
          ...meta,
          name: asset.name,
          size: formatBytes(asset.size),
          url: asset.browser_download_url,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.order - b.order);

    if (mapped.length > 0) {
      activeTag = data.tag_name;
      activeAssets = mapped;
      renderReleaseRows();
      applyHeroDownload();
    }
  } catch {
    // keep static fallback links
  }
}

async function hydrateRepoMeta() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return;
    const data = await res.json();
    const starsEl = document.getElementById('headerRepoStars');
    if (starsEl && typeof data?.stargazers_count === 'number') {
      const count = data.stargazers_count;
      starsEl.textContent = `★ ${count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count}`;
      starsEl.hidden = false;
    }
  } catch {
    // keep header clean when offline or rate-limited
  }
}

renderReleaseRows();
initLanguage();
initMotion();
hydrateLatestRelease();
hydrateRepoMeta();
