# Mac App Store 提出準備

## ビルド

- App Store ConnectにmacOSアプリを作成し、Bundle ID `com.aivideo.generator` を登録します。
- Mac App DistributionとMac Installer Distributionの署名IDを、対応する秘密鍵と一緒にKeychainに用意します。
- このBundle IDのMac App Store配布用プロビジョニングプロファイルを取得します。
- FFmpegは配布用に用意した自己完結型ビルドを使います。`subtitles`（libass）と
  `libopenh264` が必要です。ビルド設定、ライセンス表示、対応するソースの提供方法を確認します。
  体験版アプリなどに含まれるバイナリの流用は避けます。
- App Store用アイコン（ICNS）はビルド時に生成されます。

以下の環境変数に絶対パスを設定し、`npm ci --ignore-scripts` → `npm run build:mas` を実行します。

| 変数 | ファイル |
| --- | --- |
| `MAS_PROFILE_PATH` | 配布用の `.provisionprofile` |
| `MAS_FFMPEG_PATH` | ビルドするMacのアーキテクチャに対応したFFmpeg実行ファイル |
| `MAS_FFMPEG_NOTICES` | バンドルするFFmpegとその依存物の表示・ソース提供情報 |
| `MAS_ICON_PATH` | 任意。ストア用アイコンを差し替える場合の `.icns` |

ビルドは署名を必須にして、署名済みPKGを `dist/` に生成します。
初回提出時はApple Siliconで検証し、Intel対応を表明する場合はIntel用の配布物も別途検証します。

## 署名後の受け入れ順序

1. 配布用PKGを `pkgutil --check-signature` で確認し、App Store Connectの検証に通します。
2. TestFlight等の配布ビルドで、初回起動、プロジェクト再取得、画像・動画ファイル選択を確認します。
3. OpenAIやYouTubeを設定せず、「素材からMP4」で日本語ナレーション・字幕付き30秒動画を保存します。
   Kyokoの音声生成、サンドボックス内の同梱FFmpeg実行、保存パネルの書き込み権限を確認します。
4. OpenAI連携とYouTube連携も公開構成で試し、未設定時の案内を確認します。
5. スクリーンショット、サポートURL、プライバシーポリシー、プライバシー回答、輸出コンプライアンス、
   年齢区分を実態に合わせて入力します。

## 審査担当者向けの確認手順案

「素材からMP4」を開き、スクリーンショット（PNGなど）と画面収録（MOVまたはMP4）を選択してください。
台本を1行以上入力し、動画の長さを30秒に設定して「MP4を書き出す」を選択します。
この機能は端末内で処理します。日本語ナレーションにはmacOSのKyokoを使用します。
AIによる台本・画像生成やYouTube投稿は別機能で、利用時にそれぞれの設定が必要です。
