<div align="center">

<img src="./frontend/public/logo.svg" width="84" height="84" alt="DroneLite Logo" />

<h1>DroneLite</h1>

<p><strong>Web ベース 3D ドローン仮想シミュレーション・実習プラットフォーム</strong></p>

<p>
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md">简体中文</a> ·
  <strong>日本語</strong>
</p>

<p>
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Three.js-r160-000000?style=flat-square&logo=three.js&logoColor=white" alt="Three.js r160" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Express-4-303030?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://dronelite.pages.dev/ja/"><img src="https://img.shields.io/badge/Website-dronelite.pages.dev-22d3ee?style=flat-square" alt="公式サイト" /></a>
  <a href="https://github.com/ilioner/DroneLite/releases/latest"><img src="https://img.shields.io/github/v/release/ilioner/DroneLite?style=flat-square&color=22c55e" alt="Latest Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Non--Commercial-f59e0b?style=flat-square" alt="License: Non-Commercial" /></a>
</p>

<p>
  <a href="#デスクトップ版ダウンロード">ダウンロード</a> ·
  <a href="#機能モジュール">機能モジュール</a> ·
  <a href="#プレビュー">プレビュー</a> ·
  <a href="#アーキテクチャと技術スタック">技術スタック</a> ·
  <a href="#クイックスタート">クイックスタート</a> ·
  <a href="#バックエンド-api-と設定">API</a> ·
  <a href="#3d-アセットスクリプト">3D アセット</a> ·
  <a href="#ロードマップroadmap">Roadmap</a> ·
  <a href="#ライセンス">ライセンス</a>
</p>

<br />

<img src="./frontend/public/images/bays/home.jpg" width="90%" alt="DroneLite 3D ハンガーと Quad X 教育用機体" />

</div>

<br />

> **開いてすぐ使える**：トップページには 3D ハンガー展示と 3×3 ラボグリッドを備え、**5 つのコア実習モジュール**、農薬散布・測量・ドローンサッカーの **3 つの産業応用シナリオ**、さらに **2,655 問収録の CAAC 学科試験問題集・CBT 模擬試験モジュール（`/exam`）** を利用できます。

---

## 機能モジュール

### コア実習モジュール

| モジュール | ルート | 主な内容 |
| :--- | :--- | :--- |
| **構造理解** | `/structure` | クアッドコプター `Quad X` の 3D 分解表示とシステム階層理解（構造 / 動力 / 制御 / 電源） |
| **回路配線** | `/circuit` | `React Flow` によるポート単位の配線操作、給電分配、信号経路チェック |
| **組立実習** | `/assembly` | `dnd-kit` による 8 ステップ標準工程の組立、ステーション照合、品質検査フィードバック |
| **故障診断** | `/fault` | 複数ドメインの故障ケース集、測定ポイント取得、根本原因推論の検証 |
| **飛行シミュレーション** | `/flight` | 飛行前安全点検、モーターアーム、離陸、ホバリング、姿勢制御、着陸トレーニング |

### 産業応用シナリオ（シナリオロビー `/scenarios`）

| シナリオ | ルート | 主な内容 |
| :--- | :--- | :--- |
| **農薬散布シミュレーション** | `/scenarios/crop-protection` | 農地散布ルート計画と精密散布幅シミュレーション |
| **ドローン測量** | `/scenarios/surveying` | オルソ画像（DOM）、5 方向斜め写真撮影、LiDAR 点群取得と GCP 精度レビュー |
| **ドローンサッカー** | `/scenarios/drone-football` | FIDA Class 40 (D-40) / FAI F9A-A 3D ネットケージ対戦、オフサイドおよびペナルティルール模擬 |

### CAAC 試験問題集・CBT 模擬試験（`/exam`）

中国の《無人運転航空機飛行管理暫定条例》（2024-01-01 施行）、`CCAR-92` および CAAC マルチローター操縦士試験要綱に基づき構成されたライトテーマの CBT 模擬試験画面です（進捗はブラウザローカルに保存）：

| 機能 | 内容 |
| :--- | :--- |
| **収録問題数（2,655 問）** | 学科・教官 **2,199 問** ＋ 独立した口述・総合問答プール **456 問**。旧規定参照の `77` 問はワンクリックで除外可能 |
| **4 種類の模試ブループリント** | 目視内（100 問 / 120 分 / 70 点合格）、目視外（100 問 / 120 分 / 80 点合格）、教官（40 問 / 各 2.5 点 / 60 分 / 80 点合格）、総合問答（10 問 / 20 分 / 7 点合格） |
| **学習マップと 3D 実習連携** | 5 段階の学習パスと 12 章の進捗・正答率管理。各段階から対応する 3D 実習ラボへ直接遷移 |
| **演習・復習機能** | 12 章 / 7 科目の順番・ランダム演習、全文検索、誤答ノート、お気に入り、成績票、解説表示、キーボード操作対応 |

> 整理・クレンジング済みの CAAC 学習資料（2,497 問）とオリジナルの 2024 年法規問題（158 問）で構成されています。公式の非公開問題集ではなく教育・自己学習用です（元資料ファイルはリポジトリに含まれていません）。

---

## プレビュー

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/structure.jpg" width="100%" alt="構造理解" /><br />
      <sub><b>構造理解</b> · <code>/structure</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/circuit.jpg" width="100%" alt="回路配線" /><br />
      <sub><b>回路配線</b> · <code>/circuit</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/assembly.jpg" width="100%" alt="組立実習" /><br />
      <sub><b>組立実習</b> · <code>/assembly</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/fault.jpg" width="100%" alt="故障診断" /><br />
      <sub><b>故障診断</b> · <code>/fault</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/flight_exam_field_preview.jpg" width="100%" alt="飛行シミュレーション" /><br />
      <sub><b>飛行シミュレーション</b> · <code>/flight</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/crop-protection.jpg" width="100%" alt="農薬散布シミュレーション" /><br />
      <sub><b>農薬散布</b> · <code>/scenarios/crop-protection</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/surveying.jpg" width="100%" alt="ドローン測量" /><br />
      <sub><b>ドローン測量</b> · <code>/scenarios/surveying</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/drone-football.jpg" width="100%" alt="ドローンサッカー" /><br />
      <sub><b>ドローンサッカー</b> · <code>/scenarios/drone-football</code></sub>
    </td>
  </tr>
</table>

---

## アーキテクチャと技術スタック

```mermaid
flowchart LR
  subgraph Assets["3D アセットパイプライン"]
    B["Blender Python\n(script/blender/)"] -->|".glb & プレビュー"| P["frontend/public/\nmodels/ & images/"]
  end
  subgraph FE["フロントエンド (React 18 + Vite 5)"]
    UI["実習ラボ / ロビー / CBT 試験\nThree.js · React Flow · dnd-kit"]
    SIM["シミュレーション & ルールエンジン\n(3 産業シナリオはフロント単独動作)"]
  end
  subgraph BE["軽量読み取り専用 API (Express 4)"]
    API["/api/dashboard · /api/experiments\n/api/modules/:key · /api/exam*"]
    DATA["静的コース & 問題集データ\n(backend/src/content/)"]
  end
  P --> UI
  UI <-->|"HTTP JSON (5 コア + 試験問題集)"| API
  DATA --> API
  UI --- SIM
```

| レイヤー | 主な技術 |
| :--- | :--- |
| **フロントエンド** | React 18、TypeScript、Vite 5、Three.js / `@react-three/fiber` / `@react-three/drei`、`React Flow`、`dnd-kit`、Emotion、`@tanstack/react-query`、Vitest |
| **バックエンド** | Express 4、TypeScript、Zod、Helmet、CORS、`express-rate-limit`、Vitest / Supertest |
| **3D アセットパイプライン** | Blender Python（ヘッドレススクリプトで `.glb` モデルおよびプレビュー画像を生成・精修） |

---

## ディレクトリ構成

```text
DroneLite/
├── backend/                  # Express 静的コースカタログ・試験問題集 API
├── frontend/                 # React + Vite + Three.js フロントエンド & 静的 3D モデル
│   ├── public/images/        # 3×3 ラボベイ・シナリオのプレビュー画像
│   ├── public/models/        # GLB 3D モデルアセット
│   └── src/                  # ページ、コンポーネント、シミュレーションエンジン、テスト
├── script/                   # 開発起動停止・静的 API 出力・Blender 生成スクリプト
│   ├── dev.mjs               # 統一プロセス管理コア（start/restart/stop/status）
│   ├── build-desktop-frontend.mjs # バックエンド出力・静的 API 生成・フロントビルド一括実行
│   ├── export-static-api.mjs # デスクトップ版オフライン用の読み取り専用 JSON 出力
│   ├── start-dev.*           # フロント・バック起動（.sh / .ps1 / .bat）
│   ├── restart-dev.*         # 再起動（.sh / .ps1 / .bat）
│   ├── stop-dev.*            # 管理対象プロセスの停止（.sh / .ps1 / .bat）
│   ├── status-dev.*          # 稼働状況・ヘルスチェック確認（.sh / .ps1 / .bat）
│   └── blender/              # Blender 3D モデル生成・精修スクリプト
├── src-tauri/                # Rust + Tauri v2 デスクトップアプリ本体・設定・アイコン
├── .github/workflows/
│   └── release.yml           # マルチプラットフォームインストーラー自動ビルド・Release ワークフロー
├── docs/
│   └── design-standards.md   # 各コアモジュールの設計標準リファレンス
├── LICENSE                   # 個人学習・非商用利用ライセンス
├── README.md                 # English Documentation (default)
├── README.zh-CN.md           # 简体中文说明
└── README.ja.md              # 日本語ドキュメント（現在）
```

---

## デスクトップ版ダウンロード

**Rust + Tauri v2** でビルドしたオフライン対応インストーラーを [GitHub Releases](https://github.com/ilioner/DroneLite/releases/latest) で配布しています。ローカルでの Node.js やバックエンドサーバー起動は不要です。

| プラットフォーム | アーキテクチャ | インストーラー（`v1.0.1`） | サイズ |
| :--- | :--- | :--- | ---: |
| **macOS** | Apple Silicon（M1–M4） | [DroneLite_1.0.1_aarch64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_aarch64.dmg) | 26.0 MB |
| **macOS** | Intel | [DroneLite_1.0.1_x64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64.dmg) | 25.9 MB |
| **Windows** | x64（NSIS・推奨） | [DroneLite_1.0.1_x64-setup.exe](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64-setup.exe) | 24.8 MB |
| **Windows** | x64（MSI） | [DroneLite_1.0.1_x64_en-US.msi](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64_en-US.msi) | 25.7 MB |
| **Linux** | x64（`.deb`） | [DroneLite_1.0.1_amd64.deb](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.deb) | 25.9 MB |
| **Linux** | x64（`.rpm`） | [DroneLite-1.0.1-1.x86_64.rpm](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite-1.0.1-1.x86_64.rpm) | 25.9 MB |
| **Linux** | x64（`.AppImage`） | [DroneLite_1.0.1_amd64.AppImage](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.AppImage) | 100.5 MB |

> **初回起動時の注意（未署名ビルド）**
> - **macOS**：Gatekeeper の警告が出る場合は、アプリを右クリック → **開く**、または `xattr -cr /Applications/DroneLite.app` を実行してください。
> - **Windows**：SmartScreen が表示された場合は、**詳細情報** → **実行** をクリックしてください。
> - **Linux**：`.deb` は `sudo dpkg -i DroneLite_1.0.1_amd64.deb`、`.rpm` は `sudo rpm -i DroneLite-1.0.1-1.x86_64.rpm`、`.AppImage` は `chmod +x DroneLite_1.0.1_amd64.AppImage` 後に実行してください。
>
> 最新版は [Releases](https://github.com/ilioner/DroneLite/releases/latest) から確認できます。`v*` タグを push すると `.github/workflows/release.yml` が全プラットフォーム向けに自動ビルド・公開します。

---

## 動作環境

- **Node.js 18+** および **npm**
- **Rust（`rustup`）**（任意：ローカルで `npx @tauri-apps/cli@2 build` を実行する場合のみ必要）
- **Blender**（任意：`.glb` 3D アセットを再生成・精修する場合のみ必要）

---

## クイックスタート

### ワンクリックスクリプト（推奨）

すべての開発スクリプトは `script/` に集約されており、macOS / Linux / Windows に対応しています。

**macOS / Linux：**

```bash
./script/start-dev.sh     # 初回起動：.env 準備、必要に応じ依存インストール、FE/BE 起動
./script/status-dev.sh    # プロセスおよびヘルスチェック状態の確認
./script/restart-dev.sh   # フロント・バックエンドの再起動
./script/stop-dev.sh      # スクリプト管理プロセスの停止
```

**Windows PowerShell（対応する `.bat` を直接ダブルクリックすることも可能）：**

```powershell
.\script\start-dev.ps1
.\script\status-dev.ps1
.\script\restart-dev.ps1
.\script\stop-dev.ps1
```

**追加オプション：**

```bash
./script/start-dev.sh --install   # npm install を強制再実行
node script/dev.mjs help          # 全コマンドのヘルプを表示
```

起動後のデフォルト URL：

| サービス | デフォルトアドレス / 出力先 |
| :--- | :--- |
| **フロントエンド** | `http://localhost:5173` |
| **バックエンド** | `http://localhost:3001` |
| **ログ / PID 記録** | `.run/`（`.gitignore` で除外済み） |

> Vite HMR と `tsx watch` によりソース変更は自動ホットリロードされるため、通常のコード修正時に手動再起動は不要です。

<details>
<summary><b>手動起動の手順（展開して表示）</b></summary>

```bash
# 1. バックエンド環境変数テンプレートをコピー
cp backend/.env.example backend/.env

# 2. バックエンドの依存関係インストールと起動
cd backend && npm install && npm run dev

# 3. 別ターミナルでフロントエンドの依存関係インストールと起動
cd frontend && npm install && npm run dev
```

</details>

---

## バックエンド API と設定

`backend/.env.example`（公開テンプレート変数のみ。ローカルの `backend/.env` は `.gitignore` で除外されているため、実環境設定はコミットしないでください）：

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

読み取り専用エンドポイント一覧：

| メソッド | パス | 説明 |
| :--- | :--- | :--- |
| `GET` | `/health` | サービスヘルスチェック |
| `GET` | `/ready` | サービスレディネスチェック |
| `GET` | `/api/dashboard` | コア実習モジュール一覧 |
| `GET` | `/api/experiments` | 実験リスト概要 |
| `GET` | `/api/modules/:key` | 指定モジュール詳細（`structure` / `circuit` / `assembly` / `fault` / `flight`） |
| `GET` | `/api/exam/summary` | 問題集サマリー（問題数、章構成、ブループリント、クレンジング統計。問題文は非同梱） |
| `GET` | `/api/exam` | 問題集取得・絞り込み検索（`bank`、`category`、`chapter`、`excludeLegacy=1`、`q` 対応） |

---

## 3D アセットスクリプト

`script/blender/` に 3D アセットの生成・精修スクリプトを収録しています：

| スクリプト | 用途 |
| :--- | :--- |
| `build_drone_soccer_arena.py` | ドローンサッカー FIDA D-40 アリーナおよびボール機 `.glb` とプレビュー画像を生成 |
| `build_flight_exam_field.py` | 飛行試験フィールド `.glb`、コライダーデータ、プレビュー画像を生成 |
| `refine_surveying_environment.py` | 測量フィールド `.glb` の植生・盛土ディテールを精修 |

実行例（`-- --inspect` を付けると `.gitignore` 対象の `outputs/` に出力）：

```bash
blender --background --python script/blender/build_drone_soccer_arena.py -- --inspect
```

> macOS で `blender` コマンドが正しく動作しない場合は、`/Applications/Blender.app/Contents/MacOS/Blender` を直接呼び出してください。

---

## 開発チェックとテスト

```bash
# フロントエンド
cd frontend
npm run type-check
npm run lint
npm run build
npm test -- --run

# バックエンド
cd backend
npm run type-check
npm run lint
npm run build
npm test -- --run
```

コードフォーマットは `npm run lint:fix` および `npm run format` を使用できます。

---

## ロードマップ（Roadmap）

現在のバージョンは「フロントエンド＋軽量読み取り専用バックエンド」構成を維持しており、バックエンドは 5 つのコア実習モジュール（`structure` / `circuit` / `assembly` / `fault` / `flight`）および試験問題集（`/exam`）向けに静的読み取り専用 API を提供しています。シナリオロビーと 3 つの産業シナリオはすでにフロントエンド単体で動作可能です。今後の計画は以下の通りです：

- **アーキテクチャとデプロイ**
  - 必要に応じてバックエンドを本格的な教育サービスへ拡張（永続化データベース、ユーザー・権限管理、実習履歴保存、課題配信、自動採点）；
  - 「静的フロントエンド配信」オプションも維持：軽量デモ向けに `backend/src/content/` の静的コースデータをビルド時に組み込み、サーバーレスな静的ホスティングに対応。
- **シミュレーションとシナリオ体験**
  - 飛行試験フィールドの物理衝突、境界制約、採点フィードバックの継続的な改善；
  - より精細な測量フィールド 3D アセット（`refine_surveying_environment.py`）の検証と切り替え；
  - ドローンサッカー AI 戦術、競技ルール細部、リプレイ体験の深化。
- **エンジニアリングと公開品質**
  - `backend/package.json` に残る未使用の旧依存パッケージの整理；
  - CI 自動チェック（`type-check` / `lint` / `build` / ユニットテスト）の追加；
  - 主要 3D インタラクションフローに対するブラウザ E2E 回帰テストの充実。

---

## 関連ドキュメント

- [docs/design-standards.md](./docs/design-standards.md)：`Quad X` 各実習モジュールの設計標準と技術選定根拠。

## ライセンス

本プロジェクトは [個人学習・非商用利用ライセンス](./LICENSE)（Copyright © 2026 ilioner, All Rights Reserved）の下で提供されています。著作権表示を保持することを条件に、個人学習・研究・非営利の教育利用が許可されます。書面による事前許可のない商用利用、転売、再配布、別ライセンスでの再公開は禁止されています。商用ライセンスについては GitHub Issues よりお問い合わせください。

## リンク

- [linux.do](https://linux.do/)
