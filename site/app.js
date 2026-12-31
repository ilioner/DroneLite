const REPO = 'ilioner/DroneLite';
const FALLBACK_TAG = 'v1.0.1';

const htmlLang = (document.documentElement.lang || 'en').toLowerCase();
const activeLang = htmlLang.startsWith('zh') ? 'zh' : htmlLang.startsWith('ja') ? 'ja' : 'en';

const CTA_LABELS = {
  en: {
    'mac-arm': (tag) => `Download for macOS (${tag})`,
    'win-exe': (tag) => `Download for Windows (${tag})`,
    'linux-deb': (tag) => `Download for Linux (${tag})`,
  },
  zh: {
    'mac-arm': (tag) => `下载 macOS 版 (${tag})`,
    'win-exe': (tag) => `下载 Windows 版 (${tag})`,
    'linux-deb': (tag) => `下载 Linux 版 (${tag})`,
  },
  ja: {
    'mac-arm': (tag) => `macOS 版をダウンロード (${tag})`,
    'win-exe': (tag) => `Windows 版をダウンロード (${tag})`,
    'linux-deb': (tag) => `Linux 版をダウンロード (${tag})`,
  },
};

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

function applyHeroDownload(tag, assets) {
  const btn = document.getElementById('heroDownloadBtn');
  const txt = document.getElementById('heroDownloadText');
  if (!btn || !txt) return;
  const preferredKey = detectPreferredKey();
  const match = preferredKey ? assets.find((a) => a.key === preferredKey) : null;
  if (match && CTA_LABELS[activeLang]?.[preferredKey]) {
    btn.href = match.url;
    txt.textContent = CTA_LABELS[activeLang][preferredKey](tag);
  }
}

function renderReleaseRows(tag, assets) {
  const container = document.getElementById('releaseRows');
  const versionEl = document.getElementById('heroVersion');
  if (versionEl) versionEl.textContent = `${tag} · macOS · Windows · Linux`;
  if (!container || assets.length === 0) return;

  container.innerHTML = '';
  for (const item of assets) {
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

function readStaticAssetsFromDom() {
  const links = document.querySelectorAll('#releaseRows a.release-link');
  return Array.from(links)
    .map((el) => {
      const name = (el.textContent || '').replace(/\s*↓$/, '').trim();
      const meta = classifyAsset(name);
      return meta ? { ...meta, name, url: el.getAttribute('href') || '#download' } : null;
    })
    .filter(Boolean);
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
      renderReleaseRows(data.tag_name, mapped);
      applyHeroDownload(data.tag_name, mapped);
    }
  } catch {
    // keep SSR static release rows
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

function initFilmPlayer() {
  const frame = document.getElementById('filmFrame');
  const video = document.getElementById('promoVideo');
  const playBtn = document.getElementById('filmPlayBtn');
  if (!frame || !video || !playBtn) return;

  playBtn.addEventListener('click', () => {
    video.controls = true;
    frame.classList.add('is-playing');
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  });

  video.addEventListener('play', () => {
    video.controls = true;
    frame.classList.add('is-playing');
  });

  video.addEventListener('ended', () => {
    frame.classList.remove('is-playing');
  });
}

applyHeroDownload(FALLBACK_TAG, readStaticAssetsFromDom());
initMotion();
initFilmPlayer();
hydrateLatestRelease();
hydrateRepoMeta();
