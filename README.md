# Video Auto Editor

> AI-powered video creation & publishing automation / AI動画自動生成＆投稿ツール

[![CI](https://github.com/toukanno/video-auto-editor-2/actions/workflows/ci.yml/badge.svg)](https://github.com/toukanno/video-auto-editor-2/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron)](https://www.electronjs.org/)

テーマを入力するだけで、**AI台本生成 → 画像生成 → 音声合成 → 動画レンダリング → YouTube投稿** までを自動化するデスクトップアプリです。

Enter a topic and automatically generate a full video — from AI script writing to YouTube upload.

## Features / 機能

| Feature | Description |
|---|---|
| 🤖 AI Script | OpenAI GPT-4o で台本を自動生成 |
| 🎬 Scene Planning | シーン構成を自動設計 |
| 🖼️ Image Generation | DALL-E 3 で各シーンの画像を生成 |
| 🔊 Voice Synthesis | OpenAI TTS でナレーション音声を生成 |
| 📝 Subtitles | 字幕ファイルを自動生成 |
| 🎥 Video Rendering | FFmpeg で動画を合成 |
| 📤 YouTube Upload | YouTube Data API で自動投稿 |
| 🔄 Workflow Engine | 全工程をパイプラインで一括実行 |

## Quick Start

```bash
git clone https://github.com/toukanno/video-auto-editor-2.git
cd video-auto-editor-2
npm ci --ignore-scripts
npm run dev
```

## Architecture / アーキテクチャ

```
app/
├── electron/              # Main process (Electron)
│   ├── main.js            #   Window creation, lifecycle
│   ├── preload.js         #   Context bridge (secure IPC)
│   └── ipc-handlers.js    #   IPC handler registration
├── modules/               # Backend modules
│   ├── ai-provider/       #   OpenAI API abstraction
│   ├── script-generator/  #   AI script generation
│   ├── scene-planner/     #   Scene decomposition
│   ├── image-generator/   #   DALL-E image generation
│   ├── voice-generator/   #   TTS voice synthesis
│   ├── subtitle-generator/#   Subtitle file creation
│   ├── video-generator/   #   FFmpeg video rendering
│   ├── youtube-publisher/ #   YouTube Data API upload
│   ├── workflow-engine/   #   Pipeline orchestration
│   └── data-layer/        #   SQLite DB, storage, logging
├── renderer/              # Frontend (React 18)
│   ├── App.jsx
│   └── components/
│       ├── ProjectForm.jsx
│       ├── ProjectList.jsx
│       ├── ScriptEditor.jsx
│       ├── SceneList.jsx
│       ├── VideoPreview.jsx
│       ├── YouTubeUpload.jsx
│       ├── WorkflowPanel.jsx
│       ├── SettingsPanel.jsx
│       └── LogPanel.jsx
├── config/                # App configuration
└── storage/               # Local data (gitignored)
```

## Installation / インストール

### 必要なもの

- **OS**: macOS 13 以降、または 64bit 版の Windows 10 / 11（Electron 45 の対応範囲）
- **Node.js** 22.12 以降
- **FFmpeg** (動画レンダリングに必要)
- **OpenAI API Key**

### セットアップ

```bash
git clone https://github.com/toukanno/video-auto-editor-2.git
cd video-auto-editor-2
npm ci --ignore-scripts
cp .env.example .env
```

SQLite の同梱バイナリを使うため、依存のインストール時にライフサイクルスクリプトを実行しません。

`.env` を編集:

```
OPENAI_API_KEY=sk-your-key-here
YOUTUBE_CLIENT_ID=your-google-client-id
YOUTUBE_CLIENT_SECRET=your-google-client-secret
```

### 起動

```bash
# 開発モード（Hot reload）
npm run dev

# 配布用パッケージを生成
npm run build
```

配布用のアプリは `dist/` に生成される実行ファイルから起動します。

## Macで手持ちの素材からMP4を作る

1. Node.js 22.12以降を用意し、Homebrewで `brew install ffmpeg-full` を実行します。
   FFmpegはlibassによる字幕焼き込みとlibx264によるH.264書き出しに対応している必要があります。
   PATHに含まれない場合は `FFMPEG_PATH` に実行ファイルの絶対パスを設定してください。
2. `npm ci --ignore-scripts` → `npm start` で起動します（SQLite は同梱バイナリを使うため、再ビルドは不要です）。
   macOSの日本語音声「Kyoko」が必要です。
3. サイドバーの「素材からMP4」でPNG・JPEG・WebP・MOV・MP4・M4Vを選び、
   矢印で順番を指定します。
4. 字幕1枚につき1行の台本を入力し、30〜60秒の長さを指定して保存します。

素材を均等な長さで配置します。長い動画はカットし、短い動画は最後のフレームを保持します。
元素材の音声を消音し、台本のナレーションと焼き込み字幕を同期させ、
1280×720のH.264/AAC MP4を書き出します。この操作にOpenAI APIキーは不要です。

## Build / ビルド

```bash
# Renderer のみビルド
npm run build:renderer

# Electron アプリとしてパッケージング
npm run build

# ディレクトリ出力（テスト用）
npm run pack
```

出力先: `dist/`

## Tech Stack / 技術スタック

| Layer | Technology |
|---|---|
| Framework | Electron 45 |
| Frontend | React 18 + Webpack 5 |
| AI | OpenAI API (GPT-4o, DALL-E 3, TTS) |
| Video | FFmpeg (fluent-ffmpeg) |
| Database | SQLite (better-sqlite3) |
| Upload | YouTube Data API (googleapis) |

## Roadmap

- [x] v0.1 — MVP: Script → Image → Voice → Video pipeline
- [ ] v0.2 — Video editing engine improvements (transitions, effects)
- [ ] v0.3 — Multi-language support, batch processing
- [ ] v0.4 — TikTok / Instagram Reels auto-upload
- [ ] v1.0 — Stable release with installer

## Related / 関連リポジトリ

| Repository | Role |
|---|---|
| **video-auto-editor-2** (this) | Electron desktop app — GUI workflow |
| [video-auto-editor-1](https://github.com/toukanno/video-auto-editor-1) | Laravel backend — job processing reference |

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## License

[MIT](LICENSE)

## Development Rules

- [AGENTS.md](./AGENTS.md) — Sub-agent configuration for Claude Code / Codex
- Commits must pass CI before merging to main
- Use feature branches + pull requests for all changes

## Mac App Store向けビルド

署名・プロビジョニング・同梱FFmpegの前提、提出前の確認手順は
[Mac App Store 提出準備](docs/mac-app-store.md) を参照してください。
